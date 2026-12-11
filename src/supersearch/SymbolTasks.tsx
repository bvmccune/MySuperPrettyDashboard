import React,{useEffect,useRef,useState} from 'react';
import {View,Text,Pressable,Image,Alert} from 'react-native';
import {approvedIcon} from '../approvedIcons';
import {SymbolDefinition} from './SymbolTeacher';
const runtime=require('../symbols/runtime');

/** Global task automation belongs in the Symbols pane of Plugin Settings. */
export function SymbolTasks({symbols,recognitionEnabled,disabled=false}:{symbols:SymbolDefinition[];recognitionEnabled:boolean;disabled?:boolean}){
 const [automatic,setAutomatic]=useState<boolean>(runtime.snapshot().autoTasks);
 const [busy,setBusy]=useState(false),[assigned,setAssigned]=useState(0),[status,setStatus]=useState('');
 const lock=useRef(false),alive=useRef(true);
 const snapshot=runtime.snapshot();
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let active=true;
  void runtime.routes().then((r:Record<string,string>)=>{if(active)setAssigned(symbols.filter(s=>!!r[s.id]).length);})
   .catch(()=>{if(active)setStatus('Task assignments could not be read.');});
  return()=>{active=false;};
 },[symbols]);
 async function change(v:boolean){
  if(lock.current||disabled||!alive.current)return;
  lock.current=true;setBusy(true);
  try{await runtime.setAutoTasks(v);if(alive.current){setAutomatic(runtime.snapshot().autoTasks);setStatus('');}}
  catch{if(alive.current){setAutomatic(runtime.snapshot().autoTasks);setStatus('Unable to save task automation setting.');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <View style={{paddingVertical:16}}>
  <Pressable disabled={busy||disabled} accessibilityRole="checkbox" accessibilityLabel="Automatic task creation" accessibilityState={{checked:automatic,disabled:busy||disabled}}
   onPress={()=>automatic?void change(false):Alert.alert('Enable automatic task creation?','Highlighted handwriting followed by an assigned symbol creates a task in your connected Supernote account. Enable symbol recognition and choose a task list in each symbol’s settings.',[{text:'Cancel'},{text:'Enable',onPress:()=>void change(true)}])}
   style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12,opacity:busy||disabled ? .4:1}}>
   <Image source={approvedIcon(automatic?'B61':'B60')} resizeMode="contain" style={{width:26,height:26}}/>
   <Text style={{fontSize:20,color:'#000',flex:1}}>Automatic task creation</Text>
  </Pressable>
  <Text style={{fontSize:17,color:'#555',lineHeight:24}}>Highlight each line of the task, switch to your writing pen, then draw the assigned symbol. No lasso or enclosure is needed. Tasks are due today and linked to the notebook page. {assigned} assigned symbols.</Text>
  {automatic&&(!recognitionEnabled||!assigned)&&<Text style={{fontWeight:'600',fontSize:17,color:'#000',marginTop:8}}>{!recognitionEnabled?'Automatic recognition is off. Enable it above.':'No symbols have a task list. Open Manage symbols to assign one.'}</Text>}
  {!!status&&<Text accessibilityRole="alert" style={{color:'#000',marginTop:8}}>{status}</Text>}
  {automatic&&<Text style={{fontSize:17,color:'#000',marginTop:8}}>Last task attempt: {snapshot.taskStatus||'No attempt recorded in this session'}</Text>}
 </View>;
}
