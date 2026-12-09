'use strict';
const {scan}=require('./three-symbols');
const {safe,unwrap,register}=require('./keyword-prototype');
function pagePoints(raw){
 // SDK 0.2.3 pen-up can return EMR or page-pixel positions; off-page coordinates
 // establish EMR. Saved-page geometry is checked again before any task or conversion.
 const emr=raw.some(p=>p.x>1920||p.y>2560);
 return emr?raw.map(p=>({x:1919*(1-p.y/16224),y:2559*p.x/21632})):raw.map(p=>({x:p.x,y:p.y}));
}
function createEngine(sdk,recognize=scan,resolveLabel=id=>require('./keyword-prototype').labels[id],write=register,onStroke=()=>{},onActivity=()=>{},onMatch=()=>{},onReset=()=>{}){
 const {PluginManager:pm,PluginCommAPI:comm,PluginFileAPI:file}=sdk;
 let enabled=false,busy=false,buffer=[],place='',last=0,epoch=0;
 const stats={events:0,dropped:0,matches:0,writes:0,errors:0,lastMs:0,message:'Disabled'};
 let started=false;
 async function location(){const path=unwrap(await comm.getCurrentFilePath());const page=unwrap(await comm.getCurrentPageNum());return {path,page,key:path+'#'+page};}
 async function handle(msg){
 const els=Array.isArray(msg)?msg:[];stats.events++;
 try{onActivity();}catch(_){}
 const release=async()=>{for(const e of els)if(e?.uuid)try{await comm.recycleElement(e.uuid)}catch(_){}};
 if(!enabled||busy){if(busy){stats.dropped++;epoch++;buffer=[];onReset();}await release();return;}
 busy=true;const start=Date.now(),gen=epoch;
 try{
 const ink=els.filter(e=>e?.type===0&&e.stroke&&e.layerNum===0);
 if(!ink.length){buffer=[];onReset();return;}
 const loc=await location();if(!safe(loc.path)||!Number.isInteger(loc.page)||loc.page<0){buffer=[];place='';onReset();return;}
 if(place!==loc.key){buffer=[];onReset();place=loc.key;}else if(start-last>4000){buffer=[];}last=start;
 const size=unwrap(await comm.getPageDisplaySize());if(size?.width!==1920||size?.height!==2560){buffer=[];onReset();return;}
 for(const e of ink){
 if(e.pageNum!==loc.page){buffer=[];onReset();continue;}
 const a=e.stroke.points,n=unwrap(await a.size());if(!Number.isInteger(n)||n<2||n>2048){buffer=[];onReset();continue;}
 const raw=unwrap(await a.getRange(0,n));if(!Array.isArray(raw)||raw.length!==n||raw.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>21632||p.y<0||p.y>16224)){buffer=[];onReset();continue;}
 if(gen!==epoch||!enabled)return;
 const points=pagePoints(raw);const meta={num:e.numInPage,penType:e.stroke.penType,radius:Number(e.thickness)/200};onStroke(loc,points,meta);if(meta.penType===11){stats.message='Marker received';buffer=[];continue;}buffer.push({layer:0,points,num:meta.num});buffer=buffer.slice(-5);
 let hit=null,matched=[];for(let k=2;k<=buffer.length;k++){const part=buffer.slice(-k);const h=recognize(part).hits.find(x=>x.strokeIds.length===k);if(h){hit=h;matched=part;break;}}
 if(!hit)continue;
 stats.matches++;buffer=[];onMatch(loc,hit.id,matched);
 const label=resolveLabel(hit.id);if(!label){stats.message='Symbol recognized';continue;}
 
 const guard=async()=>{if(!enabled||gen!==epoch||(await location()).key!==loc.key)throw Error('Context changed');};
 await guard();const permission=await pm.hasPermission('plugin.permission.FILE:WRITE');if(permission!==1&&permission!==2)throw Error('Write permission required');await guard();const result=await write({path:loc.path,page:loc.page,hits:[hit],resolveLabel,read:(p,ps)=>file.getKeyWords(p,ps),insert:(p,pg,k)=>file.insertKeyWord(p,pg,k),guard});
 stats.writes+=result.added.length;stats.message='Recognized '+hit.id+'; '+result.added.length+' keyword added';
 }
 }catch(e){onReset();stats.errors++;stats.message='Recognition or keyword operation failed';buffer=[];}finally{stats.lastMs=Date.now()-start;busy=false;await release();}
 }
 return {handle,enable(v){enabled=!!v;epoch++;buffer=[];onReset();stats.message=enabled?'Automatic mode enabled':'Disabled';},snapshot(){return {...stats,enabled,busy}},start(){if(started)return;started=true;pm.registerEventListener('event_pen_up',1,{onMsg:msg=>{handle(msg).catch(()=>{});}});}};
}
module.exports={createEngine,pagePoints};
