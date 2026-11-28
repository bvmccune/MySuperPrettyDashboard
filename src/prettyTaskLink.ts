import type {NativeTodo} from './prettyCloud';

type Link = NonNullable<NativeTodo['link']>;
type Entry = {path: string; name: string; isDir: boolean};
type Target = {path: string; page: number};

const STORAGE = '/storage/emulated/0/';
// These are the local roots searched by the native Task app's LinkJumpView.
const ROOTS = ['Note', 'Document', 'EXPORT', 'INBOX', 'MyStyle', 'SCREENSHOT']
  .map(name => STORAGE + name);
const MAX_DIRS = 2000;
const MAX_FILES = 3000;

/** Native links use absolute paths; the cloud protocol also permits relative
 * Note/... paths. Never reinterpret another absolute path as device storage. */
export function normalizeTaskNotePath(value: string): string | undefined {
  const raw = value.trim();
  if (!raw || raw.length > 4096 || /[\u0000-\u001f\\:]/.test(raw) || !/\.note$/i.test(raw)) return undefined;
  let relative: string;
  if (raw.startsWith(STORAGE)) relative = raw.slice(STORAGE.length);
  else if (raw.startsWith('/')) {
    if (!/^\/(Note|Document|EXPORT|INBOX|MyStyle|SCREENSHOT)\//.test(raw)) return undefined;
    relative = raw.slice(1);
  } else relative = raw;
  const parts = relative.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) return undefined;
  return STORAGE + relative;
}

/** Resolve the task's stable page identity, matching native To-do behavior.
 * The common case checks only the saved file. A missing/renamed/moved target
 * triggers a bounded search. No filename or stale page-number fallback is used.
 * pageIndex must throw for unreadable metadata, and return null only when a
 * readable notebook does not contain a unique matching page. */
export async function resolveTaskNote(
  link: Link,
  listDir: (path: string) => Promise<Entry[]>,
  fileId: (path: string) => Promise<string>,
  pageIndex: (path: string, id: string, hint: number) => Promise<number | null>,
): Promise<Target | null> {
  if (!link.pageId) return null;
  const hint = Number.isInteger(link.page) && link.page! > 0 ? link.page! - 1 : -1;
  const direct = link.path ? normalizeTaskNotePath(link.path) : undefined;

  if (direct) {
    let identityVerified = false;
    try {
      const actualId = await fileId(direct);
      if (actualId && (!link.fileId || actualId === link.fileId)) {
        identityVerified = true;
        const page = await pageIndex(direct, link.pageId, hint);
        if (page !== null && Number.isInteger(page) && page >= 0) return {path: direct, page};
      }
    } catch {
      // A known notebook that is temporarily unreadable must not be rebound
      // to a different notebook containing a copy of the same page.
      if (identityVerified) return null;
      try {
        const parent = direct.slice(0, direct.lastIndexOf('/'));
        if ((await listDir(parent)).some(entry => !entry.isDir && entry.path === direct)) return null;
      } catch { return null; }
    }
  }

  const queue = [...ROOTS];
  const seen = new Set<string>();
  const files = new Set<string>();
  let incomplete = false;
  while (queue.length) {
    const dir = queue.shift()!;
    if (seen.has(dir)) continue;
    if (seen.size >= MAX_DIRS) { incomplete = true; break; }
    seen.add(dir);
    try {
      for (const entry of await listDir(dir) ?? []) {
        if (entry.name.startsWith('.')) continue;
        // Only follow actual descendants returned for this directory.
        if (!entry.path.startsWith(dir + '/') || entry.path.slice(dir.length + 1).includes('/')) {
          incomplete = true;
          continue;
        }
        if (entry.isDir) queue.push(entry.path);
        else if (/\.note$/i.test(entry.path)) {
          if (files.size >= MAX_FILES) { incomplete = true; break; }
          const path = normalizeTaskNotePath(entry.path);
          if (path) files.add(path);
          else incomplete = true;
        }
      }
    } catch { incomplete = true; }
    if (files.size >= MAX_FILES) { incomplete = true; break; }
  }
  if (incomplete) return null;

  const identities = new Map<string, string>();
  for (const path of files) {
    try {
      const actualId = await fileId(path);
      if (!actualId) { incomplete = true; continue; }
      identities.set(path, actualId);
    } catch { incomplete = true; }
  }
  if (incomplete) return null;
  const matchesIn = async (paths: string[]): Promise<Target[] | null> => {
    const matches: Target[] = [];
    for (const path of paths) {
      try {
        // A search candidate has no trusted original page position. Require a
        // unique page-ID match within it, rather than accepting a matching hint.
        const page = await pageIndex(path, link.pageId!, -1);
        if (page !== null && Number.isInteger(page) && page >= 0) matches.push({path, page});
      } catch { return null; }
    }
    return matches;
  };
  // A renamed notebook can be found by its small header; only inspect other
  // notebooks' pages if the original file no longer contains the linked page.
  const originals = [...identities].filter(([, id]) => !!link.fileId && id === link.fileId).map(([path]) => path);
  const originalMatches = await matchesIn(originals);
  if (originalMatches === null || originalMatches.length > 1) return null;
  if (originalMatches.length === 1) return originalMatches[0];
  const originalPaths = new Set(originals);
  const movedMatches = await matchesIn([...identities.keys()].filter(path => !originalPaths.has(path)));
  return movedMatches?.length === 1 ? movedMatches[0] : null;
}
