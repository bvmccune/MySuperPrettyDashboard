'use strict';
// Only the last touched page is eligible. No ink or page identifiers are logged.
function createIdleReconciler({capture,reconcile,enabled,busy=()=>false,onStatus=()=>{},delay=3500,schedule=setTimeout,unschedule=clearTimeout}){
 let generation=0,timer=null,running=false;
 function invalidate(){generation++;if(timer!==null)unschedule(timer);timer=null;}
 function activity(){
  invalidate();if(!enabled())return;
  const gen=generation,cancelled=()=>gen!==generation||!enabled();
  void (async()=>{
   try{
    const page=await capture();
    if(!page||cancelled())return;
    let retries=0;
    const run=()=>{
     timer=null;if(cancelled())return;
     if(running||busy()){if(retries++<12)timer=schedule(run,delay);return;}
     running=true;
     void (async()=>{
      try{const removed=await reconcile(page,cancelled);if(!cancelled()&&removed.length)onStatus('Updated '+removed.length+' symbol keywords');}
      catch(_){if(!cancelled())onStatus('Keyword refresh could not be verified');}
      finally{running=false;}
     })();
    };
    timer=schedule(run,delay);
   }catch(_){}
  })();
 }
 return {activity,invalidate};
}
module.exports={createIdleReconciler};
