'use strict';
// The notebook can be visible while React's activity timers are paused.
// A native one-shot wakes the same guarded job. Never dispatch twice.
function notebookTimer(native){
 if(typeof native?.waitForNotebookIdle!=='function')return {};
 function schedule(run,ms){
  const ticket={cancelled:false,handle:null};
  const fire=()=>{
   if(ticket.cancelled)return;
   ticket.cancelled=true;
   clearTimeout(ticket.handle);
   run();
  };
  ticket.handle=setTimeout(fire,ms);
  try{Promise.resolve(native.waitForNotebookIdle(ms)).then(ok=>{if(ok===true)fire();},()=>{});}catch{}
  return ticket;
 }
 function unschedule(ticket){ticket.cancelled=true;clearTimeout(ticket.handle);}
 return {schedule,unschedule};
}
module.exports={notebookTimer};
