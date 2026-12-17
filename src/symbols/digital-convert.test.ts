jest.mock('react-native',()=>({NativeModules:{NativePluginAPI:{opElementPointData:jest.fn(async()=>0)},DashboardNative:{
 symbolFileStamp:jest.fn(async()=> '1:100'),backupSymbolNotebook:jest.fn(async()=> 'fixture-backup'),
 verifySymbolBackupPages:jest.fn(async()=>true),markSymbolBackupVerified:jest.fn(async()=>true),
 prepareSymbolStage:jest.fn(),verifySymbolStagePages:jest.fn(async()=>true),commitSymbolStage:jest.fn(async()=>true),discardSymbolStage:jest.fn(async()=>true),
}}}));
jest.mock('sn-plugin-lib',()=>({
 PluginManager:{hasPermission:jest.fn(async()=>1)},
 PluginCommAPI:{getCurrentFilePath:jest.fn(),getCurrentPageNum:jest.fn(async()=>0),getPageDisplaySize:jest.fn(async()=>({width:1920,height:2560})),recycleElement:jest.fn(async()=>true),createElement:jest.fn(),batchUpdatePageElements:jest.fn()},
 PluginFileAPI:{getPageSize:jest.fn(async()=>({width:1920,height:2560})),getElements:jest.fn(),insertElements:jest.fn(),deleteElements:jest.fn()},
 PluginNoteAPI:{saveCurrentNote:jest.fn(async()=>true)}
}));
jest.mock('../notepage',()=>({noteStableFileId:jest.fn(async()=> 'fixture-file'),pageIdAt:jest.fn(async()=> 'fixture-page'),readSymbolPageRevs:jest.fn(async()=>[{page:0,rev:'p:1'}])}));
import {NativeModules} from 'react-native';
import {PluginCommAPI,PluginFileAPI,PluginNoteAPI} from 'sn-plugin-lib';
import {convertSymbolPage} from './digital-convert';
const defaults=[require('../../tests/symbol-fixtures.cjs').boxed],{detect}=require('./historical-index');
const native=NativeModules.DashboardNative;
const path='/storage/emulated/0/Note/Example.note',stage='/storage/emulated/0/Note/.smartynote-stage-fixture.note';
const loc={path,page:0},def={...defaults[0],convert:true};
type Point={x:number;y:number};
const accessor=(values:any[]=[])=>({size:async()=>values.length,getRange:async(i:number,n:number)=>values.slice(i,i+n),add:async(i:number,v:any)=>{values.splice(i,0,v);return true;}});
const e=(num:number,points:Point[]=[])=>({uuid:'stroke-'+num,numInPage:num,type:0,pageNum:0,layerNum:0,thickness:400,stroke:{penType:10,penColor:0,points:accessor(points.slice()),pressures:accessor(points.map(()=>1000)),flagDraw:accessor(points.map(()=>true))}});
const box=[{x:20,y:20},{x:40,y:20},{x:65,y:21},{x:65,y:40},{x:65,y:59},{x:40,y:59},{x:20,y:59},{x:20,y:40},{x:20,y:20}];
const x1=[{x:27,y:27},{x:57,y:51}],x2=[{x:56,y:27},{x:27,y:52}];
let original:any[],staged:any[],next:number;
const mark=()=>[e(1,box),e(2,x1),e(3,x2),e(4,[{x:150,y:150}]),e(5,[{x:180,y:170},{x:210,y:170}])];
const hint={id:'boxed-x',strokes:[{num:1,points:box},{num:2,points:x1},{num:3,points:x2}]};
beforeEach(()=>{
 jest.clearAllMocks();original=mark();staged=[];next=100;
 (PluginCommAPI.getCurrentFilePath as jest.Mock).mockResolvedValue(path);
 (PluginCommAPI.createElement as jest.Mock).mockImplementation(async()=>e(next++));
 (PluginFileAPI.getElements as jest.Mock).mockImplementation(async(_page:number,p:string)=>p===stage?staged.slice():original.slice());
 (PluginCommAPI.batchUpdatePageElements as jest.Mock).mockImplementation(async(removed:number[],created:any[])=>{original=[...original.filter(s=>!removed.includes(s.numInPage)),...created];return true;});
 native.prepareSymbolStage.mockImplementation(async()=>{staged=mark();return {token:'fixture-stage',path:stage};});
 (PluginFileAPI.insertElements as jest.Mock).mockImplementation(async(_p:string,_pg:number,rows:any[])=>{staged=[...staged,...rows];return true;});
 (PluginFileAPI.deleteElements as jest.Mock).mockImplementation(async(_p:string,_pg:number,ids:number[])=>{staged=staged.filter(s=>!ids.includes(s.numInPage));return true;});
 native.commitSymbolStage.mockImplementation(async()=>{original=staged.slice();return true;});
});
it('replaces live symbol once after backup, saves it, verifies unrelated strokes and does not replace again',async()=>{
 const result=await convertSymbolPage(loc,[def],()=>false,hint);
 expect(result).toMatchObject({status:'converted',count:1});
 expect(native.backupSymbolNotebook).toHaveBeenCalledWith(path,'1:100');
 expect(native.backupSymbolNotebook.mock.invocationCallOrder[0]).toBeLessThan((PluginCommAPI.batchUpdatePageElements as jest.Mock).mock.invocationCallOrder[0]);
 expect((PluginNoteAPI.saveCurrentNote as jest.Mock).mock.calls).toHaveLength(2);
 expect(native.markSymbolBackupVerified).toHaveBeenCalledWith('fixture-backup');
 expect(original.map(s=>s.numInPage)).toEqual([4,5,100,101,102]);
 const strokes=await Promise.all(original.map(async s=>({points:await s.stroke.points.getRange(0,await s.stroke.points.size())})));
 expect(detect(strokes,[def]).map((h:any)=>h.id)).toContain('boxed-x');
 expect(await convertSymbolPage(loc,[def],()=>false,hint)).toMatchObject({status:'skipped',count:0});
 expect(PluginCommAPI.batchUpdatePageElements).toHaveBeenCalledTimes(1);
});
it('historical conversion verifies a disposable copy before committing the closed notebook',async()=>{
 (PluginCommAPI.getCurrentFilePath as jest.Mock).mockResolvedValue('/storage/emulated/0/Note/Other.note');
 const result=await convertSymbolPage(loc,[def],()=>false);
 expect(result).toMatchObject({status:'converted',count:1});
 expect(PluginFileAPI.insertElements).toHaveBeenCalledWith(stage,0,expect.any(Array));
 expect(PluginFileAPI.deleteElements).toHaveBeenCalledWith(stage,0,[1,2,3]);
 expect(native.verifySymbolStagePages.mock.invocationCallOrder[0]).toBeLessThan(native.commitSymbolStage.mock.invocationCallOrder[0]);
 expect(PluginCommAPI.batchUpdatePageElements).not.toHaveBeenCalled();
 expect(original.map(s=>s.numInPage)).toEqual([4,5,100,101,102]);
});
it('rejects a staging write that changes unrelated ink and preserves the source notebook',async()=>{
 (PluginCommAPI.getCurrentFilePath as jest.Mock).mockResolvedValue('/storage/emulated/0/Note/Other.note');
 (PluginFileAPI.deleteElements as jest.Mock).mockImplementationOnce(async(_p:string,_pg:number,ids:number[])=>{staged=staged.filter(s=>!ids.includes(s.numInPage)&&s.numInPage!==4);return true;});
 expect(await convertSymbolPage(loc,[def],()=>false)).toMatchObject({status:'skipped',count:0});
 expect(native.commitSymbolStage).not.toHaveBeenCalled();
 expect(native.discardSymbolStage).toHaveBeenCalledWith('fixture-stage');
 expect(original.map(s=>s.numInPage)).toEqual([1,2,3,4,5]);
});
it('does not use historical file replacement on an open editor',async()=>{
 expect(await convertSymbolPage(loc,[def],()=>false)).toMatchObject({status:'skipped',count:0});
 expect(native.prepareSymbolStage).not.toHaveBeenCalled();
 expect(PluginCommAPI.batchUpdatePageElements).not.toHaveBeenCalled();
});
it('preserves an unresolved recovery copy after an uncertain live mutation',async()=>{
 (PluginCommAPI.batchUpdatePageElements as jest.Mock).mockRejectedValueOnce(Error('Interrupted'));
 expect(await convertSymbolPage(loc,[def],()=>false,hint)).toMatchObject({status:'recovery',count:0,backup:'fixture-backup'});
 expect(native.discardSymbolStage).not.toHaveBeenCalled();
 expect(native.markSymbolBackupVerified).not.toHaveBeenCalled();
});

it('converts with the actual SDK empty-array sentinel and preserves native thickness units',async()=>{
 for(const stroke of original){stroke.thickness=2.5;stroke.angles={size:async()=>-1,getRange:async()=>{throw Error('Must not read an empty array');}};stroke.stroke.eraseLineTrailNums={size:async()=>-1,getRange:async()=>{throw Error('Must not read an empty array');}};}
 expect(await convertSymbolPage(loc,[def],()=>false,hint)).toMatchObject({status:'converted',count:1});
 expect(NativeModules.NativePluginAPI.opElementPointData).toHaveBeenCalledWith('stroke-1',0,0,[],[],[]);
 expect(original.filter(s=>s.numInPage>=100).every(s=>s.thickness===2.5)).toBe(true);
});

it('uses a newly taught hashtag for live replacement, readback and subsequent search',async()=>{
 const {createStore}=require('./private-library');
 let disk=null as string|null;
 const store=createStore({read:async()=>disk,write:async(v:string)=>{disk=v;return true;}});
 await store.init();
 const ink=[[[41,18],[45,68],[38,148]],[[99,19],[103,146]],[[20,62],[136,57]],[[20,114],[138,110]]]
  .map(path=>({points:path.map(([x,y])=>({x,y}))}));
 await store.add(ink);const id=store.list()[0].id;await store.setOptions(id,{convert:true});
 original=[...ink.map((s,i)=>e(i+1,s.points)),e(5,[{x:400,y:400}])];
 const selection={id,strokes:ink.map((s,i)=>({num:i+1,points:s.points}))};
 const result=await convertSymbolPage(loc,store.list(),()=>false,selection);
 expect(result.status).toBe('converted');
 expect(original.map(s=>s.numInPage)).toEqual([5,100,101,102,103]);
 const rows=await Promise.all(original.map(async s=>({points:await s.stroke.points.getRange(0,await s.stroke.points.size())})));
 expect(detect(rows,store.list()).map((h:any)=>h.id)).toEqual([id]);
});

it('replaces several exact queued matches together and leaves an unrequested match untouched',async()=>{
 const ink=[[[15,0],[22,60]],[[40,0],[47,60]],[[0,20],[60,17]],[[0,43],[60,40]]]
  .map(path=>({points:path.map(([x,y])=>({x,y}))}));
 const d=require('./symbol-library').teach(ink,4);
 const digitalIcon=require('./clean-ink').cleanInk(d.example);
 const rows=[0,1,2].flatMap(group=>ink.map((s,i)=>({num:group*4+i+1,points:s.points.map(p=>({x:p.x+100*group+20,y:p.y+50}))})));
 original=rows.map(row=>e(row.num,row.points));
 const result=await convertSymbolPage(loc,[{...d,convert:true,digitalKind:'drawing',digitalIcon}],()=>false,
  [0,8].map(start=>({id:d.id,strokes:rows.slice(start,start+4)})));
 expect(result).toMatchObject({status:'converted',count:2});
 expect(PluginCommAPI.batchUpdatePageElements).toHaveBeenCalledTimes(1);
 expect(original.filter(s=>s.numInPage<100).map(s=>s.numInPage)).toEqual([5,6,7,8]);
});
