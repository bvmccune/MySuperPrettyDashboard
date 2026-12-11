'use strict';
// No notebook I/O here. All comparisons use verified page coordinates.
function resample(points,n=24){
 if(!Array.isArray(points)||!points.length)return [];
 const d=[0];for(let i=1;i<points.length;i++)d.push(d[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
 if(!d.at(-1))return Array.from({length:n},()=>({...points[0]}));
 let j=1;return Array.from({length:n},(_,i)=>{const a=d.at(-1)*i/(n-1);while(j<d.length-1&&d[j]<a)j++;const t=(a-d[j-1])/(d[j]-d[j-1]||1);return {x:points[j-1].x+t*(points[j].x-points[j-1].x),y:points[j-1].y+t*(points[j].y-points[j-1].y)};});
}
function samePath(a,b,tolerance=2.5){
 const x=resample(a),y=resample(b);if(x.length!==24||y.length!==24)return false;
 const fit=rev=>x.every((p,i)=>Math.hypot(p.x-y[rev?23-i:i].x,p.y-y[rev?23-i:i].y)<=tolerance);
 return fit(false)||fit(true);
}
function matchingPaths(a,b,tolerance=2.5){
 if(a.length!==b.length)return false;
 const edges=a.map(path=>b.map((other,j)=>samePath(path,other,tolerance)?j:-1).filter(j=>j>=0)),assigned=Array(b.length).fill(-1);
 if(edges.some(e=>!e.length))return false;
 // Augmenting paths give polynomial one-to-one matching without a count cap.
 function visit(i,seen){for(const j of edges[i]){if(seen.has(j))continue;seen.add(j);if(assigned[j]<0||visit(assigned[j],seen)){assigned[j]=i;return true;}}return false;}
 return edges.every((_,i)=>visit(i,new Set()));
}
function strokeSignature(s){return JSON.stringify([s.layer,s.penType,s.color,s.thickness,s.raw,s.pressure,s.flags,s.angles,s.contours,s.recogn,s.erase,s.markerDirection,s.userData]);}
function exactUnchanged(before,after,removed,inserted){
 const ordered=rows=>rows.slice().sort((a,b)=>a.elementIndex-b.elementIndex);
 const excluded=new Set(removed),expected=ordered(before.filter(s=>!excluded.has(s.elementIndex))).map(strokeSignature);
 const remaining=after.slice();for(const path of inserted){const found=remaining.map((s,i)=>s.penType===10&&s.color===0&&samePath(s.points,path)?i:-1).filter(i=>i>=0);if(found.length!==1)return false;remaining.splice(found[0],1);}
 const actual=ordered(remaining).map(strokeSignature);return expected.length===actual.length&&expected.every((s,i)=>s===actual[i]);
}
module.exports={samePath,matchingPaths,strokeSignature,exactUnchanged,resample};
