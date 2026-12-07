const {createEngine}=require('./event-engine');
const {scan}=require('./three-symbols');
const {match}=require('./symbol-library');
const {createStore}=require('./private-library');
const {createAutomation}=require('./task-automation');
const hints=require('./task-gesture');
let engine,store,ready,automation,taskStatus='';
let tail=Promise.resolve();
function invalidate(){hints.clear();automation?.invalidate();}
function initialize(sdk,native){
 if(!engine){
  store=createStore({read:()=>native.loadSymbolLibrary(),write:v=>native.saveSymbolLibrary(v)});
  automation=createAutomation({
   preview:(...args)=>require('./task-preview').previewCurrentTask(...args),
   submit:(...args)=>require('./task-preview').submitConfirmedTask(...args),
   enabled:()=>store.enabled()&&store.autoTasks()&&Object.keys(store.routes()).length>0,
   routes:()=>store.routes(),
   onStatus:s=>{taskStatus=s;}
  });
  const label=id=>store.list().find(x=>x.id===id)?.keyword;
  engine=createEngine(sdk,strokes=>{
   const result=scan(strokes);result.hits=result.hits.filter(h=>label(h.id));
   if(!result.hits.length){const id=match(strokes,store.list());if(id)result.hits=[{id,strokeIds:strokes.map((_,i)=>i)}];}
   return result;
  },label,require('./owned-keywords').registerOwned,(loc,points)=>{
   invalidate();
   if(Object.keys(store.routes()).length&&hints.offer(loc.path,loc.page,points))automation.offer(hints.peek());
  },invalidate);
  ready=store.init().then(enabled=>{if(enabled){engine.start();engine.enable(true);}return true;}).catch(()=>false);
 }
 return engine;
}
async function requireReady(){if(!await ready)throw Error('Private symbol storage unavailable');}
function change(fn){invalidate();const run=tail.then(async()=>{await requireReady();invalidate();return fn();});tail=run.catch(()=>{});return run;}
function setEnabled(v){return change(async()=>{if(!v)engine.enable(false);await store.setEnabled(v);if(v){engine.start();engine.enable(true);}});}
async function list(){await requireReady();return store.list();}
function add(strokes){return change(()=>store.add(strokes));}
function remove(id){return change(()=>store.remove(id));}
function snapshot(){return {...(engine?.snapshot()??{enabled:false}),autoTasks:store?.autoTasks()??false,taskStatus};}
async function routes(){await requireReady();return store.routes();}
function setRoute(id,value){return change(()=>store.setRoute(id,value));}
function setAutoTasks(v){return change(async()=>{await store.setAutoTasks(v);taskStatus='';});}
module.exports={initialize,setEnabled,snapshot,list,add,remove,routes,setRoute,setAutoTasks};
