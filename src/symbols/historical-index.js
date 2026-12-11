'use strict';
const {match,strokeCounts}=require('./symbol-library');
// Acquisition-order windows are sized only by taught examples and their chosen
// digital templates. There is no fixed minimum/maximum symbol stroke count.
function detect(strokes,library){
 const active=library.filter(s=>s.example&&!s.disabled),counts=strokeCounts(active),hits=[],used=new Set();
 if(!counts.length)return hits;
 for(let start=0;start<strokes.length;start++){
  if(used.has(start))continue;
  for(const count of counts){
   if(start+count>strokes.length)continue;
   let free=true;for(let i=start;i<start+count;i++)if(used.has(i)){free=false;break;}if(!free)continue;
   const part=strokes.slice(start,start+count);if(part.some(s=>(s.layer??0)!==(part[0].layer??0)))continue;const id=match(part,active,{includeDigital:true});if(!id)continue;
   const strokeIds=part.map((_,i)=>start+i);strokeIds.forEach(i=>used.add(i));hits.push({id,strokeIds});break;
  }
 }
 return hits;
}
async function indexPages({pages,read,library,cancel=()=>false,progress=()=>{},maxPages=10000}){const results=[],failed=[];let done=0;for(const p of pages.slice(0,maxPages)){if(cancel())break;try{const strokes=await read(p);const hits=detect(strokes,library);if(hits.length)results.push({...p,ids:[...new Set(hits.map(h=>h.id))]});}catch{failed.push(p);}done++;progress(done,pages.length);}return {results,failed,done,total:pages.length,complete:done===pages.length&&!failed.length};}
module.exports={detect,indexPages};
