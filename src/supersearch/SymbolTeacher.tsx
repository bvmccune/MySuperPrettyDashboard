import React,{useRef,useState} from 'react';
import {PrettyScreenHeader} from '../PrettyScreen';
import {dashboardFont} from '../prettyDesign';
import {View,Text,Pressable,Modal,GestureResponderEvent} from 'react-native';
export type Point={x:number,y:number};
export type InkStroke={points:Point[]};
export type SymbolDefinition={id:string,keyword:string,icon:number[][][],name?:string,registerKeyword?:boolean,searchable?:boolean;live?:boolean;convert?:boolean};
const SIZE=260;
function InkLines({paths,size,inverted=false}:{paths:Point[][],size:number,inverted?:boolean}){
 return <View pointerEvents="none" style={{position:'absolute',top:0,left:0,width:size,height:size}}>{paths.flatMap((p,i)=>p.slice(1).map((b,j)=>{const a=p[j],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);return <View key={i+':'+j} style={{position:'absolute',width:Math.max(1,len),height:2,left:(a.x+b.x-len)/2,top:(a.y+b.y)/2-1,backgroundColor:inverted?'#fff':'#000',transform:[{rotate:(Math.atan2(dy,dx)*180/Math.PI)+'deg'}]}}/>;}))}</View>;
}
export function SymbolIcon({symbol,selected=false,size=48}:{symbol:SymbolDefinition,selected?:boolean;size?:number}){
 const valid=Array.isArray(symbol?.icon)&&symbol.icon.length>0&&symbol.icon.every(s=>Array.isArray(s)&&s.length>=2&&s.length<=256&&s.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n))));
 if(!valid)return <View style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}><Text style={{color:selected?'#fff':'#000',fontSize:12}}>No preview</Text></View>;
 const all=symbol.icon.flat();const l=Math.min(...all.map(p=>p[0])),t=Math.min(...all.map(p=>p[1])),w=Math.max(...all.map(p=>p[0]))-l,h=Math.max(...all.map(p=>p[1]))-t;const inset=size*5/48,inner=size-2*inset,scale=inner/Math.max(w,h,.01);return <View style={{width:size,height:size}}><InkLines size={size} inverted={selected} paths={symbol.icon.map(s=>s.map(p=>({x:inset+(inner-w*scale)/2+(p[0]-l)*scale,y:inset+(inner-h*scale)/2+(p[1]-t)*scale})))}/></View>;
}
export function SymbolTeacher({close,save,title='Add symbol',inline=false}:{close:()=>void,save:(strokes:InkStroke[])=>Promise<void>,title?:string;inline?:boolean}){
 const ink=useRef<InkStroke[]>([]),current=useRef<Point[]|null>(null),lock=useRef(false);const [paths,setPaths]=useState<Point[][]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const redraw=()=>setPaths([...ink.current.map(s=>s.points.slice()),...(current.current?[current.current.slice()]:[])]);
 const point=(e:GestureResponderEvent)=>({x:Math.max(0,Math.min(SIZE,e.nativeEvent.locationX)),y:Math.max(0,Math.min(SIZE,e.nativeEvent.locationY))});
 const begin=(e:GestureResponderEvent)=>{if(lock.current||ink.current.length>=5)return;current.current=[point(e)];redraw();};
 const move=(e:GestureResponderEvent)=>{const p=current.current;if(!p)return;const q=point(e),a=p[p.length-1];if(p.length<256&&Math.hypot(q.x-a.x,q.y-a.y)>=2){p.push(q);redraw();}};
 const end=()=>{const p=current.current;current.current=null;if(p&&p.length>=2)ink.current.push({points:p});redraw();};
 const clear=()=>{ink.current=[];current.current=null;setError('');redraw();};
 async function submit(){if(lock.current||ink.current.length<2||current.current)return;lock.current=true;setBusy(true);setError('');try{await save(ink.current.map(s=>({points:s.points.slice()})));close();}catch{setError('Unable to teach this symbol. Try a distinct shape with 2–5 strokes.');}finally{lock.current=false;setBusy(false);}}
 const content=<View style={{padding:24,...(inline?{}:{flex:1})}}><Text style={{color:'#000',fontFamily:dashboardFont(500),fontSize:21}}>Draw one symbol using 2–5 strokes.</Text><View style={{width:SIZE,height:SIZE,borderWidth:1,marginVertical:20,alignSelf:'center'}} onStartShouldSetResponder={()=>!busy} onMoveShouldSetResponder={()=>!busy} onResponderGrant={begin} onResponderMove={move} onResponderRelease={end} onResponderTerminationRequest={()=>false} onResponderTerminate={()=>{current.current=null;redraw();}}><InkLines size={SIZE} paths={paths}/></View><Text style={{fontFamily:dashboardFont(500),fontSize:18,color:'#000',textAlign:'center'}}>{ink.current.length} / 5 strokes</Text>{!!error&&<Text style={{color:'#000',marginTop:12}}>{error}</Text>}<View style={{flexDirection:'row',justifyContent:'center',marginTop:24}}><Pressable accessibilityRole="button" disabled={busy} onPress={clear} style={{borderWidth:1,minHeight:48,padding:12,justifyContent:'center'}}><Text style={{fontFamily:dashboardFont(500),fontSize:18,color:'#000'}}>Clear drawing</Text></Pressable></View></View>;
 if(inline)return <View style={{borderWidth:1,borderColor:'#111',marginVertical:12}}>{content}<View style={{flexDirection:'row',justifyContent:'space-between',padding:12}}><Pressable accessibilityRole="button" disabled={busy} onPress={close} style={{padding:12}}><Text style={{fontFamily:dashboardFont(500),fontSize:18,color:'#000'}}>Cancel drawing</Text></Pressable><Pressable accessibilityRole="button" disabled={busy||ink.current.length<2} onPress={()=>void submit()} style={{padding:12,backgroundColor:'#000',opacity:busy||ink.current.length<2 ? .4:1}}><Text style={{fontFamily:dashboardFont(500),fontSize:18,color:'#fff'}}>Save drawing</Text></Pressable></View></View>;
 return <Modal visible animationType="none" onRequestClose={()=>{if(!busy)close();}}><View style={{flex:1,backgroundColor:'#fff'}}><PrettyScreenHeader title={title} left={{label:'Cancel',onPress:close,disabled:busy}} right={{label:'Save',onPress:()=>void submit(),disabled:busy||ink.current.length<2}}/>{content}</View></Modal>;
}