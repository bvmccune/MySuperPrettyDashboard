/** Recent notes: three distinct sources and native Pages-style gallery. */
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,NativeModules,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {PrettyScreenHeader,PrettyDateNav,PrettyNavArrow} from './PrettyScreen';
import {dashboardFont,DESIGN} from './prettyDesign';
import {DottedRule,HeavyRule} from './PrettyDivider';
import {addDays,longDay,keyOf} from './supersearch/dates';
import {loadIndex,loadSettings,updateIndex,stem,Index,requireSearchBridge} from './supersearch/engine';
import {RecentItem,RecentCategory,RecentFile,RecentCreated,recentItems,newPagesOnDay} from './recentPageActivity';
import {Preview,renderPagePreview} from './prettyPagePreview';
const N=NativeModules.SuperSearchNative;
type ViewMode='list'|'grid';
type Category=RecentCategory;
const modePath=async()=>`${await N.dataDir()}/recent-view.json`;
const ICONS={opened:require('../assets/pretty/notebook.png'),notes:require('../assets/pretty/recent.png'),pages:require('../assets/pretty/page.png')};
function Tile({row,onOpen,width,previewWidth,scale,visit}:{row:RecentItem;onOpen:()=>void;width:number;previewWidth:number;scale:number;visit:number}){
  const [preview,setPreview]=useState<Preview|null>(null);
  const [message,setMessage]=useState('Loading…');
  useEffect(()=>{let live=true;setMessage('Loading…');setPreview(null);
    renderPagePreview(row,()=>live).then(p=>{if(live){setPreview(p);setMessage(p?'':'Preview unavailable');}}).catch(e=>{if(live)setMessage(e instanceof Error?e.message:'Preview unavailable');});
    return()=>{live=false;};
  },[row.path,row.page,row.mtime,visit]);
  const meta={fontFamily:dashboardFont(500),fontSize:DESIGN.secondary*scale,color:'#000',textAlign:'center' as const};
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Open '+stem(row.path)+(row.exact?' page '+row.page:'')} onPress={onOpen} style={{width,alignItems:'center',marginBottom:10*scale}}>
    <View style={{width:previewWidth,aspectRatio:3/4,borderWidth:.8,borderColor:'#777',backgroundColor:'#fff',justifyContent:'center',alignItems:'center'}}>
      {preview?.template&&<Image source={{uri:preview.template}} resizeMode="contain" style={{position:'absolute',width:'100%',height:'100%'}}/>}
      {preview?<Image source={{uri:preview.ink}} resizeMode="contain" fadeDuration={0} onError={()=>{setPreview(null);setMessage('Image display failed');}} style={{position:'absolute',width:'100%',height:'100%'}}/>:<Text style={meta}>{message}</Text>}
    </View>
    <Text style={{...meta,fontSize:16*scale,marginTop:6*scale}}>{row.exact?'Page '+row.page:/\.note$/i.test(row.path)?'First page':'Document'}</Text>
    <Text numberOfLines={1} style={{...meta,maxWidth:width-8*scale}}>{stem(row.path)}</Text>
  </TouchableOpacity>;
}
export function PrettyRecentPages({day,onDay,onClose,onOpen,opened,created,recentMode,bodySize,secondarySize,scale,onRefresh}:{day:string;onDay:(day:string)=>void;onClose:()=>void;onOpen:(path:string,page:number)=>void;opened:RecentFile[];created:RecentCreated[];recentMode:'opened'|'modified';bodySize:number;secondarySize:number;scale:number;onRefresh:()=>void}){
  const {width,height}=useWindowDimensions();
  const [index,setIndex]=useState<Index|null>(null);
  const [category,setCategory]=useState<Category>('opened');
  const [mode,setMode]=useState<ViewMode>('list');
  const [page,setPage]=useState(0);
  const [progress,setProgress]=useState('');
  const [error,setError]=useState('');
  const [preferenceError,setPreferenceError]=useState('');
  const [visit,setVisit]=useState(0);
  const userChanged=useRef(false);
  const rowText={fontFamily:dashboardFont(500),fontSize:bodySize,color:'#000',includeFontPadding:false} as const;
  const rowMeta={fontFamily:dashboardFont(500),fontSize:secondarySize,color:'#000',includeFontPadding:false} as const;
  useEffect(()=>{let live=true;(async()=>{
    try{
      const raw=await N.readText(await modePath());
      if(!live||userChanged.current)return;
      if(raw==='grid'||raw==='list'){setMode(raw);if(raw==='grid')setCategory('pages');return;}
      const p=JSON.parse(raw??'null');
      if(p&&['opened','notes','pages'].includes(p.category)&&['list','grid'].includes(p.mode)){setCategory(p.category);setMode(p.mode);}
    }catch{}
  })();return()=>{live=false;};},[]);
  useEffect(()=>{if(category!=='pages')return;let live=true;setError('');setProgress('Reading notebook pages…');(async()=>{
    try{
      requireSearchBridge();
      const perm='plugin.permission.FILE:READ';
      const permission=await PluginManager.hasPermission(perm);
      if(permission!==1&&permission!==2){
        const grant=await PluginManager.requestPermission(perm,'SmartyNote reads saved notebook pages for Recent notes.');
        if(grant!==1&&grant!==2)throw new Error('Permission denied');
      }
      if(!live)return;
      const old=await loadIndex();if(!live)return;setIndex(old);
      const settings=await loadSettings();
      // A recent-notes visit must not start PDF handwriting recognition.
      const result=await updateIndex(old,{...settings,pdfInk:false},{isCancelled:()=>!live,onReady:i=>{if(live)setIndex(i);},onProgress:(what,done,total)=>{if(live)setProgress(total?what+' '+done+'/'+total:'');}});
      if(live){setIndex(result);setProgress('');}
    }catch(e:any){if(live){setError(e?.message==='Search engine unavailable in this build.'?e.message:'Could not index notebook activity. Refresh to retry.');setProgress('');}}
  })();return()=>{live=false;};},[visit,category]);

  const pages=useMemo(()=>newPagesOnDay(index,day),[index,day]);
  const rows=useMemo(()=>recentItems(category,opened,created,pages),[category,opened,created,pages]);
  const gutter=15*scale,cellWidth=(width-2*gutter)/3;
  const [gridHeight,setGridHeight]=useState(Math.max(200,height-250*scale));
  const previewWidth=Math.max(36,Math.min(cellWidth*.64,(gridHeight/3-48*scale)*.75));
  const total=Math.max(1,Math.ceil(rows.length/9)),shown=Math.min(page,total-1);
  const visible=rows.slice(shown*9,(shown+1)*9);
  const save=(c:Category,m:ViewMode)=>{userChanged.current=true;setCategory(c);setMode(m);setPage(0);setPreferenceError('');
    modePath().then(path=>N.writeText(path,JSON.stringify({category:c,mode:m}))).catch(()=>setPreferenceError('Could not save view preference.'));
  };
  const chooseDay=(delta:number)=>{onDay(addDays(day,delta));setPage(0);};
  const filters:{key:Category;name:string}[]=[{key:'opened',name:recentMode==='modified'?'Modified':'Opened'},{key:'notes',name:'New notes'},{key:'pages',name:'New pages'}];
  const count=rows.length;
  const empty=category==='opened'?'No recent files.':category==='notes'?'No new notebooks on this date.':'No new pages on this date.';
  const timestamp=(at:number)=>!at?'':(category==='opened'?new Date(at).toLocaleDateString('en-US',{month:'numeric',day:'numeric'})+' ':'')+new Date(at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).toLowerCase();
  return <View style={{flex:1,backgroundColor:'#fff'}}>
    <PrettyScreenHeader title="Recent notes" left={{label:'Close',onPress:onClose}} right={{label:'Refresh',onPress:()=>{onRefresh();setVisit(v=>v+1);}}}/>
    <View style={{paddingHorizontal:gutter,paddingTop:10*scale}}>
      <View style={{flexDirection:'row',marginBottom:10*scale}}>
        {filters.map(f=><TouchableOpacity key={f.key} accessibilityRole="button" accessibilityLabel={f.name} accessibilityState={{selected:category===f.key}} onPress={()=>save(f.key,mode)} style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5*scale,paddingVertical:8*scale,borderWidth:1,borderColor:'#111',backgroundColor:category===f.key?'#111':'#fff'}}>
          <Image source={ICONS[f.key]} resizeMode="contain" style={{width:24*scale,height:24*scale,tintColor:category===f.key?'#fff':'#111'}}/><Text style={{...rowText,color:category===f.key?'#fff':'#111'}}>{f.name}</Text>
        </TouchableOpacity>)}
      </View>
      {category==='opened'?<View style={{alignItems:'center',justifyContent:'center',minHeight:34*scale,marginBottom:10*scale}}><Text style={{...rowText,fontSize:19*scale}}>All dates</Text></View>:<PrettyDateNav title={longDay(day)} scale={scale} previousLabel="Previous day" nextLabel="Next day" previous={()=>chooseDay(-1)} next={()=>chooseDay(1)} today={()=>{onDay(keyOf(new Date()));setPage(0);}}/>}
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:8*scale}}>
        <Text style={rowMeta}>{category==='pages'&&error?'Activity unavailable':category==='pages'&&!index?'Reading activity…':count+' '+(category==='pages'?'pages':category==='notes'?'notebooks':'files')+(category==='opened'?' · all dates':'')}</Text>
        <View style={{flexDirection:'row',gap:4*scale}}>
          {(['list','grid'] as const).map(m=><TouchableOpacity key={m} accessibilityRole="button" accessibilityLabel={m==='list'?'List view':'Page view'} accessibilityState={{selected:mode===m}} onPress={()=>save(category,m)} style={{paddingHorizontal:12*scale,paddingVertical:7*scale,borderWidth:1,borderColor:'#111',backgroundColor:mode===m?'#111':'#fff'}}>
            <View style={{width:20*scale,height:20*scale,justifyContent:'space-between'}}>{Array.from({length:3},(_,i)=><View key={i} style={{flexDirection:'row',justifyContent:'space-between'}}>{Array.from({length:m==='grid'?3:1},(_,j)=><View key={j} style={{width:(m==='grid'?5:20)*scale,height:(m==='grid'?5:2)*scale,backgroundColor:mode===m?'#fff':'#111'}}/>)}</View>)}</View>
          </TouchableOpacity>)}
        </View>
      </View>
      {category==='opened'&&recentMode==='modified'&&<Text style={{...rowMeta,marginBottom:6*scale}}>Open history unavailable; showing recently modified files.</Text>}
      {category==='pages'&&!!progress&&<Text style={rowMeta}>{progress}</Text>}{category==='pages'&&!!error&&<Text style={rowMeta}>{error}</Text>}{!!preferenceError&&<Text style={rowMeta}>{preferenceError}</Text>}
      <HeavyRule scale={scale}/>
    </View>
    {mode==='grid'?<>
      <View onLayout={e=>setGridHeight(e.nativeEvent.layout.height)} style={{flex:1,paddingHorizontal:gutter,paddingTop:8*scale}}>
        <ScrollView contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',alignContent:'flex-start'}}>
          {visible.map(row=><Tile key={row.path+':'+row.page+':'+row.mtime} row={row} width={cellWidth} previewWidth={previewWidth} scale={scale} visit={visit} onOpen={()=>onOpen(row.path,row.openPage)}/>)}
          {!rows.length&&!(category==='pages'&&(progress||error))&&<Text style={rowText}>{empty}</Text>}
        </ScrollView>
      </View>
      <HeavyRule scale={scale}/>
      <View style={{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:14*scale,paddingVertical:10*scale}}>
        <PrettyNavArrow label="First page group" scale={scale} edge disabled={shown===0} onPress={()=>setPage(0)}/>
        <PrettyNavArrow label="Previous page group" scale={scale} disabled={shown===0} onPress={()=>setPage(shown-1)}/>
        <Text style={rowText}>{shown+1} / {total}</Text>
        <PrettyNavArrow label="Next page group" scale={scale} forward disabled={shown>=total-1} onPress={()=>setPage(shown+1)}/>
        <PrettyNavArrow label="Last page group" scale={scale} forward edge disabled={shown>=total-1} onPress={()=>setPage(total-1)}/>
      </View>
    </>:<ScrollView style={{flex:1}} contentContainerStyle={{paddingHorizontal:gutter}}>
      {rows.map(row=><TouchableOpacity key={row.path+':'+row.page} accessibilityRole="button" accessibilityLabel={'Open '+stem(row.path)+(row.exact?' page '+row.page:'')} onPress={()=>onOpen(row.path,row.openPage)} style={{position:'relative',minHeight:DESIGN.rowMin*scale,paddingVertical:DESIGN.rowPadY*scale,paddingHorizontal:4*scale,flexDirection:'row',alignItems:'center'}}>
        <DottedRule scale={scale}/><Image source={category==='opened'&&!/\.note$/i.test(row.path)?ICONS.pages:ICONS[category]} resizeMode="contain" style={{width:24*scale,height:24*scale}}/>
        <View style={{flex:1,minWidth:0,marginHorizontal:DESIGN.iconGap*scale}}><Text style={rowText}>{stem(row.path)}</Text>{row.exact&&<Text style={rowMeta}>Page {row.page}</Text>}</View><Text style={rowMeta}>{timestamp(row.at)}</Text>
      </TouchableOpacity>)}
      {!count&&!(category==='pages'&&(progress||error))&&<Text style={{...rowText,paddingVertical:12*scale}}>{empty}</Text>}
    </ScrollView>}
  </View>;
}
