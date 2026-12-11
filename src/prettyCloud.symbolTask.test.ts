jest.mock('react-native',()=>({NativeModules:{DashboardNative:{secureLoadTodoToken:jest.fn(async()=> 'fixture-token')}}}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>2),requestPermission:jest.fn(async()=>2)}}));
import {NativeModules} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {createLinkedSymbolTask,verifyLinkedSymbolTask,readNativeTaskLists,SymbolTaskDraft} from './prettyCloud';

const native=NativeModules.DashboardNative;
const respond=(value:unknown)=>({ok:true,status:200,json:async()=>value});
const draft=():SymbolTaskDraft=>({title:' Synthetic selected handwriting ',due:'2026-12-11',listId:null,fileId:'fixture-file',pageId:'fixture-page',path:'/storage/emulated/0/Note/Café 日本語.note',page:2});
const arm=()=>jest.fn(async(finalCheck:()=>Promise<void>)=>{await finalCheck();});
beforeEach(()=>{jest.clearAllMocks();native.secureLoadTodoToken.mockResolvedValue('fixture-token');(PluginManager.hasPermission as jest.Mock).mockResolvedValue(2);(PluginManager.requestPermission as jest.Mock).mockResolvedValue(2);});

it('sends native Inbox as null after explicit internet permission and the dispatch guard, with one encoded link',async()=>{
 (PluginManager.hasPermission as jest.Mock).mockResolvedValue(0);
 const fetcher=jest.fn(async()=>respond({taskId:'fixture-task'}));(globalThis as any).fetch=fetcher;
 const beforeDispatch=arm(),guard=jest.fn(async()=>{});
 expect(await createLinkedSymbolTask(draft(),()=>false,guard,beforeDispatch)).toBe('fixture-task');
 expect(PluginManager.requestPermission).toHaveBeenCalledWith('plugin.permission.INTERNET',expect.any(String));
 expect(guard).toHaveBeenCalledTimes(1);expect(beforeDispatch).toHaveBeenCalledTimes(1);expect(fetcher).toHaveBeenCalledTimes(1);
 const [url,options]=(fetcher.mock.calls[0] as unknown as [string,any]);
 expect(url).toMatch(/\/file\/schedule\/task$/);expect(options.method).toBe('POST');expect(options.headers['x-access-token']).toBe('fixture-token');
 const body=JSON.parse(options.body);expect(body.taskListId).toBeNull();expect(body.title).toBe('Synthetic selected handwriting');
 expect(typeof body.links).toBe('string');
 expect(JSON.parse(Buffer.from(body.links,'base64').toString('utf8'))).toEqual({appName:'Note',filePath:'/Note/Café 日本語.note',fileId:'fixture-file',pageId:'fixture-page',page:3});
});

it('permission refusal does not arm a journal or dispatch an Inbox task',async()=>{
 (PluginManager.hasPermission as jest.Mock).mockResolvedValue(0);(PluginManager.requestPermission as jest.Mock).mockResolvedValue(0);
 const fetcher=jest.fn(),beforeDispatch=arm();(globalThis as any).fetch=fetcher;
 await expect(createLinkedSymbolTask(draft(),()=>false,async()=>{},beforeDispatch)).rejects.toThrow('Internet permission');
 expect(beforeDispatch).not.toHaveBeenCalled();expect(fetcher).not.toHaveBeenCalled();
});

it('reads all native destination pages using pageToken and keeps Inbox separate from absent lists',async()=>{
 const fetcher=jest.fn(async(_url:string,options:any)=>{
  const body=JSON.parse(options.body);
  return respond(body.pageToken?{scheduleTaskGroup:[{taskListId:'second',title:'Second list',isDeleted:'N'}],pageToken:null}:{scheduleTaskGroup:[{taskListId:'first',title:'First list',isDeleted:'N'}],pageToken:'fixture-next'});
 });(globalThis as any).fetch=fetcher;
 expect(await readNativeTaskLists()).toEqual([{id:'first',name:'First list'},{id:'second',name:'Second list'}]);
 expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({maxResults:1000,pageToken:'fixture-next'});
 const beforeDispatch=arm();await expect(createLinkedSymbolTask({...draft(),listId:'missing'},()=>false,async()=>{},beforeDispatch)).rejects.toThrow('Destination task list unavailable.');
 expect(beforeDispatch).not.toHaveBeenCalled();expect(fetcher.mock.calls.every(([url])=>url.endsWith('/group/all'))).toBe(true);
});

it('rejects a repeated list cursor instead of returning an apparently empty destination set',async()=>{
 const fetcher=jest.fn(async()=>respond({scheduleTaskGroup:[],pageToken:'repeated'}));(globalThis as any).fetch=fetcher;
 await expect(readNativeTaskLists()).rejects.toThrow('Task list response incomplete.');expect(fetcher).toHaveBeenCalledTimes(2);
});

it('follows task readback nextPageToken using the documented plural request field',async()=>{
 const value=draft();let row:any;
 const fetcher=jest.fn(async(url:string,options:any)=>{
  const body=JSON.parse(options.body);
  if(url.endsWith('/task')){row={...body,taskId:'fixture-task',isDeleted:'N'};return respond({taskId:row.taskId});}
  return respond(body.nextPageTokens?{scheduleTask:[row]}:{scheduleTask:[],nextPageToken:'fixture-page-2'});
 });(globalThis as any).fetch=fetcher;
 const id=await createLinkedSymbolTask(value,()=>false,async()=>{},arm());
 expect(await verifyLinkedSymbolTask(id,value)).toBe(true);
 expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({maxResults:1000,nextPageTokens:'fixture-page-2'});
});

it.each(['fileId','pageId','filePath','page'])('does not verify a native task whose exact origin has a different %s',async(field)=>{
 const value=draft();let row:any;
 const fetcher=jest.fn(async(url:string,options:any)=>{
  if(url.endsWith('/task')){
   row={...JSON.parse(options.body),taskId:'fixture-task',isDeleted:'N'};
   const link=JSON.parse(Buffer.from(row.links,'base64').toString('utf8'));
   link[field]=field==='page'?4:field==='filePath'?'/Note/Other.note':'other-identity';row.links=Buffer.from(JSON.stringify(link)).toString('base64');
   return respond({taskId:row.taskId});
  }
  return respond({scheduleTask:[row]});
 });(globalThis as any).fetch=fetcher;
 const id=await createLinkedSymbolTask(value,()=>false,async()=>{},arm());expect(await verifyLinkedSymbolTask(id,value)).toBe(false);
});

it('does not read a newly connected account to confirm a task sent under another account',async()=>{
 const value=draft(),fetcher=jest.fn(async()=>respond({taskId:'fixture-task'}));(globalThis as any).fetch=fetcher;
 const id=await createLinkedSymbolTask(value,()=>false,async()=>{},arm());native.secureLoadTodoToken.mockResolvedValue('other-fixture-token');
 expect(await verifyLinkedSymbolTask(id,value)).toBe(false);expect(fetcher).toHaveBeenCalledTimes(1);
});
