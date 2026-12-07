'use strict';
// Exact candidate pruning: if gap(A,B) <= min of the two span tolerances,
// B's original box necessarily intersects A's expanded box. Extra candidates
// are checked with the unchanged distance predicate, in acquisition order.
const span=b=>Math.max(b.w,b.h);
const gap=(a,b)=>Math.hypot(Math.max(0,a.l-b.r,b.l-a.r),Math.max(0,a.t-b.b,b.t-a.b));
const CELL=64, MAX_CELLS=4096;
function range(b,pad=0){const l=Math.floor((b.l-pad)/CELL),r=Math.floor((b.r+pad)/CELL),t=Math.floor((b.t-pad)/CELL),bottom=Math.floor((b.b+pad)/CELL);if(![l,r,t,bottom].every(Number.isSafeInteger)||r<l||bottom<t||(r-l+1)*(bottom-t+1)>MAX_CELLS)return null;return {l,r,t,b:bottom};}
function cells(r,f){for(let x=r.l;x<=r.r;x++)for(let y=r.t;y<=r.b;y++)f(x+','+y);}
function connect(a,link){const byLayer=new Map();let comparisons=0,pairs=0;
 for(let i=0;i<a.length;i++){const s=a[i];let layer=byLayer.get(s.layer);if(!layer){layer={cells:new Map(),all:[],large:[]};byLayer.set(s.layer,layer);}const q=range(s.b,Math.max(3,span(s.b)*.09));let candidates;
  if(!q)candidates=layer.all;else{const set=new Set(layer.large);cells(q,k=>{for(const j of layer.cells.get(k)||[])set.add(j);});candidates=[...set].sort((x,y)=>x-y);}
  for(const j of candidates){if(s.layer!==a[j].layer)continue;comparisons++;if(gap(s.b,a[j].b)<=Math.max(3,Math.min(span(s.b),span(a[j].b))*.09)){link(i,j);pairs++;}}
  const r=range(s.b);if(!r)layer.large.push(i);else cells(r,k=>{let bucket=layer.cells.get(k);if(!bucket)layer.cells.set(k,bucket=[]);bucket.push(i);});layer.all.push(i);
 }
 return {comparisons,pairs};
}
module.exports={connect};
