import {PluginFileAPI,PluginCommAPI} from 'sn-plugin-lib';
import {discoverSymbolNotes,KeywordHit} from '../scanner';
import {readPageRevs} from '../notepage';
const {readPage}=require('./page-reader');
const {indexPages}=require('./historical-index');
const runtime=require('./runtime');
export async function historicalSearch(cancel:()=>boolean,progress:(done:number,total:number)=>void):Promise<{hits:KeywordHit[],failed:number,complete:boolean}>{
 const library=await runtime.list(),discovery=await discoverSymbolNotes(),pages:{path:string,page:number,mtime:number}[]=[];let failed=0;
 for(const f of discovery.files){if(cancel())return {hits:[],failed,complete:false};const revs=await readPageRevs(f.path).catch(()=>null);if(!revs){failed++;continue;}for(const p of revs)pages.push({path:f.path,page:p.page,mtime:f.mtime});}
 const result=await indexPages({pages,library,cancel,progress,read:(p:any)=>readPage({PluginFileAPI,PluginCommAPI},p.path,p.page)});
 const hits:KeywordHit[]=result.results.flatMap((p:any)=>p.ids.map((id:string)=>({keyword:library.find((s:any)=>s.id===id)?.keyword,file:p.path,page:p.page+1,mtime:p.mtime}))).filter((h:KeywordHit)=>!!h.keyword);
 return {hits,failed:failed+result.failed.length,complete:!discovery.truncated&&!failed&&result.complete};
}