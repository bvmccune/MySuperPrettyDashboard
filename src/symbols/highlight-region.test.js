const {selectHighlighted}=require('./highlight-region');
const {createHighlightSession}=require('./highlight-session');
const line=(x,y,w=80)=>({points:[{x,y},{x:x+w/2,y},{x:x+w,y}]});
test('selects two independent bands, excludes unrelated lines and task symbol',()=>{
 const strokes=[line(30,30),line(30,60),line(30,90),line(5,30,10)];
 const markers=[{...line(25,30,100),radius:8},{...line(25,60,100),radius:8}];
 expect(selectHighlighted(strokes,markers,[3]).textIndices).toEqual([0,1]);
});
test('partial handwriting fails closed',()=>{expect(selectHighlighted([line(30,30),line(5,30,10)],[{...line(30,30,40),radius:4}],[1])).toBeNull();});
test('old highlights and unrelated intervening strokes cannot create a task',()=>{
 let t=0;const s=createHighlightSession({now:()=>t,maxAge:100});const loc={path:'synthetic.note',page:0};
 const mark={num:1,penType:11,radius:8};const pen={num:2,penType:10};
 s.stroke(loc,line(20,30).points,mark);s.stroke(loc,line(4,30,4).points,pen);t=101;
 expect(s.match(loc,'task',[{num:2,points:line(4,30,4).points}])).toBeNull();
 t=102;s.stroke(loc,line(20,30).points,mark);s.stroke(loc,line(4,30,4).points,pen);
 expect(s.match(loc,'task',[{num:2,points:line(4,30,4).points}]).kind).toBe('highlight');
 expect(s.match(loc,'task',[{num:2,points:[]}])).toBeNull();
});
test('includes large letters crossing a narrow marker band without including neighboring lines',()=>{
 const tall={points:[{x:45,y:16},{x:45,y:22},{x:45,y:30},{x:45,y:38},{x:45,y:44}]};
 const neighbor=line(30,62);
 const marker={...line(25,30,100),radius:8};
 expect(selectHighlighted([tall,neighbor,line(5,30,10)],[marker],[2]).textIndices).toEqual([0]);
});
test('does not admit a stroke centered in the band that continues horizontally outside it',()=>{
 const stroke={points:[{x:20,y:30},{x:30,y:30},{x:60,y:30},{x:120,y:30}]};
 expect(selectHighlighted([stroke,line(5,30,10)],[{...line(30,30,50),radius:8}],[1])).toBeNull();
});
test('pen-up EMR conversion also handles coordinates near the digitizer origin',()=>{
 const {pagePoints}=require('./event-engine');
 const near=pagePoints([{x:200,y:300},{x:300,y:400}]);expect(near[0].x).toBeCloseTo(1919*(1-300/16224));expect(near[0].y).toBeCloseTo(2559*200/21632);
 const points=pagePoints([{x:10816,y:8112},{x:21632,y:16224}]);
 expect(points[0].x).toBeCloseTo(959.5);expect(points[0].y).toBeCloseTo(1279.5);expect(points[1]).toEqual({x:0,y:2559});
});
