'use strict';
const {keywordId}=require('./symbol-keywords');
module.exports=(function keywordPrototype(){
 const labels={'boxed-x':'SS0001','boxed-check':'SS0002','crossed-circle':'SS0003'};
 function unwrap(r){if(r&&typeof r==='object'&&'success' in r){if(!r.success)throw Error(r.error?.message||'SDK failure');return r.result;}return r;}
 function safe(path){return typeof path==='string'&&/^\/storage\/emulated\/0\/(Note|Document)\/(?:[^/]+\/)*[^/]+\.note$/i.test(path)&&!path.split('/').some(p=>p==='..'||p==='.'||p.startsWith('.'));}
 async function register({path,page,hits,read,insert,guard,resolveLabel=id=>labels[id]}){
  if(!safe(path)||!Number.isInteger(page)||page<0)throw Error('Unsupported notebook path');
  const wanted=[...new Set(hits.map(h=>resolveLabel(h.id)).filter(k=>!!keywordId(k)))];
  async function current(){const rows=unwrap(await read(path,[page]));if(!Array.isArray(rows)||rows.some(r=>typeof r.keyword!=='string'||r.page!==page))throw Error('Unexpected keyword response; no further writes');return new Set(rows.map(r=>r.keyword));}
  let existing=await current(),added=[];
  for(const label of wanted){if(existing.has(label))continue;await guard();unwrap(await insert(path,page,label));existing=await current();if(!existing.has(label))throw Error('Insertion not verified: '+label);added.push(label);}
  return {wanted,added,keywords:[...existing]};
 }
 return {labels,unwrap,safe,register};
})();
