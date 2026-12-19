/** Shared Supernote-style secondary screen chrome. */
import React,{useState} from 'react';
import {Image,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {ApprovedIcon,approvedIcon} from './approvedIcons';
// Secondary UI inherits the device/platform typeface. Exact native app role
// metrics remain a physical reference check; never force the dashboard font.
export const SCREEN_FONT: string | undefined=undefined;
export const SCREEN_BODY=21;
export type HeaderAction={label:string;icon?:ApprovedIcon;onPress:()=>void;disabled?:boolean;accessibilityLabel?:string};
export function PrettyScreenHeader({title,left,right,light=false}:{light?:boolean;title:string;left?:HeaderAction;right?:HeaderAction}):React.JSX.Element{
  const action=(a:HeaderAction|undefined,side:'left'|'right')=>
    <View style={{width:'24%',justifyContent:'center',alignItems:side==='left'?'flex-start':'flex-end'}}>
      {a&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={a.accessibilityLabel??a.label}
        accessibilityState={{disabled:!!a.disabled}} disabled={a.disabled} onPress={a.onPress}
        style={{paddingHorizontal:18,paddingVertical:15,opacity:a.disabled ? 0.5 : 1}}>
        {a.icon?<Image source={approvedIcon(a.icon)} resizeMode="contain" style={{width:27,height:27,tintColor:light?'#000':'#fff'}}/>:
         <Text style={{fontFamily:SCREEN_FONT,fontSize:19,fontWeight:'500',color:light?'#000':'#fff'}}>{a.label}</Text>}
      </TouchableOpacity>}
    </View>;
  return <View style={{backgroundColor:light?'#fff':'#000',borderBottomWidth:light?1:0,borderColor:'#777',minHeight:56,flexDirection:'row',alignItems:'center',width:'100%'}}>
    {action(left,'left')}
    <Text numberOfLines={2} style={{flex:1,textAlign:'center',fontFamily:SCREEN_FONT,fontSize:22,
      fontWeight:light?'400':'600',color:light?'#000':'#fff',paddingVertical:10}}>{title}</Text>
    {action(right,'right')}
  </View>;
}

/** Reuse the original agenda arrow asset, dimensions and hit area. */
export function PrettyNavArrow({label,onPress,scale=1,forward=false,disabled=false,edge=false}:{label:string;onPress:()=>void;scale?:number;forward?:boolean;disabled?:boolean;edge?:boolean}){
  const size=22*scale;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={{top:10,bottom:10,left:10,right:10}} style={{height:size+12,width:size+13,alignItems:'center',justifyContent:'center',opacity:disabled?0.3:1,flexDirection:'row'}}>
    <Image source={approvedIcon(edge?(forward?'B55':'B54'):(forward?'B22':'B21'))} resizeMode="contain" style={{width:size,height:size}}/>
  </TouchableOpacity>;
}
export function PrettyDateNav({title,previous,next,previousLabel,nextLabel,scale=1,today,onChooseDate}:{title:string;previous:()=>void;next:()=>void;previousLabel:string;nextLabel:string;scale?:number;today?:()=>void;onChooseDate?:()=>void}){
  return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10*scale}}>
    <PrettyNavArrow label={previousLabel} scale={scale} onPress={previous}/>
    {onChooseDate?<TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose date" onPress={onChooseDate} style={{flexDirection:'row',alignItems:'center',gap:8*scale,minHeight:44*scale}}><Image source={approvedIcon('B13')} style={{width:22*scale,height:22*scale}}/><Text style={{fontFamily:SCREEN_FONT,fontSize:19*scale,fontWeight:'600',color:'#000',includeFontPadding:false}}>{title}</Text></TouchableOpacity>:<Text style={{fontFamily:SCREEN_FONT,fontSize:19*scale,fontWeight:'600',color:'#000',includeFontPadding:false}}>{title}</Text>}
    {today&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Today" onPress={today}><Text style={{fontFamily:SCREEN_FONT,fontSize:16*scale,fontWeight:'600',color:'#000'}}>Today</Text></TouchableOpacity>}
    <PrettyNavArrow label={nextLabel} scale={scale} forward onPress={next}/>
  </View>;
}

/** Identical first/previous/jump/next/last navigation for both page galleries and search results. */
export function PrettyPagination({page,total,onChange,scale=1}:{page:number;total:number;onChange:(n:number)=>void;scale?:number}){
 const [jump,setJump]=useState(false),[value,setValue]=useState('');
 const shown=Math.max(0,Math.min(page,total-1));
 const change=(n:number)=>{setJump(false);onChange(n);};
 const submit=()=>{const n=Number(value);if(Number.isInteger(n)&&n>=1&&n<=total)change(n-1);};
 return <View style={{borderTopWidth:1,borderColor:'#111',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:14*scale,paddingVertical:10*scale}}>
 <PrettyNavArrow label="First page" scale={scale} edge disabled={shown===0} onPress={()=>change(0)}/>
 <PrettyNavArrow label="Previous page" scale={scale} disabled={shown===0} onPress={()=>change(shown-1)}/>
 {jump?<><TextInput accessibilityLabel="Page number" value={value} onChangeText={setValue} onSubmitEditing={submit} keyboardType="number-pad" style={{fontFamily:SCREEN_FONT,fontSize:19*scale,borderWidth:1,minWidth:60,color:'#000'}}/><TouchableOpacity accessibilityLabel="Go to page" onPress={submit}><Text style={{fontFamily:SCREEN_FONT,fontSize:19*scale,color:'#000'}}>Go</Text></TouchableOpacity></>:<TouchableOpacity accessibilityRole="button" accessibilityLabel="Go to results page" onPress={()=>{setValue(String(shown+1));setJump(true);}} style={{flexDirection:'row',alignItems:'center',gap:6}}><Text style={{fontFamily:SCREEN_FONT,fontSize:19*scale,color:'#000',textDecorationLine:'underline'}}>{shown+1} / {total}</Text></TouchableOpacity>}
 <PrettyNavArrow label="Next page" scale={scale} forward disabled={shown+1>=total} onPress={()=>change(shown+1)}/>
 <PrettyNavArrow label="Last page" scale={scale} edge forward disabled={shown+1>=total} onPress={()=>change(total-1)}/>
 </View>;
}

/** Same native-inspired list/preview selector on Search and Recent. */
export function PrettyResultViewControls({mode,onChange,scale=1}:{mode:'list'|'grid';onChange:(mode:'list'|'grid')=>void;scale?:number}){
 return <View style={{flexDirection:'row',gap:4*scale}}>{(['grid','list'] as const).map(m=><TouchableOpacity key={m} accessibilityRole="button" accessibilityLabel={m==='list'?'List view':'Page previews'} accessibilityState={{selected:mode===m}} onPress={()=>onChange(m)} style={{minHeight:44*scale,minWidth:44*scale,alignItems:'center',justifyContent:'center',borderWidth:mode===m?1:0,borderColor:'#111',backgroundColor:'#fff'}}><Image source={approvedIcon(m==='list'?'B36':'B38')} resizeMode="contain" style={{width:24*scale,height:24*scale,tintColor:'#000'}}/></TouchableOpacity>)}</View>;
}
