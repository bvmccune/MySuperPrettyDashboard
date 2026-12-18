'use strict';
// Pending means a request might have been dispatched. Only the caller that
// reserved an entry and knows dispatch never started may discard it.
function createJournal(io){
 let state=null,tail=Promise.resolve();
 async function load(){
  if(state)return;
  const raw=await io.read(),v=raw==null?{version:1,entries:{}}:JSON.parse(raw);
  if(v?.version!==1||!v.entries||typeof v.entries!=='object'||Array.isArray(v.entries)||Object.values(v.entries).some(e=>!e||!['pending','created'].includes(e.status)||(e.id!==undefined&&(typeof e.id!=='string'||!e.id))||(e.status==='created'&&!e.id)))throw Error('Invalid task journal');
  state=v;
 }
 function serial(fn){const p=tail.then(async()=>{await load();return fn();});tail=p.catch(()=>{});return p;}
 async function persist(next){
  const encoded=JSON.stringify(next);
  try{if(await io.write(encoded)===false||await io.read()!==encoded)throw Error('Task journal write not verified');}
  catch{state=null;throw Error('Task journal write not verified');}
  state=next;
 }
 function keyValid(key){return typeof key==='string'&&key.startsWith('[')&&key.length<=4096;}
 return {
  get:key=>serial(()=>Object.prototype.hasOwnProperty.call(state.entries,key)?{...state.entries[key]}:undefined),
  put:(key,value)=>serial(async()=>{
   if(!keyValid(key)||!['pending','created'].includes(value.status)||(value.id!==undefined&&(typeof value.id!=='string'||!value.id))||(value.status==='created'&&!value.id))throw Error('Invalid transaction');
   const old=state.entries[key];if(old?.status==='created'||(old?.id&&old.id!==value.id))throw Error('Transaction already recorded');
   await persist({version:1,entries:{...state.entries,[key]:{status:value.status,...(value.id?{id:value.id}:{})}}});
  }),
  // Ordinary manual tasks may intentionally be repeated after confirmed
  // success. Only a known, verified manual transaction may be released.
  clearConfirmedManual:(key,id)=>serial(async()=>{
   let parsed;try{parsed=JSON.parse(key);}catch{throw Error('Invalid manual transaction');}
   if(!Array.isArray(parsed)||parsed.length!==2||parsed[0]!=='manual-v1'||!(/^[a-f0-9]{64}$/.test(parsed[1]))||typeof id!=='string'||!id)throw Error('Invalid manual transaction');
   const old=state.entries[key];if(!old||old.status!=='pending'||old.id!==id)throw Error('Manual transaction not confirmed');
   const entries={...state.entries};delete entries[key];await persist({version:1,entries});
  }),
  discardUnsent:key=>serial(async()=>{
   if(!keyValid(key))throw Error('Invalid transaction');
   const old=state.entries[key];if(!old||old.status!=='pending'||old.id)throw Error('Transaction cannot be discarded');
   const entries={...state.entries};delete entries[key];await persist({version:1,entries});
  })
 };
}
module.exports={createJournal};
