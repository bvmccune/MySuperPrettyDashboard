'use strict';
const {enclosed}=require('./task-region');
const {isAssigned,routeListId}=require('./task-route');
const {validListId}=require('./task-payload');
function selectRegion(loop,strokes,hits,routes){
 const inside=new Set(enclosed(loop,strokes));if(!inside.size)return null;
 const candidates=hits.filter(h=>!h.ambiguous&&h.strokeIds.length>=1&&h.strokeIds.every(i=>inside.has(strokes[i]))&&isAssigned(routes[h.id]));
 if(candidates.length!==1)return null;
 const h=candidates[0],marks=new Set(h.strokeIds.map(i=>strokes[i]));
 const included=strokes.map((s,i)=>({s,i})).filter(({s})=>inside.has(s)&&!marks.has(s)&&s.points!==loop);
 // Ignore previous enclosures around this mark and text, not ordinary closed letters.
 const priorLoops=new Set(included.filter(({s})=>{const inner=new Set(enclosed(s.points,[...marks,...included.filter(x=>x.s!==s).map(x=>x.s)]));return [...marks].every(m=>inner.has(m))&&included.some(x=>x.s!==s&&inner.has(x.s));}).map(x=>x.s));
 const text=included.filter(({s})=>!priorLoops.has(s));
 if(!text.length)return null;
 return {symbolId:h.id,listId:routeListId(routes[h.id]),symbolIndices:h.strokeIds,textIndices:text.map(x=>x.i)};
}
function regionSignature(strokes,region){return JSON.stringify(['ink-v1',region.symbolIndices.map(i=>JSON.stringify(strokes[i].points)).sort(),region.textIndices.map(i=>JSON.stringify(strokes[i].points)).sort()]);}
function highlightedTextSignature(strokes,region){return JSON.stringify(['highlighted-ink-v1',region.textIndices.map(i=>JSON.stringify(strokes[i].points)).sort()]);}
function createTransaction({journal,create,verify,deferJournal=false,verifyAttempts=1,wait=()=>Promise.resolve()}){let busy=false;return async function submit(draft,cancel=()=>false,guard=async()=>{}){
 if(cancel())throw Error('Task cancelled');
 if(busy)throw Error('Task operation in progress');
 if((!draft.explicitEnclosure&&!draft.explicitHighlight)||!draft.fileId||!draft.pageId||!draft.regionId||!draft.symbolId||!validListId(draft.listId)||!draft.title?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(draft.due))throw Error('Incomplete task');
 busy=true;let armed=false;try{
 const key=JSON.stringify([draft.fileId,draft.pageId,draft.regionId,draft.symbolId]);
 const previous=await journal.get(key);if(previous){if(previous.status==='pending'&&previous.id&&await verify(previous.id,draft)){await journal.put(key,{status:'created',id:previous.id});return {status:'created',id:previous.id};}return {status:previous.status,id:previous.id};}
 // The real cloud adapter calls this only after read-only preflight. A
 // cancellation before dispatch is distinguishable from an uncertain POST.
 const beforeDispatch=async(finalCheck=async()=>{})=>{
  if(armed)throw Error('Task dispatch already armed');
  await guard();if(cancel())throw Error('Task cancelled');
  await journal.put(key,{status:'pending'});
  try{await guard();await finalCheck();if(cancel())throw Error('Task cancelled');}
  catch(error){await journal.discardUnsent(key);throw error;}
  armed=true;
 };
 if(!deferJournal)await beforeDispatch();
 const id=await create(draft,cancel,guard,beforeDispatch);
 if(!armed)throw Error('Task dispatch was not journaled');
 if(typeof id!=='string'||!id)throw Error('Missing task ID');
 await journal.put(key,{status:'pending',id});
 let confirmed=false;
 for(let attempt=0;attempt<verifyAttempts;attempt++){
  try{if(await verify(id,draft)){confirmed=true;break;}}catch{/* Read-only verification can be retried. */}
  if(attempt+1<verifyAttempts)await wait();
 }
 if(!confirmed)throw Error('Task verification failed');
 await journal.put(key,{status:'created',id});return {status:'created',id};
 }catch(error){
  // Once dispatch is armed, a failure may follow a successful remote write.
  // Preserve its reservation and tell the coordinator to show uncertainty.
  if(armed&&error&&typeof error==='object')error.taskUncertain=true;
  throw error;
 }finally{busy=false;}
};}
module.exports={selectRegion,regionSignature,highlightedTextSignature,createTransaction};
