'use strict';
// Pure highlight selection. Inputs are normalized page pixels; no SDK handles or personal data.
// Each marker defines a separate band. Reject partial strokes and ambiguous line crossings.
function box(points){let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(const p of points){l=Math.min(l,p.x);r=Math.max(r,p.x);t=Math.min(t,p.y);b=Math.max(b,p.y);}return {l,t,r,b};}
function distance(p,a,b){const x=b.x-a.x,y=b.y-a.y,d=x*x+y*y,k=d?Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/d)):0;return Math.hypot(p.x-a.x-k*x,p.y-a.y-k*y);}
function covered(p,m){
 if(m.contours?.length)return m.contours.some(contour=>{
  let inside=false;for(let i=0,j=contour.length-1;i<contour.length;j=i++){
   const a=contour[i],b=contour[j];if(distance(p,a,b)<=.75)return true;
   if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }return inside;
 });
 for(let i=1;i<m.points.length;i++)if(distance(p,m.points[i-1],m.points[i])<=m.radius)return true;return false;
}
function selectHighlighted(strokes,markers,symbolIndices){
 if(!markers.length||markers.length>32||!symbolIndices.length)return null;
 if(markers.some(m=>!Number.isFinite(m.radius)||m.radius<=0||m.points.length<2))return null;
 const skip=new Set(symbolIndices),selected=[],used=new Set();
 const boxes=markers.map(m=>{if(m.bounds)return m.bounds;const b=box(m.points);return {l:b.l-m.radius,r:b.r+m.radius,t:b.t-m.radius,b:b.b+m.radius};});
 // Reject a marker drawn vertically or across multiple line bands, not ordinary line highlighting.
 if(markers.some((m,i)=>{const b=boxes[i];return b.r-b.l<2*m.radius||b.b-b.t>4*m.radius;}))return null;
 for(let i=0;i<strokes.length;i++){
  const s=strokes[i];if(skip.has(i)||s.marker||s.visible===false||!s.points.length)continue;
  const b=box(s.points),near=boxes.map((m,j)=>b.r>=m.l&&b.l<=m.r&&b.b>=m.t&&b.t<=m.b?j:-1).filter(j=>j>=0);
  if(!near.length)continue;
  let hit=0;const sample=s.points.filter((_,k)=>k%Math.max(1,Math.floor(s.points.length/128))===0);
  const matched=new Set();
  for(const p of sample){const ms=near.filter(j=>covered(p,markers[j]));if(ms.length){hit++;ms.forEach(j=>matched.add(j));}}
  if(!hit)continue;
  const ratio=hit/sample.length;
  // A tiny accidental overlap is ignored; an uncertain partially covered stroke fails closed.
  if(ratio<.15)continue;
  if(ratio<.8){
   // Large handwritten letters may extend above/below a horizontal marker. Accept only
   // a stroke centered on exactly one marker band with its entire horizontal extent covered.
   const center={x:(b.l+b.r)/2,y:(b.t+b.b)/2};
   const bands=near.filter(j=>{const m=markers[j],mb=boxes[j];return covered(center,m)&&b.l>=mb.l&&b.r<=mb.r&&b.b-b.t<=4*m.radius;});
   if(bands.length!==1||matched.size!==1||!matched.has(bands[0]))return null;
  }
  selected.push(i);matched.forEach(j=>used.add(j));
 }
 if(!selected.length||used.size!==markers.length)return null;
 return {textIndices:selected,symbolIndices};
}
module.exports={selectHighlighted,box};
