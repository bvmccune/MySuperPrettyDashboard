import React,{useEffect,useState} from 'react';
import {View,Text,Pressable,Image,Alert} from 'react-native';
import {approvedIcon} from '../approvedIcons';
import {dashboardFont} from '../prettyDesign';
import {SymbolDefinition} from './SymbolTeacher';
const runtime=require('../symbols/runtime');
export function SymbolTasks({symbols}:{symbols:SymbolDefinition[]}){
 const [automatic,setAutomatic]=useState<boolean>(runtime.snapshot().autoTasks);
 const snapshot=runtime.snapshot();
 const [busy,setBusy]=useState(false),[assigned,setAssigned]=useState(0),[status,setStatus]=useState('');
 useEffect(()=>{let live=true;void runtime.routes().then((r:Record<string,string>)=>{if(live)setAssigned(symbols.filter(s=>!!r[s.id]).length);}).catch(()=>{});return()=>{live=false;};},[symbols]);
 async function change(v:boolean){if(busy)return;setBusy(true);try{await runtime.setAutoTasks(v);setAutomatic(runtime.snapshot().autoTasks);setStatus('');}catch{setStatus('Unable to save task automation setting.');}finally{setBusy(false);}}
 return <View style={{paddingVertical:16}}>
 <Pressable disabled={busy} accessibilityRole="checkbox" accessibilityState={{checked:automatic}} onPress={()=>automatic?void change(false):Alert.alert('Enable automatic task creation?','Highlighted handwriting followed by an assigned symbol creates a task in your connected Supernote account. Enable symbol recognition and choose a task list in each symbol’s settings.',[{text:'Cancel'},{text:'Enable',onPress:()=>void change(true)}])} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12}}><Image source={approvedIcon(automatic?'B61':'B60')} resizeMode="contain" style={{width:26,height:26}}/><Text style={{fontFamily:dashboardFont(500),fontSize:20,color:'#000'}}>Automatic task creation</Text></Pressable>
 <Text style={{fontFamily:dashboardFont(500),fontSize:17,color:'#555',lineHeight:24}}>Highlight each line of the task, switch to your writing pen, then draw the assigned symbol. No lasso or enclosure is needed. Tasks are due today and linked to the notebook page. {assigned} assigned symbols.</Text>
 {automatic&&(!snapshot.enabled||!assigned)&&<Text style={{fontFamily:dashboardFont(600),fontSize:17,color:'#000',marginTop:8}}>{!snapshot.enabled?'Automatic recognition is off. Enable it above.':'No symbols have a task list. Tap a symbol to assign one.'}</Text>}
 {!!status&&<Text style={{color:'#000',marginTop:8}}>{status}</Text>}
 {automatic&&<Text style={{fontFamily:dashboardFont(500),fontSize:17,color:'#000',marginTop:8}}>Last task attempt: {snapshot.taskStatus||'No attempt recorded in this session'}</Text>}
 </View>;
}
