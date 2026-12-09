import React,{useState,useRef} from 'react';
import {View,Text,TextInput,Pressable,Modal,ScrollView,Switch,Alert} from 'react-native';
import {PrettyScreenHeader} from '../PrettyScreen';
import {dashboardFont} from '../prettyDesign';
import {SymbolIcon,SymbolDefinition} from './SymbolTeacher';
const runtime=require('../symbols/runtime');
export function SymbolSettings({symbol,close,saved}:{symbol:SymbolDefinition,close:()=>void,saved:(symbols:SymbolDefinition[])=>void}){
 const [name,setName]=useState(symbol.name??symbol.keyword),[registerKeyword,setRegister]=useState(symbol.registerKeyword!==false),[searchable,setSearchable]=useState(symbol.searchable!==false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const style={fontFamily:dashboardFont(500),fontSize:21,color:'#000'};
 async function save(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{const list=await runtime.setOptions(symbol.id,{name:name.trim(),registerKeyword,searchable});saved(list);close();}catch{setError('Unable to save. Use a unique name of 1–64 characters.');}finally{lock.current=false;setBusy(false);}}
 return <Modal visible animationType="none" onRequestClose={()=>{if(!busy)close();}}><View style={{flex:1,backgroundColor:'#fff'}}>
 <PrettyScreenHeader title="Symbol settings" left={{label:'Cancel',onPress:close,disabled:busy}} right={{label:'Save',onPress:()=>void save(),disabled:busy||!name.trim()}}/>
 <ScrollView contentContainerStyle={{padding:22}}>
 <View style={{alignItems:'center',marginBottom:24}}><SymbolIcon symbol={symbol}/></View>
 <Text style={style}>Name</Text><TextInput value={name} onChangeText={setName} editable={!busy} maxLength={64} style={{...style,borderWidth:1,padding:12,marginVertical:12}}/>
 <Text style={{...style,fontSize:16}}>Native keyword identifier: {symbol.keyword}</Text>
 {([{label:'Register native keyword',value:registerKeyword,change:setRegister},{label:'Include in symbol search',value:searchable,change:setSearchable}]).map(row=><View key={row.label} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,paddingVertical:18}}><Text style={{...style,flex:1}}>{row.label}</Text><Switch disabled={busy} value={row.value} onValueChange={row.change} trackColor={{false:'#ccc',true:'#111'}} thumbColor="#fff"/></View>)}
 <Text style={{...style,fontSize:17,marginTop:15}}>Disabling keyword registration prevents new keywords. Existing notebook metadata is not removed automatically. Task assignments are independent.</Text>
 {!!error&&<Text style={{...style,marginTop:12}}>{error}</Text>}
 <Pressable disabled={busy} onPress={()=>Alert.alert('Remove symbol?','Existing handwriting and native keywords are preserved.',[{text:'Cancel'},{text:'Remove',style:'destructive',onPress:()=>{if(lock.current)return;lock.current=true;setBusy(true);void runtime.remove(symbol.id).then((list:SymbolDefinition[])=>{saved(list);close();}).catch(()=>setError('Unable to remove symbol.')).finally(()=>{lock.current=false;setBusy(false);});}}])} style={{paddingVertical:24}}><Text style={style}>Remove symbol</Text></Pressable>
 </ScrollView></View></Modal>;
}
