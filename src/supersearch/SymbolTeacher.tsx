import React,{useEffect,useMemo,useRef,useState} from 'react';
import {View,Text,Keyboard,LayoutChangeEvent} from 'react-native';
import {PrettyWindow} from '../PrettyWindow';
import {PrettyInkPad} from '../PrettyInkPad';
import {NativeButton,NATIVE_SMALL} from '../PrettyNativeControls';

export type Point={x:number,y:number};
export type InkStroke={points:Point[]};
export type SymbolDefinition={id:string;keyword:string;icon:number[][][];example?:number[][][];digitalIcon?:number[][][]|null;digitalKind?:string|null;name?:string;registerKeyword?:boolean;searchable?:boolean;live?:boolean;convert?:boolean};
function bounds(paths:number[][][]){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const stroke of paths)for(const p of stroke){left=Math.min(left,p[0]);top=Math.min(top,p[1]);right=Math.max(right,p[0]);bottom=Math.max(bottom,p[1]);}
 return {left,top,right,bottom};
}
/** The native canvas also renders previews without thousands of React segment
 * views. Pointer events are disabled so the containing result row owns taps. */
export function SymbolIcon({symbol,selected=false,size=48,paths}:{symbol:SymbolDefinition;selected?:boolean;size?:number;paths?:number[][][]|null}){
 const ink=paths===undefined?symbol.icon:paths;
 const strokes=useMemo<InkStroke[]|null>(()=>{
  if(!Array.isArray(ink)||!ink.length||!ink.every(s=>Array.isArray(s)&&s.length>0&&s.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n)))))return null;
  const area=bounds(ink),w=area.right-area.left,h=area.bottom-area.top,inset=size*5/48,inner=size-2*inset,scale=inner/Math.max(w,h,.01);
  return ink.map(s=>({points:s.map(p=>({x:inset+(inner-w*scale)/2+(p[0]-area.left)*scale,y:inset+(inner-h*scale)/2+(p[1]-area.top)*scale}))}));
 },[ink,size]);
 if(!strokes)return <View style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}><Text style={{color:selected?'#fff':'#555',fontSize:14,textAlign:'center'}}>No output selected</Text></View>;
 return <View pointerEvents="none" style={{width:size,height:size}}><PrettyInkPad accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" enabled={false} initialStrokes={strokes} inkColor={selected?'#ffffff':'#000000'} style={{width:size,height:size}}/></View>;
}

/** A real native drawing view owns pen input. No scroll parent or JS responder
 * canvas can intercept the pad. A dot is a complete drawing; there is no cap. */
export function SymbolTeacher({close,save,title='Teach a new symbol',initial}:{close:()=>void;save:(strokes:InkStroke[])=>Promise<void>;title?:string;initial?:number[][][]}){
 const ink=useRef<InkStroke[]>([]),lock=useRef(false),alive=useRef(true),initialized=useRef(false),penDown=useRef(false);
 const [busy,setBusy]=useState(false),[drawing,setDrawing]=useState(false),[hasInk,setHasInk]=useState(false),[error,setError]=useState(''),[clearToken,setClearToken]=useState(0),[initialStrokes,setInitialStrokes]=useState<InkStroke[]>([]);
 useEffect(()=>{alive.current=true;Keyboard.dismiss();return()=>{alive.current=false;};},[]);
 const initialize=(e:LayoutChangeEvent)=>{
  if(initialized.current)return;
  const {width,height}=e.nativeEvent.layout;
  if(width<=0||height<=0)return;initialized.current=true;
  if(!initial?.length)return;
  if(!initial.some(stroke=>stroke.length))return;
  const area=bounds(initial),minX=area.left,maxX=area.right,minY=area.top,maxY=area.bottom;
  const scale=Math.min(width-48,height-48)/Math.max(maxX-minX,maxY-minY,.01);
  const strokes=initial.map(s=>({points:s.map(p=>({x:width/2+(p[0]-(minX+maxX)/2)*scale,y:height/2+(p[1]-(minY+maxY)/2)*scale}))}));
  ink.current=strokes;setInitialStrokes(strokes);setHasInk(true);
 };
 const cancel=()=>{if(!lock.current&&!penDown.current)close();};
 const clear=()=>{if(lock.current||penDown.current)return;ink.current=[];setHasInk(false);setError('');setClearToken(v=>v+1);};
 async function submit(){
  if(lock.current||penDown.current||!ink.current.some(s=>s.points.length))return;
  lock.current=true;setBusy(true);setError('');
  try{await save(ink.current.map(s=>({points:s.points.map(p=>({...p}))})));if(alive.current)close();}
  catch(e:any){if(alive.current)setError(e?.message||'Unable to save this symbol. Your drawing is retained; retry when ready.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <PrettyWindow title={title} onClose={cancel} closeLabel="Cancel" closeDisabled={busy||drawing}
  rightAction={{label:'Save',accessibilityLabel:'Save drawing',onPress:()=>void submit(),disabled:busy||drawing||!hasInk}}
  widthFraction={.84} heightFraction={.82} testID="symbol-teacher-window">
  <View style={{flex:1,padding:24,minHeight:0}}>
   <View style={{alignSelf:'flex-end',marginBottom:14}}><NativeButton label="Clear drawing" disabled={busy||drawing} onPress={clear}/></View>
   <View testID="symbol-drawing-pad" onLayout={initialize} style={{flex:1,minHeight:120,borderWidth:1,borderColor:'#000'}}>
    <PrettyInkPad style={{flex:1,backgroundColor:'#fff'}} enabled={!busy} initialStrokes={initialStrokes} clearToken={clearToken}
     onStrokesChange={({nativeEvent})=>{
      if(lock.current)return;
      ink.current=nativeEvent.strokes.filter(s=>s.points.length>0).map(s=>({points:s.points.map(p=>({...p}))}));
      penDown.current=nativeEvent.isDrawing;setDrawing(nativeEvent.isDrawing);setHasInk(ink.current.length>0);setError('');
     }}/>
   </View>
   <Text style={{...NATIVE_SMALL,textAlign:'center',marginTop:14}}>Draw your symbol</Text>
   {!!error&&<Text accessibilityRole="alert" style={{...NATIVE_SMALL,color:'#000',marginTop:12}}>{error}</Text>}
  </View>
 </PrettyWindow>;
}
