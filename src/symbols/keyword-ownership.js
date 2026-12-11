'use strict';
const {keywordId}=require('./symbol-keywords');
const RESET='empty-taught-library-2026-12-11';
const clone=x=>JSON.parse(JSON.stringify(x));
function decode(raw){
 const v=raw==null?{version:1,pages:{}}:JSON.parse(raw);
 if(v?.version!==1||!v.pages||typeof v.pages!=='object'||Array.isArray(v.pages)||Object.entries(v.pages).some(([key,a])=>{try{const ids=JSON.parse(key);return !Array.isArray(ids)||ids.length!==2||ids.some(x=>typeof x!=='string'||!x||x.length>256)||!Array.isArray(a)||a.some(k=>!keywordId(k));}catch{return true;}}))throw Error('Invalid ownership storage');
 if(v.reset&&(v.reset.id!==RESET||!v.reset.pages||typeof v.reset.pages!=='object'||!v.reset.operations||typeof v.reset.operations!=='object'))throw Error('Invalid cleanup journal');
 return v;
}
function createOwnership(io){
 let state=null,tail=Promise.resolve();
 async function load(){state=decode(await io.read());}
 async function save(next){const raw=JSON.stringify(next);try{if(await io.write(raw)===false||await io.read()!==raw)throw Error('Unverified ownership write');}catch{state=null;throw Error('Symbol ownership was not saved');}state=next;}
 function serial(fn){const p=tail.then(async()=>{await load();return fn();});tail=p.catch(()=>{});return p;}
 function key(f,p){if(typeof f!=='string'||!f||f.length>256||typeof p!=='string'||!p||p.length>256)throw Error('Invalid page identity');return JSON.stringify([f,p]);}
 return {
  get:(f,p)=>serial(()=>[...(state.pages[key(f,p)]??[])]),
  snapshot:()=>serial(()=>clone(state)),
  change:(f,p,add=[],remove=[])=>serial(async()=>{const k=key(f,p);if(add.some(x=>!keywordId(x)))throw Error('Invalid keyword');const next={...state,pages:{...state.pages}};const a=[...new Set([...(next.pages[k]??[]),...add])].filter(x=>!remove.includes(x));if(a.length)next.pages[k]=a;else delete next.pages[k];await save(next);}),
  freezeReset:(retired,next=4)=>serial(async()=>{
   if(!state.reset){const ids=[...new Set([...retired,...Object.values(state.pages).flat().map(keywordId)].filter(Boolean))];await save({...state,reset:{id:RESET,retired:ids,pages:clone(state.pages),operations:{},status:'pending',removed:0,audit:{complete:false,unverified:0,next:Math.max(next,...ids.map(id=>Number(id.slice(2))+1))}}});}
   return clone(state.reset);
  }),
  updateReset:update=>serial(async()=>{if(!state.reset)throw Error('Symbol cleanup was not initialized');const reset=typeof update==='function'?update(clone(state.reset)):{...state.reset,...update};if(reset.id!==RESET)throw Error('Invalid cleanup journal');await save({...state,reset});return clone(reset);}),
 };
}
module.exports={createOwnership,decode,RESET};
