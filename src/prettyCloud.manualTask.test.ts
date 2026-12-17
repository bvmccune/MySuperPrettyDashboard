jest.mock('react-native',()=>{let disk:string|null=null;return {NativeModules:{DashboardNative:{
 secureLoadTodoToken:jest.fn(async()=> 'fixture-token'),hashHex:jest.fn(async(_algorithm:string,input:string)=>require('crypto').createHash('sha256').update(input).digest('hex')),
 loadSymbolTaskJournal:jest.fn(async()=>disk),saveSymbolTaskJournal:jest.fn(async(v:string)=>{disk=v;return true;})
 }}};});
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>1)}}));
import {NativeModules} from 'react-native';
import {createNativeTodo} from './prettyCloud';
const native=NativeModules.DashboardNative;
const draft={title:'Synthetic manual task',due:null,listId:'fixture-list'};
const response=(data:unknown)=>Promise.resolve({ok:true,status:200,json:async()=>data});
it('keeps a durable reservation if the native POST loses its response and never repeats it',async()=>{
 const fetcher=jest.fn(async(url:string)=>{
  if(url.endsWith('/group/all'))return response({scheduleTaskGroup:[{taskListId:'fixture-list',title:'Example'}]});
  if(url.endsWith('/task'))throw Error('Network interrupted');
  throw Error('Unexpected request');
 });
 (globalThis as any).fetch=fetcher;
 await expect(createNativeTodo(draft)).rejects.toThrow('could not be confirmed');
 const disk=JSON.parse(await native.loadSymbolTaskJournal());
 expect(Object.values(disk.entries)).toEqual([{status:'pending'}]);
 expect(JSON.stringify(disk)).not.toContain(draft.title);
 await expect(createNativeTodo(draft)).rejects.toThrow('could not be confirmed');
 await expect(createNativeTodo(draft,true)).rejects.toThrow('could not be confirmed');
 expect(fetcher.mock.calls.filter(([url])=>url.endsWith('/task'))).toHaveLength(1);
});
it('rechecks an acknowledged native ID and releases the guard only after matching readback',async()=>{
 const known={...draft,title:'Synthetic known task'};
 let row:any=null,visible=false,posts=0;
 const fetcher=jest.fn(async(url:string,opts:any)=>{
  if(url.endsWith('/group/all'))return response({scheduleTaskGroup:[{taskListId:'fixture-list',title:'Example'}]});
  if(url.endsWith('/task/all'))return response({scheduleTask:visible?[row]:[]});
  if(url.endsWith('/task')){row={...JSON.parse(opts.body),taskId:'fixture-'+(++posts),isDeleted:'N'};return response({taskId:row.taskId});}
  throw Error('Unexpected request');
 });
 (globalThis as any).fetch=fetcher;
 await expect(createNativeTodo(known)).rejects.toThrow('could not be confirmed');
 visible=true;
 expect(await createNativeTodo(known,true)).toBe('fixture-1');
 expect(posts).toBe(1);
 expect(await createNativeTodo(known)).toBe('fixture-2');
 expect(posts).toBe(2);
});

it('creates an unfiled Inbox task with no custom group read or selection',async()=>{
 let row:any=null;const fetcher=jest.fn(async(url:string,opts:any)=>{
 if(url.endsWith('/task/all'))return response({scheduleTask:row?[row]:[]});
 if(url.endsWith('/task')){row={...JSON.parse(opts.body),taskId:'inbox-fixture',isDeleted:'N'};return response({taskId:row.taskId});}
 throw Error('Unexpected request');
 });
 (globalThis as any).fetch=fetcher;
 expect(await createNativeTodo({title:'Synthetic inbox task',due:null,listId:null})).toBe('inbox-fixture');
 expect(row.links).toBeNull();expect(row.taskListId).toBeNull();expect(fetcher.mock.calls.some(([url])=>url.endsWith('/group/all'))).toBe(false);
});

it('verifies a numeric Inbox ID on a later page without posting twice',async()=>{
 let posts=0,row:any;
 (globalThis as any).fetch=async(url:string,opts:any)=>{
  const request=JSON.parse(opts.body);
  if(url.endsWith('/task')){
   posts++;row={...request,taskId:752,taskListId:'',isDeleted:'N'};return response({taskId:752});
  }
  if(url.endsWith('/task/all'))return response(request.nextPageTokens==='page-two'?
   {scheduleTask:[row]}:{scheduleTask:[],nextPageToken:'page-two'});
  throw Error('Unexpected request');
 };
 expect(await createNativeTodo({title:'Later page',due:null,listId:null})).toBe('752');
 expect(posts).toBe(1);
});
