'use strict';
// Cache only page identities and symbol IDs, never strokes or recognized text.
function decode(raw,signature){try{const v=JSON.parse(raw);return v?.version===1&&v.signature===signature&&v.files&&typeof v.files==='object'?v.files:{};}catch{return {};}}
async function refresh({files,signature,previous={},read,stamp,cancel=()=>false,progress=()=>{}}){
 const next=Object.create(null),hits=[];let failed=0,done=0,reused=0;
 for(const f of files){if(cancel())break;
  try{const a=await stamp(f.path);if(!a)throw Error('Unreadable file');let rows;
   const old=Object.prototype.hasOwnProperty.call(previous,f.path)?previous[f.path]:null;
   if(old&&!old.partial&&old.stamp===a&&Array.isArray(old.rows)&&old.rows.every(r=>Number.isInteger(r.page)&&r.page>=0&&Array.isArray(r.ids)&&r.ids.every(id=>typeof id==='string'))){rows=old.rows;reused++;}
   else {rows=await read(f,old?.rows??[]);if(cancel())break;if(await stamp(f.path)!==a)throw Error('File changed');}
   next[f.path]={stamp:a,rows};for(const row of rows)hits.push({path:f.path,mtime:f.mtime,...row});
  }catch{failed++;}
  done++;progress(done,files.length);
 }
 return {hits,failed,done,reused,complete:done===files.length&&failed===0,state:JSON.stringify({version:1,signature,files:next})};
}
// Keep independently verified completed work on partial discovery/scan.
// Old rows remain usable only when their stored file stamp still matches.
function mergeFiles(previous,scanned,{scope,complete}){
 const untouched=complete?Object.fromEntries(Object.entries(previous).filter(([p])=>scope&&p!==scope&&!p.startsWith(scope+'/'))):previous;
 return {...untouched,...scanned};
}
module.exports={decode,refresh,mergeFiles};