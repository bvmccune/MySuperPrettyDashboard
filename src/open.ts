/**
 * Open a target from the dashboard, then leave to the OS so it comes to the
 * foreground (a target launched behind the fullscreen plugin view looks dead).
 * The bubble is restored on the way out so the user can return. On failure we
 * stay and show a dialog instead of silently closing.
 *
 * Files (note/pdf/epub/…) prefer the Chauvet SDK opener PluginFileAPI.openFile:
 *  - it HONOURS the page jump (the old Document intent ignored `page` and always
 *    reopened the last-viewed page; the long-standing "viewer ignores the page"
 *    bug), and
 *  - it opens epub/cbz/xps/fb2/note, not only the two hardcoded intent targets.
 * The legacy component intents remain as a fallback for the old firmware / any
 * device where openFile is absent or refuses.
 */
import {NativeModules} from 'react-native';
import {NativeUIUtils, PluginFileAPI, PluginManager} from 'sn-plugin-lib';

import {leavePlugin, showBubbleFromConfig} from './bubble';

const {DashboardNative} = NativeModules;

async function go(fn: () => Promise<unknown>, what: string): Promise<void> {
  try {
    await fn();
    leavePlugin();
  } catch {
    try {
      await NativeUIUtils.showRattaDialog(`Couldn't ${what}.`, '', 'OK', false);
    } catch {
      /* ignore */
    }
  }
}

/** Open a folder in the file manager. */
export function openFolder(path: string) {
  return go(() => DashboardNative.openFolder(path), 'open the folder');
}

/**
 * Dashboard pages are 1-based (0/undefined = "no specific page, keep last view").
 * PluginFileAPI.openFile is 0-based: a value >= 0 jumps to that page, -1 keeps
 * the last viewed page.
 */
function toZeroBasedPage(page: number): number {
  return page && page > 0 ? page - 1 : -1;
}

/** Try the SDK opener with an ALREADY-RESOLVED page (firmware page space, -1 =
 *  keep last-viewed). Returns true only if the file was actually opened.
 *  A successful API envelope must also contain result:true. */
async function openViaSdk(path: string, sdkPage: number): Promise<boolean> {
  const fn = (PluginFileAPI as any)?.openFile;
  if (typeof fn !== 'function') return false;
  try {
    const res: any = await PluginFileAPI.openFile(path, sdkPage);
    if (res === true) return true;
    if (res && typeof res === 'object') {
      return res.success === true && res.result === true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Open a file target: note editor for .note, Document viewer for .pdf/.epub/…
 *  `page` is 1-based (0 = keep last-viewed page). */
export async function openFile(path: string, page = 0): Promise<void> {
  if (await openViaSdk(path, toZeroBasedPage(page))) {
    leavePlugin();
    return;
  }
  // Fallback: legacy component intents (old firmware / openFile unavailable).
  // The Document intent's `page` extra is known to be ignored by the viewer.
  const isDoc = /\.(pdf|epub)$/i.test(path);
  await go(
    () => (isDoc ? DashboardNative.openDocument(path, page) : DashboardNative.openNote(path, page)),
    isDoc ? 'open the document' : 'open the note',
  );
}

/** Open a note at a RAW firmware page (as captured by getCurrentPageNum); no
 *  ±1 conversion, so a clip backlink lands on the exact page it was taken from.
 *  Used only by Note Clips. */
export async function openFileAtPage(path: string, rawPage: number): Promise<void> {
  const p = typeof rawPage === 'number' ? rawPage : -1;
  if (await openViaSdk(path, p)) {
    leavePlugin();
    return;
  }
  const isDoc = /\.(pdf|epub)$/i.test(path);
  await go(
    () => (isDoc ? DashboardNative.openDocument(path, p) : DashboardNative.openNote(path, p)),
    isDoc ? 'open the document' : 'open the note',
  );
}

/** Launch an app by "package/activity"; leaves to the OS. */
export function launchApp(component: string) {
  return go(() => DashboardNative.launchActivity(component), 'launch the app');
}

/** The target has already been resolved against the notebook's current footer.
 * The SDK takes a zero-based page. The verified native Task → Note contract
 * takes a one-based page, plus the stable pageId where available. */
export async function openVerifiedTaskPage(path:string,page:number,pageId?:string):Promise<boolean>{
  if(!Number.isInteger(page)||page<0||!/^\/storage\/[^\u0000-\u001f]*\.note$/i.test(path))return false;
  if(await openViaSdk(path,page)){
    leavePlugin();return true;
  }
  try{
    if(typeof DashboardNative.openTaskNote!=='function')return false;
    const dispatched=await DashboardNative.openTaskNote(path,page+1,pageId??'');
    if(dispatched!==true)return false;
    leavePlugin();return true;
  }catch{return false;}
}

let calendarNavigation:Promise<void>|undefined;
/** Dismiss the plugin before waiting for Calendar's native Today control.
 * closePluginView posts to the host UI queue; the native helper launches on
 * that same queue and waits for the actual Calendar window, not a fixed delay. */
export function openCalendarToday():Promise<void>{
  if(calendarNavigation)return calendarNavigation;
  calendarNavigation=navigateCalendarToday().finally(()=>{calendarNavigation=undefined;});
  return calendarNavigation;
}

async function navigateCalendarToday():Promise<void>{
  let requestId:string|undefined;
  try{
    requestId=await DashboardNative.preflightCalendarToday();
    if(typeof requestId!=='string'||!requestId)throw new Error('Calendar navigation could not start.');
    await showBubbleFromConfig();
    if(await PluginManager.closePluginView()!==true)throw new Error('Could not close SmartyNote to open Calendar.');
    const result=await DashboardNative.launchCalendarToday(requestId);
    if(result?.actionAccepted!==true)throw new Error('Calendar did not accept the Today action.');
  }catch(error:any){
    if(requestId){try{await DashboardNative.cancelCalendarToday(requestId);}catch{/* already released */}}
    // The helper returns fixed, user-facing messages, never window contents.
    const known=String(error?.code??'').startsWith('CALENDAR_');
    const detail=known?String(error.message):'Could not open Calendar to today. Please try again.';
    try{await NativeUIUtils.showRattaDialog(detail,'','OK',false);}catch{/* host may be closing */}
  }
}

/** Open the device's own Settings, never the SmartyNote settings route. */
export function openNativeSettings(){
  return go(()=>DashboardNative.launchNativeSettings(),'open Supernote Settings');
}
