/** Recent notes: three distinct sources and native Pages-style gallery. */
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {PrettyScreenHeader,PrettyDateNav,PrettyResultViewControls,PrettyPagination,SCREEN_FONT} from './PrettyScreen';
import {PrettyWindow} from './PrettyWindow';
import {PrettyResultRow} from './PrettyResultRow';
import {approvedIcon} from './approvedIcons';
import {DESIGN} from './prettyDesign';
import {DottedRule,HeavyRule} from './PrettyDivider';
import {addDays,longDay,keyOf} from './supersearch/dates';
import {loadIndex,loadSettings,updateIndex,stem,Index,requireSearchBridge} from './supersearch/engine';
import {RecentCategory,RecentFile,RecentCreated,recentItems,newPagesOnDay} from './recentPageActivity';
import {PageGallery} from './PrettyPageGallery';
import {PrettyDatePickerWindow} from './PrettyTaskDatePicker';
import {PrettyMetadataControls} from './PrettyMetadataControls';
import {DEFAULT_METADATA,MetadataCriteria,relevantMetadata,useNativeResultMetadata,metadataLabel,metadataFilterActive} from './prettyMetadataSort';
type ViewMode='list'|'grid';
type Category=RecentCategory;
const ICONS={opened:approvedIcon('B15'),notes:approvedIcon('B83'),pages:approvedIcon('B26')};
export function PrettyRecentPages({recentIncomplete,notesIncomplete,onRetryRecent,onRetryNotes,day,onDay,onClose,onOpen,opened,created,recentMode,bodySize,secondarySize,scale}:{recentIncomplete?:boolean;notesIncomplete?:boolean;onRetryRecent?:()=>Promise<void>;onRetryNotes?:()=>Promise<void>;day:string;onDay:(day:string)=>void;onClose:()=>void;onOpen:(path:string,page:number)=>void;opened:RecentFile[];created:RecentCreated[];recentMode:'opened'|'modified';bodySize:number;secondarySize:number;scale:number}){
  const [index,setIndex]=useState<Index|null>(null);
  const [category,setCategory]=useState<Category>('opened');
  const [retrying,setRetrying]=useState(false);
  const retry=category==='opened'&&recentIncomplete?onRetryRecent:category==='notes'&&notesIncomplete?onRetryNotes:undefined;
  const [mode,setMode]=useState<ViewMode>('list');
  const [page,setPage]=useState(0);
  const [dateOpen,setDateOpen]=useState(false);
  const [filterOpen,setFilterOpen]=useState(false);
  const [metadata,setMetadata]=useState<MetadataCriteria>(DEFAULT_METADATA);
  const [progress,setProgress]=useState('');
  const [error,setError]=useState('');
  const [visit,setVisit]=useState(0);
  const lastMetadataRead=useRef(0);
  const rowText={fontFamily:SCREEN_FONT,fontSize:bodySize,color:'#000',includeFontPadding:false} as const;
  const rowMeta={fontFamily:SCREEN_FONT,fontSize:secondarySize,color:'#000',includeFontPadding:false} as const;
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
    }catch(e:any){if(live){setError(e?.message==='Search engine unavailable in this build.'?e.message:'Could not index notebook activity.');setProgress('');}}
  })();return()=>{live=false;};},[visit,category]);
  const retryActivity=()=>{lastMetadataRead.current=0;setVisit(value=>value+1);};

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
      {retry&&<View style={{flexDirection:'row',alignItems:'center'}}>
        <Text accessibilityRole="alert" style={{...rowMeta,flex:1}}>Some folders could not be checked. Results may be incomplete.</Text>
        <TouchableOpacity accessibilityLabel="Retry recent files" accessibilityRole="button" disabled={retrying}
          onPress={async()=>{setRetrying(true);try{await retry();}finally{setRetrying(false);}}}
          style={{minHeight:44,justifyContent:'center',paddingHorizontal:12*scale,borderWidth:1}}>
          <Text style={rowText}>{retrying?'Reading…':'Retry'}</Text>
        </TouchableOpacity>
      </View>}
      {category==='pages'&&!!progress&&<Text style={rowMeta}>{progress}</Text>}{category==='pages'&&!!error&&<View><Text accessibilityRole="alert" style={rowMeta}>{error}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry notebook activity" onPress={retryActivity} style={{alignSelf:'flex-start',minHeight:44*scale,justifyContent:'center',paddingHorizontal:12*scale,marginVertical:8*scale,borderWidth:1,borderColor:'#111'}}><Text style={rowText}>Retry</Text></TouchableOpacity></View>}
      <HeavyRule scale={scale}/>
    </View>
    {filterOpen&&<PrettyWindow title="Filter / Sort" testID="recent-filter-window" widthFraction={.76} heightFraction={.8} onClose={()=>setFilterOpen(false)} rightAction={{label:'Done',onPress:()=>setFilterOpen(false)}}><ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18*scale}}><PrettyMetadataControls value={metadata} onChange={changeMetadata} fields={metadataFields} scale={scale}/></ScrollView></PrettyWindow>}
    {dateOpen&&<PrettyDatePickerWindow value={day} onCancel={()=>setDateOpen(false)} onSave={value=>{setDateOpen(false);onDay(value);setPage(0);}}/>}
    {mode==='grid'?<>
      {visible.length?<PageGallery rows={visible} scale={scale} visit={visit} onOpen={row=>onOpen(row.path,row.openPage)}/>:<View style={{flex:1,padding:gutter}}>{!retry&&!(category==='pages'&&(progress||error))&&<Text style={rowText}>{empty}</Text>}</View>}
      <PrettyPagination page={shown} total={total} scale={scale} onChange={setPage}/>
    </>:<ScrollView style={{flex:1}} contentContainerStyle={{paddingHorizontal:gutter}}>
      {rows.map(row=><PrettyResultRow key={row.path+':'+row.page} name={stem(row.path)} scale={scale}
        icon={category==='opened'&&!/\.note$/i.test(row.path)?'B70':category==='pages'?'B26':category==='notes'?'B83':'B15'}
        page={row.exact?row.page:undefined} trailing={timestamp(row.at)} onPress={()=>onOpen(row.path,row.openPage)}/>)}

      {!count&&!retry&&!(category==='pages'&&(progress||error))&&<Text style={{...rowText,paddingVertical:12*scale}}>{empty}</Text>}
    </ScrollView>}
  </View>;
}
