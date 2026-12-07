'use strict';
// Volatile gesture hint only: never OCR, upload or write from a pen callback.
let hint=null;
function offer(path,page,points,now=Date.now()){if(points.length<8)return false;const xs=points.map(p=>p.x),ys=points.map(p=>p.y),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);if(w<30||h<20||Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)>Math.min(w,h)*.2)return false;hint={path,page,at:now,points:points.map(p=>({x:p.x,y:p.y}))};return true;}
function peek(now=Date.now()){if(!hint||now-hint.at>300000||now<hint.at){hint=null;return null;}return {...hint};}
function clear(){hint=null;}
module.exports={offer,peek,clear};