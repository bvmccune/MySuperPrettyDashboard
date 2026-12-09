'use strict';
// Reuse by stable page identity + full saved stroke-content digest; cache empty pages too.
async function refreshPages({revs,previous=[],read,cancel=()=>false}){
 if(!Array.isArray(revs)||revs.some(r=>!Number.isInteger(r.page)||r.page<0||typeof r.rev!=='string'||!r.rev))throw Error('Invalid page revisions');
 const old=new Map(previous.filter(r=>typeof r.rev==='string'&&Array.isArray(r.ids)).map(r=>[r.rev,r.ids]));
 const rows=[];let reused=0;
 for(const p of revs){
  if(cancel())throw Error('Cancelled');
  let ids=old.get(p.rev);
  if(ids){reused++;}else ids=await read(p);
  if(cancel()||!Array.isArray(ids)||ids.some(id=>typeof id!=='string'))throw Error('Incomplete page scan');
  rows.push({page:p.page,rev:p.rev,ids:[...new Set(ids)]});
 }
 return {rows,reused};
}
module.exports={refreshPages};