import React,{useEffect,useState} from 'react';
import {Image,PixelRatio,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {filename,fileDate,useRecognition} from './prettyResultInfo';
import {SCREEN_FONT} from './PrettyScreen';
import type {Index} from './supersearch/engine';
import type {RecentItem} from './recentPageActivity';
import {Preview,renderPagePreview} from './prettyPagePreview';
import {approvedIcon} from './approvedIcons';
export function Tile({row,onOpen,width,previewWidth,scale,visit,index}:{row:RecentItem;index?:Index|null;onOpen:()=>void;width:number;previewWidth:number;scale:number;visit:number}){
  const ocr=useRecognition(row.path,row.mtime,index);
  const targetWidth=Math.min(768,PixelRatio.getPixelSizeForLayoutSize(Math.max(32,previewWidth-2)));
  const [preview,setPreview]=useState<Preview|null>(null);
  const [message,setMessage]=useState('Loading…');
  useEffect(()=>{let live=true;setMessage('Loading…');setPreview(null);
    if(!/\.note$/i.test(row.path)){setMessage('');return()=>{live=false;};}
    renderPagePreview({...row,targetWidth},()=>live).then(p=>{if(live){setPreview(p);setMessage(p?'':'Preview unavailable');}}).catch(e=>{if(live)setMessage(e instanceof Error?e.message:'Preview unavailable');});
    return()=>{live=false;};
  },[row.path,row.page,row.mtime,visit,targetWidth]);
  const meta={fontFamily:SCREEN_FONT,fontSize:11*scale,color:'#111',textAlign:'left' as const};
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Open '+filename(row.path)+(row.exact?' page '+row.page:'')} onPress={onOpen} style={{width,alignItems:'center',justifyContent:'center',height:'50%'}}>
    <View style={{width:previewWidth,aspectRatio:3/4,borderWidth:.8,borderColor:'#777',backgroundColor:'#fff',justifyContent:'center',alignItems:'center'}}>
      {preview?.template&&<Image fadeDuration={0} resizeMethod="none" source={{uri:preview.template}} resizeMode="contain" style={{position:'absolute',width:'100%',height:'100%'}}/>}
      {preview?<Image resizeMethod="resize" source={{uri:preview.ink}} resizeMode="contain" fadeDuration={0} onError={()=>{setPreview(null);setMessage('Image display failed');}} style={{position:'absolute',width:'100%',height:'100%'}}/> :/\.note$/i.test(row.path)?<Text style={meta}>{message}</Text>:<Image source={approvedIcon(row.openPage<0?'B02':/\.(png|jpe?g|gif|bmp|webp)$/i.test(row.path)?'B72':'B70')} resizeMode="contain" style={{width:34*scale,height:34*scale}}/>}
      {ocr&&<View style={{position:'absolute',right:0,top:0,padding:4*scale,backgroundColor:'#fff',borderLeftWidth:1,borderBottomWidth:1,borderBottomLeftRadius:7*scale}}>
        <Image source={approvedIcon('B14')} style={{width:19*scale,height:19*scale}}/>
      </View>}
    </View>
    <View style={{width:previewWidth}}>
      <Text numberOfLines={1} ellipsizeMode="middle" style={{...meta,fontSize:13*scale,fontWeight:'600',marginTop:12*scale}}>{filename(row.path)}</Text>
      <Text numberOfLines={1} style={{...meta,marginTop:9*scale}}>{row.exact?'Page '+row.page:row.reason||fileDate(row.at)}</Text>
      {row.exact&&!!row.reason&&<Text numberOfLines={1} style={meta}>{row.reason}</Text>}
    </View>
  </TouchableOpacity>;
}

/** Four equal columns, two rows. Measure available space after headers and pagination. */
export function PageGallery({rows,onOpen,scale,visit=0,index}:{rows:RecentItem[];onOpen:(row:RecentItem)=>void;scale:number;visit?:number;index?:Index|null}){
 const {width,height}=useWindowDimensions();
 const [box,setBox]=useState({width,height:Math.max(200,height-250*scale)});
 const cellWidth=Math.floor((box.width-18*scale)/4);
 const caption=rows.some(row=>row.exact&&row.reason)?84:66;
 const previewWidth=Math.max(32,Math.min(cellWidth-20*scale,(box.height/2-caption*scale)*.75));
 return <View onLayout={e=>{const {width:w,height:h}=e.nativeEvent.layout;
   if(w>0&&h>0)setBox(prev=>prev.width===w&&prev.height===h?prev:{width:w,height:h});}}
   style={{flex:1,minHeight:0,paddingHorizontal:8*scale,flexDirection:'row',flexWrap:'wrap',alignContent:'flex-start'}}>
 {rows.map(row=><Tile key={row.path+':'+row.page+':'+row.openPage+':'+row.mtime} row={row} index={index} width={cellWidth} previewWidth={previewWidth} scale={scale} visit={visit} onOpen={()=>onOpen(row)}/>)}
 </View>;
}
