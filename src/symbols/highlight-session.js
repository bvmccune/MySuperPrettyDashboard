'use strict';
// One volatile selection per page. Old highlights never qualify.
function createHighlightSession({now=Date.now,maxAge=120000}={}){
 let marks=[],key='',last=0,after=0,layer=null;
 function clear(){marks=[];key='';last=0;after=0;layer=null;}
 function stroke(loc,points,meta){
  const k=loc.path+'#'+loc.page,t=now();
  const strokeLayer=Number.isInteger(meta.layer)?meta.layer:0;
  if(k!==key||t-last>maxAge||t<last||(layer!==null&&layer!==strokeLayer))clear();
  if(meta.penType===11){
   if(after)clear();
   if(!Number.isInteger(meta.num)||points.length<2||marks.length>=32){clear();return;}
   // Pixel outline/width is read from saved native contours after saveCurrentNote.
   key=k;last=t;layer=strokeLayer;marks.push({num:meta.num,points,layer:strokeLayer});return;
  }
  // Keep a live selection through any taught stroke count. Inactivity,
  // context changes and unrelated intervening ink still invalidate it.
  if(marks.length){after++;last=t;}
 }
 function match(loc,id,strokes){
  if(!marks.length||key!==loc.path+'#'+loc.page||now()-last>maxAge||after!==strokes.length||!strokes.every(s=>Number.isInteger(s.num)&&(Number.isInteger(s.layer)?s.layer:0)===layer)){clear();return null;}
  const hint={kind:'highlight',path:loc.path,page:loc.page,symbolId:id,markers:marks,symbols:strokes.map(s=>({num:s.num,points:s.points,layer}))};
  clear();return hint;
 }
 return {stroke,match,clear,pending:()=>marks.length};
}
module.exports={createHighlightSession};
