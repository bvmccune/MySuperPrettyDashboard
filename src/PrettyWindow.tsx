import React from 'react';
import {KeyboardAvoidingView,Modal,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {HeaderAction,SCREEN_FONT} from './PrettyScreen';

/** Shared floating surface. Its caller owns scrolling, drafts and save state. */
export function PrettyWindow({title,onClose,children,widthFraction=.82,heightFraction=.8,
  testID,footer,rightAction,closeLabel='Close',closeDisabled=false,minHeightFraction=.3}:{
  title:string;onClose:()=>void;children:React.ReactNode;widthFraction?:number;heightFraction?:number;
  minHeightFraction?:number;testID?:string;footer?:React.ReactNode;rightAction?:HeaderAction;closeLabel?:string;closeDisabled?:boolean;
}):React.JSX.Element{
  const {width,height}=useWindowDimensions();
  const close=()=>{if(!closeDisabled)onClose();};
  const text={fontFamily:SCREEN_FONT,fontSize:19,color:'#111'};
  const action=(label:string,onPress:()=>void,disabled:boolean,accessibilityLabel?:string)=>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={accessibilityLabel??label}
      accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
      style={{minHeight:48,justifyContent:'center',paddingHorizontal:14,opacity:disabled?0.4:1}}>
      <Text style={text}>{label}</Text>
    </TouchableOpacity>;
  return <Modal visible transparent animationType="none" onRequestClose={close}>
    <KeyboardAvoidingView behavior="height" style={{flex:1,backgroundColor:'rgba(0,0,0,0.12)',
      alignItems:'center',justifyContent:'center',padding:18}}>
      <View testID={testID} accessibilityViewIsModal onAccessibilityEscape={close}
        style={{width:Math.min(Math.max(width*.4,width*widthFraction),Math.max(1,width-36)),
          height:Math.min(Math.max(height*minHeightFraction,height*heightFraction),Math.max(1,height-36)),
          maxWidth:'100%',maxHeight:'100%',backgroundColor:'#fff',borderColor:'#111',borderWidth:1,borderRadius:5,overflow:'hidden'}}>
        <View style={{minHeight:58,flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:'#777'}}>
          <View style={{width:'24%',alignItems:'flex-start'}}>{action(closeLabel,close,closeDisabled)}</View>
          <Text numberOfLines={2} style={{...text,flex:1,textAlign:'center',fontSize:21,paddingVertical:10}}>{title}</Text>
          <View style={{width:'24%',alignItems:'flex-end'}}>{rightAction&&action(rightAction.label,rightAction.onPress,!!rightAction.disabled,rightAction.accessibilityLabel)}</View>
        </View>
        <View style={{flex:1,minHeight:0}}>{children}</View>
        {footer&&<View style={{borderTopWidth:1,borderColor:'#777',padding:14}}>{footer}</View>}
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
