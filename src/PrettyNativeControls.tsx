import React,{useState} from 'react';
import {Image,Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {approvedIcon,ApprovedIcon} from './approvedIcons';
import {PrettyWindow} from './PrettyWindow';

export const NATIVE_TEXT={fontSize:21,color:'#000'} as const;
export const NATIVE_SMALL={fontSize:17,color:'#555',lineHeight:25} as const;
export function NativeRule(){return <View style={{height:1,backgroundColor:'#000'}}/>;}

export function NativeButton({label,onPress,disabled=false,filled=false,icon,testID}:{label:string;onPress:()=>void;disabled?:boolean;filled?:boolean;icon?:ApprovedIcon;testID?:string}){
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={{minHeight:48,borderWidth:1,borderColor:'#000',paddingVertical:10,paddingHorizontal:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,backgroundColor:filled?'#000':'#fff',opacity:disabled?.4:1}}>
  {icon&&<Image source={approvedIcon(icon)} resizeMode="contain" style={{width:25,height:25,tintColor:filled?'#fff':undefined}}/>}
  <Text style={{...NATIVE_TEXT,fontSize:19,color:filled?'#fff':'#000'}}>{label}</Text>
 </Pressable>;
}

export function NativeIconButton({icon,label,onPress,disabled=false,inverted=false}:{icon:ApprovedIcon;label:string;onPress:()=>void;disabled?:boolean;inverted?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={{width:48,height:48,alignItems:'center',justifyContent:'center',opacity:disabled?.4:1}}>
  <Image source={approvedIcon(icon)} resizeMode="contain" style={{width:28,height:28,tintColor:inverted?'#fff':undefined}}/>
 </Pressable>;
}

/** Contextual help follows the supplied native question-mark reference. It is
 * a text/control rendering, not a new approved SVG or icon-registry entry. */
export function NativeHelp({title,children}:{title:string;children:React.ReactNode}){
 const [open,setOpen]=useState(false);
 const {width,height}=useWindowDimensions();
 // Allow for the two-line header, body padding and conservative text wrapping.
 const charsPerLine=Math.max(16,Math.floor((width*.68-48)/12));
 const lines=typeof children==='string'?children.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length/charsPerLine)),0):8;
 const helpHeight=Math.min(.50,Math.max(.17,(84+48+lines*31)/height));
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={'Help: '+title} onPress={()=>setOpen(true)} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}>
   <View style={{width:27,height:27,borderWidth:1.5,borderColor:'#000',borderRadius:14,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:21,lineHeight:25,color:'#000'}}>?</Text></View>
  </Pressable>
  {open&&<PrettyWindow title={title} onClose={()=>setOpen(false)} widthFraction={.68} heightFraction={helpHeight} minHeightFraction={.17} testID="settings-help-window">
   <ScrollView contentContainerStyle={{padding:24}}><Text style={{...NATIVE_TEXT,lineHeight:31}}>{children}</Text></ScrollView>
  </PrettyWindow>}
 </>;
}

export function NativeToggle({label,value,onChange,disabled=false,help,description}:{label:string;value:boolean;onChange:(value:boolean)=>void;disabled?:boolean;help?:string;description?:string}){
 return <View>
  <View style={{minHeight:86,flexDirection:'row',alignItems:'center',gap:8,paddingVertical:12}}>
   <View style={{flex:1,minWidth:0}}><View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap'}}><Text style={{...NATIVE_TEXT,flexShrink:1}}>{label}</Text>{help&&<NativeHelp title={label}>{help}</NativeHelp>}</View>
    {description&&<Text style={NATIVE_SMALL}>{description}</Text>}
   </View>
   <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{checked:value,disabled}}
    disabled={disabled} onPress={()=>onChange(!value)}
    style={{alignItems:'center',justifyContent:'center',minWidth:96,minHeight:62,opacity:disabled?.45:1}}>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{alignItems:'center'}}>
      <View testID="toggle-track" style={{width:48,height:24,borderRadius:12,borderWidth:1.5,borderColor:'#000',padding:2,
        flexDirection:'row',alignItems:'center',justifyContent:value?'flex-end':'flex-start',backgroundColor:value?'#fff':'#000'}}>
        <View testID="toggle-thumb" style={{width:17,height:17,borderRadius:9,backgroundColor:value?'#000':'#fff'}}/>
      </View>
      <Text accessible={false} style={{fontSize:13,color:'#000',marginTop:3,includeFontPadding:false}}>{value?'ON':'OFF'}</Text>
    </View>
   </Pressable>
  </View><NativeRule/>
 </View>;
}

export function NativeChoice({label,icon,selected,onPress,disabled=false}:{label:string;icon?:ApprovedIcon;selected:boolean;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={onPress}
  style={{minHeight:62,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:13,borderBottomWidth:1,borderColor:'#aaa',opacity:disabled?.4:1}}>
  {icon&&<Image source={approvedIcon(icon)} resizeMode="contain" style={{width:28,height:28}}/>}
  <Text style={{...NATIVE_TEXT,flex:1}}>{label}</Text>
  {selected?<Image source={approvedIcon('B63')} resizeMode="contain" style={{width:27,height:27}}/>:<View style={{width:27,height:27}}/>}
 </Pressable>;
}

export type NativePromptAction={label:string;onPress:()=>void;disabled?:boolean};
export function NativePrompt({message,onClose,actions,title='Prompt',testID='native-prompt'}:{message:string;onClose:()=>void;actions:NativePromptAction[];title?:string;testID?:string}){
 const {width}=useWindowDimensions();
 return <Modal visible transparent animationType="none" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:'rgba(0,0,0,.12)',alignItems:'center',justifyContent:'center',padding:20}}>
   <View accessibilityViewIsModal onAccessibilityEscape={onClose} testID={testID} style={{width:Math.min(width*.62,width-40),backgroundColor:'#fff',borderWidth:1,borderColor:'#000',padding:18}}>
    <Text style={{...NATIVE_TEXT,fontSize:23,marginBottom:14}}>{title}</Text>
    <View style={{flexDirection:'row',gap:16,alignItems:'flex-start'}}><Image source={approvedIcon('B81')} resizeMode="contain" style={{width:30,height:30}}/><Text style={{...NATIVE_TEXT,flex:1,lineHeight:31}}>{message}</Text></View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,justifyContent:'flex-end',marginTop:18}}>{actions.map((action,index)=><NativeButton key={action.label} {...action} filled={index===actions.length-1}/>)}</View>
   </View>
  </View>
 </Modal>;
}
