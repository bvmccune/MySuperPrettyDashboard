import React from 'react';
import {Image,Text,TouchableOpacity,View} from 'react-native';
import {ApprovedIcon,approvedIcon} from './approvedIcons';
import {DottedRule} from './PrettyDivider';
import {SCREEN_FONT} from './PrettyScreen';
import {useRecognition,fileDate,filename} from './prettyResultInfo';
import type {Index} from './supersearch/engine';

/** Native file list: notebook type, filename and saved date, right-aligned page/count. */
export function PrettyResultRow({name,path,mtime=0,index,icon,art,page,detail,trailing,onPress,scale=1}:{
 name:string;path?:string;mtime?:number;index?:Index|null;icon?:ApprovedIcon;art?:React.ReactNode;page?:number;
 detail?:React.ReactNode;trailing?:string;onPress:()=>void;scale?:number;
}){
 const ocr=useRecognition(path??'',mtime,index);
 const badge=path&&/\.note$/i.test(path)?ocr?'B14':'B15':icon;
 const secondary={fontFamily:SCREEN_FONT,fontSize:11*scale,color:'#222',includeFontPadding:false} as const;
 const date=fileDate(mtime);
 return <View style={{position:'relative',flexGrow:1,maxHeight:76*scale}}>
  <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Open '+name+(page?' page '+page:'')+(trailing?' '+trailing:'')} onPress={onPress}
   style={{flexGrow:1,minHeight:49*scale,paddingVertical:4*scale,paddingHorizontal:5*scale,flexDirection:'row',alignItems:'center',gap:13*scale}}>
   <View style={{width:24*scale,alignItems:'center'}}>{art??(badge?<Image source={approvedIcon(badge)} resizeMode="contain" style={{width:22*scale,height:22*scale}}/>:null)}</View>
   <View style={{flex:1,minWidth:0,gap:6*scale}}>
    <Text numberOfLines={1} ellipsizeMode="middle" style={{fontFamily:SCREEN_FONT,fontSize:13*scale,fontWeight:'600',includeFontPadding:false,color:'#000'}}>{path?filename(path):name}</Text>
    {!!date&&<Text numberOfLines={1} style={secondary}>{date}</Text>}{detail}
   </View>
   {(page||trailing)?<View style={{alignItems:'flex-end',maxWidth:'32%'}}>
    {!!page&&<Text style={secondary}>Page {page}</Text>}
    {!!trailing&&<Text style={secondary}>{trailing}</Text>}
   </View>:null}
  </TouchableOpacity><DottedRule scale={scale}/>
 </View>;
}
