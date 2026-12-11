const {createOwnership}=require('./keyword-ownership');
const {createRetiredCleanup}=require('./retired-keyword-cleanup');
const path='/storage/emulated/0/Note/Example.note',label='Old generated [SS0004]';
async function harness({owned=[label],keywords=[label,'ordinary keyword','Manually named [SS0001]'],next=5}={}){
 let disk=null,stamp=1,rows=keywords.map((keyword,index)=>({keyword,index,page:0})),failWrites=false;
 const calls=[];const store=createOwnership({read:async()=>disk,write:async value=>{calls.push('journal');if(failWrites)return false;disk=value;return true;}});
 if(owned.length)await store.change('file','page',owned);await store.freezeReset(['SS0001','SS0002','SS0003','SS0004'],next);
 const io={store,permission:jest.fn(async()=>1),discover:jest.fn(async()=>({files:[{path}],truncated:false})),fileId:jest.fn(async()=> 'file'),pageId:jest.fn(async()=> 'page'),revisions:jest.fn(async()=>[{page:0,rev:'page:unchanged'}]),isOpen:jest.fn(async()=>false),rows:jest.fn(async()=>rows.map(r=>({...r}))),stamp:jest.fn(async()=>String(stamp)),backup:jest.fn(async()=>{calls.push('backup');return 'verified-original';}),markBackupVerified:jest.fn(async()=>true),remove:jest.fn(async(_path,_page,index)=>{calls.push('delete');rows=rows.filter(r=>r.index!==index).map((r,i)=>({...r,index:i}));stamp++;return true;})};
 return {io,store,calls,run:(cancel,progress)=>createRetiredCleanup(io).run(cancel,progress),rows:()=>rows,replace:nextRows=>{rows=nextRows;stamp++;},failWrites:()=>{failWrites=true;}};
}
it('backs up and journals before deleting only the exact recorded generated label, preserving manual keywords',async()=>{
 const h=await harness();const result=await h.run();
 expect(result).toMatchObject({removed:1,complete:false,unverified:1});
 expect(h.rows().map(r=>r.keyword)).toEqual(['ordinary keyword','Manually named [SS0001]']);
 expect(h.calls.indexOf('backup')).toBeLessThan(h.calls.indexOf('delete'));
 const operation=(await h.store.snapshot()).reset.operations['["file","page"]'];expect(operation.backup).toBe('verified-original');expect(operation.before.map(r=>r.keyword)).toContain(label);
 expect(await h.store.get('file','page')).toEqual([]);expect(h.io.markBackupVerified).toHaveBeenCalledWith('verified-original');
});
it('finishes once and does not delete a later manually recreated matching label after restart',async()=>{
 const h=await harness({keywords:[label,'ordinary keyword']});expect(await h.run()).toMatchObject({complete:true,removed:1});
 h.replace([{keyword:label,index:0,page:0}]);expect(await h.run()).toMatchObject({complete:true,removed:1});expect(h.io.remove).toHaveBeenCalledTimes(1);expect(h.rows()[0].keyword).toBe(label);
});
it('preserves duplicate identical labels because the old journal cannot identify which copy was generated',async()=>{
 const h=await harness({keywords:[label,label]});expect(await h.run()).toMatchObject({complete:false,removed:0,blocked:1});
 expect(h.io.remove).not.toHaveBeenCalled();expect(h.io.backup).not.toHaveBeenCalled();expect(await h.store.get('file','page')).toEqual([label]);
});
it('does not claim completion when the old ownership journal is empty but legacy labels remain',async()=>{
 const h=await harness({owned:[],keywords:['SS0001','Manual [SS0003]','regular text']});
 expect(await h.run()).toMatchObject({complete:false,removed:0,unverified:2});expect(h.io.remove).not.toHaveBeenCalled();
 expect((await h.store.snapshot()).reset.status).toBe('blocked');
});
it('does not audit newly taught identity numbers as retired keywords',async()=>{
 const h=await harness({owned:[],keywords:['New taught [SS0005]'],next:5});expect(await h.run()).toMatchObject({complete:true,unverified:0});expect(h.io.remove).not.toHaveBeenCalled();
});
it('keeps missing files and incomplete directory discovery pending instead of treating them as absent labels',async()=>{
 const h=await harness();h.io.discover.mockResolvedValue({files:[],truncated:true});
 expect(await h.run()).toMatchObject({complete:false,removed:0});expect(h.io.remove).not.toHaveBeenCalled();expect(await h.store.get('file','page')).toEqual([label]);
});
it('never dispatches a keyword mutation after a failed journal write',async()=>{
 const h=await harness({keywords:[label]});h.failWrites();await expect(h.run()).rejects.toThrow(/ownership was not saved/);
 expect(h.io.remove).not.toHaveBeenCalled();expect(h.io.backup).toHaveBeenCalledTimes(1);
});
it('resolves a lost deletion response from exact read-back without submitting the deletion twice',async()=>{
 const h=await harness({keywords:[label,'ordinary keyword']});
 h.io.remove.mockImplementationOnce(async()=>{h.replace([{keyword:'ordinary keyword',page:0,index:0}]);throw Error('Response lost');});
 expect(await h.run()).toMatchObject({complete:false,removed:0});
 expect((await h.store.snapshot()).reset.operations['["file","page"]'].status).toBe('uncertain');
 expect(await h.run()).toMatchObject({complete:true,removed:1});expect(h.io.remove).toHaveBeenCalledTimes(1);expect(h.io.backup).toHaveBeenCalledTimes(1);
});
it('does not blindly retry an uncertain deletion whose expected change is still absent',async()=>{
 const h=await harness({keywords:[label]});h.io.remove.mockRejectedValueOnce(Error('Unknown dispatch'));
 expect(await h.run()).toMatchObject({complete:false});expect(await h.run()).toMatchObject({complete:false});expect(h.io.remove).toHaveBeenCalledTimes(1);expect(h.io.markBackupVerified).not.toHaveBeenCalled();
});
it('retains original recovery when unrelated notebook strokes change during keyword deletion',async()=>{
 const h=await harness({keywords:[label]});h.io.remove.mockImplementationOnce(async()=>{h.replace([]);h.io.revisions.mockResolvedValue([{page:0,rev:'page:unexpected'}]);return true;});
 expect(await h.run()).toMatchObject({complete:false});expect(h.io.markBackupVerified).not.toHaveBeenCalled();expect((await h.store.snapshot()).reset.operations['["file","page"]'].backup).toBe('verified-original');
});
it('skips open notebooks and honors cancellation without changing any keyword',async()=>{
 const h=await harness({keywords:[label]});h.io.isOpen.mockResolvedValue(true);expect(await h.run()).toMatchObject({complete:false});expect(h.io.remove).not.toHaveBeenCalled();
 const stopped=await h.run(()=>true);expect(stopped.complete).toBe(false);expect(h.io.remove).not.toHaveBeenCalled();
});
