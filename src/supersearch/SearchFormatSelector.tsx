import React,{useRef,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {approvedIcon} from '../approvedIcons';
import {SCREEN_FONT} from '../PrettyScreen';

export const SEARCH_FORMATS=['','NOTE','DOC','PDF','XPS','CBZ','FB2','TXT','EPUB','WEBP','BMP','PNG','JPG','SPD'] as const;
export function SearchFormatSelector({value,onChange,unsupported,scale=1}:{value:string;onChange:(value:string)=>void;unsupported:(value:string)=>boolean;scale?:number}){
 const {width,height}=useWindowDimensions(),target=useRef<View>(null);
 const [anchor,setAnchor]=useState<{x:number;y:number}|null>(null);
 const menuWidth=Math.min(width-12,176*scale);
 const maxHeight=Math.min(height*.76,SEARCH_FORMATS.length*43*scale+2);
 const open=()=>{setAnchor({x:61*scale,y:110*scale});target.current?.measureInWindow?.((x,y,w,h)=>{if(w>0&&h>0)setAnchor(old=>old?{x:Math.max(0,Math.min(x,width-menuWidth)),y:Math.max(0,Math.min(y+h,height-maxHeight-8))}:null);});};
 const close=()=>setAnchor(null);
 return <><View ref={target} collapsable={false}>
 <Pressable accessibilityRole="button" accessibilityLabel={'File format: '+(value||'All Formats')} accessibilityState={{expanded:!!anchor}} onPress={open} style={{width:122*scale,minHeight:52*scale,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5*scale,borderRightWidth:1,borderColor:'#111'}}>
  <Text style={{fontFamily:SCREEN_FONT,fontSize:13*scale,color:'#111'}}>{value||'All Formats'}</Text><Image source={approvedIcon(anchor?'B28':'B27')} style={{width:17*scale,height:17*scale}}/>
 </Pressable></View>
 {anchor&&<Modal transparent visible animationType="none" onRequestClose={close}><View style={{flex:1}}><Pressable accessibilityLabel="Dismiss format menu" onPress={close} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
 <ScrollView keyboardShouldPersistTaps="handled" style={{position:'absolute',left:anchor.x,top:anchor.y,width:menuWidth,maxHeight,backgroundColor:'#fff',borderWidth:1,borderColor:'#111'}}>
 {SEARCH_FORMATS.map(ext=><Pressable key={ext||'all'} accessibilityRole="radio" accessibilityLabel={ext||'All Formats'} disabled={unsupported(ext)} accessibilityState={{checked:value===ext,disabled:unsupported(ext)}} onPress={()=>{onChange(ext);close();}} style={{minHeight:43*scale,paddingHorizontal:12*scale,borderBottomWidth:.5,borderColor:'#ccc',flexDirection:'row',alignItems:'center',gap:8*scale}}><Image source={approvedIcon(value===ext?'B59':'B58')} style={{width:20*scale,height:20*scale,opacity:unsupported(ext) ? .35 : 1}}/><Text style={{fontFamily:SCREEN_FONT,fontSize:14*scale,color:unsupported(ext)?'#999':'#111'}}>{ext||'All Formats'}</Text></Pressable>)}
 </ScrollView></View></Modal>}
 </>;
}
