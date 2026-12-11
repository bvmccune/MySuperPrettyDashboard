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
test('SDK 0.2.3 pen-up coordinates stay in page pixels, including near the origin',()=>{
 const {pagePoints}=require('./event-engine');
 const points=[{x:0,y:0},{x:200,y:300},{x:1404,y:1872}];
 expect(pagePoints(points)).toEqual(points);
});
test('a long taught symbol retains fresh highlights without a five-stroke cap',()=>{
 let time=0;const session=createHighlightSession({now:()=>time,maxAge:100});const loc={path:'synthetic.note',page:0};
 session.stroke(loc,line(20,30).points,{num:1,penType:11,radius:8,layer:2});
 const symbol=Array.from({length:12},(_,i)=>({num:i+2,layer:2,points:line(2+i,2,3).points}));
 for(const stroke of symbol){time+=50;session.stroke(loc,stroke.points,{num:stroke.num,penType:10,layer:2});}
 expect(session.match(loc,'taught',symbol)?.symbols).toHaveLength(12);
});
test('layer changes invalidate live selection and hidden ink is excluded from OCR',()=>{
 const session=createHighlightSession(),loc={path:'synthetic.note',page:0};
 session.stroke(loc,line(20,30).points,{num:1,penType:11,radius:8,layer:2});
 session.stroke(loc,line(2,2,3).points,{num:2,penType:10,layer:1});
 expect(session.match(loc,'taught',[{num:2,layer:1,points:line(2,2,3).points}])).toBeNull();
 const strokes=[{...line(30,30),layer:2,visible:true},{...line(30,30),layer:1,visible:false},{...line(2,2,3),layer:2}];
 expect(selectHighlighted(strokes,[{...line(20,30,110),radius:8,layer:2}],[2]).textIndices).toEqual([0]);
});
