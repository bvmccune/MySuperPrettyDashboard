import React,{useState} from 'react';
import {Image,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {SCREEN_FONT} from './PrettyScreen';
import {approvedIcon} from './approvedIcons';
import {dateKey,addCalendarDays} from './prettyCalendar';
import {INK,PAPER,DARK_GRAY} from './prettyPalette';
/** Ratified S01: 54% screen width, .70 width/height; fit transient keyboard and smaller windows. */
export function taskDatePickerGeometry(width:number,height:number){
 const dialogWidth=Math.min(width*.54,height*.94*.70);
 return {width:dialogWidth,height:dialogWidth/.70,scale:dialogWidth/(760*.62)};
}
export function monthCells(year:number,month:number):string[]{
  const first=dateKey(new Date(year,month,1));
  const offset=(new Date(year,month,1).getDay()+6)%7;
  return Array.from({length:42},(_,i)=>addCalendarDays(first,i-offset));
}
export function PrettyTaskDatePicker({value,onCancel,onSave,today=dateKey(new Date()),scale=1}:{
  value:string;onCancel:()=>void;onSave:(value:string)=>void;today?:string;inline?:boolean;scale?:number;
}){
 const initial=/^\d{4}-\d{2}-\d{2}$/.test(value)?value:today;
 const [selection,setSelection]=useState(value),[month,setMonth]=useState(()=>new Date(initial+'T12:00:00'));
 const year=month.getFullYear(),m=month.getMonth(),cells=monthCells(year,m);
 const txt={fontFamily:SCREEN_FONT,fontSize:17*scale,color:INK,includeFontPadding:false};
 const monthName=(offset:number)=>new Date(year,m+offset,1).toLocaleDateString('en-US',{month:'short'});
 const step=(offset:number,years:boolean)=>setMonth(new Date(year+(years?offset:0),m+(years?0:offset),1));
 const wheel=(years:boolean)=><View style={{width:64*scale,alignItems:'center',gap:3*scale}}>
   <TouchableOpacity accessibilityLabel={'Previous '+(years?'year':'month')} accessibilityRole="button" onPress={()=>step(-1,years)} style={{width:58*scale,height:39*scale,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B28')} style={{width:38*scale,height:38*scale}}/></TouchableOpacity>
   <Text style={{...txt,color:'#777'}}>{years?year-1:monthName(-1)}</Text>
   <View style={{borderTopWidth:1,borderBottomWidth:1,borderColor:DARK_GRAY,width:'100%',paddingVertical:8*scale,alignItems:'center'}}><Text style={txt}>{years?year:monthName(0)}</Text></View>
   <Text style={{...txt,color:'#777'}}>{years?year+1:monthName(1)}</Text>
   <TouchableOpacity accessibilityLabel={'Next '+(years?'year':'month')} accessibilityRole="button" onPress={()=>step(1,years)} style={{width:58*scale,height:39*scale,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B27')} style={{width:38*scale,height:38*scale}}/></TouchableOpacity>
 </View>;
 const action=(label:string,fn:()=>void,border=false)=><TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={fn} style={{paddingVertical:10*scale,paddingHorizontal:5*scale,minWidth:border?0:90*scale,flex:border?1:0,alignItems:'center',borderWidth:border?1:0,borderColor:INK,borderRadius:border?6*scale:0}}><Text style={txt}>{label}</Text></TouchableOpacity>;
 return <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{flexGrow:1,paddingHorizontal:32*scale,paddingTop:12*scale,paddingBottom:34*scale,backgroundColor:PAPER}}>
  <View style={{flexDirection:'row',justifyContent:'center',gap:40*scale,marginBottom:20*scale}}>{wheel(false)}{wheel(true)}</View>
  <View style={{flexDirection:'row'}}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><View key={d} style={{flex:1,alignItems:'center',paddingVertical:8*scale}}><Text style={txt}>{d}</Text></View>)}</View>
  <View testID="task-date-grid" style={{flex:1,justifyContent:'flex-start'}}>{Array.from({length:6},(_,r)=><View key={r} style={{flexDirection:'row'}}>{cells.slice(r*7,r*7+7).map(key=>{
   const current=Number(key.slice(5,7))===m+1,selected=selection===key;
   return current?<TouchableOpacity key={key} accessibilityRole="button" accessibilityLabel={key} accessibilityState={{selected}} onPress={()=>setSelection(key)} style={{flex:1,minHeight:42*scale,alignItems:'center',justifyContent:'center'}}><View style={{width:40*scale,height:40*scale,borderRadius:20*scale,alignItems:'center',justifyContent:'center',backgroundColor:selected?INK:PAPER,borderWidth:key===today&&!selected?1:0,borderColor:INK}}><Text style={{...txt,color:selected?PAPER:INK}}>{Number(key.slice(8))}</Text></View></TouchableOpacity>:<View key={key} style={{flex:1,minHeight:42*scale}}/>;
  })}</View>)}</View>
  <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:10*scale}}>{action('No due date',()=>setSelection(''))}{action('Today',()=>{setMonth(new Date(today+'T12:00:00'));setSelection(today);})}</View>
  <View style={{flexDirection:'row',justifyContent:'center',gap:32*scale,marginTop:12*scale}}>{action('Cancel',onCancel,true)}{action('OK',()=>onSave(selection),true)}</View>
 </ScrollView>;
}
