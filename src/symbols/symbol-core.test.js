const {normalize,distance,teach,match,strokeCounts}=require('./symbol-library');
const {createStore}=require('./private-library');
const digital=require('./digital-templates');
const {detect}=require('./historical-index');
const {planDigitalSymbol}=require('./digital-symbol-plan');
const {matchingPaths}=require('./conversion-guard');
const {prepareSymbolReset,resetSymbolOccurrenceCache}=require('./symbol-reset');
const {createOwnership}=require('./keyword-ownership');
const line=[{points:[{x:20,y:30},{x:80,y:70}]}];
const many=n=>Array.from({length:n},(_,i)=>({points:[{x:10+i*3,y:10},{x:12+i*3,y:65+i}]}));
const definition=(ink,id=4,kind=null)=>{const d=teach(ink,id);return {...d,digitalKind:kind,digitalIcon:digital.preview(kind,d.example)};};
const memory=initial=>{let disk=initial==null?null:JSON.stringify(initial);return {read:async()=>disk,write:async raw=>{disk=raw;return true;},value:()=>disk};};
it('starts empty and accepts a deliberate point, line and an unrestricted many-stroke sample',async()=>{
 const io=memory(),store=createStore(io);await store.init();expect(store.list()).toEqual([]);
 await store.add([{points:[{x:8,y:9}]}]);await store.add(line);await store.add(many(12));
 expect(store.list().map(x=>x.example.length)).toEqual([1,1,12]);
 expect(store.list().map(x=>x.digitalKind)).toEqual(['drawing','drawing','drawing']);
 const reloaded=createStore(io);await reloaded.init();expect(reloaded.list()).toEqual(store.list());
 expect(require('./three-symbols').scan(line).hits).toEqual([]);
});
it('uses order/direction-independent polynomial assignment well beyond the former five-stroke limit',()=>{
 const ink=many(48),a=normalize(ink),reordered=normalize(ink.slice().reverse().map(s=>({points:s.points.slice().reverse()})));
 expect(distance(a,reordered)).toBeCloseTo(0,10);
 expect(match(ink,[definition(ink)])).toBe('custom-4');
 expect(match([{points:[{x:2,y:3}]}],[definition([{points:[{x:99,y:11}]}])])).toBe('custom-4');
 expect(()=>normalize([])).toThrow(/Draw/);expect(()=>normalize([{points:[]}])).toThrow(/Draw/);
});
it('matches only taught counts, retains input indices and does not combine different layers',()=>{
 const ink=many(9),d=definition(ink),dot={points:[{x:400,y:500}]};
 expect(strokeCounts([d])).toEqual([9]);
 expect(detect([dot,...ink],[d])).toEqual([{id:d.id,strokeIds:[1,2,3,4,5,6,7,8,9]}]);
 expect(detect(ink.map((s,i)=>({...s,layer:i===4?1:0})),[d])).toEqual([]);
 const point=definition([dot],5);expect(detect([dot],[point])).toEqual([{id:point.id,strokeIds:[0]}]);
});
it('migrates the old library once, freezes ownership, clears caches and preserves new identities and routes',async()=>{
 const old={version:1,next:12,enabled:true,autoTasks:true,custom:[teach(line,4)],disabled:[],routes:{'boxed-x':'old-list'},options:{'boxed-x':{name:'Old symbol',registerKeyword:true,searchable:true}},examples:{}};
 const io=memory(old),owned=memory(),index=memory({files:{old:{rows:[{ids:['boxed-x']}]}}});
 const ownership=createOwnership(owned);await ownership.change('old-file','old-page',['Old symbol [SS0001]','Removed symbol [SS0018]']);
 const native={loadSymbolOwnership:owned.read,saveSymbolOwnership:owned.write,loadSymbolIndex:index.read,saveSymbolIndex:index.write};
 const prepare=jest.fn(previous=>prepareSymbolReset(native,previous)),reset=jest.fn(()=>resetSymbolOccurrenceCache(native));
 const store=createStore({...io,prepareReset:prepare,resetCaches:reset});await store.init();
 expect(store.list()).toEqual([]);expect(store.routes()).toEqual({});expect(store.enabled()).toBe(false);expect(store.autoTasks()).toBe(false);
 expect(store.migration().previousLibrary.next).toBe(12);expect(JSON.parse(index.value()).files).toEqual({});
 await store.add(line);const id=store.list()[0].id;expect(id).toBe('custom-19');await store.setRoute(id,{kind:'inbox'});
 const next=createStore({...io,prepareReset:prepare,resetCaches:reset});await next.init();
 expect(next.list()).toHaveLength(1);expect(next.routes()[id]).toEqual({kind:'inbox'});expect(prepare).toHaveBeenCalledTimes(1);expect(reset).toHaveBeenCalledTimes(1);
 expect((await ownership.snapshot()).reset.pages).toEqual({'["old-file","old-page"]':['Old symbol [SS0001]','Removed symbol [SS0018]']});
});
it('does not reset a library when the pre-reset ownership snapshot cannot be verified',async()=>{
 const old={version:1,next:4,enabled:false,custom:[],disabled:[],routes:{},options:{},examples:{}};const io=memory(old);
 const store=createStore({...io,prepareReset:async()=>{throw Error('Ownership unavailable');}});
 await expect(store.init()).rejects.toThrow('Ownership unavailable');expect(JSON.parse(io.value()).version).toBe(1);expect(store.isReady()).toBe(false);
});
it('keeps task, keyword, search, recognition and conversion independent with explicit digital selection',async()=>{
 const io=memory(),store=createStore(io);await store.init();await store.add(many(7));const d=store.list()[0];
 expect(d.digitalKind).toBe('drawing');expect(d.convert).toBe(false);
 await store.setOptions(d.id,{digitalKind:'cross',convert:true,live:false,searchable:false,registerKeyword:true,route:{kind:'inbox'}});
 const selected=store.list()[0];expect(selected).toMatchObject({digitalKind:'cross',convert:true,live:false,searchable:false,registerKeyword:true});expect(selected.digitalIcon).toEqual(digital.preview('cross'));
 await store.setRoute(d.id,{kind:'none'});expect(store.routes()).toEqual({});expect(store.list()[0].convert).toBe(true);
 await store.setRoute(d.id,'legacy-list');expect(store.routes()[d.id]).toEqual({kind:'list',id:'legacy-list'});
});
it('stores an actual snapped line output separately from the recognition sample and converts that output',()=>{
 const ink=[{points:[{x:30,y:30},{x:52,y:51},{x:80,y:70}]}],d=definition(ink,4,'line');
 expect(d.digitalIcon).not.toEqual(d.example);
 const plan=planDigitalSymbol({hit:{id:d.id,strokeIds:[0]},definition:d,strokes:ink.map((s,i)=>({...s,layer:0,elementIndex:i+1})),pageWidth:1404,pageHeight:1872});
 expect(plan).not.toBeNull();const p=plan.paths[0],first=p[0],last=p.at(-1);
 for(const q of p)expect((q.x-first.x)*(last.y-first.y)-(q.y-first.y)*(last.x-first.x)).toBeCloseTo(0,8);
 expect(Math.atan2(last.y-first.y,last.x-first.x)/(Math.PI/12)).toBeCloseTo(Math.round(Math.atan2(last.y-first.y,last.x-first.x)/(Math.PI/12)),8);
});
it('canonical circle and star output are exact geometric templates; ambiguous samples require choice',()=>{
 for(const p of digital.preview('circle')[0])expect(Math.hypot(p[0]-.5,p[1]-.5)).toBeCloseTo(.5,12);
 const star=digital.preview('star')[0];expect(star).toHaveLength(11);expect(star[0][0]).toBeCloseTo(star.at(-1)[0],12);
 expect(digital.infer(normalize(many(7)))).toBeNull();expect(digital.preview(null)).toBeNull();
 const choices=digital.choices();choices[0].icon[0][0][0]=99;expect(digital.preview('dot')[0][0][0]).toBe(.5);
});
it('plans a deliberately taught dot and horizontal line without requiring two strokes or nonzero area',()=>{
 for(const ink of [[{points:[{x:40,y:50}]}],[{points:[{x:20,y:50},{x:80,y:50}]}]]){
  const d=definition(ink,4,ink[0].points.length===1?'dot':'line');
  const plan=planDigitalSymbol({hit:{id:d.id,strokeIds:[0]},definition:d,strokes:ink.map(s=>({...s,layer:0,elementIndex:1})),pageWidth:100,pageHeight:300});
  // Long source lines still obey the existing relative-size safety guard.
  if(ink[0].points.length===1){expect(plan.paths).toEqual([[{x:40,y:50}]]);}else expect(plan).toBeNull();
 }
 const ink=[{points:[{x:20,y:50},{x:80,y:50}]}],d=definition(ink,4,'line');
 expect(planDigitalSymbol({hit:{id:d.id,strokeIds:[0]},definition:d,strokes:[{...ink[0],layer:0,elementIndex:2}],pageWidth:1404,pageHeight:1872})).not.toBeNull();
});
it('never substitutes a rough sample for a digital template, or deletes nearby unrelated dot ink',()=>{
 const d=definition(many(8),4,null),strokes=many(8).map((s,i)=>({...s,layer:0,elementIndex:i+1}));
 expect(planDigitalSymbol({hit:{id:d.id,strokeIds:strokes.map((_,i)=>i)},definition:d,strokes,pageWidth:1404,pageHeight:1872})).toBeNull();
 const circle=definition(digital.preview('circle').map(p=>({points:p.map(q=>({x:20+q[0]*50,y:20+q[1]*50}))})),4,'circle');
 const outline={points:circle.icon[0].map(p=>({x:20+p[0]*50,y:20+p[1]*50})),layer:0,elementIndex:1};
 expect(planDigitalSymbol({hit:{id:circle.id,strokeIds:[0]},definition:circle,strokes:[outline,{points:[{x:45,y:45}],layer:0,elementIndex:2}],pageWidth:1404,pageHeight:1872})).toBeNull();
});
it('conversion verification matches a large unordered path set and one-point ink without factorial search',()=>{
 const paths=many(35).map(s=>s.points);expect(matchingPaths(paths,paths.slice().reverse())).toBe(true);
 expect(matchingPaths([[{x:2,y:3}]],[[{x:2,y:3}]])).toBe(true);
 expect(matchingPaths(paths,[...paths.slice(1),[{x:500,y:500}]] )).toBe(false);
});
it('uses actual SDK page pixels for a dot on a non-default layer and emits settled status after release',async()=>{
 const {createEngine}=require('./event-engine');const dot={points:[{x:124,y:370}]},d=definition([dot]),matches=[],settled=[],released=[];
 const sdk={PluginManager:{},PluginCommAPI:{getCurrentFilePath:async()=>'/storage/emulated/0/Note/Example.note',getCurrentPageNum:async()=>2,recycleElement:async id=>released.push(id)},PluginFileAPI:{getPageSize:jest.fn(async()=>({width:1404,height:1872}))}};
 let engine;engine=createEngine(sdk,strokes=>({hits:detect(strokes,[d])}),()=>undefined,undefined,()=>{},()=>{},(loc,id,strokes)=>matches.push({loc,id,strokes}),()=>{},()=>[1],()=>settled.push(engine.snapshot().pending));
 engine.enable(true);await engine.handle([{uuid:'dot',type:0,layerNum:2,pageNum:2,numInPage:7,thickness:200,stroke:{penType:10,points:{size:async()=>1,getRange:async()=>dot.points}}}]);
 expect(matches).toHaveLength(1);expect(matches[0].strokes[0]).toEqual({layer:2,points:dot.points,num:7});expect(sdk.PluginFileAPI.getPageSize).toHaveBeenCalledWith('/storage/emulated/0/Note/Example.note',2);expect(released).toEqual(['dot']);expect(settled).toEqual([0]);
});
it('removes the native event subscription on stop and registers exactly once on the next start',async()=>{
 const {createEngine}=require('./event-engine'),remove=jest.fn(),register=jest.fn(()=>({remove}));
 const engine=createEngine({PluginManager:{registerEventListener:register},PluginCommAPI:{},PluginFileAPI:{}});
 await engine.start();await engine.start();engine.stop();await engine.start();expect(register).toHaveBeenCalledTimes(2);expect(remove).toHaveBeenCalledTimes(1);
});

it('keeps the chosen clean output out of live handwriting recognition while recognizing saved converted marks',()=>{
 const d=definition(many(8),4,'star'),output=d.digitalIcon.map(path=>({points:path.map(p=>({x:100+p[0]*50,y:100+p[1]*50}))}));
 expect(match(output,[d])).toBeNull();expect(detect(output,[d])).toEqual([{id:d.id,strokeIds:[0]}]);
 expect(strokeCounts([d],{includeDigital:false})).toEqual([8]);
});
it('recognizes a taught closed shape from a different pen-down location in either drawing direction',()=>{
 const circle=(phase,reverse=false)=>[{points:Array.from({length:65},(_,i)=>({x:100+40*Math.cos((reverse?-1:1)*i*Math.PI/32+phase),y:100+40*Math.sin((reverse?-1:1)*i*Math.PI/32+phase)}))}];
 const d=teach(circle(0),4);
 expect(match(circle(Math.PI/2),[d])).toBe(d.id);expect(match(circle(Math.PI*.71,true),[d])).toBe(d.id);
});

it('cleans a taught hashtag and feeds its own geometry to the native replacement planner',async()=>{
 const ink=[[[23,10],[24,42],[22,90]],[[65,12],[64,85]],[[8,33],[90,34]],[[10,67],[87,66]]]
  .map(path=>({points:path.map(([x,y])=>({x,y}))}));
 const store=createStore(memory());await store.init();await store.add(ink);
 const d=store.list()[0];
 expect(d.digitalIcon).toHaveLength(4);
 expect(d.digitalIcon[0]).toHaveLength(2);
 expect(d.digitalIcon[0][0][0]).toBeCloseTo(d.digitalIcon[0][1][0]);
 expect(d.digitalIcon[2][0][1]).toBeCloseTo(d.digitalIcon[2][1][1]);
 const plan=planDigitalSymbol({hit:{id:d.id,strokeIds:[0,1,2,3]},definition:{...d,convert:true},strokes:ink.map((s,i)=>({...s,layer:0,elementIndex:i+1})),pageWidth:1404,pageHeight:1872});
 expect(plan.paths).toHaveLength(4);
 await store.setOptions(d.id,{convert:true});await store.retrain(d.id,line);
 expect(store.list()[0].convert).toBe(false);
});

it('accepts a lifted pen at a bow-tie corner but rejects disconnected strokes',()=>{
 const path=points=>({points:points.map(([x,y])=>({x,y}))});
 const bow=[[0,0],[80,80],[80,0],[0,80],[0,0]];
 const d=teach([path(bow)],4);
 const lifted=[path(bow.slice(0,3)),path([[79,1],...bow.slice(3)])];
 expect(match(lifted,[d])).toBe(d.id);
 expect(detect(lifted,[d])).toHaveLength(1);
 expect(match([lifted[0],path([[60,18],...bow.slice(3)])],[d])).toBeNull();
});

describe('taught geometry',()=>{
 const ink=paths=>paths.map(path=>({points:path.map(([x,y])=>({x,y}))}));
 const hash=ink([[[30,0],[30,100]],[[70,0],[70,100]],[[0,30],[100,30]],[[0,70],[100,70]]]);
 const redraw=ink([[[90,45],[0,50]],[[40,14],[35,116]],[[10,75],[110,75]],[[68,115],[72,20]]]);
 const check=[[23,45],[45,76],[105,-12]];
 const single=ink([[[0,0],[100,0],[100,100],[0,100],[0,0]],check]);
 const split=ink([[[0,1],[0,88],[120,96]],[[122,95],[121,0],[0,3]],[[12,35],[32,70],[98,8]]]);
 it('matches only a learned four-intersection grid, despite reordered and reversed strokes',()=>{
  const d=teach(hash,4);
  expect(distance(normalize(redraw),d.example)).toBeGreaterThan(.065);
  expect(match(redraw,[])).toBeNull();
  expect(match(redraw,[d])).toBe(d.id);
  expect(match(redraw,[d,teach(hash,5)])).toBeNull();
  expect(match(ink([[[0,0],[100,0]],[[0,100],[100,100]],[[0,0],[0,100]],[[100,0],[100,100]]]),[d])).toBeNull();
  expect(match([...hash.slice(0,3),...ink([[[140,50],[210,50]]])],[d])).toBeNull();
 });
 it('accepts one- or two-stroke frames around a check without absorbing an extra dot',()=>{
  for(const [a,b] of [[single,split],[split,single]]){
   const d=teach(a,4);
   expect(match(b,[d])).toBe(d.id);
   expect(detect(b,[d])).toHaveLength(1);
   expect(match([...b,...ink([[[51,51]]])],[d])).toBeNull();
  }
  expect(match(ink([[[0,0],[100,0],[100,100],[0,100],[0,0]],[[10,50],[95,50]]]),[teach(single,4)])).toBeNull();
 });
});
