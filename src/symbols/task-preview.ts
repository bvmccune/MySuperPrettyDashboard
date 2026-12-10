import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginCommAPI,PluginNoteAPI} from 'sn-plugin-lib';
import {recognize} from '../starText';
import {noteStableFileId,pageIdAt} from '../notepage';
import {createLinkedSymbolTask,verifyLinkedSymbolTask,SymbolTaskDraft} from '../prettyCloud';
const {safe,unwrap}=require('./keyword-prototype');
const {detect}=require('./historical-index');
const {samePath}=require('./conversion-guard');
const {selectHighlighted,box}=require('./highlight-region');
const {selectRegion,regionSignature,highlightedTextSignature,createTransaction}=require('./task-transaction');
const {createJournal}=require('./task-journal');
const runtime=require('./runtime');
const {DashboardNative}=NativeModules;
const journal=createJournal({read:()=>DashboardNative.loadSymbolTaskJournal(),write:(v:string)=>DashboardNative.saveSymbolTaskJournal(v)});
const transaction=createTransaction({journal,create:createLinkedSymbolTask,verify:verifyLinkedSymbolTask,deferJournal:true,verifyAttempts:3,wait:()=>new Promise<void>(resolve=>setTimeout(resolve,400))});
export type TaskPreview=SymbolTaskDraft&{explicitEnclosure?:true;explicitHighlight?:true;regionId:string;symbolId:string;stamp:string};
async function current(){const path=unwrap(await PluginCommAPI.getCurrentFilePath()),page=unwrap(await PluginCommAPI.getCurrentPageNum());if(!safe(path)||!Number.isInteger(page)||page<0)throw Error('Open a supported notebook page first.');return {path:stringPath(path),page:page as number};}
function stringPath(p:unknown):string{return String(p);}
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
export async function previewCurrentTask(routes:Record<string,string>,hint?:{path:string;page:number;points?:{x:number;y:number}[];kind?:string;symbolId?:string;markers?:any[];symbols?:any[]},cancel:()=>boolean=()=>false):Promise<TaskPreview>{
 const {path,page}=await current();
 if(cancel()||(hint&&(hint.path!==path||hint.page!==page)))throw Error('Gesture context changed.');
 if(unwrap(await PluginNoteAPI.saveCurrentNote())!==true)throw Error('Notebook save refused.');
 const stamp=await DashboardNative.symbolFileStamp(path);
 if(!stamp)throw Error('Notebook is unreadable.');
 const fileId=await noteStableFileId(path),pageId=await pageIdAt(path,page);
 if(!fileId||!pageId)throw Error('Notebook identity unavailable.');
 const size=unwrap(await PluginFileAPI.getPageSize(path,page));
 if(size?.width!==1920||size?.height!==2560)throw Error('Unsupported page geometry.');
 const els=unwrap(await PluginFileAPI.getElements(page,path));
 if(!Array.isArray(els))throw Error('Cannot read page.');
 try{
 const strokes:{points:{x:number;y:number}[],element:any;marker:boolean;num:number;raw:{x:number;y:number}[]}[]=[];
 for(const e of els){if(cancel())throw Error('Gesture context changed.');if(e.type!==0)continue;if(e.layerNum!==0)throw Error('Unsupported ink layer.');
 const a=e.stroke?.points;if(!a)throw Error('Invalid ink.');const n=unwrap(await a.size());
 if(!Number.isInteger(n)||n<1||n>20000)throw Error('Unsupported stroke.');
 const raw:{x:number;y:number}[]=[];for(let offset=0;offset<n;offset+=500){if(cancel())throw Error('Gesture context changed.');const count=Math.min(500,n-offset),part=unwrap(await a.getRange(offset,count));if(!Array.isArray(part)||part.length!==count)throw Error('Invalid coordinates.');raw.push(...part);}
 if(raw.length!==n||raw.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1920||p.y<0||p.y>2560))throw Error('Invalid coordinates.');
 strokes.push({element:e,marker:e.stroke.penType===11,num:e.numInPage,raw,points:raw.map(p=>({x:p.x,y:p.y}))});}
 if(hint?.kind==='highlight'){
  const id=hint.symbolId!,listId=routes[id];if(!listId||!hint.markers?.length||!hint.symbols?.length)throw Error('No routed highlight selection.');
  // SDK 0.2.3: pen-up event geometry is EMR, saved elements are already page pixels.
  const find=(m:any,marker:boolean)=>{const matches=strokes.map((s,i)=>s.marker===marker&&s.num===m.num&&samePath(s.points,m.points,3)?i:-1).filter(i=>i>=0);return matches.length===1?matches[0]:-1;};
  const markerIndices=hint.markers.map(m=>find(m,true));
  const symbolIndices=hint.symbols.map(m=>find(m,false));
  if([...markerIndices,...symbolIndices].some(i=>i<0)||new Set([...markerIndices,...symbolIndices]).size!==markerIndices.length+symbolIndices.length)throw Error('Highlight or symbol changed.');
  const markers=markerIndices.map((index:number,i:number)=>({...hint.markers![i],points:strokes[index].points}));
  const region=selectHighlighted(strokes,markers,symbolIndices);if(!region)throw Error('Ambiguous highlighted text.');
  if(cancel())throw Error('Gesture context changed.');
  const title=await recognize(region.textIndices.map((i:number)=>strokes[i].element),size,cancel);if(!title||title.length>500)throw Error('Task handwriting could not be recognized.');
  const regionId=await DashboardNative.hashHex('SHA-256',highlightedTextSignature(strokes,region));
  const after=await current();if(cancel()||after.path!==path||after.page!==page||await DashboardNative.symbolFileStamp(path)!==stamp)throw Error('Notebook changed; retry.');
  return {explicitHighlight:true,title,due:today(),path,page,fileId,pageId,regionId,symbolId:id,listId,stamp};
 }
 if(strokes.length<4)throw Error('Draw a task symbol, handwriting and a closing loop.');
 const loop=strokes.pop()!;
 if(hint?.points&&JSON.stringify(loop.points)!==JSON.stringify(hint.points))throw Error('Enclosure changed.');
 const library=await runtime.list();
 const region=selectRegion(loop.points,strokes,detect(strokes,library),routes);
 if(!region)throw Error('No unambiguous enclosed task found.');
 const title=await recognize(region.textIndices.map((i:number)=>strokes[i].element),size,cancel);
 if(!title||title.length>500)throw Error('Task handwriting could not be recognized.');
 const regionId=await DashboardNative.hashHex('SHA-256',regionSignature(strokes,region));
 const after=await current();
 if(cancel()||after.path!==path||after.page!==page||await DashboardNative.symbolFileStamp(path)!==stamp)throw Error('Notebook changed; retry preview.');
 return {explicitEnclosure:true,title,due:today(),path,page,fileId,pageId,regionId,symbolId:region.symbolId,listId:region.listId,stamp};
 }finally{for(const e of els){try{if(typeof e.recycle==='function')await e.recycle();else if(e.uuid)await PluginCommAPI.recycleElement(e.uuid);}catch{}}}
}
export async function submitConfirmedTask(draft:TaskPreview,cancel:()=>boolean=()=>false,automatic=false){
 const guard=async()=>{
 if(cancel())throw Error('Task cancelled.');
 if(automatic){const loc=await current();if(loc.path!==draft.path||loc.page!==draft.page)throw Error('Page changed.');}
 if(await DashboardNative.symbolFileStamp(draft.path)!==draft.stamp||await noteStableFileId(draft.path)!==draft.fileId||await pageIdAt(draft.path,draft.page)!==draft.pageId)throw Error('Notebook changed; preview the task again.');
 if(cancel())throw Error('Task cancelled.');
 };
 await guard();
 return transaction(draft,cancel,guard);
}
