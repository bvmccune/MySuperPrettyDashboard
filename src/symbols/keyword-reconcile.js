'use strict';
const {keywordId}=require('./symbol-keywords');
const {safe,unwrap}=require('./keyword-prototype');
// Only delete exact, uniquely indexed keywords explicitly recorded as ours.
// Never infer ownership from a reserved-looking prefix.
async function reconcile({path,page,owned,present,read,remove,guard}){
 if(!safe(path)||!Number.isInteger(page)||page<0)throw Error('Invalid page');
 const wanted=new Set(present),removed=[];
 async function rows(){const v=unwrap(await read(path,[page]));if(!Array.isArray(v)||v.some(x=>x.page!==page||typeof x.keyword!=='string'||!Number.isInteger(x.index)||x.index<0)||new Set(v.map(x=>x.index)).size!==v.length)throw Error('Unverified keyword indices');return v;}
 for(const k of new Set(owned)){if(wanted.has(k)||!keywordId(k))continue;
 const before=await rows(),matches=before.filter(x=>x.keyword===k);if(matches.length!==1)continue;
 await guard();const again=await rows();if(JSON.stringify(before)!==JSON.stringify(again))throw Error('Keyword metadata changed');
 await guard();unwrap(await remove(path,page,matches[0].index));const after=await rows();
 const expected=before.filter(x=>x.index!==matches[0].index).map(x=>x.keyword).sort();
 if(JSON.stringify(expected)!==JSON.stringify(after.map(x=>x.keyword).sort()))throw Error('Deletion not verified');
 removed.push(k);
 }return removed;
}
module.exports={reconcile};