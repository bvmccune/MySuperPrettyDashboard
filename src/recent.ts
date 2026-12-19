/**
 * Recently-opened files. The Supernote's own tracker `/Recent/Recent.txt` is the
 * ideal source (recently OPENED, notes + PDFs, in order), but on the Chauvet
 * plugin-preview firmware `/Recent` is NOT in the set of dirs FILE:READ grants
 * (Note/Document/MyStyle/EXPORT/INBOX/SCREENSHOT): a direct read throws
 * AccessDeniedException, and probing it through the SDK's file ops HARD-CRASHES
 * the plugin. So when the direct read is blocked we fall back to the most-recently
 * MODIFIED notes/documents under the in-scope folders (a safe listDir walk).
 */
import {NativeModules} from 'react-native';

import {RECENT_MAX} from './config';
import {recentModifiedFiles} from './scanner';
import {cacheDir,LEGACY_CACHE_DIR} from './paths';

const {DashboardNative} = NativeModules;
const RECENT_PATH = '/storage/emulated/0/Recent/Recent.txt';

function log(m: string): void {
  DashboardNative?.appendLog?.(`[recent] ${m}`).catch(() => {});
}

export type RecentMode = 'opened' | 'modified';
export interface RecentResult { paths: string[]; mode: RecentMode; partial?:boolean }
let recentCache:RecentResult|null=null, recentAt=0, recentPending:Promise<RecentResult>|null=null;
export function currentRecentSnapshot():RecentResult|null{return recentCache;}
export function readRecentDetailed(force=false):Promise<RecentResult>{
  if(recentPending)return recentPending;
  if(!force&&recentCache&&Date.now()-recentAt<30000)return Promise.resolve(recentCache);
  const pending:Promise<RecentResult>=readRecentUncached(force).then((result):RecentResult=>{
    if(result&&!result.partial){recentCache=result;recentAt=Date.now();return result;}
    recentAt=0;
    if(!result||!result.paths.length)return {...(recentCache??{paths:[],mode:'modified'}),partial:true};
    const prior=recentCache?.mode===result.mode?recentCache.paths:[];
    return {...result,paths:[...new Set([...result.paths,...prior])].slice(0,RECENT_MAX)};
  }).finally(()=>{recentPending=null;});
  recentPending=pending;
  return pending;
}
/** New-note creation invalidates recent metadata without contacting calendar or To-do. */
export function invalidateRecentCache():void{recentAt=0;}
let legacyHistoryCleaned=false;
async function removeLegacyHistory():Promise<void>{
  if(legacyHistoryCleaned||typeof DashboardNative?.deleteLegacyOpenedHistory!=='function')return;
  try {
    const dirs=[...new Set([await cacheDir(),LEGACY_CACHE_DIR])];
    const done=await Promise.all(dirs.map(dir=>DashboardNative.deleteLegacyOpenedHistory(dir)));
    legacyHistoryCleaned=done.every(result=>result===true);
    if(!legacyHistoryCleaned)log('Legacy opened.json cleanup incomplete; retry on refresh.');
  }catch{log('Legacy opened.json cleanup unavailable; retry on refresh.');}
}
async function readRecentUncached(force:boolean):Promise<RecentResult|null>{
  await removeLegacyHistory();
  // 1) Direct read of the device's recent list: works on the old firmware and
  //    anywhere /Recent is in FILE:READ scope.
  try {
    const text: string = await DashboardNative.readTextFile(RECENT_PATH);
    const paths = text
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0);
    log(`direct ${paths.length} paths`);
    return {paths, mode: 'opened'};
  } catch (e: any) {
    log('Direct history unavailable. Using modified files.');
  }
  // 2) Chauvet: /Recent is unreachable. Show recently-modified notes/docs instead.
  try {
    let partial=false;
    const files = await recentModifiedFiles(RECENT_MAX,force,()=>{partial=true;});
    if(partial)return {paths:files,mode:'modified',partial:true};
    log(`fallback recently-modified ${files.length}`);
    return {paths: files, mode: 'modified'};
  } catch (e: any) {
    log('Modified files unavailable.');
    return null;
  }
}

/** Legacy API retained for old SuperDashboard call sites. */
export async function readRecent(): Promise<string[]> {
  return (await readRecentDetailed()).paths;
}
