'use strict';
// No native handles or personal ink are persisted here.
const {routeMatchesDraft}=require('./task-route');
function createAutomation({preview,submit,enabled,routes,ready=()=>true,onStatus=()=>{},delay=900,schedule=setTimeout,unschedule=clearTimeout}){
 let generation=0,sequence=0,timer=null,running=false,pending=null,active=null,waiting=null;
 function report(job,phase,message){if(job)job.phase=phase;try{onStatus(message,{phase,sequence:job?.sequence??sequence});}catch{}}
 function invalidate(){
  generation++;if(timer!==null)unschedule(timer);timer=null;
  const cancelled=pending||waiting||(active&&active.phase!=='submitting'?active:null);
  pending=null;waiting=null;
  if(cancelled)report(cancelled,'cancelled','Selection changed; no task sent');
 }
 function drain(){
  if(running||!pending)return;
  if(!ready()){
   if(pending.retries++>=12){report(pending,'failed','Pen or notebook processing did not become idle; no task created');pending=null;return;}
   if(timer===null)timer=schedule(()=>{timer=null;drain();},delay);return;
  }
  const job=pending;pending=null;running=true;active=job;
  const cancelled=()=>job.generation!==generation||!enabled()||!ready();
  void (async()=>{
   try{
    if(cancelled())return;
    const assignments=routes();
    report(job,'recognizing','Reading highlighted handwriting');
    const draft=await preview(assignments,job.hint,cancelled);
    if(cancelled()||!routeMatchesDraft(routes()[draft.symbolId],draft)){report(job,'cancelled','Selection or destination changed; no task sent');return;}
    report(job,'submitting','Submitting selected task');
    const result=await submit(draft,()=>cancelled()||!routeMatchesDraft(routes()[draft.symbolId],draft));
    report(job,result.status==='created'?'verified':'pending',result.status==='created'?'Task verified':'Submission pending; check native To-do. This selection will not be submitted again.');
   }catch(error){
    const message=error instanceof Error?error.message:'';
    const safeMessages={'Notebook save refused.':'Notebook save was refused','Notebook is unreadable.':'Notebook could not be read','Notebook identity unavailable.':'Notebook identity unavailable','Unsupported page geometry.':'Page geometry unsupported','Cannot read page.':'Page elements unavailable','Unsupported ink layer.':'Unsupported ink layer','Unsupported stroke.':'Unsupported ink stroke','Invalid coordinates.':'Page coordinates invalid','Highlight or symbol changed.':'Could not match highlight and symbol to saved page','Ambiguous highlighted text.':'Highlight selection was ambiguous','Task handwriting could not be recognized.':'Handwriting recognition returned no usable task','No routed highlight selection.':'No assigned task destination','Notebook changed; retry.':'Notebook changed during recognition','Reconnect Supernote Cloud in Settings.':'Supernote To-do connection required','Destination task list unavailable.':'Assigned task list is unavailable','Task verification failed':'Task submission could not be verified; check native To-do','Task journal write not verified':'Task recovery journal could not be verified; check native To-do before retrying','Task list response incomplete.':'Task destinations could not be read completely','Internet permission is required to sync Supernote To-do.':'Internet permission is required for task creation'};
    safeMessages['Marker outline unavailable.']='The native highlight outline could not be read. No task sent; redraw the highlight and try again.';
    safeMessages['Page layer visibility unavailable.']='Native page layer visibility could not be read. No task sent.';
    const stopped=cancelled()||/^(Task cancelled\.?|Gesture context changed\.|Page changed\.|Task context changed\.|Notebook changed; preview the task again\.)$/.test(message);
    if(error?.taskUncertain)report(job,'pending','Task submission could not be confirmed. Check native To-do; this selection will not be submitted again.');
    else if(stopped)report(job,'cancelled','Selection changed; no task sent');
    else report(job,'failed',safeMessages[message]||'Task creation stopped before confirmation. Check the connection and native To-do.');
   }
   finally{running=false;active=null;drain();}
  })();
 }
 function offer(hint){
  invalidate();if(!hint||hint.kind!=='highlight'||!enabled())return;
  const gen=generation;
  const job={generation:gen,hint,retries:0,sequence:++sequence,phase:'waiting'};waiting=job;
  report(job,'waiting','Task symbol received; checking highlights');
  timer=schedule(()=>{timer=null;waiting=null;if(gen!==generation||!enabled())return;pending=job;drain();},delay);
 }
 return {offer,invalidate,busy:()=>running||timer!==null||pending!==null};
}
module.exports={createAutomation};
