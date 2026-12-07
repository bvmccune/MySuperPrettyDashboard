'use strict';
const {enclosed}=require('./task-region');
function selectRegion(loop,strokes,hits,routes){
 const inside=new Set(enclosed(loop,strokes));if(!inside.size)return null;
 const candidates=hits.filter(h=>h.strokeIds.length>=2&&h.strokeIds.every(i=>inside.has(strokes[i]))&&Object.prototype.hasOwnProperty.call(routes,h.id)&&typeof routes[h.id]==='string'&&routes[h.id].length>0);
 if(candidates.length!==1)return null;
 const h=candidates[0],marks=new Set(h.strokeIds.map(i=>strokes[i]));
 const text=strokes.map((s,i)=>({s,i})).filter(({s})=>inside.has(s)&&!marks.has(s)&&s.points!==loop);
 if(!text.length)return null;
 return {symbolId:h.id,listId:routes[h.id],textIndices:text.map(x=>x.i)};
}
function createTransaction({journal,create,verify}){let busy=false;return async function submit(draft,cancel=()=>false,guard=async()=>{}){
 if(cancel())throw Error('Task cancelled');
 if(busy)throw Error('Task operation in progress');
 if(!draft.explicitEnclosure||!draft.fileId||!draft.pageId||!draft.regionId||!draft.symbolId||!draft.listId||!draft.title?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(draft.due))throw Error('Incomplete task');
 busy=true;try{
 const key=JSON.stringify([draft.fileId,draft.pageId,draft.regionId,draft.symbolId]);
 const previous=await journal.get(key);if(previous){if(previous.status==='pending'&&previous.id&&await verify(previous.id,draft)){await journal.put(key,{status:'created',id:previous.id});return {status:'created',id:previous.id};}return {status:previous.status,id:previous.id};}
 await guard();
 if(cancel())throw Error('Task cancelled');
 await journal.put(key,{status:'pending'});
 if(cancel())return {status:'pending'};
 const id=await create(draft,cancel,guard);if(typeof id!=='string'||!id)throw Error('Missing task ID');
 await journal.put(key,{status:'pending',id});
 if(!await verify(id,draft))throw Error('Task verification failed');
 await journal.put(key,{status:'created',id});return {status:'created',id};
 }finally{busy=false;}
};}
module.exports={selectRegion,createTransaction};