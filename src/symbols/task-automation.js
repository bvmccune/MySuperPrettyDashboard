'use strict';
// No native handles or personal ink are persisted here.
function createAutomation({preview,submit,enabled,routes,onStatus=()=>{},delay=900,schedule=setTimeout,unschedule=clearTimeout}){
 let generation=0,timer=null,running=false,pending=null;
 function invalidate(){generation++;if(timer!==null)unschedule(timer);timer=null;pending=null;}
 function drain(){
  if(running||!pending)return;
  const job=pending;pending=null;running=true;
  const cancelled=()=>job.generation!==generation||!enabled();
  void (async()=>{
   try{
    if(cancelled())return;
    const assignments=routes();
    const draft=await preview(assignments,job.hint,cancelled);
    if(cancelled()||routes()[draft.symbolId]!==draft.listId)return;
    onStatus('Submitting enclosed task');
    const result=await submit(draft,()=>cancelled()||routes()[draft.symbolId]!==draft.listId);
    onStatus(result.status==='created'?'Task verified':'Submission pending; check native To-do');
   }catch(_){if(!cancelled())onStatus('No verified task created; check native To-do before retrying');}
   finally{running=false;drain();}
  })();
 }
 function offer(hint){
  invalidate();if(!hint||!enabled())return;
  const gen=generation;
  timer=schedule(()=>{timer=null;if(gen!==generation||!enabled())return;pending={generation:gen,hint};drain();},delay);
 }
 return {offer,invalidate,busy:()=>running||timer!==null||pending!==null};
}
module.exports={createAutomation};
