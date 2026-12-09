'use strict';
// No native handles or personal ink are persisted here.
function createAutomation({preview,submit,enabled,routes,ready=()=>true,onStatus=()=>{},delay=900,schedule=setTimeout,unschedule=clearTimeout}){
 let generation=0,timer=null,running=false,pending=null;
 function invalidate(){generation++;if(timer!==null)unschedule(timer);timer=null;pending=null;}
 function drain(){
  if(running||!pending)return;
  if(!ready()){
   if(pending.retries++>=12){pending=null;onStatus('Pen or notebook processing did not become idle; no task created');return;}
   if(timer===null)timer=schedule(()=>{timer=null;drain();},delay);return;
  }
  const job=pending;pending=null;running=true;
  const cancelled=()=>job.generation!==generation||!enabled();
  void (async()=>{
   try{
    if(cancelled())return;
    const assignments=routes();
    onStatus('Reading highlighted handwriting');
    const draft=await preview(assignments,job.hint,cancelled);
    if(cancelled()||routes()[draft.symbolId]!==draft.listId)return;
    onStatus('Submitting selected task');
    const result=await submit(draft,()=>cancelled()||routes()[draft.symbolId]!==draft.listId);
    onStatus(result.status==='created'?'Task verified':'Submission pending; check native To-do');
   }catch(error){if(!cancelled()){
    const message=error instanceof Error?error.message:'';
    const safeMessages={'Notebook save refused.':'Notebook save was refused','Notebook is unreadable.':'Notebook could not be read','Notebook identity unavailable.':'Notebook identity unavailable','Unsupported page geometry.':'Page geometry unsupported','Cannot read page.':'Page elements unavailable','Unsupported ink layer.':'Unsupported ink layer','Unsupported stroke.':'Unsupported ink stroke','Invalid coordinates.':'Page coordinates invalid','Highlight or symbol changed.':'Could not match highlight and symbol to saved page','Ambiguous highlighted text.':'Highlight selection was ambiguous','Task handwriting could not be recognized.':'Handwriting recognition returned no usable task','No routed highlight selection.':'No assigned task destination','Notebook changed; retry.':'Notebook changed during recognition','Reconnect Supernote Cloud in Settings.':'Supernote To-do connection required','Destination task list unavailable.':'Assigned task list is unavailable','Task verification failed':'Task submission could not be verified; check native To-do','Task journal write not verified':'Task recovery journal could not be verified; no automatic retry'};
    onStatus(safeMessages[message]||'No verified task created; check native To-do before retrying');
   }}
   finally{running=false;drain();}
  })();
 }
 function offer(hint){
  invalidate();if(!hint||!enabled())return;
  onStatus('Task symbol received; checking highlights');
  const gen=generation;
  timer=schedule(()=>{timer=null;if(gen!==generation||!enabled())return;pending={generation:gen,hint,retries:0};drain();},delay);
 }
 return {offer,invalidate,busy:()=>running||timer!==null||pending!==null};
}
module.exports={createAutomation};
