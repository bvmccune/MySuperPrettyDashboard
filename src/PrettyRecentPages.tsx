/** Recent notes: three distinct sources and native Pages-style gallery. */
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,Modal,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {PrettyScreenHeader,PrettyDateNav,PrettyNavArrow,PrettyResultViewControls} from './PrettyScreen';
import {approvedIcon} from './approvedIcons';
import {dashboardFont,DESIGN} from './prettyDesign';
import {DottedRule,HeavyRule} from './PrettyDivider';
import {addDays,longDay,keyOf} from './supersearch/dates';
import {loadIndex,loadSettings,updateIndex,stem,Index,requireSearchBridge} from './supersearch/engine';
import {RecentItem,RecentCategory,RecentFile,RecentCreated,recentItems,newPagesOnDay} from './recentPageActivity';
import {PageGallery} from './PrettyPageGallery';
import {PrettyPagination} from './PrettyScreen';
import {PrettyDatePickerWindow} from './PrettyTaskDatePicker';
import {PrettyMetadataControls} from './PrettyMetadataControls';
import {DEFAULT_METADATA,MetadataCriteria,relevantMetadata,useNativeResultMetadata,metadataLabel,metadataFilterActive} from './prettyMetadataSort';
type ViewMode='list'|'grid';
type Category=RecentCategory;
const ICONS={opened:approvedIcon('B15'),notes:approvedIcon('B83'),pages:approvedIcon('B26')};
export function PrettyRecentPages({day,onDay,onClose,onOpen,opened,created,recentMode,bodySize,secondarySize,scale,onRefresh}:{day:string;onDay:(day:string)=>void;onClose:()=>void;onOpen:(path:string,page:number)=>void;opened:RecentFile[];created:RecentCreated[];recentMode:'opened'|'modified';bodySize:number;secondarySize:number;scale:number;onRefresh:()=>void}){
  const {width,height}=useWindowDimensions();
  const [index,setIndex]=useState<Index|null>(null);
  const [category,setCategory]=useState<Category>('opened');
  const [mode,setMode]=useState<ViewMode>('list');
  const [page,setPage]=useState(0);
  const [dateOpen,setDateOpen]=useState(false);
  const [filterOpen,setFilterOpen]=useState(false);
  const [metadata,setMetadata]=useState<MetadataCriteria>(DEFAULT_METADATA);
  const [progress,setProgress]=useState('');
  const [error,setError]=useState('');
  const [visit,setVisit]=useState(0);
  const lastMetadataRead=useRef(0);
  const rowText={fontFamily:dashboardFont(500),fontSize:bodySize,color:'#000',includeFontPadding:false} as const;
  const rowMeta={fontFamily:dashboardFont(500),fontSize:secondarySize,color:'#000',includeFontPadding:false} as const;
  useEffect(()=>{if(category!=='pages'||(index&&Date.now()-lastMetadataRead.current<60000))return;let live=true;setError('');setProgress('Reading notebook pages…');(async()=>{
    try{
      requireSearchBridge();
      const perm='plugin.permission.FILE:READ';
      const permission=await PluginManager.hasPermission(perm);
      if(permission!==1&&permission!==2){
        const grant=await PluginManager.requestPermission(perm,'SmartyNote reads saved notebook pages for Recent notes.');
        if(grant!==1&&grant!==2)throw new Error('Permission denied');
      }
      if(!live)return;
      const old=await loadIndex(true);if(!live)return;setIndex(old);
      const settings=await loadSettings();
      // A recent-notes visit must not start PDF handwriting recognition.
      const result=await updateIndex(old,{...settings,pdfInk:false},{metadataOnly:true,isCancelled:()=>!live,onReady:i=>{if(live)setIndex(i);},onProgress:(what,done,total)=>{if(live)setProgress(total?what+' '+done+'/'+total:'');}});
      if(live){lastMetadataRead.current=Date.now();setIndex(result);setProgress('');}
    }catch(e:any){if(live){setError(e?.message==='Search engine unavailable in this build.'?e.message:'Could not index notebook activity. Refresh to retry.');setProgress('');}}
  })();return()=>{live=false;};},[visit,category]);

  const pages=useMemo(()=>newPagesOnDay(index,day),[index,day]);
  const baseRows=useMemo(()=>recentItems(category,opened,created,pages).map(row=>({...row,fileMtime:row.mtime})),[category,opened,created,pages]);
  const metadataFields=relevantMetadata(baseRows,category==='pages');
  const {rows,loading:metadataLoading,unknown:metadataUnknown}=useNativeResultMetadata(baseRows,metadata,index);
  const changeMetadata=(next:MetadataCriteria)=>{setMetadata(next);setPage(0);};
  const gutter=15*scale;
  const perPage=9,total=Math.max(1,Math.ceil(rows.length/perPage)),shown=Math.min(page,total-1);
  const visible=rows.slice(shown*perPage,(shown+1)*perPage);
  // Every visit starts in the first (Modified on Manta) category and List.
  // Switching modes is local to this visit; old saved preferences are ignored.
  const save=(c:Category,m:ViewMode)=>{if(c!==category){setMetadata(DEFAULT_METADATA);}setCategory(c);setMode(m);setPage(0);};
  const chooseDay=(delta:number)=>{onDay(addDays(day,delta));setPage(0);};
  const filters:{key:Category;name:string}[]=[{key:'opened',name:recentMode==='modified'?'Modified':'Opened'},{key:'notes',name:'New notes'},{key:'pages',name:'New pages'}];
  const count=rows.length;
  const empty=category==='opened'?'No recent files.':category==='notes'?'No new notebooks on this date.':'No new pages on this date.';
  const timestamp=(at:number)=>!at?'':(category==='opened'?new Date(at).toLocaleDateString('en-US',{month:'numeric',day:'numeric'})+' ':'')+new Date(at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).toLowerCase();
  return <View style={{flex:1,backgroundColor:'#fff'}}>
    <PrettyScreenHeader title="Recent notes" left={{label:'Close',onPress:onClose}} right={{label:'Today',onPress:()=>{onDay(keyOf(new Date()));setPage(0);}}}/>
    <View style={{paddingHorizontal:gutter,paddingTop:10*scale}}>
      <View style={{flexDirection:'row',marginBottom:10*scale}}>
        {filters.map(f=><TouchableOpacity key={f.key} accessibilityRole="button" accessibilityLabel={f.name} accessibilityState={{selected:category===f.key}} onPress={()=>save(f.key,mode)} style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5*scale,paddingVertical:8*scale,borderWidth:1,borderColor:'#111',backgroundColor:category===f.key?'#111':'#fff'}}>
          <Image source={ICONS[f.key]} resizeMode="contain" style={{width:24*scale,height:24*scale,tintColor:category===f.key?'#fff':'#111'}}/><Text style={{...rowText,color:category===f.key?'#fff':'#111'}}>{f.name}</Text>
        </TouchableOpacity>)}
      </View>
      {category==='opened'?<View style={{alignItems:'center',justifyContent:'center',minHeight:34*scale,marginBottom:10*scale}}><Text style={{...rowText,fontSize:19*scale}}>All dates</Text></View>:<PrettyDateNav title={longDay(day)} scale={scale} previousLabel="Previous day" nextLabel="Next day" previous={()=>chooseDay(-1)} next={()=>chooseDay(1)} onChooseDate={()=>setDateOpen(true)}/>}
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:8*scale}}>
        <Text style={rowMeta}>{category==='pages'&&error?'Activity unavailable':category==='pages'&&!index?'Reading activity…':count+' '+(category==='pages'?'pages':category==='notes'?'notebooks':'files')+(category==='opened'?' · all dates':'')}</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:6*scale}}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Filter / Sort" onPress={()=>setFilterOpen(true)} style={{minHeight:44*scale,minWidth:44*scale,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B35')} resizeMode="contain" style={{width:24*scale,height:24*scale}}/></TouchableOpacity><PrettyResultViewControls mode={mode} scale={scale} onChange={m=>save(category,m)}/></View>
      </View>
      {(metadata.sort!=='default'||metadataFilterActive(metadata))&&<Text style={{...rowMeta,marginBottom:6*scale}}>{metadata.sort!=='default'?'Sort: '+metadataLabel(metadata.sort)+(metadata.descending?' ↓':' ↑'):''}{metadataFilterActive(metadata)?'  Filter: '+metadataLabel(metadata.filter):''}</Text>}
      {metadataLoading&&<Text style={rowMeta}>Reading saved file metadata…</Text>}{!metadataLoading&&metadataUnknown>0&&<Text style={rowMeta}>{metadataUnknown} results without the selected metadata.</Text>}
      {category==='opened'&&recentMode==='modified'&&<Text style={{...rowMeta,marginBottom:6*scale}}>Open history unavailable; showing recently modified files.</Text>}
      {category==='pages'&&!!progress&&<Text style={rowMeta}>{progress}</Text>}{category==='pages'&&!!error&&<Text style={rowMeta}>{error}</Text>}
      <HeavyRule scale={scale}/>
    </View>
    {filterOpen&&<Modal visible transparent animationType="none" onRequestClose={()=>setFilterOpen(false)}><View style={{flex:1,backgroundColor:'rgba(0,0,0,0.12)',alignItems:'center',justifyContent:'center'}}><View style={{width:width*.76,height:height*.8,borderWidth:1,borderColor:'#111',backgroundColor:'#fff'}}><View style={{borderBottomWidth:1,borderColor:'#777',padding:16*scale}}><Text style={{...rowText,textAlign:'center'}}>Filter / Sort</Text></View><ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18*scale}}><PrettyMetadataControls value={metadata} onChange={changeMetadata} fields={metadataFields} scale={scale}/></ScrollView><TouchableOpacity accessibilityRole="button" accessibilityLabel="Done" onPress={()=>setFilterOpen(false)} style={{alignSelf:'flex-end',margin:14*scale,borderWidth:1,borderColor:'#111',padding:12*scale,minWidth:92*scale,alignItems:'center'}}><Text style={rowText}>Done</Text></TouchableOpacity></View></View></Modal>}
    {dateOpen&&<PrettyDatePickerWindow value={day} onCancel={()=>setDateOpen(false)} onSave={value=>{setDateOpen(false);onDay(value);setPage(0);}}/>}
    {mode==='grid'?<>
      {visible.length?<PageGallery rows={visible} scale={scale} visit={visit} onOpen={row=>onOpen(row.path,row.openPage)}/>:<View style={{flex:1,padding:gutter}}>{!(category==='pages'&&(progress||error))&&<Text style={rowText}>{empty}</Text>}</View>}
      <PrettyPagination page={shown} total={total} scale={scale} onChange={setPage}/>
    </>:<ScrollView style={{flex:1}} contentContainerStyle={{paddingHorizontal:gutter}}>
      {rows.map(row=><TouchableOpacity key={row.path+':'+row.page} accessibilityRole="button" accessibilityLabel={'Open '+stem(row.path)+(row.exact?' page '+row.page:'')} onPress={()=>onOpen(row.path,row.openPage)} style={{position:'relative',minHeight:DESIGN.rowMin*scale,paddingVertical:DESIGN.rowPadY*scale,paddingHorizontal:4*scale,flexDirection:'row',alignItems:'center'}}>
        <DottedRule scale={scale}/><Image source={category==='opened'&&!/\.note$/i.test(row.path)?approvedIcon('B70'):ICONS[category]} resizeMode="contain" style={{width:24*scale,height:24*scale}}/>
        <View style={{flex:1,minWidth:0,marginHorizontal:DESIGN.iconGap*scale}}><Text style={rowText}>{stem(row.path)}</Text>{row.exact&&<Text style={rowMeta}>Page {row.page}</Text>}</View><Text style={rowMeta}>{timestamp(row.at)}</Text>
      </TouchableOpacity>)}
      {!count&&!(category==='pages'&&(progress||error))&&<Text style={{...rowText,paddingVertical:12*scale}}>{empty}</Text>}
    </ScrollView>}
  </View>;
}
