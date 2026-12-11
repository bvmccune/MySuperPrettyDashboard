import React,{useEffect,useState,useRef} from 'react';
import {View,Text,TextInput,Pressable,ScrollView,Image,Alert} from 'react-native';
import {PrettyWindow} from '../PrettyWindow';
import {approvedIcon} from '../approvedIcons';
import {DottedRule} from '../PrettyDivider';
import {readNativeTaskLists} from '../prettyCloud';
import {SymbolIcon,SymbolDefinition,SymbolTeacher,InkStroke} from './SymbolTeacher';
const runtime=require('../symbols/runtime');
const {nativeKeyword}=require('../symbols/symbol-keywords');
const textStyle={fontSize:21,color:'#000'};

export function SymbolSettings({symbol,close,saved}:{symbol:SymbolDefinition,close:()=>void,saved:(symbols:SymbolDefinition[])=>void}){
 const [name,setName]=useState(symbol.name??symbol.keyword),[registerKeyword,setRegister]=useState(symbol.registerKeyword!==false),[searchable,setSearchable]=useState(symbol.searchable!==false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [lists,setLists]=useState<{id:string;name:string}[]>([]),[route,setRoute]=useState(''),[routeReady,setRouteReady]=useState(false),[listError,setListError]=useState(false);
 const [live,setLive]=useState(symbol.live!==false),[convert,setConvert]=useState(symbol.convert===true),[retraining,setRetraining]=useState(false),[currentSymbol,setCurrentSymbol]=useState(symbol);
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let active=true;
  void runtime.routes().then((r:Record<string,string>)=>{if(active){setRoute(r[symbol.id]??'');setRouteReady(true);}}).catch(()=>{if(active)setError('Task assignment unavailable.');});
  void readNativeTaskLists().then(l=>{if(active)setLists(l);}).catch(()=>{if(active)setListError(true);});
  return()=>{active=false;};
 },[symbol.id]);
 const cancel=()=>{if(!lock.current&&!retraining)close();};
 async function save(){
  if(lock.current||retraining||!name.trim())return;
  lock.current=true;setBusy(true);setError('');
  try{
   const list=await runtime.setOptions(symbol.id,{name:name.trim(),registerKeyword,searchable,live,convert,...(routeReady?{route:route||null}:{})});
   if(alive.current){saved(list);close();}
  }catch{if(alive.current)setError('Unable to save all settings. Reopen to verify. Use a unique name of 1–64 characters.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function remove(){
  Alert.alert('Remove symbol?','Existing handwriting and native keywords are preserved.',[
   {text:'Cancel'},
   {text:'Remove',style:'destructive',onPress:()=>{
    if(lock.current||retraining||!alive.current)return;
    lock.current=true;setBusy(true);setError('');
    void runtime.remove(symbol.id).then((list:SymbolDefinition[])=>{if(alive.current){saved(list);close();}})
     .catch(()=>{if(alive.current)setError('Unable to remove symbol.');})
     .finally(()=>{lock.current=false;if(alive.current)setBusy(false);});
   }},
  ]);
 }
 const tick=(label:string,on:boolean,change:()=>void)=><View key={label}>
  <Pressable disabled={busy||retraining} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked:on,disabled:busy||retraining}} onPress={change}
   style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:18,gap:12}}>
   <Text style={{...textStyle,flex:1}}>{label}</Text><Image source={approvedIcon(on?'B61':'B60')} resizeMode="contain" style={{width:28,height:28}}/>
  </Pressable><DottedRule/>
 </View>;
 return <PrettyWindow title="Symbol settings" onClose={cancel} closeLabel="Cancel" closeDisabled={busy||retraining}
  rightAction={{label:'Save',accessibilityLabel:'Save symbol',onPress:()=>void save(),disabled:busy||retraining||!name.trim()}}
  testID="symbol-settings-window">
  <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{padding:22}}>
   <View style={{alignItems:'center',marginBottom:24}}><SymbolIcon symbol={currentSymbol}/></View>
   <Text style={textStyle}>Name</Text>
   <TextInput accessibilityLabel="Symbol name" value={name} onChangeText={setName} editable={!busy&&!retraining} maxLength={64}
    style={{...textStyle,borderWidth:1,padding:12,marginVertical:12}}/>
   <Text style={{...textStyle,fontSize:16}}>Native keyword: {nativeKeyword({...symbol,name:name.trim()})}</Text>
   {tick('Recognize new handwriting',live,()=>setLive(v=>!v))}
   {tick('Register native keyword',registerKeyword,()=>setRegister(v=>!v))}
   {tick('Include in symbol search',searchable,()=>setSearchable(v=>!v))}
   {tick('Digital symbol conversion',convert,()=>convert?setConvert(false):Alert.alert('Enable ink replacement?','Converts only verified isolated marks on supported pages. The original notebook is backed up locally before any write. First validate on a disposable notebook; leave disabled for important notebooks until verified.',[{text:'Cancel'},{text:'Enable',onPress:()=>{if(alive.current&&!lock.current)setConvert(true);}}]))}
   <Text style={{...textStyle,fontWeight:'600',marginTop:22}}>Handwritten task destination</Text>
   <Text style={{...textStyle,fontSize:17,marginVertical:8}}>Highlight the handwritten text first, then draw this symbol. New tasks are due today and linked to the original page. Enable automatic task creation in Plugin Settings → Symbols.</Text>
   {routeReady&&[{id:'',name:'No task creation'},...lists,...(route&&!lists.some(l=>l.id===route)?[{id:route,name:'Current list (unavailable)'}]:[])].map(l=><View key={l.id}>
    <Pressable disabled={busy||retraining} onPress={()=>setRoute(l.id)} accessibilityRole="radio" accessibilityLabel={l.name} accessibilityState={{checked:route===l.id,disabled:busy||retraining}}
     style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12}}>
     <Image source={approvedIcon(route===l.id?'B59':'B58')} style={{width:24,height:24}} resizeMode="contain"/><Text style={{...textStyle,flex:1}}>{l.name}</Text>
    </Pressable><DottedRule/>
   </View>)}
   {listError&&<Text style={{...textStyle,fontSize:17}}>Native task lists could not be read. Existing assignment is preserved unless changed.</Text>}
   <Text style={{...textStyle,fontSize:17,marginTop:15}}>Keyword registration and task assignments are independent. Existing notebook metadata is not removed automatically.</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="Retrain symbol" disabled={busy||retraining} onPress={()=>setRetraining(true)} style={{paddingVertical:18,flexDirection:'row',alignItems:'center',gap:12}}>
    <Image source={approvedIcon('B06')} style={{width:26,height:26}}/><Text style={textStyle}>Retrain symbol</Text>
   </Pressable>
   {!!error&&<Text accessibilityRole="alert" style={{...textStyle,marginTop:12}}>{error}</Text>}
   <Pressable accessibilityRole="button" accessibilityLabel="Remove symbol" disabled={busy||retraining} onPress={remove} style={{paddingVertical:24,flexDirection:'row',alignItems:'center',gap:12}}>
    <Image source={approvedIcon('B47')} style={{width:26,height:26}}/><Text style={textStyle}>Remove symbol</Text>
   </Pressable>
  </ScrollView>
  {retraining&&<SymbolTeacher title="Retrain symbol" close={()=>setRetraining(false)} save={async(strokes:InkStroke[])=>{
   const list:SymbolDefinition[]=await runtime.retrain(symbol.id,strokes);
   if(alive.current){setCurrentSymbol(list.find(s=>s.id===symbol.id)??symbol);saved(list);}
  }}/>}
 </PrettyWindow>;
}
