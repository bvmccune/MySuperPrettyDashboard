import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginManager} from 'sn-plugin-lib';
import {noteStableFileId,pageIdAt} from '../notepage';
import type {KeywordHit} from '../scanner';
const {nativeKeyword,sameKeyword}=require('./symbol-keywords');
const {safe}=require('./keyword-prototype');
import {registerOwned as register} from './owned-keywords';
const runtime=require('./runtime');
const {DashboardNative}=NativeModules;
export async function registerHistoricalHits(hits:KeywordHit[],cancel:()=>boolean,progress:(done:number,total:number)=>void){
 const permission=await PluginManager.hasPermission('plugin.permission.FILE:WRITE');
 if(permission!==1&&permission!==2)throw Error('File write permission required.');
 const library=await runtime.list();
 const byPage=new Map<string,{path:string;page:number;ids:{id:string}[]}>();
 for(const h of hits){if(!safe(h.file)||!Number.isInteger(h.page)||h.page<1)continue;const symbol=library.find((s:any)=>sameKeyword(s.keyword,h.keyword));if(!symbol?.registerKeyword)continue;
 const key=JSON.stringify([h.file,h.page]);const p=byPage.get(key)??{path:h.file,page:h.page-1,ids:[]};p.ids.push({id:symbol.id});byPage.set(key,p);}
 let added=0,failed=0,done=0;
 // Re-read each page immediately before writing; cached search is never write authority.
 const {readPage}=require('./page-reader'),{detect}=require('./historical-index');
 const {PluginCommAPI}=require('sn-plugin-lib');
 for(const p of byPage.values()){if(cancel())break;try{
 const stamp=await DashboardNative.symbolFileStamp(p.path),fileId=await noteStableFileId(p.path),pageId=await pageIdAt(p.path,p.page);if(!stamp||!fileId||!pageId)throw Error('Unreadable notebook');
 const currentLibrary=await runtime.list(),fresh=detect(await readPage({PluginFileAPI,PluginCommAPI},p.path,p.page),currentLibrary);
 if(await DashboardNative.symbolFileStamp(p.path)!==stamp)throw Error('Notebook changed');
 const wanted=fresh.filter((h:any)=>p.ids.some(x=>x.id===h.id));
 for(const h of wanted){const before=await DashboardNative.symbolFileStamp(p.path);const latest=detect(await readPage({PluginFileAPI,PluginCommAPI},p.path,p.page),currentLibrary);if(!latest.some((x:any)=>x.id===h.id))continue;const guard=async()=>{if(cancel()||!(await runtime.list()).some((s:any)=>s.id===h.id&&s.registerKeyword)||!before||await noteStableFileId(p.path)!==fileId||await pageIdAt(p.path,p.page)!==pageId||await DashboardNative.symbolFileStamp(p.path)!==before)throw Error('Notebook changed or cancelled');};const result=await register({path:p.path,page:p.page,hits:[h],resolveLabel:(id:string)=>nativeKeyword(currentLibrary.find((s:any)=>s.id===id&&s.registerKeyword)),read:(path:string,pages:number[])=>PluginFileAPI.getKeyWords(path,pages),insert:(path:string,page:number,k:string)=>PluginFileAPI.insertKeyWord(path,page,k),guard});added+=result.added.length;}
 }catch{failed++;}done++;progress(done,byPage.size);}
 return {added,failed,complete:done===byPage.size&&!failed};
}