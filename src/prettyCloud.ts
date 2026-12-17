/**
 * Read/write bridge to the user's REAL Supernote To-do list.
 * SDK has no public plugin task API. The unofficial cloud transport is used
 * only after explicit account connection. Native To-do remains source of truth.
 * Independently implemented from documented protocol observations:
 * https://github.com/Sparkinman/task-hub-supernote-plugin
 * Never store a password, verification code, or duplicate local tasks.
 */
import {NativeModules} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {normalizeTaskNotePath} from './prettyTaskLink';
import {taskJournal} from './symbols/task-journal-native';

const BASE = 'https://viewer.supernote.com/api';
const {DashboardNative} = NativeModules;
const INTERNET = 'plugin.permission.INTERNET';

export interface NativeTodo {
  id: string; title: string; due: string | null; detail: string; listId: string;
  link?: {name:string; path?:string; page?:number; fileId?:string; pageId?:string};
}
export interface NativeTaskResult {tasks: NativeTodo[]; truncated: boolean}

function localDate(time: unknown): string | null {
  const n = Number(time);
  if (!Number.isFinite(n) || n <= 0) return null;
  const d = new Date(n);
  const utcMidnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
  const y = utcMidnight ? d.getUTCFullYear() : d.getFullYear();
  const m = (utcMidnight ? d.getUTCMonth() : d.getMonth()) + 1;
  const day = utcMidnight ? d.getUTCDate() : d.getDate();
  return y + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}
async function permission(): Promise<void> {
  const check = await PluginManager.hasPermission(INTERNET);
  if (check === 1 || check === 2) return;
  const result = await PluginManager.requestPermission(INTERNET,
    'SmartyNote needs internet access to read and update your existing Supernote To-do tasks from Supernote Cloud.');
  if (result !== 1 && result !== 2) throw new Error('Internet permission is required to sync Supernote To-do.');
}
async function cloudCall(path: string, data: Record<string, unknown>, token?: string, method='POST'): Promise<Record<string, any>> {
  await permission();
  return cloudRequest(path,data,token,method);
}
// Caller must have completed the internet permission check. No asynchronous
// preflight is allowed between the final journal/context guard and dispatch.
async function cloudRequest(path:string,data:Record<string,unknown>,token?:string,method='POST'):Promise<Record<string,any>> {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? {'x-access-token': token} : {}),
    },
    ...(method==='DELETE'?{}:{body:JSON.stringify(data)}),
  });
  if (response.status === 401 || response.status === 403) throw new Error('Supernote session expired. Reconnect in Settings.');
  const answer: any = await response.json();
  if (!response.ok || !answer || answer.success === false) {
    const message = String(answer?.errorMsg ?? answer?.message ?? ('Supernote Cloud returned HTTP ' + response.status + '.'));
    throw new Error(message);
  }
  return answer;
}
async function hash(algorithm: 'MD5' | 'SHA-256', input: string): Promise<string> {
  return DashboardNative.hashHex(algorithm, input);
}
export type LoginProgress =
  | {kind: 'complete'}
  | {kind: 'verify'; key: string; timestamp: unknown};

export async function startSupernoteLogin(email: string, password: string): Promise<LoginProgress> {
  const account = email.trim();
  if (!account || !password) throw new Error('Enter your Supernote account email and password.');
  const challenge = await cloudCall('/official/user/query/random/code', {countryCode: '1', account});
  const randomCode = String(challenge.randomCode ?? '');
  if (!randomCode) throw new Error('Supernote did not return a sign-in challenge.');
  const digest = await hash('SHA-256', (await hash('MD5', password)) + randomCode);
  await permission();
  const response = await fetch(BASE + '/official/user/account/login/new', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      countryCode:1, account, password:digest, browser:'Chrome107',equipment:'1',
      loginMethod:'1',timestamp:challenge.timestamp,language:'en',
    }),
  });
  const login: any = await response.json();
  if (typeof login?.token === 'string' && login.token) {
    invalidateTaskMemory();
    await DashboardNative.secureSaveTodoToken(login.token);
    return {kind:'complete'};
  }
  if (login?.errorCode !== 'E1760') throw new Error(String(login?.errorMsg ?? 'Supernote account sign-in was not accepted.'));
  const pre = await cloudCall('/user/validcode/pre-auth', {account});
  const preToken = String(pre.token ?? '');
  const last = Number(preToken.slice(-1));
  const segments = preToken.split('-');
  if (!preToken || !Number.isInteger(last) || !segments[last]) throw new Error('Unsupported Supernote verification token format.');
  const sent = await cloudCall('/user/mail/validcode/send', {
    email: account, timestamp:challenge.timestamp, token:preToken,
    sign: await hash('SHA-256', account + segments[last]),
  });
  if (!sent.validCodeKey) throw new Error('Supernote did not send a verification code.');
  return {kind:'verify',key:String(sent.validCodeKey),timestamp:challenge.timestamp};
}
export async function verifySupernoteLogin(
  email: string, code: string, validCodeKey: string, timestamp: unknown,
): Promise<void> {
  if (!code.trim()) throw new Error('Enter the verification code emailed by Supernote.');
  const result = await cloudCall('/official/user/sms/login',{
    email:email.trim(),validCode:code.trim().toUpperCase(),validCodeKey,timestamp,
    browser:'Chrome107',equipment:'4',
  });
  const token = String(result.token ?? '');
  if (!token) throw new Error('Supernote did not return a session. Request a new verification code.');
  invalidateTaskMemory();
  await DashboardNative.secureSaveTodoToken(token);
}
export async function hasSupernoteLogin(): Promise<boolean> {
  const token: string = await DashboardNative.secureLoadTodoToken();
  return Boolean(token);
}
export async function disconnectSupernote(): Promise<void> {
  invalidateTaskMemory();
  await DashboardNative.secureClearTodoToken();
}
export const TASK_REFRESH_MS=60000;
let taskMemory:{token:string;at:number;result:NativeTaskResult}|null=null;
let taskEpoch=0;
let taskPending:{token:string;epoch:number;promise:Promise<NativeTaskResult>}|null=null;
function invalidateTaskMemory(){taskEpoch++;taskMemory=null;taskPending=null;}
export function currentNativeTaskSnapshot():NativeTaskResult|null{return taskMemory?.result??null;}
export function nativeTaskSnapshotFresh():boolean{return !!taskMemory&&Date.now()-taskMemory.at<TASK_REFRESH_MS;}
export async function readCachedNativeSupernoteTasks():Promise<NativeTaskResult|null>{
  try{
    const token:string=await DashboardNative.secureLoadTodoToken();
    if(!token){invalidateTaskMemory();return null;}
    if(taskMemory?.token===token&&Date.now()-taskMemory.at<5*60*1000)return taskMemory.result;
    const raw:string=await DashboardNative.readPrivateTodoSnapshot?.(token);
    if(!raw)return null;
    const c=JSON.parse(raw);
    if(c?.v!==1||!Number.isFinite(c.at)||Date.now()-c.at>7*86400000||c.at>Date.now()+60000||!Array.isArray(c.tasks)||typeof c.truncated!=='boolean')return null;
    if(!c.tasks.every((x:any)=>x&&typeof x.id==='string'&&typeof x.title==='string'&&(x.due===null||typeof x.due==='string')&&typeof x.listId==='string'&&typeof x.detail==='string'))return null;
    return {tasks:c.tasks,truncated:c.truncated};
  }catch{return null;}
}
export async function readNativeSupernoteTasks(force=true): Promise<NativeTaskResult> {
  const token: string = await DashboardNative.secureLoadTodoToken();
  if (!token){invalidateTaskMemory();throw new Error('Connect your Supernote Cloud account in Settings to show your native To-do list.');}
  if(taskMemory&&taskMemory.token!==token)invalidateTaskMemory();
  if(!force&&taskMemory?.token===token&&nativeTaskSnapshotFresh())return taskMemory.result;
  if(taskPending?.token===token&&taskPending.epoch===taskEpoch)return taskPending.promise;
  const epoch=taskEpoch;
  const promise=fetchNativeTasks(token,epoch);
  taskPending={token,epoch,promise};
  try{return await promise;}finally{if(taskPending?.promise===promise)taskPending=null;}
}
async function fetchNativeTasks(token:string,epoch:number):Promise<NativeTaskResult>{
  const data = await cloudCall('/file/schedule/task/all',{maxResults:1000},token);
  if (!Array.isArray(data.scheduleTask)) throw new Error('Supernote changed the task response format. Native To-do could not be read.');
  const tasks: NativeTodo[] = [];
  for (const row of data.scheduleTask) {
    if (!row || !row.taskId || String(row.isDeleted).toUpperCase() === 'Y') continue;
    if (String(row.status) === 'completed') continue;
    const name = String(row.title ?? '').trim();
    if (!name) continue;
    tasks.push({
      id:String(row.taskId),title:name,due:localDate(row.dueTime),
      detail:String(row.detail ?? ''),listId:String(row.taskListId ?? ''),link:taskNoteLink(row),
    });
  }
  const page = String(data.nextPageToken ?? '').trim();
  const truncated = page !== '' && page !== 'null' && page !== 'undefined';
  if(epoch!==taskEpoch)throw Error('Task connection or data changed; refresh again.');
  const result={tasks,truncated};
  taskMemory={token,at:Date.now(),result};
  // Do not delay painting fresh data for a disk write; encrypted snapshot is only a cache.
  try{Promise.resolve(DashboardNative.savePrivateTodoSnapshot?.(token,JSON.stringify({v:1,at:Date.now(),tasks,truncated}))).catch(()=>{});}catch{}
  return result;
}

/** Cloud links are Base64 UTF-8 JSON; older responses may contain plain JSON.
 * Source: https://allenporter.github.io/supernote/supernote/models/schedule.html */
function decodeLinkJson(value:string):unknown {
  if(value.length>65536)return undefined;
  try{return JSON.parse(value);}catch{}
  const raw=value.trim().replace(/-/g,'+').replace(/_/g,'/');
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)||raw.length%4===1||(raw.includes('=')&&raw.length%4!==0))return undefined;
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let acc=0,bits=0,encoded='';
  for(const ch of raw.replace(/=+$/,'')){
    acc=((acc<<6)|alphabet.indexOf(ch))&0xffffff;bits+=6;
    if(bits>=8){bits-=8;encoded+='%'+((acc>>>bits)&255).toString(16).padStart(2,'0');}
  }
  try{return JSON.parse(decodeURIComponent(encoded));}catch{return undefined;}
}
export function noteLink(links:unknown,depth=0):NativeTodo['link'] {
  if(depth>5||!links)return undefined;
  if(typeof links==='string')return noteLink(decodeLinkJson(links),depth+1);
  if(Array.isArray(links)){
    for(const entry of links){const link=noteLink(entry,depth+1);if(link)return link;}
    return undefined;
  }
  if(typeof links!=='object')return undefined;
  const r=links as Record<string,unknown>;
  if(r.appName!=null&&(typeof r.appName!=='string'||r.appName.toLowerCase()!=='note'))return undefined;
  for(const key of ['filePath','path','fileName','name','fileId','pageId']){
    if(r[key]!=null&&typeof r[key]!=='string')return undefined;
  }
  const raw=((r.filePath??r.path??'') as string).trim();
  const path=raw?normalizeTaskNotePath(raw):undefined;
  if(raw&&!path)return undefined;
  const name=((r.fileName??r.name??path?.split('/').pop()??'') as string).trim();
  const fileId=((r.fileId??'') as string).trim(),pageId=((r.pageId??'') as string).trim();
  if([fileId,pageId].some(id=>id.length>256||/[\u0000-\u001f<>]/.test(id)))return undefined;
  if(!path&&!fileId&&!pageId)return undefined;
  const rawPage=r.pageNo??r.page;
  const page=typeof rawPage==='number'||(typeof rawPage==='string'&&/^\d+$/.test(rawPage))?Number(rawPage):NaN;
  return {name,path,page:Number.isSafeInteger(page)&&page>0?page:undefined,fileId:fileId||undefined,pageId:pageId||undefined};
}
function taskNoteLink(row:Record<string,any>):NativeTodo['link']{
  return noteLink(row.links)??noteLink(row.noteLinks)??noteLink(row.noteLink)??noteLink(row.link);
}
/** User-triggered local diagnostic. Field names and counts, never task values. */
export async function inspectTaskLinkSchema():Promise<string>{
  const token:string=await DashboardNative.secureLoadTodoToken();
  if(!token)throw Error('Reconnect Supernote Cloud in Settings.');
  const data=await cloudCall('/file/schedule/task/all',{maxResults:1000},token);
  if(!Array.isArray(data.scheduleTask))throw Error('Invalid task response.');
  const rows=data.scheduleTask.filter((r:any)=>r&&r.taskId&&String(r.isDeleted).toUpperCase()!=='Y'&&r.status!=='completed');
  const keys=new Set<string>(),shapes=new Map<string,number>();
  for(const row of rows){
    Object.keys(row).forEach(k=>keys.add(k));
    for(const field of ['links','noteLinks','noteLink','link']){
      if(row[field]==null)continue;
      let value=row[field];
      let form=Array.isArray(value)?'array':typeof value;
      if(typeof value==='string'){try{value=JSON.parse(value);form+=' (JSON)';}catch{}}
      const entries=Array.isArray(value)?value:[value];
      const fields=[...new Set(entries.flatMap((v:any)=>v&&typeof v==='object'?Object.keys(v):[]))].sort();
      const signature=field+' '+form+' ['+fields.join(', ')+']';
      shapes.set(signature,(shapes.get(signature)??0)+1);
    }
  }
  return ['Open tasks: '+rows.length,'Recognized notebook links: '+rows.filter((r:any)=>taskNoteLink(r)).length,'Task field names: '+[...keys].sort().join(', '),'Link shapes: '+([...shapes].map(([k,n])=>k+': '+n).join('\n')||'No explicit link fields returned')].join('\n');
}
export async function updateNativeTodo(id:string, change:{complete?:true;title?:string;due?:string|null;listId?:string|null;delete?:true}):Promise<void>{
  const token:string=await DashboardNative.secureLoadTodoToken();
  if(!token)throw new Error('Reconnect Supernote Cloud in Settings.');
  const read=()=>cloudCall('/file/schedule/task/all',{maxResults:1000},token);
  const before=await read();
  if(!Array.isArray(before.scheduleTask)||before.nextPageToken)throw new Error('Incomplete task response. Refresh before editing.');
  const row=before.scheduleTask.find((r:any)=>String(r?.taskId)===id&&String(r.isDeleted).toUpperCase()!=='Y');
  if(!row||row.status==='completed')throw new Error('Task is no longer open. Refresh the dashboard.');
  if(change.delete){
    if(Object.keys(change).length!==1)throw Error('Delete must be a separate operation.');
    if(await DashboardNative.secureLoadTodoToken()!==token)throw Error('Task account changed.');
    invalidateTaskMemory();
    await cloudCall('/file/schedule/task/'+encodeURIComponent(id),{},token,'DELETE');
    const after=await read();
    if(!Array.isArray(after.scheduleTask)||after.nextPageToken||after.scheduleTask.some((r:any)=>String(r?.taskId)===id&&String(r.isDeleted).toUpperCase()!=='Y')||await DashboardNative.secureLoadTodoToken()!==token)throw Error('Supernote did not confirm deletion. Refresh before retrying.');
    return;
  }
  const patch:Record<string,unknown>={};
  if(change.listId!==undefined){
    if(change.listId!==null&&!(await readNativeTaskLists()).some(l=>l.id===change.listId))throw Error('Destination list no longer exists.');
    patch.taskListId=change.listId;
  }
  if(change.title!==undefined){
    if(!change.title.trim())throw new Error('Task name is required.');
    patch.title=change.title.trim();
  }
  if(change.due!==undefined){
    if(change.due===null)patch.dueTime=0;
    else {
      if(!/^\d{4}-\d{2}-\d{2}$/.test(change.due))throw new Error('Use YYYY-MM-DD.');
      const ms=Date.parse(change.due+'T00:00:00');
      if(!Number.isFinite(ms)||localDate(ms)!==change.due)throw new Error('Invalid due date.');
      patch.dueTime=ms;
    }
  }
  if(change.complete){patch.status='completed';patch.completedTime=Date.now();}
  if(!Object.keys(patch).length)return;
  // Preserve the server's entire row including link, recurrence and reminder metadata.
  // PUT only: POST creates a duplicate even if taskId is supplied.
  if(await DashboardNative.secureLoadTodoToken()!==token)throw Error('Task account changed.');
  invalidateTaskMemory();
  await cloudCall('/file/schedule/task',{...row,...patch,lastModified:Date.now()},token,'PUT');
  const after=await read();
  const confirmed=Array.isArray(after.scheduleTask)&&after.scheduleTask.find((r:any)=>String(r?.taskId)===id&&String(r.isDeleted).toUpperCase()!=='Y');
  if(!confirmed||after.nextPageToken||await DashboardNative.secureLoadTodoToken()!==token||(change.listId!==undefined&&((confirmed.taskListId??null)!==change.listId||confirmed.title!==row.title||localDate(confirmed.dueTime)!==localDate(row.dueTime)||JSON.stringify(taskNoteLink(confirmed))!==JSON.stringify(taskNoteLink(row))))|| (change.complete&&confirmed.status!=='completed')||
    (change.title!==undefined&&String(confirmed.title)!==change.title.trim())||
    (change.due!==undefined&&localDate(confirmed.dueTime)!==change.due))
    throw new Error('Supernote did not confirm the update. Refresh before retrying.');
}

/** Linked native-task transport, called only by the opted-in coordinator.
 * The durable transaction journal owns duplicate prevention. A null listId
 * means native Inbox; a disabled symbol never produces a draft. */
export interface SymbolTaskDraft {title:string;due:string;listId:string|null;fileId:string;pageId:string;path:string;page:number}
const linkedTaskAccounts=new WeakMap<SymbolTaskDraft,string>();
export async function readNativeTaskLists():Promise<{id:string;name:string}[]>{
 const token:string=await DashboardNative.secureLoadTodoToken();
 if(!token)throw Error('Reconnect Supernote Cloud in Settings.');
 const lists=new Map<string,{id:string;name:string}>(),seen=new Set<string>();
 let pageToken:string|undefined;
 for(let page=0;page<20;page++){
  const response=await cloudCall('/file/schedule/group/all',{maxResults:1000,...(pageToken?{pageToken}:{})},token);
  if(await DashboardNative.secureLoadTodoToken()!==token)throw Error('Task account changed. Reopen task destinations.');
  if(!Array.isArray(response.scheduleTaskGroup))throw Error('Task list response incomplete.');
  for(const row of response.scheduleTaskGroup){if(row?.taskListId&&String(row.isDeleted).toUpperCase()!=='Y'){const id=String(row.taskListId);lists.set(id,{id,name:String(row.title??'').trim()||'Untitled list'});}}
  const next=response.pageToken??response.nextPageToken;
  if(next==null||next==='')return [...lists.values()];
  if(typeof next!=='string'||seen.has(next))throw Error('Task list response incomplete.');
  seen.add(next);pageToken=next;
 }
 throw Error('Task list response incomplete.');
}
export async function createLinkedSymbolTask(draft:SymbolTaskDraft,cancel:()=>boolean=()=>false,guard:()=>Promise<void>=async()=>{},beforeDispatch?:(finalCheck:()=>Promise<void>)=>Promise<void>):Promise<string>{
 const {payload}=require('./symbols/task-payload');
 const body=payload(draft);
 const token:string=await DashboardNative.secureLoadTodoToken();
 if(!token)throw Error('Reconnect Supernote Cloud in Settings.');
 if(draft.listId!==null&&!(await readNativeTaskLists()).some(list=>list.id===draft.listId))throw Error('Destination task list unavailable.');
 await permission();
 await guard();
 if(await DashboardNative.secureLoadTodoToken()!==token||cancel())throw Error('Task context changed.');
 if(!beforeDispatch)throw Error('Task dispatch journal required.');
 await beforeDispatch(async()=>{
  if(await DashboardNative.secureLoadTodoToken()!==token||cancel())throw Error('Task context changed.');
 });
 linkedTaskAccounts.set(draft,token);
 invalidateTaskMemory();
 const response=await cloudRequest('/file/schedule/task',body,token,'POST');
 if(!createdTaskId(response.taskId))throw Error('Task creation returned no ID; do not retry.');
 return createdTaskId(response.taskId);
}
export async function verifyLinkedSymbolTask(id:string,draft:SymbolTaskDraft):Promise<boolean>{
 const {verified}=require('./symbols/task-payload');
 const token:string=await DashboardNative.secureLoadTodoToken();
 if(!token)throw Error('Reconnect Supernote Cloud in Settings.');
 const expected=linkedTaskAccounts.get(draft);
 if(expected&&expected!==token)return false;
 return verifyCreatedTask(token,id,row=>verified(row,draft,taskNoteLink,localDate));
}

async function verifyCreatedTask(token:string,id:string,accept:(row:any)=>boolean):Promise<boolean>{
 let nextPageTokens:string|undefined;
 const seen=new Set<string>();
 for(let page=0;page<20;page++){
  const response=await cloudCall('/file/schedule/task/all',{maxResults:1000,...(nextPageTokens?{nextPageTokens}:{})},token);
  if(await DashboardNative.secureLoadTodoToken()!==token||!Array.isArray(response.scheduleTask))return false;
  const matches=response.scheduleTask.filter((row:any)=>String(row?.taskId)===id);
  if(matches.length)return matches.length===1&&accept(matches[0]);
  const next=response.nextPageToken;
  if(next==null||next==='')return false;
  if(typeof next!=='string'||seen.has(next))return false;
  seen.add(next);nextPageTokens=next;
 }
 return false;
}

/** Create an ordinary native task without a notebook link. A durable
 * reservation prevents a second POST after an uncertain result, even across
 * screen close, plugin restart, or a repeated click. No title or account
 * credential is stored in the journal. */
function createdTaskId(value:unknown):string {
 if(typeof value==='string')return value.trim();
 return typeof value==='number'&&Number.isSafeInteger(value)&&value>0?String(value):'';
}
let manualTaskBusy=false;
const uncertainManual='Task creation could not be confirmed. Check native To-do; this attempt will not be submitted again.';
export async function createNativeTodo(draft:{title:string;due:string|null;listId:string|null},verifyOnly=false):Promise<string>{
 const title=draft.title.trim();
 if(!title||title.length>500||(draft.listId!==null&&!draft.listId))throw Error('Enter a task name.');
 const dueTime=draft.due===null?0:Date.parse(draft.due+'T00:00:00');
 if(draft.due!==null&&(!/^\d{4}-\d{2}-\d{2}$/.test(draft.due)||!Number.isFinite(dueTime)||localDate(dueTime)!==draft.due))throw Error('Invalid due date.');
 if(manualTaskBusy)throw Error('A task operation is already in progress.');
 manualTaskBusy=true;
 try{
  const token:string=await DashboardNative.secureLoadTodoToken();
  if(!token)throw Error('Reconnect Supernote Cloud in Settings.');
  const digest=await hash('SHA-256',JSON.stringify([title,draft.due,draft.listId]));
  if(typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))throw Error('Could not verify task identity. No task sent.');
  const key=JSON.stringify(['manual-v1',digest]);
  const currentToken=async()=>await DashboardNative.secureLoadTodoToken()===token;
  const verify=async(id:string)=>{
   if(!await currentToken())return false;
   return verifyCreatedTask(token,id,row=>
    String(row.isDeleted).toUpperCase()!=='Y'&&row.status==='needsAction'&&row.title===title&&
    (row.taskListId===''?null:row.taskListId??null)===draft.listId&&localDate(row.dueTime)===draft.due&&!taskNoteLink(row));
  };
  const finish=async(id:string)=>{
   // Native confirmation is authoritative even if cleanup of the local
   // reservation fails; leaving it in place is safer than prompting a retry.
   await taskJournal.clearConfirmedManual(key,id).catch(()=>{});
   invalidateTaskMemory();
   return id;
  };
  let previous:any;
  try{previous=await taskJournal.get(key);}catch{throw Error('Could not verify task journal. No task sent.');}
  if(previous){
   if(previous.id){try{if(await verify(previous.id))return await finish(previous.id);}catch{}}
   throw Error(uncertainManual);
  }
  if(verifyOnly)throw Error('No unresolved task attempt was found. Reopen New task before submitting.');
  if(draft.listId!==null&&!(await readNativeTaskLists()).some(l=>l.id===draft.listId))throw Error('Task list changed. Reopen New task.');
  if(!await currentToken())throw Error('Task account changed. Reopen New task.');
  await permission();
  try{await taskJournal.put(key,{status:'pending'});}catch{throw Error('Could not verify task journal. No task sent.');}
  try{if(!await currentToken())throw Error('Task account changed. No task sent.');}
  catch(error){await taskJournal.discardUnsent(key);throw error;}
  invalidateTaskMemory();
  let stage='Cloud submission failed or returned no usable response.';
  try{
   const response=await cloudRequest('/file/schedule/task',{title,detail:null,dueTime,status:'needsAction',taskListId:draft.listId,links:null},token,'POST');
   const id=createdTaskId(response.taskId);
   stage='Cloud response did not contain a task ID.';
   if(!id)throw Error('Missing task ID');
   stage='Task ID received but local confirmation could not be saved.';
   await taskJournal.put(key,{status:'pending',id});
   stage='Task ID received but the saved task did not verify.';
   for(let attempt=0;attempt<3;attempt++){
    try{if(await verify(id))return await finish(id);}catch{}
    if(attempt<2)await new Promise<void>(resolve=>setTimeout(resolve,400));
   }
   throw Error('Task not verified');
  }catch(error){
   if(error instanceof Error&&error.message.startsWith('Supernote session expired.'))stage='Session expired. Reconnect in Settings.';
   throw Error(stage+' '+uncertainManual);
  }
 }finally{manualTaskBusy=false;}
}
