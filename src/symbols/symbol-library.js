'use strict';
// Only deliberately taught definitions enter the library. Recognition samples
// remain separate from the selected clean digital output.
const SAMPLES=16;
const {structure}=require('./structural-match');
function normalize(strokes){
 if(!Array.isArray(strokes)||!strokes.length||strokes.some(s=>!Array.isArray(s.points)||!s.points.length||s.points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))))throw Error('Draw a symbol before saving');
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const s of strokes)for(const p of s.points){left=Math.min(left,p.x);top=Math.min(top,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y);}
 const scale=Math.max(right-left,bottom-top),cx=(left+right)/2,cy=(top+bottom)/2;
 const point=p=>scale>0?[(p.x-cx)/scale+.5,(p.y-cy)/scale+.5]:[.5,.5];
 return strokes.map(s=>s.points.map(point));
}
function resamplePath(points,count){
 const d=[0];for(let i=1;i<points.length;i++)d.push(d[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 const length=d[d.length-1];if(!length)return Array.from({length:count},()=>points[0]);
 let j=1;return Array.from({length:count},(_,i)=>{const at=length*i/(count-1);while(j<d.length-1&&d[j]<at)j++;const t=(at-d[j-1])/(d[j]-d[j-1]||1);return [points[j-1][0]+t*(points[j][0]-points[j-1][0]),points[j-1][1]+t*(points[j][1]-points[j-1][1])];});
}
function closedPath(points){
 if(points.length<3)return false;let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
 for(const p of points){l=Math.min(l,p[0]);r=Math.max(r,p[0]);t=Math.min(t,p[1]);b=Math.max(b,p[1]);}
 const span=Math.max(r-l,b-t);return span>0&&Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<=span*.12;
}
function alignClosed(points,start){
 let best=Infinity,index=0,nearest=points[0];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
  const t=den?Math.max(0,Math.min(1,((start[0]-a[0])*dx+(start[1]-a[1])*dy)/den)):0,q=[a[0]+t*dx,a[1]+t*dy],d=Math.hypot(q[0]-start[0],q[1]-start[1]);
  if(d<best){best=d;index=i;nearest=q;}
 }
 return [nearest,...points.slice(index+1),...points.slice(0,index+1),nearest];
}
function pathCost(a,b){
 if(!a.length||!b.length)return Infinity;
 // Preserve every taught sample point. Matching compares at a shared density
 // at least as high as either input, without truncating a complex stroke.
 const loop=closedPath(a)&&closedPath(b),left=loop?[...a,a[0]]:a,right=loop?alignClosed(b,a[0]):b;
 const count=Math.max(SAMPLES,left.length,right.length),x=resamplePath(left,count),y=resamplePath(right,count);
 let forward=0,reverse=0;for(let i=0;i<count;i++){forward+=Math.hypot(x[i][0]-y[i][0],x[i][1]-y[i][1]);reverse+=Math.hypot(x[i][0]-y[count-1-i][0],x[i][1]-y[count-1-i][1]);}return Math.min(forward,reverse)/count;
}
// Minimum-cost bipartite assignment (Hungarian algorithm), O(n^3), rather than
// factorial stroke permutations. A cheap lower bound rejects unrelated ink first.
function distance(a,b,cutoff=Infinity){
 if(!a.length||a.length!==b.length)return Infinity;const n=a.length,cost=[],mins=[];
 for(let i=0;i<n;i++){const row=b.map(path=>pathCost(a[i],path));cost.push(row);mins.push(Math.min(...row));}
 if(mins.reduce((s,v)=>s+v,0)/n>=cutoff)return Infinity;
 const u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);
 for(let i=1;i<=n;i++){
  p[0]=i;let j0=0;const minv=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);
  do{used[j0]=true;const i0=p[j0];let delta=Infinity,j1=0;
   for(let j=1;j<=n;j++)if(!used[j]){const cur=cost[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0;}if(minv[j]<delta){delta=minv[j];j1=j;}}
   if(!Number.isFinite(delta))return Infinity;
   for(let j=0;j<=n;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else minv[j]-=delta;
   j0=j1;
  }while(p[j0]!==0);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0!==0);
 }
 return -v[0]/n;
}
function teach(strokes,seq){
 if(!Number.isSafeInteger(seq)||seq<4||seq>999999)throw Error('Symbol identity unavailable');
 const example=normalize(strokes);return {id:'custom-'+seq,keyword:'SS'+String(seq).padStart(4,'0'),icon:example,example};
}
const outputSample=definition=>{
 if(!Array.isArray(definition.digitalIcon)||!definition.digitalIcon.length)return null;
 try{return normalize(definition.digitalIcon.map(points=>({points:points.map(p=>({x:p[0],y:p[1]}))})));}catch{return null;}
};
// Accept a single extra pen lift only when neighboring paths almost touch.
// Do not merge disconnected strokes or dots into a task trigger.
function splitCost(input,example){
 if(input.length!==example.length+1||example.length!==1)return Infinity;
 let best=Infinity;
 for(let i=0;i<input.length-1;i++){
  const a=input[i],b=input[i+1],end=a.at(-1);
  if(a.length<2||b.length<2||Math.hypot(end[0]-b[0][0],end[1]-b[0][1])>.035)continue;
  if([a,b].some(path=>!path.some(p=>Math.hypot(p[0]-path[0][0],p[1]-path[0][1])>.1)))continue;
  const joined=[...input.slice(0,i),a.concat(b),...input.slice(i+2)];
  best=Math.min(best,distance(joined,example,.055)+.01);
 }
 return best;
}
function strokeCounts(library,{includeDigital=true}={}){return [...new Set(library.filter(x=>!x.disabled).flatMap(x=>[x.example?.length,...(x.example&&structure(x.example)==='checked'?[2,3]:[]),...(x.example?.length===1?[x.example.length+1]:[]),...(includeDigital?[x.digitalIcon?.length]:[])]).filter(n=>Number.isSafeInteger(n)&&n>0))].sort((a,b)=>b-a);}
function match(strokes,library,{includeDigital=false}={}){
 let input;try{input=normalize(strokes);}catch{return null;}
 const active=library.filter(x=>x.example&&!x.disabled);
 // Geometry supplements the strict matcher only when exactly one taught
 // definition has that structure. A name, route or output never authorizes it.
 const kind=structure(input);
 const compatible=kind?active.filter(x=>structure(x.example)===kind):[];
 const ranked=active.map(x=>{
  const digital=includeDigital?outputSample(x):null;return {id:x.id,d:Math.min(compatible.length===1&&compatible[0]===x ? .035 : Infinity,distance(input,x.example,.09),splitCost(input,x.example),digital?distance(input,digital,.09):Infinity)};
 }).filter(x=>Number.isFinite(x.d)).sort((a,b)=>a.d-b.d);
 return ranked[0]?.d<.065&&(!ranked[1]||ranked[1].d-ranked[0].d>.025)?ranked[0].id:null;
}
module.exports={normalize,distance,teach,match,strokeCounts,pathCost};
