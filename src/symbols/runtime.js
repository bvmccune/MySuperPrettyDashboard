const {createEngine}=require('./event-engine');
const {match,strokeCounts}=require('./symbol-library');
const {createStore}=require('./private-library');
const {createAutomation}=require('./task-automation');
const {isAssigned}=require('./task-route');
const {prepareSymbolReset,resetSymbolOccurrenceCache}=require('./symbol-reset');
const highlights=require('./highlight-session').createHighlightSession();
const {createIdleReconciler}=require('./idle-reconcile');
const {nativeKeyword}=require('./symbol-keywords');
const {safe,unwrap}=require('./keyword-prototype');
let engine,store,ready,automation,reconciler,activeSdk,taskStatus='',keywordStatus='';
let tail=Promise.resolve(),pendingConversions=[],conversionStatus='';
let motionSubscription=null,lifeSubscription=null,motionSeen=false,penDown=false;
let taskOperation={phase:'idle',message:'',sequence:0},taskHistory=[];
let cleanupStatus='',cleanup=null,cleanupRun=null,cleanupGeneration=0;
const subscribers=new Set();
function emit(){const value=snapshot();for(const listener of subscribers)try{listener(value);}catch{}}
function subscribe(listener){if(typeof listener!=='function')throw Error('Invalid symbol listener');subscribers.add(listener);try{listener(snapshot());}catch{}return()=>subscribers.delete(listener);}
function updateTask(message,operation){
 if(operation){
  const value={...operation,message};taskHistory=taskHistory.filter(item=>item.sequence!==value.sequence).concat(value).slice(-8);
  if(value.sequence>=taskOperation.sequence){taskOperation=value;taskStatus=message;}
 }else taskStatus=message;
 emit();
}
function startMotion(sdk){if(motionSubscription)return;try{motionSubscription=sdk.PluginManager.registerMotionListener(1,{onMsg:m=>{
 const action=m?.action;if(!Number.isInteger(action))return;
 // Finger interaction with Settings is not a writing-pen gesture.
 const stylus=m.toolType===2||(Array.isArray(m.pointers)&&m.pointers.some(pointer=>pointer?.toolType===2));
 if(!stylus&&!(action===3&&penDown))return;
 motionSeen=true;if(action===0||action===2){if(!penDown){penDown=true;reconciler?.invalidate();}}else if(action===1||action===3){penDown=false;}
}});}catch{motionSeen=false;keywordStatus='Pen motion monitoring is unavailable.';emit();}}
function stopMotion(){try{motionSubscription?.remove();}catch{}motionSubscription=null;motionSeen=false;penDown=false;}
function invalidateTask(){automation?.invalidate();}
function invalidate(){pendingConversions=[];highlights.clear();invalidateTask();reconciler?.invalidate();}
function initialize(sdk,native){
 if(!engine){
  activeSdk=sdk;
  store=createStore({read:()=>native.loadSymbolLibrary(),write:v=>native.saveSymbolLibrary(v),prepareReset:previous=>prepareSymbolReset(native,previous),resetCaches:()=>resetSymbolOccurrenceCache(native)});
  const timer=require('./notebook-timer').notebookTimer(native);
  automation=createAutomation({
   ...timer,
   preview:(...args)=>require('./task-preview').previewCurrentTask(...args),
   submit:(draft,cancel)=>require('./task-preview').submitConfirmedTask(draft,cancel,true),
   enabled:()=>store.enabled()&&store.autoTasks()&&Object.values(store.routes()).some(isAssigned),
   routes:()=>store.routes(),
   ready:()=>!penDown&&!engine?.snapshot().busy,
   onStatus:updateTask,
  });
  reconciler=createIdleReconciler({
   ...timer,
   capture:async()=>{const path=unwrap(await sdk.PluginCommAPI.getCurrentFilePath()),page=unwrap(await sdk.PluginCommAPI.getCurrentPageNum());return safe(path)&&Number.isInteger(page)&&page>=0?{path,page}:null;},
   reconcile:async(page,cancel)=>{
    const pending=pendingConversions.filter(item=>item.loc.path===page.path&&item.loc.page===page.page);
    if(pendingConversions.length&&!pending.length)conversionStatus='Notebook page changed before conversion.';
    pendingConversions=[];
    if(pending.length&&!cancel()&&motionSeen&&!penDown){
     const definitions=store.list().filter(s=>s.live!==false&&s.convert===true&&pending.some(item=>item.id===s.id));
     const result=await require('./digital-convert').convertSymbolPage(page,definitions,()=>cancel()||penDown||!motionSeen,pending);
     if(result.status==='recovery'){conversionStatus=(result.reason||'Conversion stopped')+'. Original recovery copy available.';emit();return [];}
     if(result.status==='converted'){
      conversionStatus='Saved and verified '+result.count+' of '+pending.length+' queued symbols.';emit();
      if(!cancel())try{if(!await require('./historical-search').refreshActiveSymbolFile(page,cancel))conversionStatus='Digital symbol saved; search index refresh needed';}catch{conversionStatus='Digital symbol saved; search index refresh needed';}
      emit();return [];
     }
     conversionStatus=result.reason||'The page or symbol could not be verified.';emit();
    }
    const removed=await require('./owned-keywords').reconcileCurrentPage(store.list(),cancel,page).catch(()=>[]);
    if(!cancel())await require('./historical-search').refreshActiveSymbolFile(page,cancel);
    return removed;
   },
   enabled:()=>store.enabled(),busy:()=>penDown||engine?.snapshot().busy||automation.busy(),
   onStatus:s=>{keywordStatus=s;emit();}
  });
  const definition=id=>store.list().find(x=>x.id===id);
  const label=id=>{const s=definition(id);return s?.live!==false&&s?.registerKeyword?nativeKeyword(s):undefined;};
  engine=createEngine(sdk,strokes=>{
   const live=store.list().filter(s=>s.live!==false),id=match(strokes,live);
   return {hits:id?[{id,strokeIds:strokes.map((_,i)=>i)}]:[]};
  },label,require('./owned-keywords').registerOwned,(loc,points,meta)=>{
   if(Object.values(store.routes()).some(isAssigned)){highlights.stroke(loc,points,meta);if(meta.penType===11&&store.autoTasks())updateTask(highlights.pending()?'Highlight received; draw an assigned task symbol':'Marker could not be selected');}
  },()=>{reconciler.activity();},(loc,id,strokes)=>{
   const hadHighlight=highlights.pending()>0;const hint=highlights.match(loc,id,strokes);if(hint&&isAssigned(store.routes()[id]))automation.offer(hint);else if(hadHighlight&&store.autoTasks())updateTask(isAssigned(store.routes()[id])?'Highlight and symbol did not form a verified selection':'Recognized symbol has no task destination');
   if(!hadHighlight&&store.autoTasks()&&isAssigned(store.routes()[id])&&!automation.busy()){
    updateTask('Symbol recognized without a preceding highlight. Highlight the task text first, then draw the symbol.');
   }
   if(definition(id)?.convert===true&&!motionSeen){
    conversionStatus='No stylus motion received. Ink was left unchanged.';
   }else if(definition(id)?.convert===true){
    if(pendingConversions.length>=8)conversionStatus='Conversion queue full. Additional ink left unchanged.';
    else{
     pendingConversions.push({loc,id,strokes:strokes.map(s=>({num:s.num,points:s.points}))});
     // Arm after a verified match too, in case page capture raced the pen-up event.
     reconciler.activity();
     conversionStatus='Waiting for pen idle to check '+pendingConversions.length+' symbols.';
    }
    emit();
   }
  },()=>{highlights.clear();pendingConversions=[];invalidateTask();},()=>strokeCounts(store.list().filter(s=>s.live!==false)),emit);
  if(typeof sdk.PluginManager.registerPluginLifeListener==='function')lifeSubscription=sdk.PluginManager.registerPluginLifeListener({onMsg:message=>{
   if([3,4,5].includes(message?.state)){
    if(pendingConversions.length)conversionStatus='Notebook activity changed before conversion. No queued write was started.';
    invalidate();cleanupGeneration++;
   }
   if(message?.state===5){deactivate();engine.stop();ready=Promise.resolve(false);try{lifeSubscription?.remove?.();}catch{}lifeSubscription=null;}
   emit();
  }});
  ready=loadLibrary();
 }
 return engine;
}
function deactivate(){invalidate();engine?.enable(false);stopMotion();emit();}
function startRetiredCleanup(){
 if(cleanupRun)return cleanupRun;
 const generation=cleanupGeneration;
 cleanupStatus='Checking previous SmartyNote-generated keywords';
 if(cleanup)cleanup={...cleanup,busy:true};emit();
 cleanupRun=(async()=>{
  try{
   const result=await require('./owned-keywords').resumeRetiredKeywordCleanup(()=>generation!==cleanupGeneration,(done,total)=>{cleanupStatus='Previous generated keyword cleanup: '+done+' of '+total+' pages checked';emit();});
   cleanup={complete:!!result.complete,removed:result.removed,pending:result.pending,blocked:result.blocked,unverified:result.unverified??0,busy:false};
   cleanupStatus=result.message||(result.complete?'Previous SmartyNote-generated keyword cleanup complete':result.pending+' pages pending; '+result.blocked+' keywords need review. Close affected notebooks, then retry cleanup.');
   emit();return result;
  }catch(error){
   if(cleanup)cleanup={...cleanup,busy:false};
   cleanupStatus='Previous generated keyword cleanup could not be verified. Existing handwriting and other keywords are preserved.';emit();throw error;
  }finally{cleanupRun=null;emit();}
 })();
 return cleanupRun;
}
async function retryRetiredKeywordCleanup(){await requireReady();return startRetiredCleanup();}
async function loadLibrary(){try{const enabled=await store.init();if(enabled){await engine.start();startMotion(activeSdk);engine.enable(true);}else deactivate();emit();void startRetiredCleanup().catch(()=>{});return true;}catch{deactivate();keywordStatus='Symbol library or pen listener unavailable. Reload Symbol management.';emit();return false;}}
let retry=null;
async function requireReady(){if(!store)throw Error('Private symbol storage unavailable');if(await ready&&store.isReady())return;if(!retry){retry=loadLibrary().finally(()=>{retry=null;});ready=retry;}if(!await ready)throw Error('Private symbol storage unavailable');}
function change(fn){invalidate();const run=tail.then(async()=>{await requireReady();invalidate();try{const result=await fn();emit();return result;}catch(error){if(!store.isReady()){deactivate();ready=Promise.resolve(false);keywordStatus='Symbol settings could not be verified. Reload Symbol management.';}emit();throw error;}});tail=run.catch(()=>{});return run;}
function setEnabled(v){return change(async()=>{if(!v)deactivate();await store.setEnabled(v);if(v){try{await engine.start();startMotion(activeSdk);engine.enable(true);keywordStatus='';}catch(error){deactivate();ready=Promise.resolve(false);keywordStatus='Pen listener could not be registered. Reload Symbol management.';throw error;}}});}
async function list(){await requireReady();return store.list();}
function add(strokes){return change(()=>store.add(strokes));}
function retrain(id,strokes){return change(()=>store.retrain(id,strokes));}
function remove(id){return change(()=>store.remove(id));}
function snapshot(){return {...(engine?.snapshot()??{enabled:false}),autoTasks:store?.autoTasks()??false,motionSeen,penDown,taskStatus,taskOperation:{...taskOperation},taskHistory:taskHistory.map(item=>({...item})),keywordStatus,conversionStatus,cleanupStatus,cleanup:cleanup?{...cleanup,busy:!!cleanupRun}:null};}
async function routes(){await requireReady();return store.routes();}
function setRoute(id,value){return change(()=>store.setRoute(id,value));}
function setOptions(id,options){return change(()=>store.setOptions(id,options));}
function setAutoTasks(v){return change(async()=>{await store.setAutoTasks(v);taskStatus='';taskOperation={...taskOperation,phase:'idle',message:''};});}
module.exports={initialize,setEnabled,snapshot,subscribe,list,add,retrain,remove,routes,setRoute,setAutoTasks,setOptions,retryRetiredKeywordCleanup};
