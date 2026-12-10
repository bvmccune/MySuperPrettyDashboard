'use strict';
const bounds=ss=>{let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(const s of ss)for(const p of s){l=Math.min(l,p.x);t=Math.min(t,p.y);r=Math.max(r,p.x);b=Math.max(b,p.y)}return {l,t,r,b,w:r-l,h:b-t};};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),span=b=>Math.max(b.w,b.h),gap=(a,b)=>Math.hypot(Math.max(0,a.l-b.r,b.l-a.r),Math.max(0,a.t-b.b,b.t-a.b));
const length=s=>s.slice(1).reduce((n,p,i)=>n+dist(s[i],p),0),straight=s=>dist(s[0],s[s.length-1])/Math.max(.001,length(s));
const close=s=>dist(s[0],s[s.length-1])/Math.max(.001,span(bounds([s])))<.35;
const normalize=(p,b)=>({x:(p.x-b.l)/b.w,y:(p.y-b.t)/b.h});
const inside=(p,pad=.12)=>p.x>=-pad&&p.x<=1+pad&&p.y>=-pad&&p.y<=1+pad;
function outline(ss){const b=bounds(ss);if(Math.min(b.w,b.h)<span(b)*.52||span(b)<12)return null;
 if(ss.length===1&&!close(ss[0]))return null;
 if(ss.length===2&&ss.some(s=>close(s)||straight(s)>.85))return null;
 const pts=ss.flatMap(s=>s.map(p=>normalize(p,b)));
 const edge=p=>Math.min(p.x,1-p.x,p.y,1-p.y);
 if(pts.filter(p=>edge(p)<.24).length<.84*pts.length)return null;
 const corners=[{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}];if(!corners.every(c=>pts.some(p=>dist(p,c)<.38)))return null;
 const sides=[p=>p.x<.23,p=>p.x>.77,p=>p.y<.23,p=>p.y>.77];if(!sides.every((f,i)=>pts.some(p=>f(p)&&(i<2?p.y:p.x)>.3&&(i<2?p.y:p.x)<.7)))return null;
 return b;}
function endpoints(s,b){let a=normalize(s[0],b),z=normalize(s[s.length-1],b);return {a,z,dx:z.x-a.x,dy:z.y-a.y};}
function intersection(a,z){const den=a.dx*z.dy-a.dy*z.dx;if(Math.abs(den)<.02)return null;const dx=z.a.x-a.a.x,dy=z.a.y-a.a.y,t=(dx*z.dy-dy*z.dx)/den,u=(dx*a.dy-dy*a.dx)/den;return {x:a.a.x+t*a.dx,y:a.a.y+t*a.dy,t,u};}
function markX(ss,b){const [a,z]=ss.map(s=>endpoints(s,b));if(!ss.every(s=>straight(s)>.72&&s.every(p=>inside(normalize(p,b)))))return false;
 if(![a,z].every(q=>Math.abs(q.dx)>.13&&Math.abs(q.dy)>.18&&Math.abs(q.dx/q.dy)>.2&&Math.abs(q.dx/q.dy)<4)||a.dx*a.dy*z.dx*z.dy>=0)return false;
 const p=intersection(a,z);return p&&p.t>.05&&p.t<.95&&p.u>.05&&p.u<.95&&p.x>.1&&p.x<.9&&p.y>.1&&p.y<.9;}
function markCheck(s,b){let p=s.map(q=>normalize(q,b));if(p[0].x>p[p.length-1].x)p=p.slice().reverse();const a=p[0],z=p[p.length-1];let k=0;for(let i=1;i<p.length;i++)if(p[i].y>p[k].y)k=i;const v=p[k];return k>0&&k<p.length-1&&inside(a,.18)&&a.x<.7&&v.x>a.x+.035&&v.y>a.y+.08&&v.x<1.02&&v.y<1.12&&z.x>v.x+.08&&z.x>.55&&z.x<1.85&&z.y<.06&&v.y-z.y>.35&&straight(p.slice(0,k+1))>.65&&straight(p.slice(k))>.74;}
function cross(ss){if(ss.length!==3)return false;for(let i=0;i<3;i++){const c=ss[i];if(!close(c)||straight(c)>.35)continue;const b=bounds([c]);if(Math.min(b.w,b.h)<span(b)*.45)continue;const area=Math.abs(c.reduce((sum,p,k)=>{const q=c[(k+1)%c.length];return sum+(p.x-b.l)*(q.y-b.t)-(q.x-b.l)*(p.y-b.t);},0))/(2*b.w*b.h);if(area<.58||area>.90)continue;const lines=ss.filter((_,j)=>i!==j);if(!lines.every(s=>straight(s)>.70))continue;const [a,z]=lines.map(s=>endpoints(s,b));const vertical=q=>Math.abs(q.dy)>.75&&Math.abs(q.dx)<.45,horizontal=q=>Math.abs(q.dx)>.75&&Math.abs(q.dy)<.55; if(!(vertical(a)&&horizontal(z)||vertical(z)&&horizontal(a)))continue;const p=intersection(a,z);if(p&&p.x>.12&&p.x<.88&&p.y>.12&&p.y<.88&&p.t>.08&&p.t<.92&&p.u>.08&&p.u<.92)return true;}return false;}
function classify(ss){if(cross(ss))return 'crossed-circle';for(const marks of [2,1]){const n=ss.length-marks;if(n!==1&&n!==2)continue;for(let i=0;i<ss.length;i++){for(const j of n===1?[-1]:Array.from({length:ss.length-i-1},(_,k)=>k+i+1)){const b=outline(j<0?[ss[i]]:[ss[i],ss[j]]);if(!b)continue;const rest=ss.filter((_,k)=>k!==i&&k!==j);if(marks===2?markX(rest,b):markCheck(rest[0],b))return marks===2?'boxed-x':'boxed-check';}}}return null;}
function scan(input){const a=input.map((s,i)=>({...s,i})).filter(s=>s.points?.length>=2).map(s=>({...s,b:bounds([s.points])}));const parent=a.map((_,i)=>i);function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i;}
 const proximity=require("./spatial").connect(a,(i,j)=>{parent[root(i)]=root(j);});
 const groups=new Map();for(let i=0;i<a.length;i++){const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(a[i]);}
 const hits=[];let evaluated=0;
 function tryGroup(g){if(g.length<2||g.length>5)return null;const ss=g.map(s=>s.points);evaluated++;let id=classify(ss),ambiguous=false;if(!id&&g.length===5){for(let k=0;k<g.length;k++){if(span(g[k].b)>.35*span(bounds(ss)))continue;const sub=ss.filter((_,i)=>i!==k);if(classify(sub)==='boxed-x'){id='boxed-x';ambiguous=true;break;}}}if(!id)return null;return {id,bounds:bounds(ss),strokes:ss,strokeIds:g.map(s=>s.i),...(ambiguous?{ambiguous:true}:{})};}
 for(const g of groups.values()){const whole=tryGroup(g);if(whole){hits.push(whole);continue;}if(g.length<=3||g.length>40)continue; // split merged neighbors in acquisition order, requiring full coverage
 const dp=Array(g.length+1).fill(null);dp[0]=[];for(let i=0;i<g.length;i++)if(dp[i])for(let n=2;n<=5&&i+n<=g.length;n++){const h=tryGroup(g.slice(i,i+n));if(h&&(!dp[i+n]||dp[i+n].length<dp[i].length+1))dp[i+n]=[...dp[i],h];}if(dp[g.length])hits.push(...dp[g.length]);}
 return {hits,evaluated,groups:groups.size,...proximity};}
module.exports={scan,classify};
