import React,{useEffect,useRef,useState} from 'react';
import {View,Text} from 'react-native';
import {NativeToggle,NATIVE_SMALL} from '../PrettyNativeControls';
import {SymbolDefinition} from './SymbolTeacher';
const runtime=require('../symbols/runtime');

export function SymbolTasks({symbols,recognitionEnabled,disabled=false}:{symbols:SymbolDefinition[];recognitionEnabled:boolean;disabled?:boolean}){
 const [snapshot,setSnapshot]=useState(()=>runtime.snapshot()),[busy,setBusy]=useState(false),[assigned,setAssigned]=useState(0),[status,setStatus]=useState('');
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;const stop=typeof runtime.subscribe==='function'?runtime.subscribe((value:any)=>{if(alive.current)setSnapshot(value);}):undefined;return()=>{alive.current=false;stop?.();};},[]);
 useEffect(()=>{
  let active=true;
  void runtime.routes().then((routes:Record<string,any>)=>{if(active){setAssigned(symbols.filter(s=>{const route=routes[s.id];return typeof route==='string'?!!route:route?.kind==='inbox'||route?.kind==='list';}).length);setStatus('');}})
   .catch(()=>{if(active)setStatus('Task assignments could not be read. Existing assignments are retained.');});
  return()=>{active=false;};
 },[symbols]);
 async function change(value:boolean){
  if(lock.current||disabled||!alive.current)return;
  lock.current=true;setBusy(true);
  try{await runtime.setAutoTasks(value);if(alive.current){setSnapshot(runtime.snapshot());setStatus('');}}
  catch{if(alive.current){setSnapshot(runtime.snapshot());setStatus('Unable to save task automation setting.');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <View>
  <NativeToggle label="Automatic task creation" value={snapshot.autoTasks===true} onChange={value=>void change(value)} disabled={busy||disabled}
   help="Highlight each line of the associated task text, switch to your writing pen, then draw the assigned symbol last. No lasso or enclosure is required. The task is due today and linked to its exact notebook page. Each symbol can use No task creation, Inbox or an existing native list; recognition and this master switch must be enabled."/>
  <Text style={{...NATIVE_SMALL,marginTop:12}}>{assigned} assigned {assigned===1?'symbol':'symbols'}</Text>
  {snapshot.autoTasks&&recognitionEnabled&&assigned>0&&<Text style={{...NATIVE_SMALL,marginTop:8}}>Highlight the task text first, then draw the assigned symbol beside it with your pen.</Text>}
  {snapshot.autoTasks&&(!recognitionEnabled||!assigned)&&<Text style={{...NATIVE_SMALL,color:'#000',marginTop:8}}>{!recognitionEnabled?'Automatic recognition is off. Enable it above.':'Choose a task destination in an individual symbol’s options.'}</Text>}
  {!!status&&<Text accessibilityRole="alert" style={{...NATIVE_SMALL,color:'#000',marginTop:8}}>{status}</Text>}
  {snapshot.autoTasks&&<Text accessibilityLiveRegion="polite" style={{...NATIVE_SMALL,marginTop:8}}>Last task attempt: {snapshot.taskStatus||'No attempt recorded in this session'}</Text>}
 </View>;
}
