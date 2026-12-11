'use strict';
const {unwrap,safe}=require('./keyword-prototype');
async function readPage(sdk,path,page,cancel=()=>false){
 if(cancel())throw Error('Cancelled');if(!safe(path)||!Number.isInteger(page)||page<0)throw Error('Unsupported page');
 const {PluginFileAPI:file,PluginCommAPI:comm}=sdk,size=unwrap(await file.getPageSize(path,page));
 if(!Number.isFinite(size?.width)||!Number.isFinite(size?.height)||size.width<=0||size.height<=0)throw Error('Unsupported geometry');
 const els=unwrap(await file.getElements(page,path));if(!Array.isArray(els))throw Error('Unreadable page');
 try{
  const out=[];
  for(const e of els){
   if(cancel())throw Error('Cancelled');if(e.type!==0||e.stroke?.penType===11)continue;if(!Number.isInteger(e.layerNum)||e.layerNum<0)throw Error('Unsupported layer');
   const a=e.stroke?.points;if(!a)throw Error('Missing stroke');const n=unwrap(await a.size());if(!Number.isSafeInteger(n)||n<1)throw Error('Unsupported stroke');
   const raw=[];for(let offset=0;offset<n;offset+=500){if(cancel())throw Error('Cancelled');const count=Math.min(500,n-offset),part=unwrap(await a.getRange(offset,count));if(!Array.isArray(part)||part.length!==count)throw Error('Invalid coordinates');raw.push(...part);}
   if(raw.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>size.width||p.y<0||p.y>size.height))throw Error('Invalid coordinates');
   out.push({layer:e.layerNum,points:raw.map(p=>({x:p.x,y:p.y}))});
  }
  return out;
 }finally{for(const e of els){try{if(typeof e.recycle==='function')await e.recycle();else if(e.uuid)await comm.recycleElement(e.uuid);}catch{}}}
}
module.exports={readPage};
