'use strict';
// Read-only geometry helper for future explicit task gesture. No OCR or task writes.
function enclosed(loop,strokes){if(loop.length<8)return [];const xs=loop.map(p=>p.x),ys=loop.map(p=>p.y),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);if(w<30||h<20||Math.hypot(loop[0].x-loop.at(-1).x,loop[0].y-loop.at(-1).y)>Math.min(w,h)*.2)return [];function inside(p){let c=false;for(let i=0,j=loop.length-1;i<loop.length;j=i++){const a=loop[i],b=loop[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)c=!c;}return c;}return strokes.filter(s=>s.points.length>1&&s.points.every(inside));}
module.exports={enclosed};
