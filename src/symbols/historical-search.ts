import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginCommAPI,PluginNoteAPI} from 'sn-plugin-lib';
import {discoverSymbolNotes,KeywordHit,flushCurrentNote} from '../scanner';
import {readSymbolPageRevs} from '../notepage';
const {readPage}=require('./page-reader');
const {detect}=require('./historical-index');
const {refreshPages}=require('./page-cache');
const {decode,refresh,mergeFiles}=require('./index-cache');
const {safe}=require('./keyword-prototype');
const runtime=require('./runtime');
const {DashboardNative}=NativeModules;
const ROOTS=['/storage/emulated/0/Note','/storage/emulated/0/Document'];
let running=false;
const signatureOf=(library:any[])=>JSON.stringify(['recognizer-v5-taught-geometry',library.map(s=>[s.id,s.keyword,s.example??null,s.digitalKind??null,s.digitalIcon??null])]);
export async function historicalSearch(cancel:()=>boolean,progress:(done:number,total:number)=>void,scope?:string):Promise<{hits:KeywordHit[],failed:number,complete:boolean}>{
 if(running)throw Error('Scan already running');
 running=true;
 try{
 const library=await runtime.list(),signature=signatureOf(library);
 if(cancel())return {hits:[],failed:0,complete:false};
 await flushCurrentNote(scope?[scope]:ROOTS);
 const discovery=await discoverSymbolNotes(scope,cancel);
 const files=discovery.files.filter(f=>safe(f.path)&&(!scope||f.path===scope||f.path.startsWith(scope+'/')));
 // A failed storage read is not evidence of an empty index. Never overwrite
 // an existing index after a transient read failure.
 const raw=await DashboardNative.loadSymbolIndex();
 const previous=decode(raw,signature);
 const result=await refresh({files,signature,previous,cancel,progress,stamp:(path:string)=>DashboardNative.symbolFileStamp(path),read:async(f:any,old:any[])=>{
  const revs=await readSymbolPageRevs(f.path);if(!revs)throw Error('Unreadable notebook');
  const found=await refreshPages({revs,previous:old,cancel,read:async(p:{page:number})=>{
   const strokes=await readPage({PluginFileAPI,PluginCommAPI},f.path,p.page,cancel);
   return [...new Set(detect(strokes,library).map((hit:any)=>hit.id))];
  }});
  return found.rows;
 }});
 const hits:KeywordHit[]=result.hits.flatMap((p:any)=>p.ids.map((id:string)=>({keyword:library.find((s:any)=>s.id===id)?.keyword,file:p.path,page:p.page+1,mtime:p.mtime}))).filter((h:KeywordHit)=>!!h.keyword);
 let persisted=true;
 if(!cancel())try{
  const state=JSON.parse(result.state);
  state.files=mergeFiles(previous,state.files,{scope,complete:result.complete&&!discovery.truncated});
  if(signatureOf(await runtime.list())!==signature||cancel())persisted=false;
  else {const encoded=JSON.stringify(state);if(await DashboardNative.saveSymbolIndex(encoded)!==true||await DashboardNative.loadSymbolIndex()!==encoded)persisted=false;}
 }catch{persisted=false;}
 return {hits,failed:result.failed,complete:!discovery.truncated&&!cancel()&&result.complete&&persisted};
 }finally{running=false;}
}
/** Read existing index only. Never scan handwriting from the search screen. */
export async function cachedSymbolHits():Promise<KeywordHit[]>{
 const library=await runtime.list();
 const signature=signatureOf(library);
 const raw=await DashboardNative.loadSymbolIndex();
 const files=decode(raw,signature);
 const byId=new Map<string,string>(library.filter((s:any)=>s.searchable!==false).map((s:any)=>[s.id,s.keyword]));
 const hits:KeywordHit[]=[];
 for(const [file,entry] of Object.entries(files) as [string,any][]){
  if(!safe(file)||!Array.isArray(entry?.rows))continue;
  const stamp=await DashboardNative.symbolFileStamp(file).catch(()=>null);
  if(!stamp)continue;
  // Saving metadata or adding a keyword changes the file stamp without
  // changing the ink. Reuse only a verified page identity and stroke digest.
  let rows=entry.rows;
  if(stamp!==entry.stamp){
   if(!rows.some((r:any)=>r.ids?.length))continue;
   const revs=await readSymbolPageRevs(file).catch(()=>null);
   if(!revs||await DashboardNative.symbolFileStamp(file).catch(()=>null)!==stamp)continue;
   const positions=new Map(revs.map(r=>[r.rev,r.page]));
   rows=rows.filter((r:any)=>positions.has(r.rev)).map((r:any)=>({...r,page:positions.get(r.rev)}));
  }
  for(const row of rows){if(!Number.isInteger(row.page)||row.page<0||!Array.isArray(row.ids))continue;for(const id of row.ids){const keyword=byId.get(id);if(keyword)hits.push({keyword,file,page:row.page+1,mtime:Number(String(stamp).split(':')[0])||0});}}
 }
 return hits;
}

/** Refresh only the active notebook on idle, sharing the same write lock with historical scans.
 * No task creation, keyword writes or ink writes. Existing cached pages are preserved on failure. */
export async function refreshActiveSymbolFile(loc:{path:string;page:number},cancel:()=>boolean):Promise<boolean>{
 const current=async()=>unwrap(await PluginCommAPI.getCurrentFilePath())===loc.path&&unwrap(await PluginCommAPI.getCurrentPageNum())===loc.page;
 const {unwrap}=require('./keyword-prototype');
 return refreshIndexedSymbolPage(loc,cancel,async()=>{
  if(!await current()||cancel())return false;
  if(unwrap(await PluginNoteAPI.saveCurrentNote())!==true)return false;
  return !cancel()&&await current();
 });
}
/** Re-index a verified changed page in a closed notebook, without reopening it
 * or scanning unrelated unindexed pages. Shared serialization prevents lost writes. */
export async function refreshConvertedSymbolPage(loc:{path:string;page:number},cancel:()=>boolean):Promise<boolean>{
 const {unwrap}=require('./keyword-prototype');
 return refreshIndexedSymbolPage(loc,cancel,async()=>!cancel()&&unwrap(await PluginCommAPI.getCurrentFilePath())!==loc.path);
}
async function refreshIndexedSymbolPage(loc:{path:string;page:number},cancel:()=>boolean,prepare:()=>Promise<boolean>):Promise<boolean>{
 if(running||cancel()||!safe(loc.path))return false;
 running=true;
 try{
  const library=await runtime.list(),signature=signatureOf(library);
  if(!library.some((s:any)=>s.searchable!==false))return true;
  if(cancel()||!await prepare())return false;
  const path=loc.path,page=loc.page;
  const previous=decode(await DashboardNative.loadSymbolIndex(),signature);
  const stamp=await DashboardNative.symbolFileStamp(path);if(!stamp||cancel())return false;
  if(previous[path]?.stamp===stamp&&(!previous[path]?.partial||previous[path].rows.some((row:any)=>row.page===page)))return true;
  const revs=await readSymbolPageRevs(path);if(!revs||cancel())return false;
  const old=Array.isArray(previous[path]?.rows)?previous[path].rows:[];
  const wanted=revs.filter(p=>p.page===page||old.some((row:any)=>row.rev===p.rev));
  if(!wanted.some(p=>p.page===page))return false;
  const found=await refreshPages({revs:wanted,previous:old,cancel,read:async(p:{page:number})=>[...new Set(detect(await readPage({PluginFileAPI,PluginCommAPI},path,p.page,cancel),library).map((hit:any)=>hit.id))]});
  if(cancel()||await DashboardNative.symbolFileStamp(path)!==stamp||signatureOf(await runtime.list())!==signature)return false;
  previous[path]={stamp,rows:found.rows,partial:wanted.length!==revs.length};
  const encoded=JSON.stringify({version:1,signature,files:previous});
  if(await DashboardNative.saveSymbolIndex(encoded)!==true||await DashboardNative.loadSymbolIndex()!==encoded)throw Error('Symbol index save failed');
  return true;
 }finally{running=false;}
}
