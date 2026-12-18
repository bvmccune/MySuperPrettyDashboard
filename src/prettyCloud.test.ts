jest.mock('react-native',()=>({NativeModules:{DashboardNative:{secureLoadTodoToken:jest.fn(async()=> 'session'),readPrivateTodoSnapshot:jest.fn(async()=>''),savePrivateTodoSnapshot:jest.fn(async()=>true)}}}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>1)}}));
import {readCachedNativeSupernoteTasks,readNativeSupernoteTasks,updateNativeTodo,noteLink,inspectTaskLinkSchema} from './prettyCloud';
import {resolveTaskNote} from './prettyTaskLink';
const row={taskId:'one',taskListId:'list',title:'Old',detail:'Keep',dueTime:0,status:'needsAction',completedTime:123,links:[{fileName:'Old.note',fileId:'F123',pageId:'P123',pageNo:3}],reminder:{type:'unchanged'},recurrence:{rule:'unknown'},isDeleted:'N'};
const ok=(body:unknown)=>Promise.resolve({ok:true,status:200,json:async()=>body});
let fetcher:jest.Mock;
beforeEach(()=>{fetcher=jest.fn();(globalThis as any).fetch=fetcher;});
it('reads only incomplete real tasks, and uses status not completedTime',async()=>{
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row,{...row,taskId:'done',status:'completed'},{...row,taskId:'deleted',isDeleted:'Y'}],nextPageToken:null}));
 const result=await readNativeSupernoteTasks();expect(result.tasks).toHaveLength(1);expect(result.tasks[0].link).toMatchObject({fileId:'F123',pageId:'P123',page:3});
 expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({maxResults:1000});
});
it('completes with PUT only and preserves all untouched server metadata',async()=>{
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row]})).mockImplementationOnce(()=>ok({success:true})).mockImplementationOnce(()=>ok({scheduleTask:[{...row,status:'completed'}]}));
 await updateNativeTodo('one',{complete:true});
 const req=fetcher.mock.calls[1][1];const body=JSON.parse(req.body);
 expect(req.method).toBe('PUT');expect(body).toMatchObject({...row,status:'completed',completedTime:expect.any(Number),lastModified:expect.any(Number)});
 expect(fetcher.mock.calls.map(c=>c[1].method)).toEqual(['POST','PUT','POST']);
});
it('edits name/date at local midnight without discarding links or changing status',async()=>{
 const due=new Date(2026,10,27).getTime();
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row]})).mockImplementationOnce(()=>ok({success:true})).mockImplementationOnce(()=>ok({scheduleTask:[{...row,title:'New',dueTime:due}]}));
 await updateNativeTodo('one',{title:'New',due:'2026-11-27'});
 expect(JSON.parse(fetcher.mock.calls[1][1].body)).toMatchObject({...row,title:'New',dueTime:due});
});
it('rejects server refusals and never creates a duplicate',async()=>{
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row]})).mockImplementationOnce(()=>ok({success:false,errorMsg:'Rejected'}));
 await expect(updateNativeTodo('one',{complete:true})).rejects.toThrow('Rejected');expect(fetcher).toHaveBeenCalledTimes(2);
});
it('rejects unconfirmed completion instead of treating it as success',async()=>{
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row]})).mockImplementationOnce(()=>ok({success:true})).mockImplementationOnce(()=>ok({scheduleTask:[row]}));
 await expect(updateNativeTodo('one',{complete:true})).rejects.toThrow('did not confirm');
});
it('does not write when the source task is missing, or date is impossible',async()=>{
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[]}));await expect(updateNativeTodo('one',{complete:true})).rejects.toThrow('no longer open');
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row]}));await expect(updateNativeTodo('one',{due:'2026-02-30'})).rejects.toThrow('Invalid due date');
 expect(fetcher.mock.calls.every(c=>c[1].method==='POST')).toBe(true);
});
it('retains page-only and file-only stable link metadata',()=>{
 expect(noteLink([{pageId:'p',fileId:'f'}])).toMatchObject({pageId:'p',fileId:'f'});
});
const root='/storage/emulated/0/Note',a=root+'/A/Old.note',b=root+'/B/Old.note';
const dir=async(path:string)=>path===root?[{path:root+'/A',name:'A',isDir:true},{path:root+'/B',name:'B',isDir:true}]:path===root+'/A'?[{path:a,name:'Old.note',isDir:false}]:path===root+'/B'?[{path:b,name:'Old.note',isDir:false}]:[];
it('resolves duplicate names and reordered pages by stable identity',async()=>{
 expect(await resolveTaskNote({name:'Old.note',fileId:'F123',pageId:'P123',page:3},dir,async p=>p===b?'F123':'other',async(p,id)=>p===b&&id==='P123'?5:null)).toEqual({path:b,page:5});
});
it('rejects ambiguous filenames, missing and stale page IDs',async()=>{
 expect(await resolveTaskNote({name:'Old.note',page:3},dir,async()=>'',async()=>null)).toBeNull();
 expect(await resolveTaskNote({name:'Old.note',fileId:'F123',pageId:'missing',page:3},dir,async p=>p===b?'F123':'other',async()=>null)).toBeNull();
});
it('follows moved pages without trusting a stale page number',async()=>{
 expect(await resolveTaskNote({name:'Old.note',fileId:'F123',pageId:'moved',page:3},dir,async p=>p===a?'F123':'other',async p=>p===b?1:null)).toEqual({path:b,page:1});
});

it('recognizes explicit object and JSON-encoded note links',()=>{
 const link={fileName:'Old.note',fileId:'F123',pageId:'P123',pageNo:3};
 expect(noteLink(link)).toMatchObject({fileId:'F123',pageId:'P123',page:3});
 expect(noteLink(JSON.stringify([link]))).toMatchObject({fileId:'F123',page:3});
 expect(noteLink('not metadata')).toBeUndefined();
});

it('reports link structure without task values or session credentials',async()=>{
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row,{...row,taskId:'plain',links:undefined},{...row,taskId:'completed',status:'completed'}]}));
 const report=await inspectTaskLinkSchema();
 expect(report).toContain('Open tasks: 2');
 expect(report).toContain('Recognized notebook links: 1');
 expect(report).toContain('fileId');
 for(const value of ['Old.note','F123','P123','Keep','session'])expect(report).not.toContain(value);
 expect(fetcher.mock.calls).toHaveLength(1);
});

it('decodes native Base64 notebook links including nested arrays',()=>{
 const encoded='eyJhcHBOYW1lIjoiTm90ZSIsImZpbGVQYXRoIjoiTm90ZS9Qcm9qZWN0cy9FeGFtcGxlLm5vdGUiLCJmaWxlSWQiOiJGMTIzIiwicGFnZUlkIjoiUDEyMyIsInBhZ2UiOjN9';
 const expected={name:'Example.note',path:'/storage/emulated/0/Note/Projects/Example.note',fileId:'F123',pageId:'P123',page:3};
 expect(noteLink(encoded)).toEqual(expected);
 expect(noteLink([encoded])).toEqual(expected);
 expect(noteLink(JSON.stringify([encoded]))).toEqual(expected);
 expect(noteLink('%%%')).toBeUndefined();
});

it('shows only a valid fresh-enough encrypted snapshot before network refresh',async()=>{
  const {NativeModules}=require('react-native');
  const n=NativeModules.DashboardNative;
  n.secureLoadTodoToken.mockResolvedValueOnce('snapshot-session');
  n.readPrivateTodoSnapshot.mockResolvedValueOnce(JSON.stringify({v:1,at:Date.now(),tasks:[{id:'1',title:'Fixture',due:null,listId:'l',detail:''}],truncated:false}));
  expect(await readCachedNativeSupernoteTasks()).toMatchObject({tasks:[{id:'1'}]});
  expect(n.readPrivateTodoSnapshot).toHaveBeenCalledWith('snapshot-session');
  n.secureLoadTodoToken.mockResolvedValueOnce('snapshot-session');
  n.readPrivateTodoSnapshot.mockResolvedValueOnce(JSON.stringify({v:1,at:Date.now()-8*86400000,tasks:[],truncated:false}));
  expect(await readCachedNativeSupernoteTasks()).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

 it('warm dashboard task reads share a verified session snapshot, and explicit refresh bypasses it',async()=>{
  fetcher.mockImplementation(()=>ok({scheduleTask:[row]}));
  const a=await readNativeSupernoteTasks();
  expect(await readNativeSupernoteTasks(false)).toBe(a);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await readNativeSupernoteTasks(true);expect(fetcher).toHaveBeenCalledTimes(2);
 });
it('loads and edits a linked task on a later page and verifies the same origin',async()=>{
 let saved=row;
 fetcher.mockImplementation(async(_url,req)=>{
  const body=JSON.parse(req.body);
  if(req.method==='PUT'){saved=body;return ok({success:true});}
  return ok(body.nextPageTokens==='second'?{scheduleTask:[saved]}:{scheduleTask:[],nextPageToken:'second'});
 });
 expect((await readNativeSupernoteTasks()).tasks[0].id).toBe('one');
 await updateNativeTodo('one',{title:'Updated'});
 expect(saved.title).toBe('Updated');expect(saved.links).toEqual(row.links);
 expect(fetcher.mock.calls.filter(([,r])=>r.method==='PUT')).toHaveLength(1);
});
it('refuses edits when the cloud repeats a cursor',async()=>{
 fetcher.mockImplementation(()=>ok({scheduleTask:[],nextPageToken:'again'}));
 await expect(updateNativeTodo('one',{delete:true})).rejects.toThrow('Incomplete');
 expect(fetcher.mock.calls.map(([,r])=>r.method)).toEqual(['POST','POST']);
});
it('rejects a rename readback that lost the notebook link',async()=>{
 fetcher.mockImplementationOnce(()=>ok({scheduleTask:[row]})).mockImplementationOnce(()=>ok({success:true})).mockImplementationOnce(()=>ok({scheduleTask:[{...row,title:'Updated',links:[]}]}));
 await expect(updateNativeTodo('one',{title:'Updated'})).rejects.toThrow('did not confirm');
});
