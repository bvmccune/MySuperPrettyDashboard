import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginCommAPI,PluginNoteAPI} from 'sn-plugin-lib';
import {discoverSymbolNotes,KeywordHit,flushCurrentNote} from '../scanner';
import {readSymbolPageRevs} from '../notepage';
const {readPage}=require('./page-reader');
const {detect}=require('./historical-index');
const {refreshPages}=require('./page-cache');
const {decode,refresh}=require('./index-cache');
const {safe}=require('./keyword-prototype');
const runtime=require('./runtime');
const {DashboardNative}=NativeModules;
const ROOTS=['/storage/emulated/0/Note','/storage/emulated/0/Document'];
let running=false;
const signatureOf=(library:any[])=>JSON.stringify(['recognizer-v3',library.map(s=>[s.id,s.keyword,s.example??null])]);
export async function historicalSearch(cancel:()=>boolean,progress:(done:number,total:number)=>void,scope?:string):Promise<{hits:KeywordHit[],failed:number,complete:boolean}>{
 if(running)throw Error('Scan already running');
 running=true;
 try{
 const library=await runtime.list(),signature=signatureOf(library);
 await flushCurrentNote(ROOTS);
 const discovery=await discoverSymbolNotes();
 const files=discovery.files.filter(f=>safe(f.path)&&(!scope||f.path===scope||f.path.startsWith(scope+'/')));
 const raw=await DashboardNative.loadSymbolIndex().catch(()=>null);
 const previous=decode(raw,signature);
 const result=await refresh({files,signature,previous,cancel,progress,stamp:(path:string)=>DashboardNative.symbolFileStamp(path),read:async(f:any,old:any[])=>{
  const revs=await readSymbolPageRevs(f.path);if(!revs)throw Error('Unreadable notebook');
  const found=await refreshPages({revs,previous:old,cancel,read:async(p:{page:number})=>{
   const strokes=await readPage({PluginFileAPI,PluginCommAPI},f.path,p.page);
   return [...new Set(detect(strokes,library).map((hit:any)=>hit.id))];
  }});
  return found.rows;
 }});
 const hits:KeywordHit[]=result.hits.flatMap((p:any)=>p.ids.map((id:string)=>({keyword:library.find((s:any)=>s.id===id)?.keyword,file:p.path,page:p.page+1,mtime:p.mtime}))).filter((h:KeywordHit)=>!!h.keyword);
 let persisted=true;
 if(result.complete&&!cancel()&&!discovery.truncated)try{const state=JSON.parse(result.state);if(scope){const untouched=Object.fromEntries(Object.entries(previous).filter(([p])=>p!==scope&&!p.startsWith(scope+'/')));state.files={...untouched,...state.files};}if(signatureOf(await runtime.list())!==signature||await DashboardNative.saveSymbolIndex(JSON.stringify(state))!==true)persisted=false;}catch{persisted=false;}
 return {hits,failed:result.failed,complete:!discovery.truncated&&!cancel()&&result.complete&&persisted};
 }finally{running=false;}
}
/** Read existing index only. Never scan handwriting from the search screen. */
export async function cachedSymbolHits():Promise<KeywordHit[]>{
 const library=await runtime.list();
 const signature=signatureOf(library);
 const raw=await DashboardNative.loadSymbolIndex().catch(()=>null);
 const files=decode(raw,signature);
 const byId=new Map<string,string>(library.filter((s:any)=>s.searchable!==false).map((s:any)=>[s.id,s.keyword]));
 const hits:KeywordHit[]=[];
 for(const [file,entry] of Object.entries(files) as [string,any][]){
  if(!safe(file)||!Array.isArray(entry?.rows))continue;
  const stamp=await DashboardNative.symbolFileStamp(file).catch(()=>null);
  if(!stamp||stamp!==entry.stamp)continue;
  for(const row of entry.rows){if(!Number.isInteger(row.page)||row.page<0||!Array.isArray(row.ids))continue;for(const id of row.ids){const keyword=byId.get(id);if(keyword)hits.push({keyword,file,page:row.page+1,mtime:Number(String(stamp).split(':')[0])||0});}}
 }
 return hits;
}

/** Refresh only the active notebook on idle, sharing the same write lock with historical scans.
 * No task creation, keyword writes or ink writes. Existing cached pages are preserved on failure. */
export async function refreshActiveSymbolFile(loc:{path:string;page:number},cancel:()=>boolean):Promise<void>{
 if(running||cancel()||!safe(loc.path))return;
 running=true;
 try{
  const {unwrap}=require('./keyword-prototype');
  const library=await runtime.list(),signature=signatureOf(library);
  if(!library.some((s:any)=>s.searchable!==false)||cancel())return;
  const path=unwrap(await PluginCommAPI.getCurrentFilePath()),page=unwrap(await PluginCommAPI.getCurrentPageNum());
  if(path!==loc.path||page!==loc.page||cancel())return;
  const previous=decode(await DashboardNative.loadSymbolIndex().catch(()=>null),signature);
  // Saving on every pen-up is expensive; this routine runs only after a quiet period.
  if(unwrap(await PluginNoteAPI.saveCurrentNote())!==true)return;
  if(cancel()||unwrap(await PluginCommAPI.getCurrentFilePath())!==path||unwrap(await PluginCommAPI.getCurrentPageNum())!==page)return;
  const stamp=await DashboardNative.symbolFileStamp(path);if(!stamp||cancel())return;
  if(previous[path]?.stamp===stamp&&(!previous[path]?.partial||previous[path].rows.some((row:any)=>row.page===page)))return;
  const revs=await readSymbolPageRevs(path);if(!revs||cancel())return;
  // For a notebook not yet indexed, scan the touched page only; maintenance can fill the rest.
  const old=Array.isArray(previous[path]?.rows)?previous[path].rows:[];
  const wanted=revs.filter(p=>p.page===page||old.some((row:any)=>row.rev===p.rev));
  const found=await refreshPages({revs:wanted,previous:old,cancel,read:async(p:{page:number})=>[...new Set(detect(await readPage({PluginFileAPI,PluginCommAPI},path,p.page),library).map((hit:any)=>hit.id))]});
  if(cancel()||await DashboardNative.symbolFileStamp(path)!==stamp||signatureOf(await runtime.list())!==signature)return;
  previous[path]={stamp,rows:found.rows,partial:wanted.length!==revs.length};
  const persisted=await DashboardNative.saveSymbolIndex(JSON.stringify({version:1,signature,files:previous}));if(persisted!==true)throw Error('Symbol index save failed');
 }finally{running=false;}
}
