'use strict';
// Explicit geometric output templates, not resampled handwriting. Uncertain
// input stays unassigned until the user chooses its output.
const circle=(rx=.5,ry=.5)=>Array.from({length:65},(_,i)=>[.5+rx*Math.cos(i*Math.PI/32),.5+ry*Math.sin(i*Math.PI/32)]);
const star=()=>Array.from({length:11},(_,i)=>{const r=i%2?.191:.5,a=-Math.PI/2+i*Math.PI/5;return [.5+r*Math.cos(a),.5+r*Math.sin(a)];});
const box=[[0,0],[1,0],[1,1],[0,1],[0,0]],check=[[.05,.5],[.38,.85],[.95,.05]],cross=[[[.15,.15],[.85,.85]],[[.85,.15],[.15,.85]]];
const catalog=[
 {id:'dot',label:'Dot',icon:[[[.5,.5]]]},
 {id:'line',label:'Straight line',icon:[[[.1,.9],[.9,.1]]]},
 {id:'rectangle',label:'Rectangle',icon:[box]},
 {id:'circle',label:'Circle',icon:[circle()]},
 {id:'ellipse',label:'Ellipse',icon:[circle(.5,.32)]},
 {id:'triangle',label:'Triangle',icon:[[[.5,0],[1,1],[0,1],[.5,0]]]},
 {id:'star',label:'Five-point star',icon:[star()]},
 {id:'check',label:'Check',icon:[check]},
 {id:'cross',label:'Cross',icon:cross},
 {id:'boxed-x',label:'Square with X',icon:[box,...cross]},
 {id:'boxed-check',label:'Square with check',icon:[box,[[.15,.5],[.4,.8],[.9,.15]]]},
 {id:'crossed-circle',label:'Circle with cross',icon:[circle(),[[.5,0],[.5,1]],[[0,.5],[1,.5]]]},
];
const clone=x=>JSON.parse(JSON.stringify(x));
function choices(){return clone(catalog);}
function isKind(kind){return kind===null||kind==='drawing'||catalog.some(x=>x.id===kind);}
function preview(kind,example){
 if(kind==='drawing')return require('./clean-ink').cleanInk(example);
 const item=catalog.find(x=>x.id===kind);if(!item)return null;
 if((kind==='rectangle'||kind==='ellipse')&&Array.isArray(example)&&example.length){
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;for(const path of example)for(const p of path){l=Math.min(l,p[0]);r=Math.max(r,p[0]);t=Math.min(t,p[1]);b=Math.max(b,p[1]);}
  const scale=Math.max(r-l,b-t);if(r>l&&b>t){const w=(r-l)/scale,h=(b-t)/scale,x=(1-w)/2,y=(1-h)/2;return kind==='ellipse'?[circle(w/2,h/2)]:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]];}
 }
 if(kind==='line'&&Array.isArray(example)&&example.length===1){
  const p=example[0],a=p[0],b=p[p.length-1];if(a&&b&&Math.hypot(b[0]-a[0],b[1]-a[1])>0){
   const angle=Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])/(Math.PI/12))*Math.PI/12;
   const dx=Math.cos(angle),dy=Math.sin(angle),s=.5/Math.max(Math.abs(dx),Math.abs(dy));return [[[.5-dx*s,.5-dy*s],[.5+dx*s,.5+dy*s]]];
  }
 }
 return clone(item.icon);
}
function infer(example){
 if(!Array.isArray(example)||!example.length)return null;
 if(example.length===1){
  const p=example[0];let length=0;for(let i=1;i<p.length;i++)length+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);
  if(length===0)return 'dot';
  if(Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])/length>.97)return 'line';
 }
 const {normalize,distance}=require('./symbol-library');
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;for(const path of example)for(const p of path){l=Math.min(l,p[0]);r=Math.max(r,p[0]);t=Math.min(t,p[1]);b=Math.max(b,p[1]);}
 const round=Math.min(r-l,b-t)/Math.max(r-l,b-t)>.9;
 const scores=catalog.filter(x=>x.id!=='dot'&&x.id!=='line'&&x.icon.length===example.length&&!(x.id==='ellipse'&&round)&&!(x.id==='circle'&&!round)).map(x=>({id:x.id,d:distance(example,normalize(preview(x.id,example).map(p=>({points:p.map(q=>({x:q[0],y:q[1]}))}))),.08)})).sort((a,b)=>a.d-b.d);
 return scores[0]?.d<.045&&(!scores[1]||scores[1].d-scores[0].d>.025)?scores[0].id:null;
}
module.exports={choices,isKind,preview,infer};
