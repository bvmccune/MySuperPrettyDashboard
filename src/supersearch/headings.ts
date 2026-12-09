import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginCommAPI} from 'sn-plugin-lib';
import {Index,ListHit,stem} from './engine';
import {recognize} from '../starText';
const {unwrap,safe}=require('../symbols/keyword-prototype');
const N=NativeModules.SuperSearchNative;
type Entry={stamp:string;rows:ListHit[];failed:number};
type Cache={v:1;files:Record<string,Entry>};
const empty=():Cache=>({v:1,files:{}});
async function readCache():Promise<Cache>{
 try{const raw=await N.readText((await N.dataDir())+'/headings-index.json');const c=JSON.parse(raw);if(c?.v===1&&c.files&&typeof c.files==='object'&&!Array.isArray(c.files))return c;}catch{}
 return empty();
}
async function release(elements:any[]){for(const e of elements)try{if(e?.uuid)await PluginCommAPI.recycleElement(e.uuid);else if(typeof e?.recycle==='function')await e.recycle();}catch{}}
export function titleElements(title:any,elements:any[]):any[]|null{
 if(!Array.isArray(title?.controlTrailNums)||!title.controlTrailNums.length||title.controlTrailNums.length>300||new Set(title.controlTrailNums).size!==title.controlTrailNums.length)return null;
 const selected:any[]=[];
 for(const id of title.controlTrailNums){
  if(!Number.isInteger(id)||id<0)return null;
  const found=elements.filter(e=>e.numInPage===id&&e.layerNum===0&&(e.type===0||e.type===500||e.type===501||e.type===502));
  if(found.length!==1||found[0].stroke?.penType===11)return null;
  selected.push(found[0]);
 }
 return selected;
}
async function readFile(path:string,pages:number[],cancel:()=>boolean){
 const rows:ListHit[]=[];let failed=0;
 for(let i=0;i<pages.length;i+=96){
  if(cancel())throw Error('Cancelled');
  const titles=unwrap(await PluginFileAPI.getTitles(path,pages.slice(i,i+96)));
  if(!Array.isArray(titles))throw Error('Title metadata unavailable');
  const grouped=new Map<number,any[]>();
  for(const t of titles){
   if(!t||!Number.isInteger(t.page)||!pages.includes(t.page)){failed++;continue;}
   if(t.style===0)continue;
   const group=grouped.get(t.page)??[];group.push(t);grouped.set(t.page,group);
  }
  for(const [page,group] of grouped){
   if(cancel())throw Error('Cancelled');
   let els:any[]=[];
   try{
    const data=unwrap(await PluginFileAPI.getElements(page,path));
    if(!Array.isArray(data))throw Error('Title page unavailable');els=data;
    const size=unwrap(await PluginFileAPI.getPageSize(path,page));
    if(!size?.width||!size?.height)throw Error('Page geometry unavailable');
    for(const t of group){
     if(cancel())throw Error('Cancelled');
     const selected=titleElements(t,els);
     if(!selected){failed++;continue;}
     const typed=selected.filter(e=>e.type!==0).map(e=>String(e.textBox?.textContentFull??'').trim()).filter(Boolean);
     const ink=selected.filter(e=>e.type===0);
     const handwriting=ink.length?await recognize(ink,size):'';
     const text=[...typed,handwriting].filter(Boolean).join(' ').trim();
     if(!text||ink.length&&!handwriting){failed++;continue;}
     rows.push({path,name:stem(path),p:page+1,t:text});
    }
   }catch{if(cancel())throw Error('Cancelled');failed+=group.length;}
   finally{await release(els);}
  }
 }
 return {rows,failed};
}
let queue:Promise<unknown>=Promise.resolve();
/** Explicit heading search only: recognize native title strokes, not whole notebook pages. */
export function refreshHeadings(index:Index,cancel:()=>boolean,progress:(done:number,total:number)=>void,fresh=false):Promise<{rows:ListHit[];failed:number}>{
 const run=queue.catch(()=>{}).then(async()=>{
  const prior=await readCache(),next=empty();let failed=0,done=0;const rows:ListHit[]=[];
  const files=Object.entries(index.notes).filter(([p])=>safe(p));
  for(const [path,note] of files){
   if(cancel())throw Error('Cancelled');
   const stamp=note.mtime+':'+note.size,old=prior.files[path];let entry:Entry;
   if(!fresh&&old?.stamp===stamp&&old.failed===0&&Array.isArray(old.rows))entry=old;
   else{
    try{const result=await readFile(path,note.pages.map(p=>p.p-1),cancel);entry={stamp,...result};}
    catch{if(cancel())throw Error('Cancelled');entry={stamp,rows:[],failed:1};}
   }
   next.files[path]=entry;rows.push(...entry.rows);failed+=entry.failed;done++;progress(done,files.length);
  }
  if(cancel())throw Error('Cancelled');
  const encoded=JSON.stringify(next);if(encoded.length<=2000000)await N.writeText((await N.dataDir())+'/headings-index.json',encoded);
  return {rows,failed};
 });
 queue=run;return run;
}
export async function cachedHeadings(index:Index):Promise<ListHit[]>{
 const cache=await readCache();
 return Object.entries(index.notes).flatMap(([path,rec])=>{const hit=cache.files[path];return hit?.stamp===rec.mtime+':'+rec.size&&Array.isArray(hit.rows)?hit.rows:[];});
}
