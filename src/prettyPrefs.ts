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
export async function loadPrettyPrefs(legacy?: DashboardConfig | null): Promise<PrettyPrefs> {
  try {
    const raw: string = await DashboardNative.readTextFile(PREFS);
    if (raw && raw.trim()) return normalPretty(JSON.parse(raw));
  } catch { /* first run / absent file */ }
  const old = legacy?.zones.filter(z => z.type === 'shortcuts')
    .flatMap(z => z.type === 'shortcuts' ? z.items : []) ?? [];
  return normalPretty({...DEFAULT_PRETTY,quick:old});
}
/** Read-back verification must fail if storage is unreadable. Startup's default
 * fallback is useful there, but must never count as a successful empty save. */
export async function loadPrettyPrefsStrict(): Promise<PrettyPrefs> {
  const raw: string = await DashboardNative.readTextFile(PREFS);
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.quick) || !Array.isArray(parsed.favorites) ||
      parsed.quick.length > 30 || parsed.favorites.length > 30 ||
      !parsed.quick.every(validPin) || !parsed.favorites.every((pin:any)=>validPin(pin)&&pin.path.startsWith('/storage/'))) {
    throw new Error('Invalid saved Quick access preferences.');
  }
  return normalPretty(parsed);
}
export async function savePrettyPrefs(next: PrettyPrefs): Promise<boolean> {
  try {
    await DashboardNative.writeFile(PREFS, JSON.stringify(normalPretty(next), null, 2));
    return true;
  } catch { return false; }
}
