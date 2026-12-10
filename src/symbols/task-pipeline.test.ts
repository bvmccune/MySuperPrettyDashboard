// End-to-end synthetic integration across the production event, OCR, task
// journal and cloud adapters. Only the device bridge and HTTP are mocked.
jest.mock('react-native',()=>{let journal:string|null=null;return {NativeModules:{DashboardNative:{
 secureLoadTodoToken:jest.fn(async()=> 'fixture-token'),
 symbolFileStamp:jest.fn(async()=> '1:100'),
 hashHex:jest.fn(async()=> 'fixture-region'),
 loadSymbolTaskJournal:jest.fn(async()=>journal),
 saveSymbolTaskJournal:jest.fn(async(v:string)=>{journal=v;return true;})
 }}};});
jest.mock('sn-plugin-lib',()=>({
 PluginManager:{hasPermission:jest.fn(async()=>1)},
 PluginCommAPI:{getCurrentFilePath:jest.fn(async()=>'/storage/emulated/0/Note/Example.note'),getCurrentPageNum:jest.fn(async()=>0),getPageDisplaySize:jest.fn(async()=>({width:1920,height:2560})),recycleElement:jest.fn(async()=>true),recognizeElements:jest.fn(async()=>({success:true,result:'Synthetic multiline task'}))},
 PluginFileAPI:{getPageSize:jest.fn(async()=>({width:1920,height:2560})),getElements:jest.fn()},
 PluginNoteAPI:{saveCurrentNote:jest.fn(async()=>true)}
}));
jest.mock('../notepage',()=>({noteStableFileId:jest.fn(async()=> 'fixture-file'),pageIdAt:jest.fn(async()=> 'fixture-page')}));
jest.mock('./runtime',()=>({list:jest.fn(async()=>[])}));
import {PluginCommAPI,PluginFileAPI,PluginManager} from 'sn-plugin-lib';
import {NativeModules} from 'react-native';
import {previewCurrentTask,submitConfirmedTask} from './task-preview';
const {createEngine}=require('./event-engine'),{createHighlightSession}=require('./highlight-session'),{createAutomation}=require('./task-automation');
const line=(x:number,y:number,w:number)=>[{x,y},{x:x+w/2,y},{x:x+w,y}];
type Point={x:number;y:number};
const element=(num:number,penType:number,points:Point[])=>({type:0,layerNum:0,pageNum:0,numInPage:num,uuid:String(num),thickness:1600,stroke:{penType,points:{size:async()=>points.length,getRange:async(start:number,n:number)=>points.slice(start,start+n)}}});
const event=(num:number,penType:number,points:Point[])=>element(num,penType,points.map(p=>({x:p.y*21632/2559,y:(1-p.x/1919)*16224})));
it('creates and verifies one native linked task from actual pen-up recognition and selected multiline ink',async()=>{
 const ink1=element(1,10,line(80,30,80)),dot=element(2,10,[{x:100,y:28}]),ink2=element(3,10,line(80,70,80)),other=element(4,10,line(80,120,80));
 const mark1=line(70,30,120),mark2=line(70,70,120);
 const box=[{x:10,y:10},{x:25,y:10},{x:40,y:10},{x:40,y:25},{x:40,y:40},{x:25,y:40},{x:10,y:40},{x:10,y:25},{x:10,y:10}];
 const x1=[{x:16,y:16},{x:34,y:34}],x2=[{x:34,y:16},{x:16,y:34}];
 (PluginFileAPI.getElements as jest.Mock).mockResolvedValue([ink1,dot,ink2,other,element(5,11,mark1),element(6,11,mark2),element(7,10,box),element(8,10,x1),element(9,10,x2)]);
 const reply=(data:unknown)=>Promise.resolve({ok:true,status:200,json:async()=>data});
 let created:any=null;
 const fetcher=jest.fn(async(url:string,opts:any)=>{
  if(url.endsWith('/group/all'))return reply({scheduleTaskGroup:[{taskListId:'fixture-list',title:'Example'}]});
  if(url.endsWith('/task/all'))return reply({scheduleTask:created?[created]:[]});
  if(url.endsWith('/task')){
   const body=JSON.parse(opts.body);const saved=JSON.parse(await NativeModules.DashboardNative.loadSymbolTaskJournal());
   expect(Object.values(saved.entries)).toEqual([{status:'pending'}]);
   created={...body,taskId:'fixture-task',isDeleted:'N'};
   return reply({taskId:'fixture-task'});
  }
  throw Error('Unexpected URL');
 });
 (globalThis as any).fetch=fetcher;
 const highlights=createHighlightSession(),routes={'boxed-x':'fixture-list'};
 let done!:()=>void;
 const completed=new Promise<void>(resolve=>{done=resolve;});
 const status:string[]=[];
 const coordinator=createAutomation({preview:previewCurrentTask,submit:(draft:any,cancel:()=>boolean)=>submitConfirmedTask(draft,cancel,true),enabled:()=>true,routes:()=>routes,delay:0,onStatus:(s:string)=>{status.push(s);if(s==='Task verified'||s.includes('No verified'))done();}});
 const worker=createEngine({PluginManager,PluginCommAPI,PluginFileAPI},undefined,()=>undefined,undefined,(loc:any,points:Point[],meta:any)=>highlights.stroke(loc,points,meta),()=>coordinator.invalidate(),(loc:any,id:string,strokes:any[])=>coordinator.offer(highlights.match(loc,id,strokes)),()=>highlights.clear());
 worker.enable(true);
 for(const [num,pen,points] of [[5,11,mark1],[6,11,mark2],[7,10,box],[8,10,x1],[9,10,x2]] as [number,number,Point[]][]){await worker.handle([event(num,pen,points)]);}
 await completed;
 expect(status).toContain('Task verified');
 expect(PluginCommAPI.recognizeElements).toHaveBeenCalledWith([ink1,dot,ink2],{width:1920,height:2560});
 expect(created).toMatchObject({title:'Synthetic multiline task',taskListId:'fixture-list',status:'needsAction',links:[{fileId:'fixture-file',pageId:'fixture-page',pageNo:1,filePath:'/storage/emulated/0/Note/Example.note'}]});
 expect(new Date(created.dueTime).toDateString()).toBe(new Date().toDateString());
 const again=await previewCurrentTask(routes,{kind:'highlight',path:'/storage/emulated/0/Note/Example.note',page:0,symbolId:'boxed-x',markers:[{num:5,points:mark1,radius:8},{num:6,points:mark2,radius:8}],symbols:[{num:7,points:box},{num:8,points:x1},{num:9,points:x2}]});
 expect(await submitConfirmedTask(again,()=>false,true)).toEqual({status:'created',id:'fixture-task'});
 expect(fetcher.mock.calls.filter(([url])=>url.endsWith('/task'))).toHaveLength(1);
});
