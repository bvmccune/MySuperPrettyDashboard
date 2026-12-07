import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginCommAPI} from 'sn-plugin-lib';
import {discoverSymbolNotes,KeywordHit,flushCurrentNote} from '../scanner';
import {readPageRevs} from '../notepage';
const {readPage}=require('./page-reader');
const {indexPages}=require('./historical-index');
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
 const library=await runtime.list(),signature=JSON.stringify(['recognizer-v1',library.map((s:any)=>[s.id,s.keyword,s.example??null])]);
 await flushCurrentNote(ROOTS);
 const discovery=await discoverSymbolNotes();
 const files=discovery.files.filter(f=>safe(f.path));
 const raw=await DashboardNative.loadSymbolIndex().catch(()=>null);
 const previous=decode(raw,signature);
 const result=await refresh({files,signature,previous,cancel,progress,stamp:(path:string)=>DashboardNative.symbolFileStamp(path),read:async(f:any)=>{
  const revs=await readPageRevs(f.path);if(!revs||revs.some(p=>p.rev==='0'))throw Error('Unreadable notebook');
  const pages=revs.map(p=>({path:f.path,page:p.page}));
  const found=await indexPages({pages,library,cancel,read:(p:any)=>readPage({PluginFileAPI,PluginCommAPI},p.path,p.page)});
  if(!found.complete)throw Error('Incomplete notebook scan');
  return found.results.map((p:any)=>({page:p.page,ids:p.ids}));
 }});
 const hits:KeywordHit[]=result.hits.flatMap((p:any)=>p.ids.map((id:string)=>({keyword:library.find((s:any)=>s.id===id)?.keyword,file:p.path,page:p.page+1,mtime:p.mtime}))).filter((h:KeywordHit)=>!!h.keyword);
 let persisted=true;
 if(!cancel()&&!discovery.truncated)try{await DashboardNative.saveSymbolIndex(result.state);}catch{persisted=false;}
 return {hits,failed:result.failed,complete:!discovery.truncated&&!cancel()&&result.complete&&persisted};
 }finally{running=false;}
}