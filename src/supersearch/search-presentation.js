'use strict';
// Keep display policy separate from the native index and from the React screen.
function contentFilters(mode){return mode==='all'?['all','folders','notes','docs','pictures','pages']:mode==='files'?['all','folders','notes','docs','pictures']:[];}
function resultOrder(rows,sort){return sort==='newest'?rows.slice().sort((a,b)=>b.mtime-a.mtime||a.path.localeCompare(b.path)||a.page-b.page||a.key.localeCompare(b.key)):rows;}
function galleryRows(rows){const byPage=new Map();for(const row of rows){const key=JSON.stringify([row.path,row.page]);if(!byPage.has(key))byPage.set(key,row);}return [...byPage.values()];}
function hasTextQuery(mode){return mode!=='symbols'&&mode!=='dates';}
function sourceKey(mode,query){return mode==='stars'?(String(query||'').trim()?'stars:text':'stars:metadata'):mode;}
module.exports={contentFilters,resultOrder,galleryRows,sourceKey,hasTextQuery};
