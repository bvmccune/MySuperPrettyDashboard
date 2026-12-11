'use strict';
// Pure planning only. Source identity and unrelated ink are verified separately
// from the clean, explicitly selected digital output shown in Settings.
function planDigitalSymbol({hit,definition,strokes,pageWidth,pageHeight}){
 if(!hit||hit.ambiguous||hit.id!==definition?.id||!Array.isArray(hit.strokeIds)||!hit.strokeIds.length||new Set(hit.strokeIds).size!==hit.strokeIds.length||!Array.isArray(strokes)||!Number.isFinite(pageWidth)||!Number.isFinite(pageHeight)||pageWidth<=0||pageHeight<=0)return null;
 const pointsValid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=pageWidth&&p.y<=pageHeight;
 const selected=hit.strokeIds.map(i=>Number.isInteger(i)&&i>=0?strokes[i]:null);
 if(selected.some(s=>!s||s.layer!==0||!Number.isInteger(s.elementIndex)||s.elementIndex<1||!Array.isArray(s.points)||!s.points.length||!s.points.every(pointsValid)))return null;
 const indices=selected.map(s=>s.elementIndex);
 if(new Set(indices).size!==indices.length||indices.some(i=>strokes.filter(s=>s.elementIndex===i).length!==1))return null;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const s of selected)for(const p of s.points){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);}
 if(right-left>pageWidth*.25||bottom-top>pageHeight*.25)return null;
 // Never fall back to the recognition sample: normalized handwriting is not a
 // clean digital symbol. Canonical output must be selected/inferred explicitly.
 const paths=definition.digitalIcon;
 if(!definition.digitalKind||!Array.isArray(paths)||!paths.length||paths.some(s=>!Array.isArray(s)||!s.length||s.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<-.000001||v>1.000001))))return null;
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const path of paths)for(const p of path){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);}
 const w=x1-x0,h=y1-y0,cx=(left+right)/2,cy=(top+bottom)/2,span=Math.max(right-left,bottom-top);
 // A dot is an actual one-point native stroke. A selected non-dot template needs
 // a measurable source extent; this protects an accidental empty/point match.
 if((w>0||h>0)&&span===0)return null;
 const scale=(w>0||h>0)?span/Math.max(w,h):0;
 const replacement=paths.map(path=>{
  const base=path.map(p=>({x:cx+(p[0]-(x0+x1)/2)*scale,y:cy+(p[1]-(y0+y1)/2)*scale})),out=[base[0]];
  for(let i=1;i<base.length;i++){const a=base[i-1],b=base[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/5));for(let j=1;j<=n;j++)out.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});}return out;
 });
 if(replacement.some(path=>!path.every(pointsValid)))return null;
 // Protect the union of source and replacement extents, including unrelated
 // one-point ink and any small expansion caused by a snapped direction.
 for(const path of replacement)for(const p of path){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);}
 const chosen=new Set(indices);
 for(const s of strokes){
  if(chosen.has(s.elementIndex))continue;if(!Array.isArray(s.points)||!s.points.length||!s.points.every(pointsValid))return null;
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;for(const p of s.points){l=Math.min(l,p.x);r=Math.max(r,p.x);t=Math.min(t,p.y);b=Math.max(b,p.y);}
  if(l<=right&&r>=left&&t<=bottom&&b>=top)return null;
 }
 return {symbolId:definition.id,sourceIndices:indices,bounds:{left,top,right,bottom},paths:replacement};
}
module.exports={planDigitalSymbol};
