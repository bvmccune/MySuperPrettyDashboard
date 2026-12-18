jest.mock('react-native',()=>({NativeModules:{DashboardNative:{secureLoadTodoToken:jest.fn(async()=> 'fixture-token')}}}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>2),requestPermission:jest.fn(async()=>2)}}));
import {NativeModules} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {readNativeTaskLists} from './prettyCloud';

const native=NativeModules.DashboardNative;
const respond=(value:unknown)=>({ok:true,status:200,json:async()=>value});
beforeEach(()=>{jest.clearAllMocks();native.secureLoadTodoToken.mockResolvedValue('fixture-token');(PluginManager.hasPermission as jest.Mock).mockResolvedValue(2);(PluginManager.requestPermission as jest.Mock).mockResolvedValue(2);});

it('reads all native destination pages using pageToken and keeps Inbox separate from absent lists',async()=>{
 const fetcher=jest.fn(async(_url:string,options:any)=>{
  const body=JSON.parse(options.body);
  return respond(body.pageToken?{scheduleTaskGroup:[{taskListId:'second',title:'Second list',isDeleted:'N'}],pageToken:null}:{scheduleTaskGroup:[{taskListId:'first',title:'First list',isDeleted:'N'}],pageToken:'fixture-next'});
 });(globalThis as any).fetch=fetcher;
 expect(await readNativeTaskLists()).toEqual([{id:'first',name:'First list'},{id:'second',name:'Second list'}]);
 expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({maxResults:1000,pageToken:'fixture-next'});
});

it('rejects a repeated list cursor instead of returning an apparently empty destination set',async()=>{
 const fetcher=jest.fn(async()=>respond({scheduleTaskGroup:[],pageToken:'repeated'}));(globalThis as any).fetch=fetcher;
 await expect(readNativeTaskLists()).rejects.toThrow('Task list response incomplete.');expect(fetcher).toHaveBeenCalledTimes(2);
});
