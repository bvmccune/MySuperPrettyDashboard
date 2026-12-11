import React,{useEffect,useState} from 'react';
import {Image,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {DESIGN} from './prettyDesign';
import {SCREEN_FONT} from './PrettyScreen';
import {stem} from './supersearch/engine';
import type {RecentItem} from './recentPageActivity';
import {Preview,renderPagePreview} from './prettyPagePreview';
import {approvedIcon} from './approvedIcons';
export function Tile({row,onOpen,width,previewWidth,scale,visit}:{row:RecentItem;onOpen:()=>void;width:number;previewWidth:number;scale:number;visit:number}){
  const [preview,setPreview]=useState<Preview|null>(null);
  const [message,setMessage]=useState('Loading…');
  useEffect(()=>{let live=true;setMessage('Loading…');setPreview(null);
    if(!/\.note$/i.test(row.path)){setMessage('');return()=>{live=false;};}
    renderPagePreview(row,()=>live).then(p=>{if(live){setPreview(p);setMessage(p?'':'Preview unavailable');}}).catch(e=>{if(live)setMessage(e instanceof Error?e.message:'Preview unavailable');});
    return()=>{live=false;};
  },[row.path,row.page,row.mtime,visit]);
  const meta={fontFamily:SCREEN_FONT,fontSize:DESIGN.secondary*scale,color:'#000',textAlign:'center' as const};
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Open '+stem(row.path)+(row.exact?' page '+row.page:'')} onPress={onOpen} style={{width,alignItems:'center',marginBottom:10*scale}}>
    <View style={{width:previewWidth,aspectRatio:3/4,borderWidth:.8,borderColor:'#777',backgroundColor:'#fff',justifyContent:'center',alignItems:'center'}}>
      {preview?.template&&<Image source={{uri:preview.template}} resizeMode="contain" style={{position:'absolute',width:'100%',height:'100%'}}/>}
      {preview?<Image source={{uri:preview.ink}} resizeMode="contain" fadeDuration={0} onError={()=>{setPreview(null);setMessage('Image display failed');}} style={{position:'absolute',width:'100%',height:'100%'}}/> :/\.note$/i.test(row.path)?<Text style={meta}>{message}</Text>:<Image source={approvedIcon(row.openPage<0?'B02':/\.(png|jpe?g|gif|bmp|webp)$/i.test(row.path)?'B72':'B70')} resizeMode="contain" style={{width:34*scale,height:34*scale}}/>}
    </View>
    {row.exact&&<Text style={{...meta,fontSize:16*scale,marginTop:6*scale}}>Page {row.page}</Text>}
    <Text numberOfLines={1} style={{...meta,marginTop:row.exact?0:6*scale,maxWidth:width-8*scale}}>{stem(row.path)}</Text>
    {row.reason&&<Text numberOfLines={2} style={{...meta,fontSize:14*scale,maxWidth:width-8*scale}}>{row.reason}</Text>}
  </TouchableOpacity>;
}

/** Both Search and Recent use the same three-column, three-row gallery. */
export function PageGallery({rows,onOpen,scale,visit=0}:{rows:RecentItem[];onOpen:(row:RecentItem)=>void;scale:number;visit?:number}){
 const {width,height}=useWindowDimensions();
 const gutter=15*scale,cellWidth=(width-2*gutter)/3;
 const [gridHeight,setGridHeight]=useState(Math.max(200,height-250*scale));
 const exact=rows.some(row=>row.exact);
 const previewWidth=Math.max(36,Math.min(cellWidth*.64,(gridHeight/3-((exact?48:30)+(rows.some(row=>row.reason)?34:0))*scale)*.75));
 return <View onLayout={e=>setGridHeight(e.nativeEvent.layout.height)} style={{flex:1,paddingHorizontal:gutter,paddingTop:8*scale}}>
 <ScrollView contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',alignContent:'flex-start'}}>
 {rows.map(row=><Tile key={row.path+':'+row.page+':'+row.openPage+':'+row.mtime} row={row} width={cellWidth} previewWidth={previewWidth} scale={scale} visit={visit} onOpen={()=>onOpen(row)}/>)}
 </ScrollView></View>;
}
