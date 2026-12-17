'use strict';
// Coordinates are normalized to the longest dimension of the taught mark.
// Simplify each stroke separately so pen lifts never become drawn connectors.
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function simplify(points){
 const last=points.length-1, keep=new Set([0,last]), stack=[[0,last]];
 while(stack.length){
  const [i,j]=stack.pop(),a=points[i],b=points[j],dx=b[0]-a[0],dy=b[1]-a[1];
  let max=.025,split=-1;
  for(let k=i+1;k<j;k++){
   const p=points[k],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
   const d=gap(p,[a[0]+dx*t,a[1]+dy*t]);
   if(d>max){max=d;split=k;}
  }
  if(split>=0){keep.add(split);stack.push([i,split],[split,j]);}
 }
 return points.filter((_,i)=>keep.has(i)).map(p=>p.slice());
}
function cleanInk(example){
 if(!example?.length)return null;
 // Regularize intersecting pairs from the user's own proportions. Keep
 // stroke order and direction, align opposite ends, and center both gaps.
 if(require('./structural-match').structure(example)==='grid'){
  const axis=path=>Math.abs(path.at(-1)[0]-path[0][0])>Math.abs(path.at(-1)[1]-path[0][1])?0:1;
  const center=(path,i)=>(path[0][i]+path.at(-1)[i])/2;
  return example.map(path=>{
   const i=axis(path),j=1-i,other=example.find(p=>p!==path&&axis(p)===i);
   const fixed=.5+(center(path,j)-center(other,j))/2;
   const ends=path[0][i]<path.at(-1)[i]?[0,1]:[1,0];
   return ends.map(v=>i===0?[v,fixed]:[fixed,v]);
  });
 }
 const paths=example.map(path=>{
  const out=simplify(path);
  if(out.length===2){
   const [a,b]=out,angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
   const snapped=Math.round(angle*12/Math.PI)*Math.PI/12;
   if(Math.abs(angle-snapped)<.105){
    const radius=gap(a,b)/2,x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    return [-1,1].map(sign=>[x+sign*radius*Math.cos(snapped),y+sign*radius*Math.sin(snapped)]);
   }
  }
  if(out.length>2&&gap(out[0],out.at(-1))<.06)out[out.length-1]=out[0].slice();
  return out;
 });
 // Renormalize after rotating segments. Preserve the relative center and
 // length of each arm, including intersections in multi-stroke marks.
 return require('./symbol-library').normalize(paths.map(path=>({points:path.map(([x,y])=>({x,y}))})));
}
module.exports={cleanInk};
