'use strict';
// Pure planning only: no SDK calls and no notebook writes. Coordinates must be
// verified page pixels, and source strokes must carry exact page element indices.
function planDigitalSymbol({hit,definition,strokes,pageWidth,pageHeight}){
 if(!hit||hit.ambiguous||hit.id!==definition?.id||!Array.isArray(hit.strokeIds)||hit.strokeIds.length<2||hit.strokeIds.length>5||new Set(hit.strokeIds).size!==hit.strokeIds.length||!Array.isArray(strokes)||!Number.isFinite(pageWidth)||!Number.isFinite(pageHeight)||pageWidth<=0||pageHeight<=0)return null;
 const pointsValid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=pageWidth&&p.y<=pageHeight;
 const selected=hit.strokeIds.map(i=>Number.isInteger(i)&&i>=0?strokes[i]:null);
 if(selected.some(s=>!s||s.layer!==0||!Number.isInteger(s.elementIndex)||s.elementIndex<0||!Array.isArray(s.points)||s.points.length<2||!s.points.every(pointsValid)))return null;
 const indices=selected.map(s=>s.elementIndex);
 if(new Set(indices).size!==indices.length||indices.some(i=>strokes.filter(s=>s.elementIndex===i).length!==1))return null;
 const original=selected.flatMap(s=>s.points),left=Math.min(...original.map(p=>p.x)),right=Math.max(...original.map(p=>p.x)),top=Math.min(...original.map(p=>p.y)),bottom=Math.max(...original.map(p=>p.y));
 if(right-left<8||bottom-top<8||right-left>pageWidth*.25||bottom-top>pageHeight*.25)return null;
 const paths=definition.icon;
 if(!Array.isArray(paths)||!paths.length||paths.some(s=>!Array.isArray(s)||s.length<2||s.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<-.5||v>1.5))))return null;
 // Preserve the approved/taught shape's aspect ratio within the ink bounds.
 const all=paths.flat(),x0=Math.min(...all.map(p=>p[0])),y0=Math.min(...all.map(p=>p[1])),w=Math.max(...all.map(p=>p[0]))-x0,h=Math.max(...all.map(p=>p[1]))-y0;
 if(w<=0||h<=0)return null;
 const scale=Math.min((right-left)/w,(bottom-top)/h),x=left+(right-left-w*scale)/2,y=top+(bottom-top-h*scale)/2;
 const replacement=paths.map(path=>{const base=path.map(p=>({x:x+(p[0]-x0)*scale,y:y+(p[1]-y0)*scale})),out=[base[0]];for(let i=1;i<base.length;i++){const a=base[i-1],b=base[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/5));for(let j=1;j<=n;j++)out.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});}return out;});
 if(replacement.some(path=>path.length>256))return null;
 // Reject ambiguous nearby/intersecting ink instead of touching it.
 const chosen=new Set(indices);
 for(const s of strokes){if(chosen.has(s.elementIndex))continue;if(!Array.isArray(s.points)||!s.points.every(pointsValid))return null;const l=Math.min(...s.points.map(p=>p.x)),r=Math.max(...s.points.map(p=>p.x)),t=Math.min(...s.points.map(p=>p.y)),b=Math.max(...s.points.map(p=>p.y));if(l<=right&&r>=left&&t<=bottom&&b>=top)return null;}
 return {symbolId:definition.id,sourceIndices:indices,bounds:{left,top,right,bottom},paths:replacement};
}
module.exports={planDigitalSymbol};
