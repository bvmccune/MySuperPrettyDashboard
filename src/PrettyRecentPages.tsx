/** Date-aware Recent notes. Read-only notebook navigation; share SuperSearch index. */
import React,{useEffect,useMemo,useState} from 'react';
import {Image,NativeModules,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {PluginFileAPI,PluginManager} from 'sn-plugin-lib';
import {PrettyScreenHeader,SCREEN_FONT} from './PrettyScreen';
import {addDays,longDay} from './supersearch/dates';
import {loadIndex,loadSettings,updateIndex,unwrap,stem,Index} from './supersearch/engine';
import {ActivityPage,pagesOnDay} from './recentPageActivity';
const N=NativeModules.SuperSearchNative;
type ViewMode='list'|'grid';
type Preview={ink:string;template?:string};
const FONT=SCREEN_FONT;
const label={fontFamily:FONT,color:'#000',fontSize:18} as const;
const small={fontFamily:FONT,color:'#555',fontSize:15} as const;
const modePath=async()=>`${await N.dataDir()}/recent-view.json`;
let previewQueue:Promise<unknown>=Promise.resolve();
async function renderPreview(row:ActivityPage,alive:()=>boolean):Promise<Preview|null>{
  const work=previewQueue.catch(()=>{}).then(async()=>{
    if(!alive())return null;
    try{
      const page=row.page-1;
      const p=await N.thumbnailPaths(row.path,page);
      const api=PluginFileAPI as any;
      if(!p.hasInk){
        const result=unwrap<boolean>(await api.generateNotePng({notePath:row.path,page,times:1,pngPath:p.ink,type:0}));
        if(result!==true)return null;
      }
      if(!alive())return null;
      let template=p.hasTemplate;
      if(!template){
        try{template=unwrap<boolean>(await api.generateNoteTemplatePng(row.path,page,p.template))===true;}catch{}
      }
      return {ink:'file://'+p.ink,...(template?{template:'file://'+p.template}:{})};
    }catch{return null;}
  });
  previewQueue=work;
  return work;
}
function Tile({row,onOpen,width}:{row:ActivityPage;onOpen:()=>void;width:number}){
  const [preview,setPreview]=useState<Preview|null>(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let live=true;setLoading(true);setPreview(null);renderPreview(row,()=>live).then(p=>{if(live){setPreview(p);setLoading(false);}});return()=>{live=false;};},[row.path,row.page,row.mtime]);
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Open '+stem(row.path)+' page '+row.page} onPress={onOpen} style={{width,marginBottom:12,alignItems:'center'}}>
    <View style={{width:'100%',aspectRatio:3/4,borderWidth:1,borderColor:'#777',backgroundColor:'#fff',justifyContent:'center',alignItems:'center'}}>
      {preview?.template&&<Image source={{uri:preview.template}} resizeMode="contain" style={{position:'absolute',width:'100%',height:'100%'}}/>}
      {preview?<Image source={{uri:preview.ink}} resizeMode="contain" onError={()=>setPreview(null)} style={{position:'absolute',width:'100%',height:'100%'}}/>:<Text style={small}>{loading?'Loading…':'Preview unavailable'}</Text>}
      {row.starred&&<Text style={{...label,position:'absolute',right:5,top:3}}>☆</Text>}
    </View>
    <Text style={label}>{row.page}</Text><Text numberOfLines={1} style={{...small,maxWidth:width}}>{stem(row.path)}</Text>
    <Text style={{...small,fontSize:12}}>{row.reason}</Text>
  </TouchableOpacity>;
}
export function PrettyRecentPages({day,onDay,onClose,onOpen,opened}:{day:string;onDay:(day:string)=>void;onClose:()=>void;onOpen:(path:string,page:number)=>void;opened:string[]}){
  const {width,height}=useWindowDimensions();
  const [index,setIndex]=useState<Index|null>(null);
  const [mode,setMode]=useState<ViewMode>('list');
  const [page,setPage]=useState(0);
  const [progress,setProgress]=useState('Reading notebook pages…');
  const [error,setError]=useState('');
  const [visit,setVisit]=useState(0);
  useEffect(()=>{let live=true;(async()=>{
    try{const value=await N.readText(await modePath());if(live&&(value==='grid'||value==='list'))setMode(value);}catch{}
  })();return()=>{live=false;};},[]);
  useEffect(()=>{let live=true;setError('');setProgress('Reading notebook pages…');(async()=>{
    try{
      const perm='plugin.permission.FILE:READ';
      if((await PluginManager.hasPermission(perm))!==1){
        const grant=await PluginManager.requestPermission(perm,'SmartyNote reads saved notebook pages for Recent notes.');
        if(grant!==1&&grant!==2)throw new Error('Permission denied');
      }
      if(!live)return;
      const old=await loadIndex();if(!live)return;setIndex(old);
      const settings=await loadSettings();
      // A recent-notes visit must not start PDF handwriting recognition.
      const result=await updateIndex(old,{...settings,pdfInk:false},{isCancelled:()=>!live,onReady:i=>{if(live)setIndex(i);},onProgress:(what,done,total)=>{if(live)setProgress(total?what+' '+done+'/'+total:'');}});
      if(live){setIndex(result);setProgress('');}
    }catch{if(live){setError('Could not read notebook activity. Check file access and try again.');setProgress('');}}
  })();return()=>{live=false;};},[visit]);
  const rows=useMemo(()=>pagesOnDay(index,day),[index,day]);
  const columns=3,tileWidth=(width-64)/columns;
  const perPage=height>tileWidth*8/3+200?6:3;
  const total=Math.max(1,Math.ceil(rows.length/perPage));
  const shown=Math.min(page,total-1);
  const visible=rows.slice(shown*perPage,(shown+1)*perPage);
  const switchMode=(next:ViewMode)=>{setMode(next);setPage(0);modePath().then(path=>N.writeText(path,next)).catch(()=>setError('Could not save view preference.'));};
  const chooseDay=(delta:number)=>{onDay(addDays(day,delta));setPage(0);};
  const button=(text:string,action:()=>void,active=false,disabled=false,accessibilityLabel=text)=><TouchableOpacity accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{disabled,selected:active}} disabled={disabled} onPress={action} style={{minWidth:48,minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:10,borderWidth:1,borderColor:'#000',backgroundColor:active?'#000':'#fff',opacity:disabled?.35:1}}><Text style={{...label,color:active?'#fff':'#000'}}>{text}</Text></TouchableOpacity>;
  return <View style={{flex:1,backgroundColor:'#fff'}}>
    <PrettyScreenHeader title="Recent notes" left={{label:'Close',onPress:onClose}} right={{label:'Refresh',onPress:()=>setVisit(v=>v+1)}}/>
    <View style={{paddingHorizontal:18,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
      {button('‹',()=>chooseDay(-1),false,false,'Previous day')}
      <View style={{flex:1,alignItems:'center'}}><Text style={{...label,fontSize:21,fontWeight:'600'}}>{longDay(day)}</Text><Text style={small}>{rows.length} pages · {new Set(rows.map(r=>r.path)).size} notebooks</Text></View>
      {button('›',()=>chooseDay(1),false,false,'Next day')}
    </View>
    <View style={{paddingHorizontal:18,flexDirection:'row',justifyContent:'flex-end',gap:4}}>{button('☰',()=>switchMode('list'),mode==='list',false,'List view')}{button('▦',()=>switchMode('grid'),mode==='grid',false,'Page view')}</View>
    {!!progress&&<Text style={{...small,paddingHorizontal:18}}>{progress}</Text>}{!!error&&<Text style={{...small,paddingHorizontal:18}}>{error}</Text>}
    <ScrollView style={{flex:1}} contentContainerStyle={{padding:18}}>
      {!rows.length&&!progress&&<Text style={small}>No saved page activity for this date.</Text>}
      {mode==='grid'?<View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'}}>{visible.map(row=><Tile key={row.path+':'+row.page+':'+row.mtime} row={row} width={tileWidth} onOpen={()=>onOpen(row.path,row.page)}/>)}</View>:rows.map(row=><TouchableOpacity key={row.path+':'+row.page} accessibilityRole="button" accessibilityLabel={'Open '+stem(row.path)+' page '+row.page} onPress={()=>onOpen(row.path,row.page)} style={{borderBottomWidth:1,borderColor:'#aaa',paddingVertical:12,flexDirection:'row',alignItems:'center'}}><View style={{flex:1}}><Text style={label}>{stem(row.path)}{row.starred?' ☆':''}</Text><Text style={small}>Page {row.page} · {row.reason}</Text></View><Text style={small}>{new Date(row.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</Text></TouchableOpacity>)}
      {mode==='list'&&opened.length>0&&<View style={{marginTop:20}}><Text style={{...label,fontWeight:'600'}}>Recently opened · all dates</Text>{opened.map(path=><TouchableOpacity key={path} onPress={()=>onOpen(path,0)} style={{paddingVertical:12,borderBottomWidth:1,borderColor:'#aaa'}}><Text style={label}>{stem(path)}</Text></TouchableOpacity>)}</View>}
      <Text style={{...small,marginTop:12}}>Activity uses saved page-added and recognition timestamps. Standard notes may show added dates only.</Text>
    </ScrollView>
    {mode==='grid'&&<View style={{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:18,padding:10}}>{button('‹',()=>setPage(shown-1),false,shown===0,'Previous page group')}<Text style={label}>{shown+1} / {total}</Text>{button('›',()=>setPage(shown+1),false,shown>=total-1,'Next page group')}</View>}
  </View>;
}
