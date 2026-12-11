const test=require('node:test'),assert=require('node:assert/strict');
const {createJournal}=require('../src/symbols/task-journal');
const {selectRegion,createTransaction}=require('../src/symbols/task-transaction');
const {payload,verified}=require('../src/symbols/task-payload');
const {decode,refresh}=require('../src/symbols/index-cache');
const {createStore}=require('../src/symbols/private-library');
const {sample:fixtureSample,boxed:fixtureBox}=require('./symbol-fixtures.cjs');
const draft={explicitEnclosure:true,title:'Synthetic task',listId:'1',fileId:'file',pageId:'page',path:'/storage/emulated/0/Note/Test.note',page:0,regionId:'region',symbolId:'boxed-x',due:'2026-01-01'};
test('private task routing persists and removal clears routing',async()=>{let state=null;const io={read:async()=>state,write:async v=>{state=v}};let s=createStore(io);await s.init();await s.add(fixtureSample);const id=s.list()[0].id;await s.setRoute(id,'1');s=createStore(io);await s.init();assert.deepEqual(s.routes()[id],{kind:'list',id:'1'});await s.remove(id);assert.equal(s.routes()[id],undefined);});
test('ambiguous creation cannot be retried after restart',async()=>{let state=null,writes=0;const io={read:async()=>state,write:async v=>{state=v}};const create=async()=>{writes++;throw Error('timeout')};await assert.rejects(createTransaction({journal:createJournal(io),create,verify:async()=>false})(draft));assert.equal((await createTransaction({journal:createJournal(io),create,verify:async()=>false})(draft)).status,'pending');assert.equal(writes,1);});
test('linked task requires exact decoded native identity and page',()=>{const row=payload(draft);const readLink=r=>{const link=JSON.parse(Buffer.from(r.links,'base64').toString('utf8'));return {...link,path:'/storage/emulated/0'+link.filePath};};assert.equal(typeof row.links,'string');assert.equal(readLink(row).page,1);assert.equal(verified(row,draft,readLink,()=>draft.due),true);assert.equal(verified({...row,links:Buffer.from(JSON.stringify({...readLink(row),pageId:'other'})).toString('base64')},draft,readLink,()=>draft.due),false);});
test('historical cache invalidates changed files and library',async()=>{let reads=0,stamp='a';const opts={files:[{path:'synthetic',mtime:0}],signature:'v1',stamp:async()=>stamp,read:async()=>{reads++;return [{page:0,ids:['boxed-x']}];}};const a=await refresh(opts);const b=await refresh({...opts,previous:decode(a.state,'v1')});assert.equal(b.reused,1);stamp='b';await refresh({...opts,previous:decode(b.state,'v1')});assert.equal(reads,2);assert.deepEqual(decode(a.state,'v2'),{});});
test('enclosure excludes the mark and outside handwriting',()=>{const loop=[{x:0,y:0},{x:50,y:0},{x:100,y:0},{x:100,y:50},{x:100,y:100},{x:50,y:100},{x:0,y:100},{x:0,y:50},{x:0,y:0}];const strokes=[10,20,30,150].map(x=>({points:[{x,y:10},{x:x+2,y:20}]}));const mark={id:'boxed-x',strokeIds:[0,1]};assert.deepEqual(selectRegion(loop,strokes,[mark],{'boxed-x':'1'}).textIndices,[2]);assert.equal(selectRegion(loop,strokes,[mark,mark],{'boxed-x':'1'}),null);});

const {createIdleReconciler}=require('../src/symbols/idle-reconcile');
const {reconcile}=require('../src/symbols/keyword-reconcile');
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
function idleHarness(){
 let id=0,active=true,blocked=false,page={path:'synthetic',page:0};
 const timers=new Map(),calls=[];
 const worker=createIdleReconciler({capture:async()=>({...page}),reconcile:async(p,cancel)=>{if(!cancel())calls.push(p);return [];},enabled:()=>active,busy:()=>blocked,schedule:fn=>{timers.set(++id,fn);return id;},unschedule:n=>timers.delete(n)});
 return {worker,calls,disable:()=>{active=false},block:v=>{blocked=v},page:n=>{page={...page,page:n}},tick:async()=>{await settle();for(const [n,fn] of [...timers]){timers.delete(n);fn();}await settle();}};
}
test('idle reconciliation coalesces activity and captures the latest page',async()=>{const h=idleHarness();h.worker.activity();h.page(1);h.worker.activity();await h.tick();assert.deepEqual(h.calls,[{path:'synthetic',page:1}]);});
test('idle reconciliation waits for a task in progress',async()=>{const h=idleHarness();h.block(true);h.worker.activity();await h.tick();assert.equal(h.calls.length,0);h.block(false);await h.tick();assert.equal(h.calls.length,1);});
test('disabling or invalidating cancels pending reconciliation',async()=>{const h=idleHarness();h.worker.activity();h.worker.invalidate();await h.tick();assert.equal(h.calls.length,0);h.worker.activity();h.disable();await h.tick();assert.equal(h.calls.length,0);});
test('reconciliation preserves foreign, present, and ambiguous keywords',async()=>{let rows=['SS0001','SS0002','SS0003','SS0003','SS9999','manual'].map((keyword,index)=>({keyword,index,page:0}));const removed=await reconcile({path:draft.path,page:0,owned:['SS0001','SS0002','SS0003'],present:['SS0002'],read:async()=>rows.map(x=>({...x})),remove:async(p,pg,i)=>{rows=rows.filter(x=>x.index!==i);},guard:async()=>{}});assert.deepEqual(removed,['SS0001']);assert.deepEqual(rows.map(x=>x.keyword),['SS0002','SS0003','SS0003','SS9999','manual']);});
test('reconciliation refuses deletion when the notebook context changes',async()=>{let writes=0;await assert.rejects(reconcile({path:draft.path,page:0,owned:['SS0001'],present:[],read:async()=>[{keyword:'SS0001',index:0,page:0}],remove:async()=>{writes++},guard:async()=>{throw Error('page changed')}}));assert.equal(writes,0);});

test('re-enclosing identical handwriting does not change task identity',()=>{
 const {regionSignature}=require('../src/symbols/task-transaction');
 const rectangle=(a,b)=>[{x:a,y:a},{x:(a+b)/2,y:a},{x:b,y:a},{x:b,y:(a+b)/2},{x:b,y:b},{x:(a+b)/2,y:b},{x:a,y:b},{x:a,y:(a+b)/2},{x:a,y:a}];
 const strokes=[10,20,30].map(x=>({points:[{x,y:10},{x:x+2,y:20}]}));
 const mark={id:'boxed-x',strokeIds:[0,1]},routes={'boxed-x':'1'};
 const inner=rectangle(0,100),outer=rectangle(-10,110);
 const first=selectRegion(inner,strokes,[mark],routes);
 const again=[...strokes,{points:inner}];
 const second=selectRegion(outer,again,[mark],routes);
 assert.deepEqual(second.textIndices,[2]);
 assert.equal(regionSignature(strokes,first),regionSignature(again,second));
 const changed=[...strokes,{points:[{x:40,y:10},{x:42,y:20}]}];
 assert.notEqual(regionSignature(strokes,first),regionSignature(changed,selectRegion(outer,changed,[mark],routes)));
});
test('page guard rejection prevents task creation',async()=>{
 let writes=0;const submit=createTransaction({journal:{get:async()=>null,put:async()=>{writes++}},create:async()=>{writes++;return 'id'},verify:async()=>true});
 await assert.rejects(submit(draft,()=>false,async()=>{throw Error('page changed')}));
 assert.equal(writes,0);
});

test('recognizes real boxed X ink within a task enclosure for search and reconciliation',()=>{
 const {detect}=require('../src/symbols/historical-index');
 const defaults=[fixtureBox];
 const rect=(l,t,r,b)=>({points:[{x:l,y:t},{x:(l+r)/2,y:t},{x:r,y:t},{x:r,y:(t+b)/2},{x:r,y:b},{x:(l+r)/2,y:b},{x:l,y:b},{x:l,y:(t+b)/2},{x:l,y:t}]});
 const strokes=[rect(10,10,50,50),{points:[{x:20,y:20},{x:40,y:40}]},{points:[{x:40,y:20},{x:20,y:40}]},{points:[{x:80,y:10},{x:82,y:30}]},rect(0,0,150,90)];
 const found=detect(strokes,defaults);
 assert.ok(found.some(h=>h.id==='boxed-x'&&JSON.stringify(h.strokeIds)==='[0,1,2]'));
 const page=strokes.slice(0,-1),first=selectRegion(strokes[4].points,page,detect(page,defaults),{'boxed-x':'1'});
 assert.deepEqual(first.textIndices,[3]);
 const outer=rect(-10,-10,160,100);
 const second=selectRegion(outer.points,strokes,found,{'boxed-x':'1'});
 assert.deepEqual(second.textIndices,[3]);
 const {regionSignature}=require('../src/symbols/task-transaction');
 assert.equal(regionSignature(page,first),regionSignature(strokes,second));
});

test('page hash cache reuses moved and unchanged pages and rereads equal-length edits',async()=>{
 const {refreshPages}=require('../src/symbols/page-cache');let reads=[];
 const read=async p=>{reads.push(p.rev);return p.rev==='a:1'?['boxed-x']:[];};
 const a=await refreshPages({revs:[{page:0,rev:'a:1'},{page:1,rev:'b:1'}],read});
 reads=[];const b=await refreshPages({revs:[{page:0,rev:'b:1'},{page:1,rev:'a:1'},{page:2,rev:'c:1'}],previous:a.rows,read});
 assert.deepEqual(reads,['c:1']);assert.equal(b.reused,2);assert.deepEqual(b.rows[1].ids,['boxed-x']);
 reads=[];await refreshPages({revs:[{page:0,rev:'b:2'}],previous:b.rows,read});assert.deepEqual(reads,['b:2']);
});
test('page refresh cancellation rejects partial cache',async()=>{
 const {refreshPages}=require('../src/symbols/page-cache');let stopped=false;
 await assert.rejects(refreshPages({revs:[{page:0,rev:'a:1'}],read:async()=>{stopped=true;return [];},cancel:()=>stopped}));
});

test('retraining preserves stable symbol ID, keyword, task route and independent live setting',async()=>{
 const {createStore}=require('../src/symbols/private-library');let disk=null;
 const store=createStore({read:async()=>disk,write:async v=>{disk=v;}});
 await store.init();await store.add(fixtureSample);const id=store.list()[0].id;await store.setOptions(id,{name:'Synthetic',registerKeyword:false,searchable:true,live:false,route:'synthetic-list'});
 const example=[{points:[{x:0,y:0},{x:80,y:0},{x:80,y:80},{x:0,y:80},{x:0,y:0}]},{points:[{x:10,y:10},{x:70,y:70}]},{points:[{x:70,y:10},{x:10,y:70}]}];
 await store.retrain(id,example);
 const restored=createStore({read:async()=>disk,write:async()=>{}});await restored.init();
 const item=restored.list().find(s=>s.id===id);assert.equal(item.keyword,'SS0004');assert.equal(item.name,'Synthetic');assert.equal(item.live,false);assert.equal(item.searchable,true);assert.equal(item.registerKeyword,false);assert.deepEqual(restored.routes()[id],{kind:'list',id:'synthetic-list'});assert.equal(item.example.length,3);
});

test('digital conversion verification rejects changed unrelated strokes and ambiguous inserted strokes',()=>{
 const {samePath,exactUnchanged}=require('../src/symbols/conversion-guard');
 const make=(id,y)=>({elementIndex:id,layer:0,penType:10,color:0,thickness:200,points:[{x:10,y},{x:70,y}],raw:[{x:10,y},{x:70,y}],pressure:[1000,1000],flags:[true,true]});
 const source=make(1,10),other=make(2,80),replacement=make(3,12);
 assert.equal(samePath(source.points,replacement.points),true);
 assert.equal(exactUnchanged([source,other],[other,replacement],[1],[replacement.points]),true);
 assert.equal(exactUnchanged([source,other],[{...other,pressure:[1000,999]},replacement],[1],[replacement.points]),false);
 assert.equal(exactUnchanged([source,other],[other,replacement,{...replacement,elementIndex:4}],[1],[replacement.points]),false);
});
test('conversion opt-in is independent and defaults off for taught definitions',async()=>{
 const {createStore}=require('../src/symbols/private-library');let raw=null;
 const store=createStore({read:async()=>raw,write:async s=>{raw=s;}});await store.init();
 await store.add(fixtureSample);const id=store.list()[0].id;assert.equal(store.list()[0].convert,false);
 await store.setOptions(id,{digitalKind:'boxed-x',convert:true,registerKeyword:false,searchable:false,route:'example'});
 const saved=store.list().find(x=>x.id===id);assert.equal(saved.convert,true);assert.equal(saved.registerKeyword,false);assert.equal(saved.searchable,false);assert.deepEqual(store.routes()[id],{kind:'list',id:'example'});
});

test('saved page elements use page pixels without applying the pen-up EMR transform again',async()=>{
 const {readPage}=require('../src/symbols/page-reader');
 const points=[{x:440,y:800},{x:480,y:840}];let recycled=0;
 const sdk={PluginFileAPI:{getPageSize:async()=>({width:1920,height:2560}),getElements:async()=>[{type:0,layerNum:0,uuid:'synthetic',stroke:{penType:10,points:{size:async()=>points.length,getRange:async()=>points}}}]},PluginCommAPI:{recycleElement:async()=>{recycled++;}}};
 assert.deepEqual(await readPage(sdk,'/storage/emulated/0/Note/Example.note',0),[{layer:0,points}]);assert.equal(recycled,1);
});

test('human-readable symbol keywords retain stable lookup through a rename',()=>{
 const {keywordId,nativeKeyword,sameKeyword}=require('../src/symbols/symbol-keywords');
 const a=nativeKeyword({keyword:'SS0001',name:'Review [later]'}),b=nativeKeyword({keyword:'SS0001',name:'Review today'});
 assert.equal(a,'Review (later) [SS0001]');assert.equal(keywordId(a),'SS0001');
 assert.equal(sameKeyword(a,b),true);assert.equal(sameKeyword(a,'SS0001'),true);
 assert.equal(sameKeyword('ordinary note',b),false);assert.equal(keywordId('Review [SS0001]extra'),null);
 assert.ok(nativeKeyword({keyword:'SS0002',name:'A'.repeat(64)}).length<=64);
});
test('owned readable labels migrate with legacy identifiers; unrelated native keywords cannot be owned',async()=>{
 const {createOwnership}=require('../src/symbols/keyword-ownership');let disk=null;
 const store=createOwnership({read:async()=>disk,write:async s=>{disk=s;}});
 await store.change('synthetic-file','synthetic-page',['SS0001','Review [SS0001]']);
 assert.deepEqual(await store.get('synthetic-file','synthetic-page'),['SS0001','Review [SS0001]']);
 await assert.rejects(store.change('synthetic-file','synthetic-page',['ordinary keyword']));
});
test('highlighted text deduplication is independent of a redrawn execution symbol',()=>{
 const {highlightedTextSignature}=require('../src/symbols/task-transaction');
 const strokes=[{points:[{x:2,y:2},{x:4,y:4}]},{points:[{x:100,y:12},{x:130,y:15}]}];
 const region={textIndices:[1],symbolIndices:[0]};
 const redrawn=[{points:[{x:8,y:8},{x:12,y:12}]},strokes[1]];
 assert.equal(highlightedTextSignature(strokes,region),highlightedTextSignature(redrawn,region));
 assert.notEqual(highlightedTextSignature(strokes,region),highlightedTextSignature([strokes[0],{points:[{x:100,y:12},{x:131,y:15}]}],region));
});

test('rapid sequential marker and box-X pen events are retained and create one valid selection',async()=>{
 const {createEngine}=require('../src/symbols/event-engine');
 const {createHighlightSession}=require('../src/symbols/highlight-session');
 const session=createHighlightSession(),found=[],recycled=[];
 const path='/storage/emulated/0/Note/Synthetic.note';
 const sdk={PluginManager:{},PluginCommAPI:{getCurrentFilePath:async()=>path,getCurrentPageNum:async()=>0,getPageDisplaySize:async()=>({width:1920,height:2560}),recycleElement:async id=>{recycled.push(id)}},PluginFileAPI:{getPageSize:async()=>({width:1920,height:2560})}};
 const worker=createEngine(sdk,ss=>({hits:require('../src/symbols/historical-index').detect(ss,[fixtureBox])}),()=>undefined,undefined,(loc,points,meta)=>session.stroke(loc,points,meta),()=>{},(loc,id,strokes)=>{found.push(session.match(loc,id,strokes));},()=>session.clear());
 const element=(id,penType,points)=>({uuid:String(id),type:0,layerNum:0,pageNum:0,numInPage:id,thickness:2000,stroke:{penType,points:{size:async()=>points.length,getRange:async()=>points}}});
 const box=[{x:20,y:20},{x:40,y:20},{x:60,y:20},{x:60,y:40},{x:60,y:60},{x:40,y:60},{x:20,y:60},{x:20,y:40},{x:20,y:20}];
 worker.enable(true);
 await Promise.all([
 worker.handle([element(1,11,[{x:80,y:40},{x:140,y:40},{x:200,y:40}])]),
 worker.handle([element(2,10,box)]),
 worker.handle([element(3,10,[{x:28,y:28},{x:52,y:52}])]),
 worker.handle([element(4,10,[{x:52,y:28},{x:28,y:52}])])
 ]);
 assert.equal(worker.snapshot().dropped,0);assert.equal(worker.snapshot().busy,false);assert.equal(recycled.length,4);
 assert.equal(found.length,1);assert.equal(found[0].symbolId,'boxed-x');assert.equal(found[0].markers.length,1);assert.equal(found[0].symbols.length,3);
});

test('historical symbol reader tolerates one-point ink and still releases every native handle',async()=>{
 const {readPage}=require('../src/symbols/page-reader');
 const point={x:100,y:100},points=[{x:200,y:300},{x:220,y:320}];const released=[];
 const el=(uuid,ps)=>({type:0,layerNum:0,uuid,stroke:{penType:10,points:{size:async()=>ps.length,getRange:async()=>ps}}});
 const sdk={PluginFileAPI:{getPageSize:async()=>({width:1920,height:2560}),getElements:async()=>[el('dot',[point]),el('line',points)]},PluginCommAPI:{recycleElement:async id=>{released.push(id)}}};
 assert.deepEqual(await readPage(sdk,'/storage/emulated/0/Note/Example.note',0),[{layer:0,points:[point]},{layer:0,points}]);assert.deepEqual(released,['dot','line']);
});

test('library refuses to report saved task routing when private storage write is not durable',async()=>{
 let disk=null,refuse=false;const store=createStore({read:async()=>disk,write:async v=>{if(!refuse)disk=v;return true;}});
 await store.init();await store.add(fixtureSample);const id=store.list()[0].id;refuse=true;await assert.rejects(store.setRoute(id,'fixture-list'),/not saved/);assert.equal(store.routes()[id],undefined);
});
test('task journal must be durably stored before any network creation',async()=>{
 const {createTransaction}=require('../src/symbols/task-transaction');const {createJournal}=require('../src/symbols/task-journal');
 let calls=0;
 const submit=createTransaction({journal:createJournal({read:async()=>null,write:async()=>true}),create:async()=>{calls++;return 'fixture';},verify:async()=>true});
 await assert.rejects(submit({explicitHighlight:true,fileId:'f',pageId:'p',regionId:'r',symbolId:'s',listId:'l',title:'Example task',due:'2026-01-01'}),/journal write not verified/);
 assert.equal(calls,0);
});
test('native keyword write failure does not reset the already recognized symbol selection',async()=>{
 const {createEngine}=require('../src/symbols/event-engine');
 let resets=0,matches=0;const path='/storage/emulated/0/Note/Example.note';
 const sdk={PluginManager:{hasPermission:async()=>0},PluginCommAPI:{getCurrentFilePath:async()=>path,getCurrentPageNum:async()=>0,getPageDisplaySize:async()=>({width:1920,height:2560}),recycleElement:async()=>true},PluginFileAPI:{getPageSize:async()=>({width:1920,height:2560})}};
 const worker=createEngine(sdk,ss=>({hits:ss.length===2?[{id:'boxed-x',strokeIds:[0,1]}]:[]}),()=> 'SS0001',undefined,()=>{},()=>{},()=>{matches++;},()=>{resets++;});
 const e=num=>({uuid:String(num),type:0,layerNum:0,pageNum:0,numInPage:num,thickness:200,stroke:{penType:10,points:{size:async()=>2,getRange:async()=>[{x:200,y:300},{x:400,y:500}]}}});
 worker.enable(true);await worker.handle([e(1)]);const before=resets;await worker.handle([e(2)]);
 assert.equal(matches,1);assert.equal(resets,before);assert.match(worker.snapshot().message,/keyword registration failed/);
});

test('read-only preflight failure leaves a gesture retryable, but uncertain dispatch never retries',async()=>{
 const {createTransaction}=require('../src/symbols/task-transaction');
 const {createJournal}=require('../src/symbols/task-journal');
 let disk=null,preflightFails=true,posts=0;
 const journal=createJournal({read:async()=>disk,write:async v=>{disk=v;}});
 const draft={explicitHighlight:true,fileId:'f',pageId:'p',regionId:'r',symbolId:'s',listId:'l',title:'Synthetic task',due:'2026-01-01'};
 const create=async(_d,_c,_g,beforeDispatch)=>{if(preflightFails)throw Error('Missing list');await beforeDispatch();posts++;throw Error('Uncertain POST');};
 const submit=createTransaction({journal,create,verify:async()=>false,deferJournal:true});
 await assert.rejects(submit(draft),/Missing list/);assert.equal(disk,null);
 preflightFails=false;await assert.rejects(submit(draft),/Uncertain POST/);
 assert.equal((await submit(draft)).status,'pending');assert.equal(posts,1);
});
test('cancel after a durable reservation but before dispatch allows a safe retry',async()=>{
 const {createTransaction}=require('../src/symbols/task-transaction');
 const {createJournal}=require('../src/symbols/task-journal');
 let disk=null,cancelled=false,posts=0,first=true;
 const journal=createJournal({read:async()=>disk,write:async v=>{disk=v;if(first){first=false;cancelled=true;}}});
 const draft={explicitHighlight:true,fileId:'f',pageId:'p',regionId:'r',symbolId:'s',listId:'l',title:'Synthetic task',due:'2026-01-01'};
 const submit=createTransaction({journal,create:async()=>{posts++;return 'id';},verify:async()=>true});
 await assert.rejects(submit(draft,()=>cancelled),/cancelled/);assert.equal(posts,0);assert.deepEqual(JSON.parse(disk).entries,{});
 cancelled=false;assert.equal((await submit(draft,()=>cancelled)).status,'created');assert.equal(posts,1);
});
test('journal reloads after a write that persisted but threw',async()=>{
 const {createJournal}=require('../src/symbols/task-journal');let disk=null;
 const key='["f","p","r","s"]';
 const journal=createJournal({read:async()=>disk,write:async v=>{disk=v;throw Error('Interrupted');}});
 await assert.rejects(journal.put(key,{status:'pending'}),/not verified/);
 assert.deepEqual(await journal.get(key),{status:'pending'});
});
test('batched pen events only automate a symbol at the final stroke',async()=>{
 const {createEngine}=require('../src/symbols/event-engine');
 let matches=0;
 const sdk={PluginManager:{},PluginCommAPI:{getCurrentFilePath:async()=>'/storage/emulated/0/Note/Example.note',getCurrentPageNum:async()=>0,getPageDisplaySize:async()=>({width:1920,height:2560}),recycleElement:async()=>true},PluginFileAPI:{getPageSize:async()=>({width:1920,height:2560})}};
 const worker=createEngine(sdk,ss=>({hits:ss.length===2?[{id:'boxed-x',strokeIds:[0,1]}]:[]}),()=>undefined,undefined,()=>{},()=>{},()=>{matches++;});
 const e=num=>({uuid:String(num),type:0,layerNum:0,pageNum:0,numInPage:num,thickness:200,stroke:{penType:10,points:{size:async()=>2,getRange:async()=>[{x:200,y:300},{x:400,y:500}]}}});
 worker.enable(true);await worker.handle([e(1),e(2),e(3)]);assert.equal(matches,0);
 worker.enable(true);await worker.handle([e(4),e(5)]);assert.equal(matches,1);
});

test('recognition preserves original input indices across one-point ink',()=>{
 const {scan}=require('../src/symbols/three-symbols');
 const dot={points:[{x:120,y:120}]};
 const box={points:[{x:20,y:20},{x:40,y:20},{x:60,y:20},{x:60,y:40},{x:60,y:60},{x:40,y:60},{x:20,y:60},{x:20,y:40},{x:20,y:20}]};
 const x1={points:[{x:28,y:28},{x:52,y:52}]},x2={points:[{x:52,y:28},{x:28,y:52}]};
 const hit=scan([dot,box,x1,x2],[fixtureBox]).hits.find(h=>h.id==='boxed-x');
 assert.deepEqual(hit.strokeIds,[1,2,3]);
});
test('unrecognized additional ink cannot authorize symbol conversion',()=>{
 const {scan}=require('../src/symbols/three-symbols');
 const {planDigitalSymbol}=require('../src/symbols/digital-symbol-plan');
 const defaults=[fixtureBox];
 const paths=[[{x:20,y:20},{x:40,y:20},{x:60,y:20},{x:60,y:40},{x:60,y:60}],[{x:60,y:60},{x:40,y:60},{x:20,y:60},{x:20,y:40},{x:20,y:20}],[{x:28,y:28},{x:52,y:52}],[{x:52,y:28},{x:28,y:52}],[{x:38,y:38},{x:40,y:39}]];
 const strokes=paths.map((points,elementIndex)=>({points,layer:0,elementIndex}));
 assert.deepEqual(scan(strokes,[fixtureBox]).hits,[]);
 const hit={id:'boxed-x',strokeIds:[0,1,2,3],ambiguous:true};
 assert.equal(planDigitalSymbol({hit,definition:defaults[0],strokes,pageWidth:1920,pageHeight:2560}),null);
});

test('search content filters do not offer page-only options in file-name mode',()=>{
 const {contentFilters}=require('../src/supersearch/search-presentation');
 assert.deepEqual(contentFilters('files'),['all','folders','notes','docs','pictures']);
 assert.ok(contentFilters('all').includes('pages'));assert.deepEqual(contentFilters('symbols'),[]);
});
test('search previews collapse duplicate exact destinations but retain folder and notebook targets',()=>{
 const {galleryRows,resultOrder}=require('../src/supersearch/search-presentation');
 const rows=[{key:'a',path:'Example.note',page:1,mtime:1},{key:'b',path:'Example.note',page:1,mtime:1},{key:'c',path:'Example.note',page:0,mtime:2},{key:'d',path:'Example',page:-1,mtime:3},{key:'e',path:'Example.note',page:2,mtime:5}];
 assert.deepEqual(galleryRows(rows).map(r=>r.key),['a','c','d','e']);
 assert.deepEqual(resultOrder(rows,'newest').map(r=>r.key),['e','d','c','a','b']);
 assert.deepEqual(resultOrder(rows,'best'),rows);assert.equal(rows[0].key,'a');
});

test('uncertain library writes fail closed and cannot overwrite a persisted update with stale state',async()=>{
 let disk=null,failReadback=false,armed=false,writes=0;
 const store=createStore({read:async()=>{if(failReadback){failReadback=false;throw Error('Interrupted');}return disk;},write:async v=>{writes++;disk=v;if(armed){armed=false;failReadback=true;}}});
 await store.init();await store.add(fixtureSample);const id=store.list()[0].id;armed=true;
 await assert.rejects(store.setRoute(id,'fixture-list'),/not saved/);const failedWrites=writes;
 assert.equal(store.isReady(),false);assert.deepEqual(store.routes(),{});assert.deepEqual(store.list(),[]);
 await assert.rejects(store.setRoute(id,'other-list'),/unavailable/);assert.equal(writes,failedWrites);
 await store.init();assert.deepEqual(store.routes()[id],{kind:'list',id:'fixture-list'});
 await store.setRoute(id,{kind:'inbox'});assert.deepEqual(store.routes(),{[id]:{kind:'inbox'}});
});
test('failed native pen-listener registration remains retryable',async()=>{
 const {createEngine}=require('../src/symbols/event-engine');let attempts=0;
 const sdk={PluginManager:{registerEventListener:async()=>{if(++attempts===1)throw Error('Unavailable');return true;}},PluginCommAPI:{},PluginFileAPI:{getPageSize:async()=>({width:1920,height:2560})}};
 const engine=createEngine(sdk);
 await assert.rejects(engine.start(),/Unavailable/);
 await engine.start();await engine.start();assert.equal(attempts,2);
});

test('partial historical scans preserve successful work and untouched entries without declaring completeness',()=>{
 const {mergeFiles}=require('../src/symbols/index-cache');
 const previous={'/Note/A.note':{stamp:'1'},'/Note/B.note':{stamp:'2'},'/Note/Sub/C.note':{stamp:'3'}};
 const fresh={'/Note/A.note':{stamp:'4'}};
 assert.deepEqual(mergeFiles(previous,fresh,{complete:false}),{...previous,...fresh});
 assert.deepEqual(mergeFiles(previous,fresh,{complete:true}),fresh);
 assert.deepEqual(mergeFiles(previous,{}, {scope:'/Note/Sub',complete:true}),{'/Note/A.note':{stamp:'1'},'/Note/B.note':{stamp:'2'}});
});

test('digital conversion verification preserves the relative order of untouched handwriting',()=>{
 const {exactUnchanged}=require('../src/symbols/conversion-guard');
 const s=(elementIndex,y)=>({elementIndex,layer:0,penType:10,color:0,thickness:200,points:[{x:10,y},{x:70,y}],raw:[{x:10,y},{x:70,y}]});
 const a=s(1,10),b=s(2,20),c=s(3,30),d=s(4,40);
 assert.equal(exactUnchanged([a,b,c],[b,c,d],[1],[d.points]),true);
 assert.equal(exactUnchanged([a,b,c],[{...c,elementIndex:2},{...b,elementIndex:3},d],[1],[d.points]),false);
});
