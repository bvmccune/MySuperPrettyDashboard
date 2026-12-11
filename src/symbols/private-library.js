'use strict';
const {teach,match,normalize}=require('./symbol-library');
const digital=require('./digital-templates');
const RESET='empty-taught-library-2026-12-11';
const legacy=[{id:'boxed-x',keyword:'SS0001',name:'Square with X'},{id:'boxed-check',keyword:'SS0002',name:'Square with check'},{id:'crossed-circle',keyword:'SS0003',name:'Circle with cross'}];
const clone=x=>JSON.parse(JSON.stringify(x));
const idPattern=/^custom-[0-9]+$/;
const legacyId=/^(boxed-x|boxed-check|crossed-circle|custom-[0-9]+)$/;
const validName=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=64&&!/[\u0000-\u001f\u007f]/.test(v);
const validExample=e=>Array.isArray(e)&&e.length>0&&e.every(a=>Array.isArray(a)&&a.length>0&&a.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=-1e-12&&n<=1+1e-12)));
function normalizeRoute(value){
 if(value==null||value===''||value?.kind==='none')return {kind:'none'};
 if(typeof value==='string')value={kind:'list',id:value};
 if(value?.kind==='inbox')return {kind:'inbox'};
 if(value?.kind==='list'&&typeof value.id==='string'&&value.id.length>0&&value.id.length<=256&&!/[\u0000-\u001f\u007f]/.test(value.id)&&(value.name===undefined||validName(value.name)))return {kind:'list',id:value.id,...(value.name===undefined?{}:{name:value.name})};
 throw Error('Invalid task destination');
}
const validRoute=value=>{try{normalizeRoute(value);return true;}catch{return false;}};
const validOptions=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o).every(([id,v])=>idPattern.test(id)&&v&&validName(v.name)&&['registerKeyword','searchable','live','convert'].every(k=>typeof v[k]==='boolean')&&digital.isKind(v.digitalKind)&&(v.convert!==true||v.digitalKind!==null));
function fresh(next=4,previous=null){return {version:2,next,enabled:false,autoTasks:false,custom:[],routes:{},options:{},migration:{id:RESET,cacheReset:false,retired:previous?[...legacy,...previous.custom.map(x=>({id:x.id,keyword:x.keyword,name:previous.options?.[x.id]?.name??('Symbol '+x.id.slice(7))}))]:[],previousLibrary:previous,cleanup:{status:previous?'pending':'complete',operations:{},removed:0,unresolved:0}}};}
function validLegacy(s){return s?.version===1&&Number.isSafeInteger(s.next)&&s.next>=4&&s.next<=1000000&&typeof s.enabled==='boolean'&&Array.isArray(s.disabled)&&s.disabled.every(x=>legacy.some(d=>d.id===x))&&Array.isArray(s.custom)&&s.custom.every(x=>idPattern.test(x.id)&&x.keyword==='SS'+x.id.slice(7).padStart(4,'0')&&Number(x.id.slice(7))<s.next&&validExample(x.example))&&new Set(s.custom.map(x=>x.id)).size===s.custom.length&&(s.examples===undefined||s.examples&&Object.entries(s.examples).every(([id,e])=>legacyId.test(id)&&validExample(e)))&&(s.routes===undefined||s.routes&&Object.entries(s.routes).every(([id,v])=>legacyId.test(id)&&validRoute(v)))&&(s.options===undefined||s.options&&Object.entries(s.options).every(([id,v])=>legacyId.test(id)&&v&&validName(v.name)&&typeof v.registerKeyword==='boolean'&&typeof v.searchable==='boolean'));}
function valid(s){return !!(s?.version===2&&Number.isSafeInteger(s.next)&&s.next>=4&&s.next<=1000000&&typeof s.enabled==='boolean'&&typeof s.autoTasks==='boolean'&&Array.isArray(s.custom)&&s.custom.every(x=>idPattern.test(x.id)&&x.keyword==='SS'+x.id.slice(7).padStart(4,'0')&&Number(x.id.slice(7))<s.next&&validExample(x.example))&&new Set(s.custom.map(x=>x.id)).size===s.custom.length&&validOptions(s.options)&&s.routes&&typeof s.routes==='object'&&!Array.isArray(s.routes)&&Object.entries(s.routes).every(([id,v])=>s.custom.some(x=>x.id===id)&&validRoute(v)&&v?.kind!=='none')&&s.migration?.id===RESET&&typeof s.migration.cacheReset==='boolean'&&Array.isArray(s.migration.retired)&&s.migration.retired.every(x=>legacyId.test(x.id)&&/^SS[0-9]{4,6}$/.test(x.keyword))&&(s.migration.previousLibrary===null||validLegacy(s.migration.previousLibrary))&&s.migration.cleanup&&['pending','running','complete','blocked'].includes(s.migration.cleanup.status)&&s.migration.cleanup.operations&&typeof s.migration.cleanup.operations==='object');}
function createStore(io){
 let state=fresh(),ready=false,tail=Promise.resolve();
 const list=()=>!ready?[]:state.custom.map(x=>{const o=state.options[x.id];return {...clone(x),icon:clone(x.example),name:o?.name??('Symbol '+x.id.slice(7)),registerKeyword:o?.registerKeyword??true,searchable:o?.searchable??true,live:o?.live??true,convert:o?.convert??false,digitalKind:o?.digitalKind??null,digitalIcon:digital.preview(o?.digitalKind??null,x.example)};});
 async function persist(next){
  if(!valid(next))throw Error('Invalid symbol library');const encoded=JSON.stringify(next);
  try{if(await io.write(encoded)===false||await io.read()!==encoded)throw Error('Unverified write');}catch{ready=false;throw Error('Symbol settings were not saved');}
  state=next;
 }
 async function init(){
  ready=false;const raw=await io.read();let s=raw==null?fresh():JSON.parse(raw);
  if(s?.version===1){if(!validLegacy(s))throw Error('Invalid symbol library');const reset=io.prepareReset?await io.prepareReset(s):null;s=fresh(Math.max(s.next,reset?.next??4),s);await persist(s);}
  else if(raw==null){const reset=io.prepareReset?await io.prepareReset(null):null;s=fresh(reset?.next??4);await persist(s);}
  if(!valid(s))throw Error('Invalid symbol library');state=s;
  if(!s.migration.cacheReset&&io.resetCaches){await io.resetCaches();s={...s,migration:{...s.migration,cacheReset:true}};await persist(s);}
  ready=true;return state.enabled;
 }
 function change(fn){const run=tail.then(async()=>{if(!ready)throw Error('Library unavailable');await persist(fn(clone(state)));return list();});tail=run.catch(()=>{});return run;}
 function route(s,id,value){const value2=normalizeRoute(value);s.routes={...s.routes};if(value2.kind==='none')delete s.routes[id];else s.routes[id]=value2;}
 function optionsFor(x){return {name:x.name,registerKeyword:x.registerKeyword,searchable:x.searchable,live:x.live,convert:x.convert,digitalKind:x.digitalKind};}
 return {
  init,list,isReady:()=>ready,
  migration:()=>ready?clone(state.migration):null,
  updateMigration:update=>change(s=>{const next=typeof update==='function'?update(clone(s.migration)):{...s.migration,...update};s.migration=next;return s;}),
  setOptions:(id,options)=>change(s=>{
   const old=list().find(x=>x.id===id);if(!old)throw Error('Unknown symbol');
   const next={...optionsFor(old)};for(const key of ['name','registerKeyword','searchable','live','convert','digitalKind'])if(Object.prototype.hasOwnProperty.call(options,key))next[key]=options[key];
   if(!validName(next.name)||['registerKeyword','searchable','live','convert'].some(k=>typeof next[k]!=='boolean')||!digital.isKind(next.digitalKind))throw Error('Invalid symbol settings');
   if(next.convert&&next.digitalKind===null)throw Error('Choose a digital output before enabling conversion');
   if(list().some(x=>x.id!==id&&x.name.toLowerCase()===next.name.toLowerCase()))throw Error('Symbol name already exists');
   s.options[id]=next;if(Object.prototype.hasOwnProperty.call(options,'route'))route(s,id,options.route);return s;
  }),
  routes:()=>ready?clone(state.routes):{},
  setRoute:(id,value)=>change(s=>{if(!list().some(x=>x.id===id))throw Error('Unknown symbol');route(s,id,value);return s;}),
  autoTasks:()=>ready&&state.autoTasks,setAutoTasks:v=>change(s=>({...s,autoTasks:v===true})),
  enabled:()=>ready&&state.enabled,setEnabled:v=>change(s=>({...s,enabled:v===true})),
  add:strokes=>change(s=>{
   if(match(strokes,list()))throw Error('Similar symbol already exists');const x=teach(strokes,s.next++),digitalKind=digital.infer(x.example);
   s.custom.push({id:x.id,keyword:x.keyword,example:x.example});s.options[x.id]={name:'Symbol '+x.id.slice(7),registerKeyword:true,searchable:true,live:true,convert:false,digitalKind};return s;
  }),
  retrain:(id,strokes)=>change(s=>{
   const old=list().find(x=>x.id===id);if(!old)throw Error('Unknown symbol');if(match(strokes,list().filter(x=>x.id!==id)))throw Error('Similar symbol already exists');
   const example=normalize(strokes);s.custom=s.custom.map(x=>x.id===id?{...x,example}:x);
   // An explicitly chosen output stays selected; a previously unassigned output
   // may acquire a conservative suggestion. Conversion remains its own option.
   s.options[id]={...optionsFor(old),digitalKind:old.digitalKind??digital.infer(example)};return s;
  }),
  remove:id=>change(s=>{if(!s.custom.some(x=>x.id===id))throw Error('Unknown symbol');delete s.routes[id];delete s.options[id];s.custom=s.custom.filter(x=>x.id!==id);return s;}),
 };
}
module.exports={createStore,valid,validExample,normalizeRoute,RESET};
