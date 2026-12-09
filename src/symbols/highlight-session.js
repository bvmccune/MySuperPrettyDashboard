'use strict';
// One volatile selection per page. Old highlights never qualify.
function createHighlightSession({now=Date.now,maxAge=120000}={}){
 let marks=[],key='',last=0,after=0;
 function clear(){marks=[];key='';last=0;after=0;}
 function stroke(loc,points,meta){
  const k=loc.path+'#'+loc.page,t=now();
  if(k!==key||t-last>maxAge||t<last)clear();
  if(meta.penType===11){
   if(after)clear();
   if(!Number.isInteger(meta.num)||!Number.isFinite(meta.radius)||meta.radius<2||meta.radius>100||points.length<2||points.length>2048||marks.length>=32){clear();return;}
   key=k;last=t;marks.push({num:meta.num,points,radius:meta.radius});return;
  }
  if(marks.length&&++after>5)clear();
 }
 function match(loc,id,strokes){
  if(!marks.length||key!==loc.path+'#'+loc.page||now()-last>maxAge||after!==strokes.length||!strokes.every(s=>Number.isInteger(s.num))){clear();return null;}
  const hint={kind:'highlight',path:loc.path,page:loc.page,symbolId:id,markers:marks,symbols:strokes.map(s=>({num:s.num,points:s.points}))};
  clear();return hint;
 }
 return {stroke,match,clear,pending:()=>marks.length};
}
module.exports={createHighlightSession};
