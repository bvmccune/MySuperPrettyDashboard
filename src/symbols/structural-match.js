'use strict';
// Additional evidence for a *taught* shape. Never returns a symbol ID or
// creates a definition. Coordinates are normalized together, not per stroke.
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function straight(path){
 const a=path[0],b=path.at(-1),len=gap(a,b);
 if(len<.5)return null;
 const dx=b[0]-a[0],dy=b[1]-a[1];
 let travel=0;
 for(let i=1;i<path.length;i++){
  const p=path[i];
  if(Math.abs((p[0]-a[0])*dy-(p[1]-a[1])*dx)>len*.11)return null;
  travel+=gap(path[i-1],p);
 }
 if(travel>len*1.32)return null;
 const axis=Math.abs(dx)>Math.abs(dy)?0:1;
 if(Math.min(Math.abs(dx),Math.abs(dy))>len*.44)return null;
 return {a,b,axis,slope:axis?dx/dy:dy/dx};
}
function grid(paths){
 if(paths.length!==4)return false;
 const lines=paths.map(straight);
 if(lines.some(l=>!l))return false;
 const across=lines.filter(l=>!l.axis),down=lines.filter(l=>l.axis);
 if(across.length!==2||down.length!==2)return false;
 for(const pair of [across,down]){
  if(Math.abs(pair[0].slope-pair[1].slope)>.34)return false;
  for(const cross of (pair===across?down:across)){
   const i=cross.axis,j=1-i;
   const cuts=pair.map(l=>{
    const u=l.a[i]+l.slope*(cross.a[j]-l.a[j])-cross.a[i];
    const offset=u/(1-l.slope*cross.slope);
    return offset/(cross.b[i]-cross.a[i]);
   });
   if(cuts.some(t=>t<.055||t>.945)||Math.abs(cuts[0]-cuts[1])<.14)return false;
  }
 }
 return true;
}
function box(paths){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
 for(const path of paths)for(const [x,y] of path){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 const w=r-l,h=b-t;
 if(Math.min(w,h)<.48||w/h<.52||w/h>1.9)return null;
 const relative=([x,y])=>[(x-l)/w,(y-t)/h];
 const edges=[new Set(),new Set(),new Set(),new Set()];
 let len=0;
 for(const path of paths){
  let travel=0;
  for(let i=1;i<path.length;i++){
   const a=relative(path[i-1]),z=relative(path[i]),d=gap(a,z);
   travel+=d;
   const n=Math.max(1,Math.ceil(16*d));
   for(let k=0;k<=n;k++){
    const x=a[0]+(z[0]-a[0])*k/n,y=a[1]+(z[1]-a[1])*k/n;
    if(Math.min(x,y,1-x,1-y)>.17)return null;
    for(const [side,dist,pos] of [[0,x,y],[1,1-x,y],[2,y,x],[3,1-y,x]]){
     if(dist<=.15)edges[side].add(Math.min(7,Math.floor(pos*8)));
    }
   }
  }
  if(travel<.48)return null;
  len+=travel;
 }
 return len>=3.25&&len<=5.3&&edges.every(e=>e.size>=7)?relative:null;
}
function tick(path,relative){
 if(path.length<3)return false;
 const pts=path.map(relative);
 if(pts[0][0]>pts.at(-1)[0])pts.reverse();
 const a=pts[0],b=pts.at(-1);
 let turn=0;
 for(let k=1;k<pts.length;k++)if(pts[k][1]>pts[turn][1])turn=k;
 const mid=pts[turn];
 if(a[0]<-.12||a[0]>.49||a[1]<.15||a[1]>.79||mid[0]<.15||mid[0]>.72||
    mid[1]<.48||mid[1]>1.09||mid[0]-a[0]<.075||mid[1]-a[1]<.11||
    b[0]-mid[0]<.22||mid[1]-b[1]<.33||b[0]>1.48||b[1]<-.52||b[1]>.58)return false;
 let travel=0;
 for(let i=1;i<pts.length;i++)travel+=gap(pts[i-1],pts[i]);
 return travel<1.28*(gap(a,mid)+gap(mid,b));
}
function structure(paths){
 if(grid(paths))return 'grid';
 if(paths.length!==2&&paths.length!==3)return null;
 for(let i=0;i<paths.length;i++){
  if(paths[i].length<3)continue;
  const relative=box(paths.filter((_,index)=>index!==i));
  if(relative&&tick(paths[i],relative))return 'checked';
 }
 return null;
}
module.exports={structure};
