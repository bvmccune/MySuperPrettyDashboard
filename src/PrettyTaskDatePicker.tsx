import React,{useState} from 'react';
import {Image,Modal,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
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
export function PrettyTaskDatePicker({value,onCancel,onSave,today=dateKey(new Date()),scale=1,allowNone=true,range=false,initialEnd='',activityDays}:{
  value:string;onCancel:()=>void;onSave:(value:string,end?:string)=>void;today?:string;inline?:boolean;scale?:number;allowNone?:boolean;range?:boolean;initialEnd?:string;activityDays?:ReadonlySet<string>;
}){
 const initial=/^\d{4}-\d{2}-\d{2}$/.test(value)?value:today;
 const [selection,setSelection]=useState(value),[end,setEnd]=useState(initialEnd),[month,setMonth]=useState(()=>new Date(initial+'T12:00:00'));
 const year=month.getFullYear(),m=month.getMonth(),cells=monthCells(year,m);
 const txt={fontFamily:SCREEN_FONT,fontSize:17*scale,color:INK,includeFontPadding:false};
 const pick=(key:string)=>{if(!range||!selection||end){setSelection(key);setEnd('');}else setEnd(key);};
 const commit=()=>{if(!selection&&!allowNone)return;if(!range){onSave(selection);return;}if(end&&end<selection)onSave(end,selection);else onSave(selection,end||selection);};
 const monthName=(offset:number)=>new Date(year,m+offset,1).toLocaleDateString('en-US',{month:'short'});
 const step=(offset:number,years:boolean)=>setMonth(new Date(year+(years?offset:0),m+(years?0:offset),1));
 const wheel=(years:boolean)=><View style={{width:64*scale,alignItems:'center',gap:3*scale}}>
   <TouchableOpacity accessibilityLabel={'Previous '+(years?'year':'month')} accessibilityRole="button" onPress={()=>step(-1,years)} style={{width:58*scale,height:39*scale,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B28')} style={{width:38*scale,height:38*scale}}/></TouchableOpacity>
   <Text style={{...txt,color:'#777'}}>{years?year-1:monthName(-1)}</Text>
   <View style={{borderTopWidth:1,borderBottomWidth:1,borderColor:DARK_GRAY,width:'100%',paddingVertical:8*scale,alignItems:'center'}}><Text style={txt}>{years?year:monthName(0)}</Text></View>
   <Text style={{...txt,color:'#777'}}>{years?year+1:monthName(1)}</Text>
   <TouchableOpacity accessibilityLabel={'Next '+(years?'year':'month')} accessibilityRole="button" onPress={()=>step(1,years)} style={{width:58*scale,height:39*scale,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B27')} style={{width:38*scale,height:38*scale}}/></TouchableOpacity>
 </View>;
 const action=(label:string,fn:()=>void,border=false,disabled=false)=><TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={fn} style={{opacity:disabled?0.4:1,paddingVertical:10*scale,paddingHorizontal:5*scale,minWidth:border?0:90*scale,flex:border?1:0,alignItems:'center',borderWidth:border?1:0,borderColor:INK,borderRadius:border?6*scale:0}}><Text style={txt}>{label}</Text></TouchableOpacity>;
 return <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{flexGrow:1,paddingHorizontal:32*scale,paddingTop:12*scale,paddingBottom:34*scale,backgroundColor:PAPER}}>
  <View style={{flexDirection:'row',justifyContent:'center',gap:40*scale,marginBottom:20*scale}}>{wheel(false)}{wheel(true)}</View>
  <View style={{flexDirection:'row'}}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><View key={d} style={{flex:1,alignItems:'center',paddingVertical:8*scale}}><Text style={txt}>{d}</Text></View>)}</View>
  <View testID="task-date-grid" style={{flex:1,justifyContent:'flex-start'}}>{Array.from({length:6},(_,r)=><View key={r} style={{flexDirection:'row'}}>{cells.slice(r*7,r*7+7).map(key=>{
   const current=Number(key.slice(5,7))===m+1,selected=selection===key||range&&end===key;
   const inRange=range&&!!selection&&!!end&&key>=(selection<end?selection:end)&&key<=(selection<end?end:selection);
   return current?<TouchableOpacity key={key} accessibilityRole="button" accessibilityLabel={key} accessibilityState={{selected}} onPress={()=>pick(key)} style={{flex:1,minHeight:42*scale,alignItems:'center',justifyContent:'center'}}><View style={{width:40*scale,height:40*scale,borderRadius:20*scale,alignItems:'center',justifyContent:'center',backgroundColor:selected?INK:inRange?'#ddd':PAPER,borderWidth:key===today&&!selected?1:0,borderColor:INK}}><Text style={{...txt,color:selected?PAPER:INK}}>{Number(key.slice(8))}</Text>{activityDays?.has(key)&&<View style={{position:'absolute',bottom:2*scale,width:3*scale,height:3*scale,borderRadius:2*scale,backgroundColor:selected?PAPER:INK}}/>}</View></TouchableOpacity>:<View key={key} style={{flex:1,minHeight:42*scale}}/>;
  })}</View>)}</View>
  <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:10*scale}}>{allowNone?action('No due date',()=>{setSelection('');setEnd('');}):range?<Text style={{...txt,fontSize:13*scale,flex:1}}>{!selection?'Choose first day':end?'Date range selected':'Choose end or OK'}</Text>:<View/>}{action('Today',()=>{setMonth(new Date(today+'T12:00:00'));setSelection(today);setEnd('');})}</View>
  <View style={{flexDirection:'row',justifyContent:'center',gap:32*scale,marginTop:12*scale}}>{action('Cancel',onCancel,true)}{action('OK',commit,true,!allowNone&&!selection)}</View>
 </ScrollView>;
}

/** Same ratified picker window for date navigation and search range selection. */
export function PrettyDatePickerWindow({value,onCancel,onSave,range=false,initialEnd='',activityDays}:{value:string;onCancel:()=>void;onSave:(value:string,end?:string)=>void;range?:boolean;initialEnd?:string;activityDays?:ReadonlySet<string>}){
 const {width,height}=useWindowDimensions();const g=taskDatePickerGeometry(width,height);
 return <Modal visible transparent animationType="none" onRequestClose={onCancel}><View style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'rgba(0,0,0,0.12)'}}><View testID="shared-date-window" style={{width:g.width,height:g.height,backgroundColor:PAPER,borderColor:INK,borderWidth:1}}><PrettyTaskDatePicker value={value} onCancel={onCancel} onSave={onSave} scale={g.scale} allowNone={false} range={range} initialEnd={initialEnd} activityDays={activityDays}/></View></View></Modal>;
}
