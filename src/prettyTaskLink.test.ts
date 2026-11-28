import {normalizeTaskNotePath, resolveTaskNote} from './prettyTaskLink';

const root = '/storage/emulated/0/Note';
const direct = root + '/Original.note';
const renamed = root + '/Renamed.note';
const moved = '/storage/emulated/0/INBOX/Moved.note';
const link = {name: 'Original.note', path: direct, fileId: 'F-source', pageId: 'P-source', page: 3};
const files = (...paths: string[]) => jest.fn(async (dir: string) => paths
  .filter(path => path.slice(0, path.lastIndexOf('/')) === dir)
  .map(path => ({path, name: path.split('/').pop()!, isDir: false})));

it('opens a verified direct target without scanning other notebooks', async () => {
  const list = files(direct);
  const page = jest.fn(async () => 2);
  await expect(resolveTaskNote(link, list, async () => 'F-source', page)).resolves.toEqual({path: direct, page: 2});
  expect(list).not.toHaveBeenCalled();
  expect(page).toHaveBeenCalledWith(direct, 'P-source', 2);
});

it('uses the resolved page ID after reordering instead of the saved page number', async () => {
  await expect(resolveTaskNote(link, files(direct), async () => 'F-source', async () => 0))
    .resolves.toEqual({path: direct, page: 0});
});

it('finds a renamed original notebook by its file and page IDs', async () => {
  const lookup = jest.fn(async (path: string) => {
    if (path === direct) throw new Error('Missing file');
    return 'F-source';
  });
  const page = jest.fn(async () => 4);
  await expect(resolveTaskNote(link, files(renamed), lookup, page)).resolves.toEqual({path: renamed, page: 4});
  expect(page).toHaveBeenCalledWith(renamed, 'P-source', -1);
});

it('follows a uniquely moved page into another native notebook root', async () => {
  await expect(resolveTaskNote(link, files(direct, moved), async path => path === direct ? 'F-source' : 'F-new',
    async path => path === moved ? 1 : null)).resolves.toEqual({path: moved, page: 1});
});

it('prefers the stable original file identity over a copied page in another file', async () => {
  const withoutPath = {...link, path: undefined};
  const page = jest.fn(async () => 1);
  await expect(resolveTaskNote(withoutPath, files(renamed, moved), async path => path === renamed ? 'F-source' : 'F-copy',
    page)).resolves.toEqual({path: renamed, page: 1});
  expect(page).toHaveBeenCalledTimes(1);
  expect(page).toHaveBeenCalledWith(renamed, 'P-source', -1);
});

it('does not choose between duplicate original identities or multiple moved-page matches', async () => {
  const withoutPath = {...link, path: undefined};
  await expect(resolveTaskNote(withoutPath, files(renamed, moved), async () => 'F-source', async () => 1)).resolves.toBeNull();
  await expect(resolveTaskNote(withoutPath, files(renamed, moved), async () => 'F-other', async () => 1)).resolves.toBeNull();
});

it('never substitutes a filename or stale page number for the missing stable page', async () => {
  const list = files(direct);
  await expect(resolveTaskNote({...link, pageId: undefined}, list, async () => 'F-source', async () => 2)).resolves.toBeNull();
  expect(list).not.toHaveBeenCalled();
  await expect(resolveTaskNote(link, list, async () => 'F-source', async () => null)).resolves.toBeNull();
});

it('does not rebind an unreadable original page to a copy', async () => {
  const list = files(direct, moved);
  await expect(resolveTaskNote(link, list, async () => 'F-source', async path => {
    if (path === direct) throw new Error('Notebook save in progress');
    return 1;
  })).resolves.toBeNull();
  expect(list).not.toHaveBeenCalled();
});

it('does not rebind an existing file with an unreadable header', async () => {
  const page = jest.fn(async () => 1);
  await expect(resolveTaskNote(link, files(direct, moved), async path => {
    if (path === direct) throw new Error('Unreadable header');
    return 'F-source';
  }, page)).resolves.toBeNull();
  expect(page).not.toHaveBeenCalled();
});

it('does not claim uniqueness after an incomplete or capped search', async () => {
  const withoutPath = {...link, path: undefined};
  const list = files(renamed);
  await expect(resolveTaskNote(withoutPath, async dir => {
    if (dir.endsWith('/INBOX')) throw new Error('Unavailable');
    return list(dir);
  }, async () => 'F-source', async () => 1)).resolves.toBeNull();
  const many = Array.from({length: 3001}, (_, i) => root + '/File' + i + '.note');
  const page = jest.fn(async () => 1);
  await expect(resolveTaskNote(withoutPath, files(...many), async () => 'F-source', page)).resolves.toBeNull();
  expect(page).not.toHaveBeenCalled();
});

it('accepts documented path forms and rejects traversal or another absolute root', () => {
  for (const path of [direct, 'Note/Original.note', '/Note/Original.note']) {
    expect(normalizeTaskNotePath(path)).toBe(direct);
  }
  for (const path of ['Note/../Original.note', '/data/private.note', 'file:///Note/Original.note', 'Note//Original.note', 'Note/Original.pdf']) {
    expect(normalizeTaskNotePath(path)).toBeUndefined();
  }
});
