const {createAutomation}=require('./task-automation');
const {createTransaction}=require('./task-transaction');
const {createJournal}=require('./task-journal');
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function setup(){
 let next=0,enabled=true,assignments={symbol:'list'};
 const timers=new Map();
 const draft={symbolId:'symbol',listId:'list'};
 const preview=jest.fn(async()=>draft),submit=jest.fn(async()=>({status:'created'}));
 const coordinator=createAutomation({preview,submit,enabled:()=>enabled,routes:()=>assignments,schedule:fn=>{timers.set(++next,fn);return next;},unschedule:id=>timers.delete(id)});
 return {coordinator,preview,submit,disable:()=>{enabled=false;},change:()=>{assignments={symbol:'other'};},tick:async()=>{for(const [id,fn] of [...timers]){timers.delete(id);fn();}await flush();}};
}
test('opted-in highlighted selection creates exactly one task after debounce',async()=>{const s=setup();s.coordinator.offer({kind:'highlight',page:0});expect(s.submit).not.toHaveBeenCalled();await s.tick();expect(s.preview).toHaveBeenCalledTimes(1);expect(s.submit).toHaveBeenCalledTimes(1);});
test('explicit invalidation cancels pending highlighted selection',async()=>{const s=setup();s.coordinator.offer({kind:'highlight',page:0});s.coordinator.invalidate();await s.tick();expect(s.preview).not.toHaveBeenCalled();});
test('disabled automation never submits',async()=>{const s=setup();s.disable();s.coordinator.offer({kind:'highlight',page:0});await s.tick();expect(s.submit).not.toHaveBeenCalled();});
test('route changes while OCR is pending prevent submission',async()=>{const s=setup();let resolve;s.preview.mockImplementation(()=>new Promise(r=>{resolve=r;}));s.coordinator.offer({kind:'highlight',page:0});await s.tick();s.change();resolve({symbolId:'symbol',listId:'list'});await flush();expect(s.submit).not.toHaveBeenCalled();});
test('retired enclosure or historical offers do not request OCR or submit',async()=>{const s=setup();s.coordinator.offer({kind:'enclosure',page:0});await s.tick();expect(s.preview).not.toHaveBeenCalled();expect(s.submit).not.toHaveBeenCalled();});
test('known pending ID is reverified, never posted again',async()=>{let storage=null;const journal=createJournal({read:async()=>storage,write:async v=>{storage=v;}});const create=jest.fn(async()=>'synthetic-id'),verify=jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);const submit=createTransaction({journal,create,verify});const draft={explicitEnclosure:true,fileId:'f',pageId:'p',regionId:'r',symbolId:'s',listId:'l',title:'Example task',due:'2026-01-01'};await expect(submit(draft)).rejects.toThrow();expect(await submit(draft)).toEqual({status:'created',id:'synthetic-id'});expect(create).toHaveBeenCalledTimes(1);});
test('unknown pending submission is never retried',async()=>{let storage=null;const journal=createJournal({read:async()=>storage,write:async v=>{storage=v;}});const create=jest.fn(async()=>{throw Error('network');}),verify=jest.fn();const submit=createTransaction({journal,create,verify});const draft={explicitEnclosure:true,fileId:'f',pageId:'p',regionId:'r',symbolId:'s',listId:'l',title:'Example task',due:'2026-01-01'};await expect(submit(draft)).rejects.toThrow();expect((await submit(draft)).status).toBe('pending');expect(create).toHaveBeenCalledTimes(1);});

test('task OCR waits until pen event and keyword processing are idle',async()=>{
 let next=0,busy=true;const timers=new Map();
 const preview=jest.fn(async()=>({symbolId:'symbol',listId:'list'})),submit=jest.fn(async()=>({status:'created'}));
 const coordinator=createAutomation({preview,submit,enabled:()=>true,routes:()=>({symbol:'list'}),ready:()=>!busy,schedule:fn=>{timers.set(++next,fn);return next;},unschedule:id=>timers.delete(id)});
 const tick=async()=>{for(const [id,fn] of [...timers]){timers.delete(id);fn();}await flush();};
 coordinator.offer({kind:'highlight'});await tick();expect(preview).not.toHaveBeenCalled();
 busy=false;await tick();expect(preview).toHaveBeenCalledTimes(1);expect(submit).toHaveBeenCalledTimes(1);
});

test('eventual native task visibility retries only verification, never creation',async()=>{
 let disk=null;const journal=createJournal({read:async()=>disk,write:async v=>{disk=v;}});
 const create=jest.fn(async()=> 'fixture-id'),verify=jest.fn().mockRejectedValueOnce(Error('temporary')).mockResolvedValueOnce(false).mockResolvedValueOnce(true),wait=jest.fn(async()=>{});
 const submit=createTransaction({journal,create,verify,verifyAttempts:3,wait});
 const draft={explicitHighlight:true,fileId:'f',pageId:'p',regionId:'r',symbolId:'s',listId:'l',title:'Example task',due:'2026-01-01'};
 expect(await submit(draft)).toEqual({status:'created',id:'fixture-id'});
 expect(create).toHaveBeenCalledTimes(1);expect(verify).toHaveBeenCalledTimes(3);expect(wait).toHaveBeenCalledTimes(2);
});
