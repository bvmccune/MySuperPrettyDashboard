import React from 'react';
import {Image,Text,TouchableOpacity,View} from 'react-native';
import {ApprovedIcon,approvedIcon} from './approvedIcons';
import {DottedRule} from './PrettyDivider';
import {SCREEN_BODY,SCREEN_FONT} from './PrettyScreen';

/** Search and Recent share native-font row sizing and exact-page labeling. */
export function PrettyResultRow({name,icon,art,page,detail,trailing,onPress,scale=1}:{
 name:string;icon?:ApprovedIcon;art?:React.ReactNode;page?:number;
 detail?:React.ReactNode;trailing?:string;onPress:()=>void;scale?:number;
}){
 return <View style={{position:'relative'}}>
  <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Open '+name+(page?' page '+page:'')} onPress={onPress}
   style={{minHeight:Math.max(44,46*scale),paddingVertical:3*scale,paddingHorizontal:4*scale,flexDirection:'row',alignItems:'center',gap:12*scale}}>
   <View style={{width:30*scale,alignItems:'center'}}>{art??(icon?<Image source={approvedIcon(icon)} resizeMode="contain" style={{width:26*scale,height:26*scale}}/>:null)}</View>
   <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:SCREEN_FONT,fontSize:SCREEN_BODY*scale,includeFontPadding:false,color:'#000'}}>{name}</Text>{detail}</View>
   {(page||trailing)?<View style={{alignItems:'flex-end',maxWidth:'30%'}}>
    {!!page&&<Text style={{fontFamily:SCREEN_FONT,fontSize:17*scale,color:'#000'}}>Page {page}</Text>}
    {!!trailing&&<Text style={{fontFamily:SCREEN_FONT,fontSize:17*scale,color:'#555'}}>{trailing}</Text>}
   </View>:null}
  </TouchableOpacity><DottedRule scale={scale}/>
 </View>;
}
