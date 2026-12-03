/** Shared Supernote-style secondary screen chrome. */
import React from 'react';
import {Image,Text,TouchableOpacity,View} from 'react-native';
export const SCREEN_FONT='GoogleSansFlex';
export const SCREEN_BODY=21;
type HeaderAction={label:string;onPress:()=>void;disabled?:boolean;accessibilityLabel?:string};
export function PrettyScreenHeader({title,left,right}:{title:string;left?:HeaderAction;right?:HeaderAction}):React.JSX.Element{
  const action=(a:HeaderAction|undefined,side:'left'|'right')=>
    <View style={{width:'24%',justifyContent:'center',alignItems:side==='left'?'flex-start':'flex-end'}}>
      {a&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={a.accessibilityLabel??a.label}
        accessibilityState={{disabled:!!a.disabled}} disabled={a.disabled} onPress={a.onPress}
        style={{paddingHorizontal:18,paddingVertical:15,opacity:a.disabled ? 0.5 : 1}}>
        <Text style={{fontFamily:SCREEN_FONT,fontSize:19,fontWeight:'500',color:'#fff'}}>{a.label}</Text>
      </TouchableOpacity>}
    </View>;
  return <View style={{backgroundColor:'#000',minHeight:56,flexDirection:'row',alignItems:'center',width:'100%'}}>
    {action(left,'left')}
    <Text numberOfLines={2} style={{flex:1,textAlign:'center',fontFamily:SCREEN_FONT,fontSize:22,
      fontWeight:'600',color:'#fff',paddingVertical:10}}>{title}</Text>
    {action(right,'right')}
  </View>;
}

/** Reuse the original agenda arrow asset, dimensions and hit area. */
export function PrettyNavArrow({label,onPress,scale=1,forward=false,disabled=false,edge=false}:{label:string;onPress:()=>void;scale?:number;forward?:boolean;disabled?:boolean;edge?:boolean}){
  const size=22*scale;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={{top:10,bottom:10,left:10,right:10}} style={{height:size+12,width:size+13,alignItems:'center',justifyContent:'center',opacity:disabled?0.3:1,flexDirection:'row'}}>
    {edge&&!forward&&<View style={{width:1.5*scale,height:14*scale,backgroundColor:'#111'}}/>}
    <Image source={require('../assets/pretty/back.png')} resizeMode="contain" style={{width:size,height:size,transform:forward?[{scaleX:-1}]:undefined}}/>
    {edge&&forward&&<View style={{width:1.5*scale,height:14*scale,backgroundColor:'#111'}}/>}
  </TouchableOpacity>;
}
export function PrettyDateNav({title,previous,next,previousLabel,nextLabel,scale=1,today}:{title:string;previous:()=>void;next:()=>void;previousLabel:string;nextLabel:string;scale?:number;today?:()=>void}){
  return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10*scale}}>
    <PrettyNavArrow label={previousLabel} scale={scale} onPress={previous}/>
    <Text style={{fontFamily:SCREEN_FONT,fontSize:19*scale,fontWeight:'600',color:'#000',includeFontPadding:false}}>{title}</Text>
    {today&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Today" onPress={today}><Text style={{fontFamily:SCREEN_FONT,fontSize:16*scale,fontWeight:'600',color:'#000'}}>Today</Text></TouchableOpacity>}
    <PrettyNavArrow label={nextLabel} scale={scale} forward onPress={next}/>
  </View>;
}
