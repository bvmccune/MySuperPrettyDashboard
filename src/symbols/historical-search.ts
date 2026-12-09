import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginCommAPI} from 'sn-plugin-lib';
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
export async function historicalSearch(cancel:()=>boolean,progress:(done:number,total:number)=>void):Promise<{hits:KeywordHit[],failed:number,complete:boolean}>{
 if(running)throw Error('Scan already running');
 running=true;
 try{
 const library=await runtime.list(),signature=JSON.stringify(['recognizer-v3',library.map((s:any)=>[s.id,s.keyword,s.example??null])]);
 await flushCurrentNote(ROOTS);
 const discovery=await discoverSymbolNotes();
 const files=discovery.files.filter(f=>safe(f.path));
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
 if(result.complete&&!cancel()&&!discovery.truncated)try{await DashboardNative.saveSymbolIndex(result.state);}catch{persisted=false;}
 return {hits,failed:result.failed,complete:!discovery.truncated&&!cancel()&&result.complete&&persisted};
 }finally{running=false;}
}
/** Read existing index only. Never scan handwriting from the search screen. */
export async function cachedSymbolHits():Promise<KeywordHit[]>{
 const library=await runtime.list();
 const signature=JSON.stringify(['recognizer-v3',library.map((s:any)=>[s.id,s.keyword,s.example??null])]);
 const raw=await DashboardNative.loadSymbolIndex().catch(()=>null);
 const files=decode(raw,signature);
 const byId=new Map<string,string>(library.filter((s:any)=>s.searchable!==false).map((s:any)=>[s.id,s.keyword]));
 const hits:KeywordHit[]=[];
 for(const [file,entry] of Object.entries(files) as [string,any][]){
  if(!safe(file)||!Array.isArray(entry?.rows))continue;
  const stamp=await DashboardNative.symbolFileStamp(file).catch(()=>null);
  if(!stamp||stamp!==entry.stamp)continue;
  for(const row of entry.rows){if(!Number.isInteger(row.page)||row.page<0||!Array.isArray(row.ids))continue;for(const id of row.ids){const keyword=byId.get(id);if(keyword)hits.push({keyword,file,page:row.page+1,mtime:0});}}
 }
 return hits;
}
