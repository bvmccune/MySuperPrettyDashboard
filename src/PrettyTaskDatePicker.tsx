import React,{useState} from 'react';
import {Image,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {SCREEN_FONT,SCREEN_BODY} from './PrettyScreen';
import {approvedIcon} from './approvedIcons';
import {dateKey,addCalendarDays} from './prettyCalendar';
import {INK,PAPER,DARK_GRAY} from './prettyPalette';
export function monthCells(year:number,month:number):string[]{
  const first=dateKey(new Date(year,month,1));
  const offset=(new Date(year,month,1).getDay()+6)%7;
  return Array.from({length:42},(_,i)=>addCalendarDays(first,i-offset));
}
export function PrettyTaskDatePicker({value,onCancel,onSave,today=dateKey(new Date())}:{
  value:string;onCancel:()=>void;onSave:(value:string)=>void;today?:string;inline?:boolean;
}){
 const initial=/^\d{4}-\d{2}-\d{2}$/.test(value)?value:today;
 const [selection,setSelection]=useState(value),[month,setMonth]=useState(()=>new Date(initial+'T12:00:00'));
 const year=month.getFullYear(),m=month.getMonth(),cells=monthCells(year,m);
 const txt={fontFamily:SCREEN_FONT,fontSize:SCREEN_BODY,color:INK};
 const monthName=(offset:number)=>new Date(year,m+offset,1).toLocaleDateString('en-US',{month:'short'});
 const step=(offset:number,years:boolean)=>setMonth(new Date(year+(years?offset:0),m+(years?0:offset),1));
 const wheel=(years:boolean)=><View style={{width:100,alignItems:'center',gap:4}}>
   <TouchableOpacity accessibilityLabel={'Previous '+(years?'year':'month')} accessibilityRole="button" onPress={()=>step(-1,years)} style={{width:60,height:42,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B28')} style={{width:28,height:28}}/></TouchableOpacity>
   <Text style={{...txt,color:'#777'}}>{years?year-1:monthName(-1)}</Text>
   <View style={{borderTopWidth:1,borderBottomWidth:1,borderColor:DARK_GRAY,width:'100%',paddingVertical:7,alignItems:'center'}}><Text style={txt}>{years?year:monthName(0)}</Text></View>
   <Text style={{...txt,color:'#777'}}>{years?year+1:monthName(1)}</Text>
   <TouchableOpacity accessibilityLabel={'Next '+(years?'year':'month')} accessibilityRole="button" onPress={()=>step(1,years)} style={{width:60,height:42,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B27')} style={{width:28,height:28}}/></TouchableOpacity>
 </View>;
 const action=(label:string,fn:()=>void,border=false)=><TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={fn} style={{padding:12,minWidth:90,alignItems:'center',borderWidth:border?1:0,borderColor:INK}}><Text style={txt}>{label}</Text></TouchableOpacity>;
 return <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={{padding:18,gap:10,backgroundColor:PAPER}}>
  <View style={{flexDirection:'row',justifyContent:'center',gap:24}}>{wheel(false)}{wheel(true)}</View>
  <View style={{flexDirection:'row'}}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><View key={d} style={{flex:1,alignItems:'center',paddingVertical:7}}><Text style={{...txt,fontSize:17}}>{d}</Text></View>)}</View>
  {Array.from({length:6},(_,r)=><View key={r} style={{flexDirection:'row'}}>{cells.slice(r*7,r*7+7).map(key=>{
   const current=Number(key.slice(5,7))===m+1,selected=selection===key;
   return current?<TouchableOpacity key={key} accessibilityRole="button" accessibilityLabel={key} accessibilityState={{selected}} onPress={()=>setSelection(key)} style={{flex:1,minHeight:42,alignItems:'center',justifyContent:'center'}}><View style={{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:selected?INK:PAPER,borderWidth:key===today&&!selected?1:0,borderColor:INK}}><Text style={{...txt,color:selected?PAPER:INK}}>{Number(key.slice(8))}</Text></View></TouchableOpacity>:<View key={key} style={{flex:1,minHeight:42}}/>;
  })}</View>)}
  <View style={{flexDirection:'row',justifyContent:'space-between'}}>{action('No due date',()=>setSelection(''))}{action('Today',()=>{setMonth(new Date(today+'T12:00:00'));setSelection(today);})}</View>
  <View style={{flexDirection:'row',justifyContent:'center',gap:20}}>{action('Cancel',onCancel,true)}{action('OK',()=>onSave(selection),true)}</View>
 </ScrollView>;
}
