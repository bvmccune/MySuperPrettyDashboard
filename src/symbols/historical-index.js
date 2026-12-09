const {scan}=require('./three-symbols');const {match}=require('./symbol-library');
function detectGroup(strokes,library){const allowed=new Set(library.filter(s=>!s.example).map(s=>s.id));const base=scan(strokes).hits.filter(h=>allowed.has(h.id));const used=new Set(base.flatMap(h=>h.strokeIds));const hits=base.slice();if(library.some(s=>s.example)){for(let i=0;i<strokes.length;i++){if(used.has(i))continue;for(let n=5;n>=2;n--){if(i+n>strokes.length||Array.from({length:n},(_,j)=>i+j).some(j=>used.has(j)))continue;const part=strokes.slice(i,i+n);const id=match(part,library);if(id){const ids=part.map((_,j)=>i+j);ids.forEach(j=>used.add(j));hits.push({id,strokeIds:ids});break;}}}}return hits;}
// Large enclosing gestures connect unrelated strokes through their bounding box.
 // Re-run recognition within closed containers, remapping indices to the original page.
function detect(strokes,library){
 const {enclosed}=require('./task-region');
 const boxes=strokes.map(s=>{let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(const p of s.points){l=Math.min(l,p.x);t=Math.min(t,p.y);r=Math.max(r,p.x);b=Math.max(b,p.y);}return {l,t,r,b};});
 const candidates=[];
 for(let i=0;i<strokes.length;i++){
  const loop=strokes[i].points,box=boxes[i];
  if(loop.length<8||box.r-box.l<30||box.b-box.t<20||Math.hypot(loop[0].x-loop.at(-1).x,loop[0].y-loop.at(-1).y)>Math.min(box.r-box.l,box.b-box.t)*.2)continue;
  const indices=boxes.map((v,j)=>j!==i&&v.l>box.l&&v.r<box.r&&v.t>box.t&&v.b<box.b?j:-1).filter(j=>j>=0);
  if(indices.length<3)continue;
  const interior=new Set(enclosed(loop,indices.map(j=>strokes[j])));
  const local=indices.filter(j=>interior.has(strokes[j]));
  if(local.length<3)continue;
  for(const hit of detectGroup(local.map(j=>strokes[j]),library))candidates.push({...hit,strokeIds:hit.strokeIds.map(j=>local[j])});
 }
 // Prefer direct matches; a nested pass may only add disjoint symbol strokes.
 const hits=detectGroup(strokes,library),used=new Set(hits.flatMap(h=>h.strokeIds));
 for(const h of candidates){if(h.strokeIds.some(j=>used.has(j)))continue;hits.push(h);h.strokeIds.forEach(j=>used.add(j));}
 return hits;
}
async function indexPages({pages,read,library,cancel=()=>false,progress=()=>{},maxPages=10000}){const results=[],failed=[];let done=0;for(const p of pages.slice(0,maxPages)){if(cancel())break;try{const strokes=await read(p);const hits=detect(strokes,library);if(hits.length)results.push({...p,ids:[...new Set(hits.map(h=>h.id))]});}catch{failed.push(p);}done++;progress(done,pages.length);}return {results,failed,done,total:pages.length,complete:done===pages.length&&!failed.length};}
module.exports={detect,indexPages};