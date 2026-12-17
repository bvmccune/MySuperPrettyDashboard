'use strict';
const {scan}=require('./three-symbols');
const {safe,unwrap,register}=require('./keyword-prototype');
function pagePoints(raw){
 // sn-plugin-lib >=0.1.66 uses actual page pixels for Stroke.points, including
 // transformed pen-up elements. Applying an EMR rotation here corrupts input.
 return raw.map(p=>({x:p.x,y:p.y}));
}
function createEngine(sdk,recognize=scan,resolveLabel=id=>require('./keyword-prototype').labels[id],write=register,onStroke=()=>{},onActivity=()=>{},onMatch=()=>{},onReset=()=>{},getStrokeCounts=null,onSettled=()=>{}){
 const {PluginManager:pm,PluginCommAPI:comm,PluginFileAPI:file}=sdk;
 let enabled=false,pending=0,tail=Promise.resolve(),buffer=[],place='',last=0,epoch=0;
 const MAX_PENDING=8,MAX_AGE=5000;
 const stats={events:0,ink:0,markers:0,windows:0,rejected:0,lastReject:"",dropped:0,matches:0,writes:0,errors:0,lastMs:0,message:'Disabled'};
 let started=false,starting=null,subscription=null,startGeneration=0;
 async function location(){const path=unwrap(await comm.getCurrentFilePath());const page=unwrap(await comm.getCurrentPageNum());return {path,page,key:path+'#'+page};}
 async function release(els){for(const e of els)if(e?.uuid)try{await comm.recycleElement(e.uuid)}catch(_){}}
 function reject(reason){
  stats.rejected++;stats.lastReject=reason;buffer=[];onReset();
 }
 function handle(msg){
 const els=Array.isArray(msg)?msg:[];stats.events++;
 try{onActivity();}catch(_){}
 if(!enabled)return release(els);
 if(pending>=MAX_PENDING){stats.dropped++;epoch++;buffer=[];onReset();stats.message='Pen event backlog; selection cleared';return release(els);}
 const gen=epoch,received=Date.now();pending++;
 // Capture context on receipt, not after earlier SDK calls finish. Bound queue and retention.
 const captured=location().catch(()=>null);
 const run=tail.then(()=>process(els,gen,received,captured));
 tail=run.catch(()=>{});return run;
 }
 async function process(els,gen,received,captured){
 const start=Date.now();
 try{
 if(!enabled||gen!==epoch)return;
 if(start-received>MAX_AGE){stats.dropped++;epoch++;buffer=[];onReset();stats.message='Pen event expired; selection cleared';return;}
 const loc=await captured;
 if(!loc||(await location()).key!==loc.key){reject('Notebook changed or unavailable');return;}
 const ink=els.filter(e=>e?.type===0&&e.stroke&&Number.isInteger(e.layerNum)&&e.layerNum>=0);
 if(!ink.length){reject('No usable ink element');return;}
 if(!safe(loc.path)||!Number.isInteger(loc.page)||loc.page<0){place='';reject('Unsupported notebook or page');return;}
 if(place!==loc.key){buffer=[];onReset();place=loc.key;}else if(received-last>4000){buffer=[];}last=received;
 const size=unwrap(await file.getPageSize(loc.path,loc.page));if(!Number.isFinite(size?.width)||!Number.isFinite(size?.height)||size.width<=0||size.height<=0){reject('Missing page dimensions');return;}
 for(let inkIndex=0;inkIndex<ink.length;inkIndex++){
 const e=ink[inkIndex];
 if(e.pageNum!==loc.page){reject('Stroke page differs from current page');continue;}
 const a=e.stroke.points,n=unwrap(await a.size());if(!Number.isSafeInteger(n)||n<1){reject('No sample points');continue;}
 const raw=[];for(let offset=0;offset<n;offset+=500){if(gen!==epoch||!enabled)return;const take=Math.min(500,n-offset),part=unwrap(await a.getRange(offset,take));if(!Array.isArray(part)||part.length!==take)throw Error('Incomplete stroke');raw.push(...part);}
 if(raw.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>size.width||p.y<0||p.y>size.height)){reject('Coordinates outside page');continue;}
 if(gen!==epoch||!enabled)return;
 const points=pagePoints(raw);const meta={num:e.numInPage,penType:e.stroke.penType,layer:e.layerNum};onStroke(loc,points,meta);if(meta.penType===11){stats.markers++;stats.message='Marker received';buffer=[];continue;}
 if(buffer.length&&buffer[buffer.length-1].layer!==meta.layer)buffer=[];
 stats.ink++;buffer.push({layer:meta.layer,points,num:meta.num});
 const counts=getStrokeCounts?[...new Set(getStrokeCounts().filter(n=>Number.isSafeInteger(n)&&n>0))].sort((a,b)=>b-a):Array.from({length:buffer.length},(_,i)=>buffer.length-i);
 if(!counts.length){reject('No enabled symbol samples');continue;}const max=counts[0];if(buffer.length>max)buffer=buffer.slice(-max);
 let hit=null,matched=[];for(const k of counts){if(k>buffer.length)continue;stats.windows++;const part=buffer.slice(-k);const h=recognize(part).hits.find(x=>x.strokeIds.length===k);if(h){hit=h;matched=part;break;}}
 if(!hit){
  stats.message=buffer.length<counts.at(-1)?'Waiting for more strokes':'No unique shape match';
  continue;
 }
 stats.matches++;buffer=[];
 // Do not initiate a task or conversion from a superseded event. Native keyword registration remains independent.
 if(!hit.ambiguous&&pending===1&&inkIndex===ink.length-1&&els[els.length-1]===e)onMatch(loc,hit.id,matched);else onReset();
 const label=resolveLabel(hit.id);if(!label){stats.message='Symbol recognized';continue;}
 
 try{
 const guard=async()=>{if(!enabled||gen!==epoch||(await location()).key!==loc.key)throw Error('Context changed');};
 await guard();const permission=await pm.hasPermission('plugin.permission.FILE:WRITE');if(permission!==1&&permission!==2)throw Error('Write permission required');await guard();const result=await write({path:loc.path,page:loc.page,hits:[hit],resolveLabel,read:(p,ps)=>file.getKeyWords(p,ps),insert:(p,pg,k)=>file.insertKeyWord(p,pg,k),guard});
 stats.writes+=result.added.length;stats.message='Recognized '+hit.id+'; '+result.added.length+' keyword added';
 }catch{stats.errors++;stats.message='Symbol recognized; keyword registration failed';}
 }
 }catch(e){onReset();stats.errors++;stats.message='Recognition or keyword operation failed';buffer=[];}finally{stats.lastMs=Date.now()-start;try{await release(els);}finally{pending--;try{onSettled();}catch{}}}
 }
 return {
  handle,
  enable(v){enabled=!!v;epoch++;buffer=[];onReset();stats.message=enabled?'Automatic mode enabled':'Disabled';},
  snapshot(){return {...stats,enabled,busy:pending>0,pending}},
  stop(){enabled=false;epoch++;buffer=[];onReset();stats.message='Disabled';startGeneration++;started=false;try{subscription?.remove?.();}catch{}subscription=null;starting=null;},
  start(){
   if(started)return Promise.resolve();if(starting)return starting;const generation=startGeneration;
   const promise=Promise.resolve().then(()=>pm.registerEventListener('event_pen_up',1,{onMsg:msg=>{handle(msg).catch(()=>{});}})).then(result=>{
    if(result===false||result?.success===false)throw Error('Pen listener registration refused');
    if(generation!==startGeneration){try{result?.remove?.();}catch{}return;}
    subscription=result;started=true;
   }).catch(error=>{stats.errors++;stats.message='Pen listener unavailable';try{onSettled();}catch{}throw error;}).finally(()=>{if(starting===promise)starting=null;});starting=promise;return promise;
  }
 };
}
module.exports={createEngine,pagePoints};
