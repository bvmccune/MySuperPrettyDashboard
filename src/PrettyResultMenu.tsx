import React,{useRef,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {approvedIcon} from './approvedIcons';
import {PrettyResultViewControls} from './PrettyScreen';
import type {MetadataCriteria} from './prettyMetadataSort';

/** Native search reference: a funnel-anchored menu with immediate selection. */
export function PrettyResultMenu({value,change,mode,onView,onFilters,scale:s}:{
 value:MetadataCriteria;change:(c:MetadataCriteria)=>void;mode:'list'|'grid';
 onView:(v:'list'|'grid')=>void;onFilters:()=>void;scale:number;
}){
 const {height,width}=useWindowDimensions();
 const button=useRef<View>(null);
 const [top,setTop]=useState<number|null>(null);
 const close=()=>setTop(null);
 const open=()=>{setTop(140*s);button.current?.measureInWindow?.((_x,y,_w,h)=>{if(h>0)setTop(t=>t===null?null:y+h);});};
 const heading=(label:string)=><Text style={{fontSize:13*s,fontWeight:'600',color:'#000',textAlign:'center',paddingVertical:15*s,borderTopWidth:label==='Sort by'?0:1}}>{label}</Text>;
 const row=(label:string,selected:boolean,choose:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}}
   onPress={()=>{choose();close();}} style={{minHeight:50*s,flexDirection:'row',alignItems:'center',paddingHorizontal:16*s,borderTopWidth:0.6,borderColor:'#ccc'}}>
   <Text style={{flex:1,fontSize:13*s,color:'#000'}}>{label}</Text>
   {selected&&<Image source={approvedIcon('B63')} style={{width:15*s,height:15*s}}/>}
 </Pressable>;
 return <><View ref={button} collapsable={false}>
   <Pressable accessibilityRole="button" accessibilityLabel="Filter / Sort" onPress={open} style={{width:54*s,height:46*s,alignItems:'center',justifyContent:'center'}}>
    <Image source={approvedIcon('B35')} style={{width:22*s,height:22*s}}/>
   </Pressable></View>
   {top!==null&&<Modal transparent visible animationType="none" onRequestClose={close}>
    <View style={{flex:1}}>
     <Pressable accessibilityLabel="Close menu" onPress={close} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
     <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0,position:'absolute',right:15*s,top:Math.min(top,height*.38),maxHeight:height-Math.min(top,height*.38)-10,width:Math.max(width*.235,180*s),backgroundColor:'#fff',borderWidth:1,borderRadius:3}}>
      {heading('Sort by')}
      {(['name','size','modified'] as const).map((sort,i)=>row(['Name','Size','Time'][i],value.sort===sort,()=>change({...value,sort})))}
      {heading('Order')}
      {[false,true].map(descending=>row(descending?'Descending':'Ascending',value.descending===descending,()=>change({...value,sort:value.sort==='default'?'name':value.sort,descending})))}
      {heading('View')}
      <View style={{alignItems:'center'}}><PrettyResultViewControls mode={mode} scale={s} onChange={v=>{onView(v);close();}}/></View>
      {row('Filters',value.filter!=='none',onFilters)}
     </ScrollView>
    </View>
   </Modal>}
 </>;
}
