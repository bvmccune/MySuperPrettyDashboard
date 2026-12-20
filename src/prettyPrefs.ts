/**
 * Pretty Dashboard-specific preferences.
 * Distinct from inherited SuperDashboard zones, so the original configuration
 * remains migratable without exposing its unrelated widget-grid controls.
 */
import {NativeModules} from 'react-native';
import {ShortcutItem, DashboardConfig} from './config';

const {DashboardNative} = NativeModules;
const PREFS = '/storage/emulated/0/MyStyle/Plugins/MySuperPrettyDashboard/pretty-prefs.json';

export const LEGACY_QUICK_ICONS=['files','stars','stars-filled','keywords','recent','refresh','calendar-dot','auto-refresh','calendar','new-note','notebook','open-notebook'] as const;
import {FunctionalIcon,FUNCTIONAL_ICONS} from './approvedIcons';
export const QUICK_ICONS=[...LEGACY_QUICK_ICONS,...FUNCTIONAL_ICONS.map(i=>i.id)] as const;
export type QuickIcon=typeof QUICK_ICONS[number];
export type QuickPin=ShortcutItem & {icon?:QuickIcon};
const LEGACY_IDS:Record<typeof LEGACY_QUICK_ICONS[number],FunctionalIcon>={files:'B02',stars:'B05','stars-filled':'B69',keywords:'B09',recent:'B83',refresh:'B06','calendar-dot':'B10','auto-refresh':'B14',calendar:'B13','new-note':'B12',notebook:'B15','open-notebook':'B18'};
export function quickIcon(item:QuickPin):FunctionalIcon{
  const chosen=item.icon;
  if(chosen&&FUNCTIONAL_ICONS.some(i=>i.id===chosen))return chosen as FunctionalIcon;
  if(chosen&&LEGACY_QUICK_ICONS.includes(chosen as typeof LEGACY_QUICK_ICONS[number]))return LEGACY_IDS[chosen as typeof LEGACY_QUICK_ICONS[number]];
  return item.path==='app:calendar'?'B13':item.path==='app:stars'?'B05':item.path==='app:favorites'?'B69':item.kind==='folder'?(item.path.replace(/\/$/,'').endsWith('/MyStyle')?'B73':'B02'):item.kind==='note-page'&&/\.note$/i.test(item.path)?'B26':/\.note$/i.test(item.path)?'B15':'B70';
}
function normalizeQuick(item:ShortcutItem):QuickPin{
  const pin=item as QuickPin;
  return {...pin,icon:quickIcon(pin)};
}
export interface PrettyPrefs {
  quick: QuickPin[];
  favorites: ShortcutItem[];
}
export const DEFAULT_PRETTY: PrettyPrefs = {
  quick: [],
  favorites: [],
};

function validPin(raw: any): raw is ShortcutItem {
  return raw && typeof raw.path === 'string' && (raw.path.startsWith('/storage/') || raw.path==='app:calendar' || raw.path==='app:stars' || raw.path==='app:favorites') &&
    typeof raw.label === 'string' && ['folder','note-last','note-page'].includes(raw.kind);
}
export function normalPretty(raw: any): PrettyPrefs {
  const appDestinations=new Set<string>();
  const quick:QuickPin[]=(Array.isArray(raw?.quick)?raw.quick.filter(validPin).map(normalizeQuick):[])
    .filter((pin:QuickPin)=>{
      if(pin.path!=='app:stars'&&pin.path!=='app:calendar')return true;
      if(appDestinations.has(pin.path))return false;
      appDestinations.add(pin.path);return true;
    });
  return {
    quick: quick.slice(0,30),
    favorites: (Array.isArray(raw?.favorites) ? raw.favorites.filter((p:any)=>validPin(p)&&p.path.startsWith('/storage/')) : []).slice(0,30),
  };
}
/** A missing file is distinct from an unreadable or invalid file. Never
 * authorize an empty replacement after a failed read. */
function parsePrefs(raw:string):PrettyPrefs {
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.quick) || !Array.isArray(parsed.favorites) ||
      parsed.quick.length > 30 || parsed.favorites.length > 30 ||
      !parsed.quick.every(validPin) || !parsed.favorites.every((pin:any)=>validPin(pin)&&pin.path.startsWith('/storage/'))) {
    throw new Error('Invalid saved Quick access preferences.');
  }
  return normalPretty(parsed);
}

async function readExisting(path:string):Promise<PrettyPrefs|null> {
  const raw:string = await DashboardNative.readTextFile(path);
  if(raw?.trim())return parsePrefs(raw);
  if(await DashboardNative.fileExists(path))throw new Error('Empty Quick access preferences file.');
  return null;
}

/** Private host storage survives normal plugin reinstallation independently
 * of the legacy file. Never log or export shortcut contents. */
async function readPrivate():Promise<PrettyPrefs|null>{
  const raw:string|null=await DashboardNative.readPrettyPreferences();
  return raw===null?null:parsePrefs(raw);
}
async function writePrivate(next:PrettyPrefs):Promise<void>{
  if(!await DashboardNative.writePrettyPreferences(JSON.stringify(next)))throw new Error('Could not save Quick access preferences.');
}

export async function loadPrettyPrefs(legacy?: DashboardConfig | null): Promise<PrettyPrefs> {
  const saved=await readPrivate();
  if(saved)return saved;
  // Read the original location first, then the legacy writer's temporary file
  // if the target is missing. An unreadable target must not be overwritten.
  const original=await readExisting(PREFS)??await readExisting(PREFS+'.tmp');
  if(original){await writePrivate(original);return original;}
  const old = legacy?.zones.filter(z => z.type === 'shortcuts')
    .flatMap(z => z.type === 'shortcuts' ? z.items : []) ?? [];
  // Do not persist an empty default simply by opening the dashboard.
  const migrated=normalPretty({...DEFAULT_PRETTY,quick:old});
  if(migrated.quick.length)await writePrivate(migrated);
  return migrated;
}
export async function loadPrettyPrefsStrict(): Promise<PrettyPrefs> {
  const saved=await readPrivate();
  if(!saved)throw new Error('No saved Quick access preferences.');
  return saved;
}
export async function savePrettyPrefs(next: PrettyPrefs): Promise<boolean> {
  try {
    await writePrivate(normalPretty(next));
    return true;
  } catch { return false; }
}
