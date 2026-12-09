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
export function SymbolIcon({symbol,selected=false}:{symbol:SymbolDefinition,selected?:boolean}){
 const valid=Array.isArray(symbol?.icon)&&symbol.icon.length>0&&symbol.icon.every(s=>Array.isArray(s)&&s.length>=2&&s.length<=256&&s.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n))));
 if(!valid)return <View style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Text style={{color:selected?'#fff':'#000',fontSize:12}}>No preview</Text></View>;
 const all=symbol.icon.flat();const l=Math.min(...all.map(p=>p[0])),t=Math.min(...all.map(p=>p[1])),w=Math.max(...all.map(p=>p[0]))-l,h=Math.max(...all.map(p=>p[1]))-t;const scale=38/Math.max(w,h,.01);return <View style={{width:48,height:48}}><InkLines size={48} inverted={selected} paths={symbol.icon.map(s=>s.map(p=>({x:5+(38-w*scale)/2+(p[0]-l)*scale,y:5+(38-h*scale)/2+(p[1]-t)*scale})))}/></View>;
}
export function SymbolTeacher({close,save,title='Add symbol'}:{close:()=>void,save:(strokes:InkStroke[])=>Promise<void>,title?:string}){
 const ink=useRef<InkStroke[]>([]),current=useRef<Point[]|null>(null),lock=useRef(false);const [paths,setPaths]=useState<Point[][]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const redraw=()=>setPaths([...ink.current.map(s=>s.points.slice()),...(current.current?[current.current.slice()]:[])]);
 const point=(e:GestureResponderEvent)=>({x:Math.max(0,Math.min(SIZE,e.nativeEvent.locationX)),y:Math.max(0,Math.min(SIZE,e.nativeEvent.locationY))});
 const begin=(e:GestureResponderEvent)=>{if(lock.current||ink.current.length>=5)return;current.current=[point(e)];redraw();};
 const move=(e:GestureResponderEvent)=>{const p=current.current;if(!p)return;const q=point(e),a=p[p.length-1];if(p.length<256&&Math.hypot(q.x-a.x,q.y-a.y)>=2){p.push(q);redraw();}};
 const end=()=>{const p=current.current;current.current=null;if(p&&p.length>=2)ink.current.push({points:p});redraw();};
 const clear=()=>{ink.current=[];current.current=null;setError('');redraw();};
 async function submit(){if(lock.current||ink.current.length<2||current.current)return;lock.current=true;setBusy(true);setError('');try{await save(ink.current.map(s=>({points:s.points.slice()})));close();}catch{setError('Unable to teach this symbol. Try a distinct shape with 2–5 strokes.');}finally{lock.current=false;setBusy(false);}}
 return <Modal visible animationType="none" onRequestClose={()=>{if(!busy)close();}}><View style={{flex:1,backgroundColor:'#fff'}}><PrettyScreenHeader title={title} left={{label:'Cancel',onPress:close,disabled:busy}} right={{label:'Save',onPress:()=>void submit(),disabled:busy||ink.current.length<2}}/><View style={{padding:24,flex:1}}><Text style={{color:'#000',fontFamily:dashboardFont(500),fontSize:21}}>Draw one symbol using 2–5 strokes.</Text><View style={{width:SIZE,height:SIZE,borderWidth:1,marginVertical:20,alignSelf:'center'}} onStartShouldSetResponder={()=>!busy} onMoveShouldSetResponder={()=>!busy} onResponderGrant={begin} onResponderMove={move} onResponderRelease={end} onResponderTerminationRequest={()=>false} onResponderTerminate={()=>{current.current=null;redraw();}}><InkLines size={SIZE} paths={paths}/></View><Text style={{color:'#000',textAlign:'center'}}>{ink.current.length} / 5 strokes</Text>{!!error&&<Text style={{color:'#000',marginTop:12}}>{error}</Text>}<View style={{flexDirection:'row',justifyContent:'space-between',marginTop:24}}><Pressable disabled={busy} onPress={clear} style={{borderWidth:1,padding:12}}><Text style={{color:'#000'}}>Clear</Text></Pressable><Pressable disabled={busy||ink.current.length<2} onPress={()=>void submit()} style={{borderWidth:1,padding:12,opacity:busy||ink.current.length<2 ? 0.4 : 1}}><Text style={{color:'#000'}}>{busy?'Saving…':'Save symbol'}</Text></Pressable></View></View></View></Modal>;
}