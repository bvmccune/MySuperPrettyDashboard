const {createEngine}=require('./event-engine');
const {scan}=require('./three-symbols');
const {match}=require('./symbol-library');
const {createStore}=require('./private-library');
const {createAutomation}=require('./task-automation');
const hints=require('./task-gesture');
const highlights=require('./highlight-session').createHighlightSession();
const {createIdleReconciler}=require('./idle-reconcile');
const {nativeKeyword}=require('./symbol-keywords');
const {safe,unwrap}=require('./keyword-prototype');
let engine,store,ready,automation,reconciler,activeSdk,taskStatus='',keywordStatus='';
let tail=Promise.resolve(),pendingConversion=null,conversionStatus='';
let motionSubscription=null,motionSeen=false,penDown=false;
function startMotion(sdk){if(motionSubscription)return;try{motionSubscription=sdk.PluginManager.registerMotionListener(1,{onMsg:m=>{const action=m?.action;if(!Number.isInteger(action))return;motionSeen=true;if(action===0||action===2){if(!penDown){penDown=true;pendingConversion=null;automation?.invalidate();reconciler?.invalidate();}}else if(action===1||action===3){penDown=false;}}});}catch{motionSeen=false;}}
function stopMotion(){try{motionSubscription?.remove();}catch{}motionSubscription=null;motionSeen=false;penDown=false;}
function invalidateTask(){hints.clear();automation?.invalidate();}
function invalidate(){pendingConversion=null;highlights.clear();invalidateTask();reconciler?.invalidate();}
function initialize(sdk,native){
 if(!engine){
  activeSdk=sdk;
  store=createStore({read:()=>native.loadSymbolLibrary(),write:v=>native.saveSymbolLibrary(v)});
  automation=createAutomation({
   preview:(...args)=>require('./task-preview').previewCurrentTask(...args),
   submit:(draft,cancel)=>require('./task-preview').submitConfirmedTask(draft,cancel,true),
   enabled:()=>store.enabled()&&store.autoTasks()&&Object.keys(store.routes()).length>0,
   routes:()=>store.routes(),
   ready:()=>!penDown&&!engine?.snapshot().busy,
   onStatus:s=>{taskStatus=s;}
  });
  reconciler=createIdleReconciler({
   capture:async()=>{const path=unwrap(await sdk.PluginCommAPI.getCurrentFilePath()),page=unwrap(await sdk.PluginCommAPI.getCurrentPageNum());return safe(path)&&Number.isInteger(page)&&page>=0?{path,page}:null;},
   reconcile:async(page,cancel)=>{
    const pending=pendingConversion;pendingConversion=null;
    if(pending&&pending.loc.path===page.path&&pending.loc.page===page.page&&!cancel()){
     const definition=store.list().find(s=>s.id===pending.id&&s.live!==false&&s.convert===true);
     if(definition&&motionSeen&&!penDown){
      const result=await require('./digital-convert').convertSymbolPage(page,[definition],()=>cancel()||penDown||!motionSeen,{id:pending.id,strokes:pending.strokes});
      if(result.status==='recovery'){conversionStatus='Conversion stopped. An original notebook recovery copy is available.';return [];}
      if(result.status==='converted'){conversionStatus='Digital symbol saved and verified';return [];}
     }
    }
    const removed=await require('./owned-keywords').reconcileCurrentPage(store.list(),cancel,page).catch(()=>[]);
    if(!cancel())await require('./historical-search').refreshActiveSymbolFile(page,cancel);
    return removed;
   },
   enabled:()=>store.enabled(),busy:()=>penDown||engine?.snapshot().busy||automation.busy(),
   onStatus:s=>{keywordStatus=s;}
  });
  const definition=id=>store.list().find(x=>x.id===id);
  const label=id=>{const s=definition(id);return s?.live!==false&&s?.registerKeyword?nativeKeyword(s):undefined;};
  engine=createEngine(sdk,strokes=>{
   const live=store.list().filter(s=>s.live!==false);const result=scan(strokes);result.hits=result.hits.filter(h=>live.some(s=>s.id===h.id&&!s.example));
   if(!result.hits.length){const id=match(strokes,live);if(id)result.hits=[{id,strokeIds:strokes.map((_,i)=>i)}];}
   return result;
  },label,require('./owned-keywords').registerOwned,(loc,points,meta)=>{
   if(Object.keys(store.routes()).length){highlights.stroke(loc,points,meta);if(meta.penType===11&&store.autoTasks())taskStatus=highlights.pending()?'Highlight received; draw an assigned task symbol':'Marker could not be selected';}
  },()=>{invalidateTask();reconciler.activity();},(loc,id,strokes)=>{
   const hadHighlight=highlights.pending()>0;const hint=highlights.match(loc,id,strokes);if(hint&&store.routes()[id])automation.offer(hint);else if(hadHighlight&&store.autoTasks())taskStatus=store.routes()[id]?'Highlight and symbol did not form a verified selection':'Recognized symbol has no task-list assignment';
   if(definition(id)?.convert===true&&motionSeen&&!penDown)pendingConversion={loc,id,strokes:strokes.map(s=>({num:s.num,points:s.points}))};
  },()=>{highlights.clear();pendingConversion=null;});
  ready=loadLibrary();
 }
 return engine;
}
function loadLibrary(){return store.init().then(enabled=>{if(enabled){startMotion(activeSdk);engine.start();engine.enable(true);}return true;}).catch(()=>false);}
let retry=null;
async function requireReady(){if(!store)throw Error('Private symbol storage unavailable');if(await ready)return;if(!retry){retry=loadLibrary().finally(()=>{retry=null;});ready=retry;}if(!await ready)throw Error('Private symbol storage unavailable');}
function change(fn){invalidate();const run=tail.then(async()=>{await requireReady();invalidate();return fn();});tail=run.catch(()=>{});return run;}
function setEnabled(v){return change(async()=>{if(!v){engine.enable(false);stopMotion();}await store.setEnabled(v);if(v){startMotion(activeSdk);engine.start();engine.enable(true);}});}
async function list(){await requireReady();return store.list();}
function add(strokes){return change(()=>store.add(strokes));}
function retrain(id,strokes){return change(()=>store.retrain(id,strokes));}
function remove(id){return change(()=>store.remove(id));}
function snapshot(){return {...(engine?.snapshot()??{enabled:false}),autoTasks:store?.autoTasks()??false,taskStatus,keywordStatus,conversionStatus};}
async function routes(){await requireReady();return store.routes();}
function setRoute(id,value){return change(()=>store.setRoute(id,value));}
function setOptions(id,options){return change(()=>store.setOptions(id,options));}
function setAutoTasks(v){return change(async()=>{await store.setAutoTasks(v);taskStatus='';});}
module.exports={initialize,setEnabled,snapshot,list,add,retrain,remove,routes,setRoute,setAutoTasks,setOptions};
