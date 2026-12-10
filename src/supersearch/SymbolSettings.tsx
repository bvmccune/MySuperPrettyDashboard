import React,{useEffect,useState,useRef} from 'react';
import {View,Text,TextInput,Pressable,Modal,ScrollView,Image,Alert} from 'react-native';
import {PrettyScreenHeader} from '../PrettyScreen';
import {dashboardFont} from '../prettyDesign';
import {approvedIcon} from '../approvedIcons';
import {DottedRule} from '../PrettyDivider';
import {readNativeTaskLists} from '../prettyCloud';
import {SymbolIcon,SymbolDefinition,SymbolTeacher,InkStroke} from './SymbolTeacher';
const runtime=require('../symbols/runtime');
const {nativeKeyword}=require('../symbols/symbol-keywords');
export function SymbolSettings({symbol,close,saved,inline=false}:{symbol:SymbolDefinition,close:()=>void,saved:(symbols:SymbolDefinition[])=>void;inline?:boolean}){
 const [name,setName]=useState(symbol.name??symbol.keyword),[registerKeyword,setRegister]=useState(symbol.registerKeyword!==false),[searchable,setSearchable]=useState(symbol.searchable!==false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [lists,setLists]=useState<{id:string;name:string}[]>([]),[route,setRoute]=useState(''),[routeReady,setRouteReady]=useState(false),[listError,setListError]=useState(false);
 const [live,setLive]=useState(symbol.live!==false),[convert,setConvert]=useState(symbol.convert===true),[retraining,setRetraining]=useState(false),[currentSymbol,setCurrentSymbol]=useState(symbol);
 const lock=useRef(false);
 const style={fontFamily:dashboardFont(500),fontSize:21,color:'#000'};
 useEffect(()=>{let live=true;void runtime.routes().then((r:Record<string,string>)=>{if(live){setRoute(r[symbol.id]??'');setRouteReady(true);}}).catch(()=>{if(live)setError('Task assignment unavailable.');});void readNativeTaskLists().then(l=>{if(live)setLists(l);}).catch(()=>{if(live)setListError(true);});return()=>{live=false;};},[symbol.id]);
 async function save(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{const list=await runtime.setOptions(symbol.id,{name:name.trim(),registerKeyword,searchable,live,convert,...(routeReady?{route:route||null}:{})});saved(list);close();}catch{setError('Unable to save all settings. Reopen to verify. Use a unique name of 1–64 characters.');}finally{lock.current=false;setBusy(false);}}
 const tick=(label:string,on:boolean,change:()=>void)=><View key={label}><Pressable disabled={busy} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked:on}} onPress={change} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:18}}><Text style={{...style,flex:1}}>{label}</Text><Image source={approvedIcon(on?'B61':'B60')} resizeMode="contain" style={{width:28,height:28}}/></Pressable><DottedRule/></View>;
 const content=<>

 <View style={{alignItems:'center',marginBottom:24}}><SymbolIcon symbol={currentSymbol}/></View>
 <Text style={style}>Name</Text><TextInput value={name} onChangeText={setName} editable={!busy} maxLength={64} style={{...style,borderWidth:1,padding:12,marginVertical:12}}/>
 <Text style={{...style,fontSize:16}}>Native keyword: {nativeKeyword({...symbol,name:name.trim()})}</Text>
 {tick('Recognize new handwriting',live,()=>setLive(v=>!v))}
 {tick('Register native keyword',registerKeyword,()=>setRegister(v=>!v))}
 {tick('Include in symbol search',searchable,()=>setSearchable(v=>!v))}
 {tick('Digital symbol conversion',convert,()=>convert?setConvert(false):Alert.alert('Enable ink replacement?','Converts only verified isolated marks on supported pages. The original notebook is backed up locally before any write. First validate on a disposable notebook; leave disabled for important notebooks until verified.',[{text:'Cancel'},{text:'Enable',onPress:()=>setConvert(true)}]))}
 <Text style={{...style,fontWeight:'600',marginTop:22}}>Handwritten task destination</Text>
 <Text style={{...style,fontSize:17,marginVertical:8}}>Highlight the handwritten text first, then draw this symbol. New tasks are due today and linked to the original page. Automatic creation must also be enabled in Symbol management.</Text>
 {routeReady&&[{id:'',name:'No task creation'},...lists,...(route&&!lists.some(l=>l.id===route)?[{id:route,name:'Current list (unavailable)'}]:[])].map(l=><View key={l.id}><Pressable disabled={busy} onPress={()=>setRoute(l.id)} accessibilityRole="radio" accessibilityState={{checked:route===l.id}} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12}}><Image source={approvedIcon(route===l.id?'B59':'B58')} style={{width:24,height:24}} resizeMode="contain"/><Text style={style}>{l.name}</Text></Pressable><DottedRule/></View>)}
 {listError&&<Text style={{...style,fontSize:17}}>Native task lists could not be read. Existing assignment is preserved unless changed.</Text>}
 <Text style={{...style,fontSize:17,marginTop:15}}>Keyword registration and task assignments are independent. Existing notebook metadata is not removed automatically.</Text>
 <Pressable disabled={busy} onPress={()=>setRetraining(true)} style={{paddingVertical:18,flexDirection:'row',alignItems:'center',gap:12}}><Image source={approvedIcon('B06')} style={{width:26,height:26}}/><Text style={style}>Retrain symbol</Text></Pressable>
 {retraining&&<SymbolTeacher title="Retrain symbol" close={()=>setRetraining(false)} save={async(strokes:InkStroke[])=>{const list:SymbolDefinition[]=await runtime.retrain(symbol.id,strokes);setCurrentSymbol(list.find(s=>s.id===symbol.id)??symbol);saved(list);}}/>}
 {!!error&&<Text style={{...style,marginTop:12}}>{error}</Text>}
 <Pressable disabled={busy} onPress={()=>Alert.alert('Remove symbol?','Existing handwriting and native keywords are preserved.',[{text:'Cancel'},{text:'Remove',style:'destructive',onPress:()=>{if(lock.current)return;lock.current=true;setBusy(true);void runtime.remove(symbol.id).then((list:SymbolDefinition[])=>{saved(list);close();}).catch(()=>setError('Unable to remove symbol.')).finally(()=>{lock.current=false;setBusy(false);});}}])} style={{paddingVertical:24,flexDirection:'row',alignItems:'center',gap:12}}><Image source={approvedIcon('B47')} style={{width:26,height:26}}/><Text style={style}>Remove symbol</Text></Pressable>
 </>;
 const header=<PrettyScreenHeader title="Symbol settings" left={{label:'Cancel',icon:'B57',onPress:close,disabled:busy||retraining}} right={{label:'Save',onPress:()=>void save(),disabled:busy||retraining||!name.trim()}}/>;
 return inline?<View style={{borderWidth:1,borderColor:'#111',marginVertical:10}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:12,borderBottomWidth:1}}><Text style={{...style,fontWeight:'600',flex:1}}>Edit symbol</Text><Pressable accessibilityRole="button" accessibilityLabel="Cancel symbol edit" disabled={busy||retraining} onPress={close} style={{padding:12}}><Text style={style}>Cancel</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Save symbol" disabled={busy||retraining||!name.trim()} onPress={()=>void save()} style={{padding:12,backgroundColor:'#000',opacity:busy||retraining||!name.trim() ? .4:1}}><Text style={{...style,color:'#fff'}}>Save</Text></Pressable></View><View style={{padding:16}}>{content}</View></View>:<Modal visible animationType="none" onRequestClose={()=>{if(!busy&&!retraining)close();}}><View style={{flex:1,backgroundColor:'#fff'}}>{header}<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:22}}>{content}</ScrollView></View></Modal>;
}
