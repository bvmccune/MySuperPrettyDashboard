import {convertSymbolPage} from './digital-convert';
import {refreshConvertedSymbolPage} from './historical-search';
import type {KeywordHit} from '../scanner';
const runtime=require('./runtime');
/** Only a deliberate maintenance action may convert historical symbols. Never routes tasks. */
export async function convertHistoricalSymbols(hits:KeywordHit[],cancel:()=>boolean,progress:(done:number,total:number)=>void){
 const library=await runtime.list();
 const enabled=new Set<string>(library.filter((s:any)=>s.convert===true).map((s:any)=>s.keyword));
 const pages=[...new Map(hits.filter(h=>enabled.has(h.keyword)).map(h=>[JSON.stringify([h.file,h.page]),{path:h.file,page:h.page-1}])).values()];
 let converted=0,skipped=0,done=0,recovery=false,indexFailures=0;
 for(const page of pages){if(cancel())break;const current=await runtime.list();const allowed=current.filter((s:any)=>s.convert===true&&enabled.has(s.keyword));if(!allowed.length)break;
  const result=await convertSymbolPage(page,allowed,cancel);
  if(result.status==='recovery'){recovery=true;break;}
  if(result.status==='converted'){converted+=result.count;try{if(!await refreshConvertedSymbolPage(page,cancel))indexFailures++;}catch{indexFailures++;}}else skipped++;
  done++;progress(done,pages.length);
 }
 return {converted,skipped,done,total:pages.length,recovery,indexFailures,complete:done===pages.length&&!recovery&&!cancel()&&!indexFailures};
}
