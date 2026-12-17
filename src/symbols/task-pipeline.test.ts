// Production runtime -> SDK-shaped live events -> selected native elements ->
// OCR -> durable journal -> native schedule transport and readback. Only device
// boundaries, unrelated keyword maintenance and HTTP are synthetic.
jest.mock('react-native',()=>{
 const disk=new Map<string,string>();
 const load=(key:string)=>jest.fn(async()=>disk.get(key)??null);
 const save=(key:string)=>jest.fn(async(value:string)=>{disk.set(key,value);return true;});
 return {NativeModules:{NativePluginAPI:{opElementPointData:jest.fn(async()=>0)},DashboardNative:{
  secureLoadTodoToken:jest.fn(async()=> 'fixture-session'),
  symbolFileStamp:jest.fn(async()=> 'fixture-stamp'),
  hashHex:jest.fn(async(_algorithm:string,value:string)=>require('crypto').createHash('sha256').update(value).digest('hex')),
  loadSymbolLibrary:load('library'),saveSymbolLibrary:save('library'),
  loadSymbolOwnership:load('ownership'),saveSymbolOwnership:save('ownership'),
  loadSymbolIndex:load('index'),saveSymbolIndex:save('index'),
  loadSymbolTaskJournal:load('tasks'),saveSymbolTaskJournal:save('tasks'),
 }}};
});
jest.mock('sn-plugin-lib',()=>{
 const listeners=new Map<string,any>();
 const context={path:'/storage/emulated/0/Note/Café 日本語.note',page:2,rows:[] as any[]};
 const answer=(result:unknown)=>({success:true,result});
 return {
  __listeners:listeners,__context:context,
  PluginManager:{
   hasPermission:jest.fn(async()=>2),requestPermission:jest.fn(async()=>2),
   registerEventListener:jest.fn((name:string,_order:number,listener:any)=>{listeners.set(name,listener);return {remove:()=>listeners.delete(name)};}),
   registerMotionListener:jest.fn((_order:number,listener:any)=>{listeners.set('motion_event',listener);return {remove:()=>listeners.delete('motion_event')};}),
   registerPluginLifeListener:jest.fn((listener:any)=>{listeners.set('plugin_life',listener);return {remove:()=>listeners.delete('plugin_life')};}),
  },
  PluginCommAPI:{
   getCurrentFilePath:jest.fn(async()=>answer(context.path)),getCurrentPageNum:jest.fn(async()=>answer(context.page)),
   recycleElement:jest.fn(async()=>true),recognizeElements:jest.fn(async()=>answer('Synthetic selected\nhandwriting')),
  },
  PluginFileAPI:{getPageSize:jest.fn(async()=>answer({width:1404,height:1872})),getLayers:jest.fn(async()=>answer([{layerId:0,isVisible:false},{layerId:1,isVisible:true},{layerId:2,isVisible:true}])),getElements:jest.fn(async()=>answer(context.rows))},
  PluginNoteAPI:{saveCurrentNote:jest.fn(async()=>answer(true))},
 };
});
jest.mock('../notepage',()=>({noteStableFileId:jest.fn(async()=> 'fixture-file-id'),pageIdAt:jest.fn(async()=> 'fixture-page-id')}));
jest.mock('./owned-keywords',()=>({registerOwned:jest.fn(),reconcileCurrentPage:jest.fn(async()=>[]),resumeRetiredKeywordCleanup:jest.fn(async()=>({complete:true,removed:0,pending:0,blocked:0}))}));
jest.mock('./historical-search',()=>({refreshActiveSymbolFile:jest.fn(async()=>true)}));

type Point={x:number;y:number};
const flush=async()=>{for(let i=0;i<100;i++)await Promise.resolve();};
const line=(x:number,y:number,width:number)=>[{x,y},{x:x+width/2,y},{x:x+width,y}];
const sample=[{points:[{x:45,y:230},{x:85,y:240},{x:48,y:265},{x:90,y:280}]}];
const element=(num:number,penType:number,points:Point[],layer=1)=>{
 const left=Math.min(...points.map(point=>point.x)),right=Math.max(...points.map(point=>point.x)),top=Math.min(...points.map(point=>point.y))-12,bottom=Math.max(...points.map(point=>point.y))+12;
 const contours=[[{x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom}]];
 return {type:0,layerNum:layer,pageNum:2,numInPage:num,uuid:'fixture-'+num,thickness:3800,
  contoursSrc:{size:async()=>penType===11?1:0,getRange:async(start:number,count:number)=>contours.slice(start,start+count)},
  stroke:{penType,penColor:0,points:{size:async()=>points.length,getRange:async(start:number,count:number)=>points.slice(start,start+count)}}};
};

beforeEach(()=>{jest.resetModules();jest.useFakeTimers();jest.setSystemTime(new Date('2026-12-11T14:00:00Z'));});
afterEach(()=>{jest.clearAllTimers();jest.useRealTimers();});

async function setup(destination:any={kind:'inbox'},taught=sample){
 const sdk=require('sn-plugin-lib'),native=require('react-native').NativeModules.DashboardNative,runtime=require('./runtime');
 runtime.initialize(sdk,native);await runtime.list();
 expect(await runtime.list()).toEqual([]);
 await runtime.add(taught);const id=(await runtime.list())[0].id;
 await runtime.setOptions(id,{registerKeyword:false,convert:false});
 await runtime.setRoute(id,destination);await runtime.setAutoTasks(true);await runtime.setEnabled(true);
 const text=element(1,10,line(210,250,110),2),dot=element(2,10,[{x:255,y:244}],2);
 const hiddenLayer=element(3,10,line(210,250,110),0),outside=element(4,10,line(210,390,110));
 sdk.__context.rows=[text,dot,hiddenLayer,outside];
 let created:any=null,postCount=0,loseResponse=false,wrongLink=false;
 const respond=(value:unknown)=>({ok:true,status:200,json:async()=>value});
 const fetcher=jest.fn(async(url:string,options:any)=>{
  const body=JSON.parse(options.body);
  if(url.endsWith('/group/all'))return respond({scheduleTaskGroup:[{taskListId:'fixture-list',title:'Follow-up',isDeleted:'N'}]});
  if(url.endsWith('/task/all'))return respond({scheduleTask:created?[wrongLink?{...created,links:Buffer.from(JSON.stringify({appName:'Note',filePath:'/Note/Wrong.note',fileId:'fixture-file-id',pageId:'fixture-page-id',page:3})).toString('base64')}:created]:[]});
  if(url.endsWith('/task')){
   postCount++;
   const journal=JSON.parse(await native.loadSymbolTaskJournal());
   expect(Object.values(journal.entries)).toEqual([{status:'pending'}]);
   expect(typeof body.links).toBe('string');
   const decoded=JSON.parse(Buffer.from(body.links,'base64').toString('utf8'));
   expect(decoded).toEqual({appName:'Note',filePath:'/Note/Café 日本語.note',fileId:'fixture-file-id',pageId:'fixture-page-id',page:3});
   created={...body,taskId:'fixture-task',isDeleted:'N'};
   if(loseResponse)throw Error('Synthetic lost response after dispatch');
   return respond({success:true,taskId:created.taskId});
  }
  throw Error('Unexpected synthetic endpoint');
 });
 (globalThis as any).fetch=fetcher;
 const observed:any[]=[];const unsubscribe=runtime.subscribe((value:any)=>observed.push(value));
 async function emit(row:any){
  // MotionEvent fields follow installed SDK0.2.3, including stylus toolType2.
  sdk.__listeners.get('motion_event').onMsg({action:0,toolType:2,pointers:[{pointerId:0,toolType:2,x:0,y:0,pressure:1}]});
  sdk.__listeners.get('motion_event').onMsg({action:1,toolType:2,pointers:[{pointerId:0,toolType:2,x:0,y:0,pressure:0}]});
  sdk.__context.rows.push(row);sdk.__listeners.get('event_pen_up').onMsg([row]);await flush();
 }
 async function gesture(base=10){await emit(element(base,11,line(185,250,160)));for(let i=0;i<taught.length;i++)await emit(element(base+i+1,10,taught[i].points));}
 return {sdk,native,runtime,id,text,dot,fetcher,observed,emit,gesture,get created(){return created;},get posts(){return postCount;},lose:()=>{loseResponse=true;},wrong:()=>{wrongLink=true;},close:async()=>{unsubscribe();await runtime.setEnabled(false);await flush();}};
}

it.each([{kind:'inbox'},{kind:'list',id:'fixture-list',name:'Follow-up'}])('creates one due-today native task for $kind with exact decoded UTF-8 note/page link',async(destination)=>{
 const fixture=await setup(destination);await fixture.gesture();await jest.advanceTimersByTimeAsync(1000);await flush();
 expect(fixture.runtime.snapshot().taskOperation.phase).toBe('verified');
 expect(fixture.posts).toBe(1);
 expect(fixture.created.taskListId).toBe(destination.kind==='inbox'?null:'fixture-list');
 expect(new Date(fixture.created.dueTime).toDateString()).toBe(new Date().toDateString());
 expect(fixture.sdk.PluginCommAPI.recognizeElements).toHaveBeenCalledWith([fixture.text,fixture.dot],{width:1404,height:1872});
 expect(fixture.observed.some(value=>value.taskOperation.phase==='recognizing')).toBe(true);
 expect(fixture.observed.some(value=>value.taskOperation.phase==='submitting')).toBe(true);
 // Repeating the explicit gesture around the same native handwriting reuses
 // the durable transaction; it never issues another POST.
 await fixture.gesture(100);await jest.advanceTimersByTimeAsync(1000);await flush();expect(fixture.posts).toBe(1);
 await fixture.close();
});

it.each([
 [[{points:[{x:60,y:250}]}]],
 [[{points:line(45,260,40)}]],
 [Array.from({length:8},(_,index)=>({points:[{x:40+index*4,y:220},{x:42+index*4,y:280}]}))],
])('accepts a taught dot, line or more-than-five-stroke task symbol',async(taught)=>{
 const fixture=await setup({kind:'inbox'},taught);await fixture.gesture();await jest.advanceTimersByTimeAsync(1000);await flush();
 expect(fixture.posts).toBe(1);expect(fixture.runtime.snapshot().taskOperation.phase).toBe('verified');await fixture.close();
});

it('does not treat saved old highlights, an unassigned symbol, or disabled automation as a new task request',async()=>{
 const fixture=await setup();
 fixture.sdk.__context.rows.push(element(5,11,line(185,250,160)));
 await fixture.emit(element(11,10,sample[0].points));await jest.advanceTimersByTimeAsync(1000);
 expect(fixture.sdk.PluginCommAPI.recognizeElements).not.toHaveBeenCalled();
 await fixture.runtime.setRoute(fixture.id,{kind:'none'});await fixture.gesture(100);await jest.advanceTimersByTimeAsync(1000);
 expect(fixture.posts).toBe(0);
 await fixture.runtime.setRoute(fixture.id,{kind:'inbox'});await fixture.runtime.setAutoTasks(false);await fixture.gesture(200);await jest.advanceTimersByTimeAsync(1000);
 expect(fixture.posts).toBe(0);await fixture.close();
});

it('cancels when the selected route changes during OCR and exposes the cancellation',async()=>{
 const fixture=await setup();let resolve:any;
 fixture.sdk.PluginCommAPI.recognizeElements.mockImplementation(()=>new Promise(answer=>{resolve=answer;}));
 await fixture.gesture();await jest.advanceTimersByTimeAsync(900);await flush();expect(resolve).toBeDefined();
 await fixture.runtime.setRoute(fixture.id,{kind:'none'});resolve({success:true,result:'Synthetic selected handwriting'});await flush();
 expect(fixture.posts).toBe(0);expect(fixture.runtime.snapshot().taskOperation.phase).toBe('cancelled');await fixture.close();
});

it('persists uncertainty after a lost POST response and does not blindly resubmit',async()=>{
 const fixture=await setup();fixture.lose();await fixture.gesture();await jest.advanceTimersByTimeAsync(1000);await flush();
 expect(fixture.posts).toBe(1);expect(fixture.runtime.snapshot().taskOperation.phase).toBe('pending');
 await fixture.gesture(100);await jest.advanceTimersByTimeAsync(1000);await flush();
 expect(fixture.posts).toBe(1);expect(fixture.runtime.snapshot().taskStatus).toContain('will not be submitted again');await fixture.close();
});

it('rejects readback with the wrong path despite matching IDs, retaining one pending transaction',async()=>{
 const fixture=await setup();fixture.wrong();await fixture.gesture();await jest.advanceTimersByTimeAsync(1900);await flush();
 expect(fixture.posts).toBe(1);expect(fixture.runtime.snapshot().taskOperation.phase).toBe('pending');
 expect(Object.values(JSON.parse(await fixture.native.loadSymbolTaskJournal()).entries)).toEqual([{status:'pending',id:'fixture-task'}]);await fixture.close();
});

it('shows an explicit failure without OCR or task dispatch if native highlight outlines are unavailable',async()=>{
 const fixture=await setup();await fixture.gesture();
 const marker=fixture.sdk.__context.rows.find((row:any)=>row.stroke.penType===11);marker.contoursSrc.size=async()=>-1;
 await jest.advanceTimersByTimeAsync(1000);await flush();
 expect(fixture.sdk.PluginCommAPI.recognizeElements).not.toHaveBeenCalled();expect(fixture.posts).toBe(0);
 expect(fixture.runtime.snapshot().taskOperation.phase).toBe('failed');
 expect(fixture.runtime.snapshot().taskStatus).toContain('native highlight outline');await fixture.close();
});

it('creates the task with an omitted native outline only for the measured current Manta marker profile',async()=>{
 const fixture=await setup();fixture.sdk.PluginFileAPI.getPageSize.mockResolvedValue({success:true,result:{width:1920,height:2560}});
 await fixture.gesture();
 const marker=fixture.sdk.__context.rows.find((row:any)=>row.stroke.penType===11);marker.stroke.penColor=202;marker.contoursSrc.size=async()=>-1;
 await jest.advanceTimersByTimeAsync(1000);await flush();
 expect(fixture.posts).toBe(1);expect(fixture.runtime.snapshot().taskOperation.phase).toBe('verified');
 expect(fixture.sdk.PluginCommAPI.recognizeElements).toHaveBeenCalledWith([fixture.text,fixture.dot],{width:1920,height:2560});await fixture.close();
});

it('does not OCR or send a task when native layer visibility cannot be read',async()=>{
 const fixture=await setup();fixture.sdk.PluginFileAPI.getLayers.mockResolvedValue({success:false,error:'Synthetic layer failure'});
 await fixture.gesture();await jest.advanceTimersByTimeAsync(1000);await flush();
 expect(fixture.sdk.PluginCommAPI.recognizeElements).not.toHaveBeenCalled();expect(fixture.posts).toBe(0);
 expect(fixture.runtime.snapshot().taskStatus).toContain('layer visibility');await fixture.close();
});

it('does not let finger UI events block handwriting tasks and tears down listeners on destruction',async()=>{
 const fixture=await setup();fixture.sdk.__listeners.get('motion_event').onMsg({action:0,toolType:1,pointers:[{toolType:1}]});
 await fixture.gesture();await jest.advanceTimersByTimeAsync(1000);await flush();expect(fixture.posts).toBe(1);
 fixture.sdk.__listeners.get('plugin_life').onMsg({state:5});await flush();
 expect(fixture.sdk.__listeners.has('event_pen_up')).toBe(false);expect(fixture.sdk.__listeners.has('motion_event')).toBe(false);
 expect(fixture.runtime.snapshot().enabled).toBe(false);
});

it('retains a completed gesture when ordinary writing resumes before the idle timer',async()=>{
 const fixture=await setup();
 await fixture.gesture();
 await fixture.emit(element(70,10,line(600,700,60)));
 await jest.advanceTimersByTimeAsync(1200);await flush();
 expect(fixture.posts).toBe(1);
 expect(fixture.sdk.PluginCommAPI.recognizeElements).toHaveBeenCalledWith([fixture.text,fixture.dot],{width:1404,height:1872});
 await fixture.close();
});

it('rejects the pending gesture after navigating to another page',async()=>{
 const fixture=await setup();await fixture.gesture();
 fixture.sdk.__context.page++;
 await jest.advanceTimersByTimeAsync(1200);await flush();
 expect(fixture.posts).toBe(0);
 expect(fixture.sdk.PluginCommAPI.recognizeElements).not.toHaveBeenCalled();
 await fixture.close();
});

it('distinguishes ordinary taught grids from a highlighted task with a second symbol assigned',async()=>{
 const ink=(paths:number[][][])=>paths.map(path=>({points:path.map(([x,y])=>({x,y}))}));
 const taught=ink([[[30,0],[30,100]],[[70,0],[70,100]],[[0,30],[100,30]],[[0,70],[100,70]]]);
 const f=await setup({kind:'inbox'},taught);
 await f.runtime.add(ink([[[0,0],[100,0],[100,100],[0,100],[0,0]],[[23,45],[45,76],[105,-12]]]));
 const second=(await f.runtime.list())[1].id;
 await f.runtime.setOptions(second,{registerKeyword:false,convert:false});
 await f.runtime.setRoute(second,{kind:'inbox'});
 const mark=ink([[[90,245],[0,250]],[[40,214],[35,316]],[[10,275],[110,275]],[[68,315],[72,220]]]);
 const write=async(base:number)=>{for(let i=0;i<4;i++)await f.emit(element(base+i,16,mark[i].points));};
 await write(10);
 await jest.advanceTimersByTimeAsync(1200);await flush();
 expect(f.runtime.snapshot()).toMatchObject({matches:1,ink:4,markers:0,rejected:0});
 expect(f.posts).toBe(0);
 await f.emit(element(20,11,line(185,250,160)));await write(21);
 await jest.advanceTimersByTimeAsync(1200);await flush();
 expect(f.runtime.snapshot()).toMatchObject({matches:2,ink:8,markers:1,taskOperation:{phase:'verified'}});
 expect(f.posts).toBe(1);await f.close();
});
