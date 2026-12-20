/** Recent notes: three distinct sources and native Pages-style gallery. */
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {PrettyScreenHeader,PrettyDateNav,PrettyResultViewControls,PrettyResultUnitControls,PrettyPagination,SCREEN_FONT} from './PrettyScreen';
import {PrettyResultMenu} from './PrettyResultMenu';
import {PrettyWindow} from './PrettyWindow';
import {PrettyResultRow} from './PrettyResultRow';
import {approvedIcon} from './approvedIcons';
import {DESIGN} from './prettyDesign';
import {DottedRule,HeavyRule} from './PrettyDivider';
import {addDays,longDay,keyOf} from './supersearch/dates';
import {loadIndex,loadSettings,updateIndex,stem,Index,requireSearchBridge} from './supersearch/engine';
import {RecentCategory,RecentFile,RecentCreated,recentItems,newPagesOnDay,modifiedRecentPages} from './recentPageActivity';
import {PageGallery} from './PrettyPageGallery';
import {PrettyDatePickerWindow} from './PrettyTaskDatePicker';
import {FolderWindow} from './supersearch/SearchFolderScope';
import {boundFields,DEFAULT_METADATA,MetadataCriteria,relevantMetadata,useNativeResultMetadata,metadataLabel,metadataFilterActive} from './prettyMetadataSort';
type ViewMode='list'|'grid';
type Category=RecentCategory;
const ICONS={opened:approvedIcon('B15'),notes:approvedIcon('B83'),pages:approvedIcon('B26')};
export function PrettyRecentPages({recentIncomplete,notesIncomplete,onRetryRecent,onRetryNotes,day,onDay,onClose,onOpen,opened,created,recentMode,bodySize,secondarySize,scale}:{recentIncomplete?:boolean;notesIncomplete?:boolean;onRetryRecent?:()=>Promise<void>;onRetryNotes?:()=>Promise<void>;day:string;onDay:(day:string)=>void;onClose:()=>void;onOpen:(path:string,page:number)=>void;opened:RecentFile[];created:RecentCreated[];recentMode:'opened'|'modified';bodySize:number;secondarySize:number;scale:number}){
  const [index,setIndex]=useState<Index|null>(null);
  const [category,setCategory]=useState<Category>('opened');
  const [unit,setUnit]=useState<'Page'|'File'>('File');
  const modifiedPages=category==='opened'&&recentMode==='modified'&&unit==='Page';
  const needsActivity=category==='pages'||modifiedPages;
  const [retrying,setRetrying]=useState(false);
  const retry=category==='opened'&&recentIncomplete?onRetryRecent:category==='notes'&&notesIncomplete?onRetryNotes:undefined;
  const [mode,setMode]=useState<ViewMode>('list');
  const [page,setPage]=useState(0);
  const [dateOpen,setDateOpen]=useState(false);
  const [filterOpen,setFilterOpen]=useState(false);
  const [picker,setPicker]=useState<'date'|'folder'|null>(null);
  const [scope,setScope]=useState<string|null>(null);
  const [range,setRange]=useState<[string,string]|null>(null);
  const [metadata,setMetadata]=useState<MetadataCriteria>(DEFAULT_METADATA);
  const [progress,setProgress]=useState('');
  const [error,setError]=useState('');
  const [visit,setVisit]=useState(0);
  const lastMetadataRead=useRef(0);
  const rowText={fontFamily:SCREEN_FONT,fontSize:14*scale,color:'#000',includeFontPadding:false} as const;
  const rowMeta={fontFamily:SCREEN_FONT,fontSize:13*scale,color:'#000',includeFontPadding:false} as const;
  useEffect(()=>{if(!needsActivity||(index&&Date.now()-lastMetadataRead.current<60000))return;let live=true;setError('');setProgress('Reading notebook pages…');(async()=>{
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
  })();return()=>{live=false;};},[visit,category,needsActivity]);
  const retryActivity=()=>{lastMetadataRead.current=0;setVisit(value=>value+1);};

  const pages=useMemo(()=>newPagesOnDay(index,day),[index,day]);
  const baseRows=useMemo(()=>(modifiedPages?modifiedRecentPages(index,opened):recentItems(category,opened,created,pages)).map(row=>({...row,fileMtime:row.mtime})),[category,opened,created,pages,modifiedPages,index]);
  const metadataFields=relevantMetadata(baseRows,needsActivity);
  const scoped=useMemo(()=>baseRows.filter(r=>{
    if(scope&&!r.path.startsWith(scope+'/'))return false;
    if(!range||category!=='opened')return true;
    const date=keyOf(new Date(r.at));
    return date>=range[0]&&date<=range[1];
  }),[baseRows,scope,range,category]);
  const {rows,loading:metadataLoading,unknown:metadataUnknown}=useNativeResultMetadata(scoped,metadata,index);
  const dateLabel=category!=='opened'?longDay(day):range?range.map(d=>d.slice(5).replace('-','/')).join(' – '):'All dates';
  const resetResults=()=>{setScope(null);setRange(null);setMetadata(DEFAULT_METADATA);setPage(0);};
  const displayMetadata=metadata.sort==='default'&&recentMode==='modified'?{...metadata,sort:(category==='opened'?'modified':category==='pages'?'pageCreated':'created') as MetadataCriteria['sort'],descending:true}:modifiedPages&&metadata.sort==='activity'?{...metadata,sort:'modified' as const}:metadata;
  const changeMetadata=(next:MetadataCriteria)=>{const sortChanged=next.sort!==displayMetadata.sort||next.descending!==displayMetadata.descending;setMetadata(!sortChanged?{...next,sort:metadata.sort,descending:metadata.descending}:modifiedPages&&next.sort==='modified'?{...next,sort:'activity'}:next);setPage(0);};
  const gutter=15*scale;
  const perPage=mode==='grid'?8:11,total=Math.max(1,Math.ceil(rows.length/perPage)),shown=Math.min(page,total-1);
  const visible=rows.slice(shown*perPage,(shown+1)*perPage);
  // Every visit starts in the first (Modified on Manta) category and List.
  // Switching modes is local to this visit; old saved preferences are ignored.
  const save=(c:Category,m:ViewMode)=>{if(c!==category)resetResults();setCategory(c);if(c!==category)setUnit('File');setMode(m);setPage(0);};
  const chooseDay=(delta:number)=>{onDay(addDays(day,delta));setPage(0);};
  const filters:{key:Category;name:string}[]=[{key:'opened',name:recentMode==='modified'?'Modified':'Opened'},{key:'notes',name:'New notes'},{key:'pages',name:'New pages'}];
  const count=rows.length;
  const empty=modifiedPages?'No recorded page modifications.':category==='opened'?'No recent files.':category==='notes'?'No new notebooks on this date.':'No new pages on this date.';
  const timestamp=(at:number)=>!at?'':(category==='opened'?new Date(at).toLocaleDateString('en-US',{month:'numeric',day:'numeric'})+' ':'')+new Date(at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).toLowerCase();
  return <View style={{flex:1,backgroundColor:'#fff'}}>
    <PrettyScreenHeader light title="Recent notes" left={{icon:'B57',label:'Close',onPress:onClose}} right={{label:'Today',onPress:()=>{setRange(null);onDay(keyOf(new Date()));setPage(0);}}}/>
    <View style={{paddingHorizontal:gutter,paddingTop:10*scale}}>
      <View style={{flexDirection:'row',marginBottom:10*scale}}>
        {filters.map(f=><TouchableOpacity key={f.key} accessibilityRole="button" accessibilityLabel={f.name} accessibilityState={{selected:category===f.key}} onPress={()=>save(f.key,mode)} style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5*scale,paddingVertical:8*scale,borderWidth:1,borderColor:'#111',backgroundColor:category===f.key?'#111':'#fff'}}>
          <Image source={ICONS[f.key]} resizeMode="contain" style={{width:24*scale,height:24*scale,tintColor:category===f.key?'#fff':'#111'}}/><Text style={{...rowText,color:category===f.key?'#fff':'#111'}}>{f.name}</Text>
        </TouchableOpacity>)}
      </View>
      {category==='opened'?<View style={{alignItems:'center',justifyContent:'center',minHeight:34*scale,marginBottom:10*scale}}><Text style={{...rowText,fontSize:19*scale}}>{dateLabel}</Text></View>:<PrettyDateNav title={longDay(day)} scale={scale} previousLabel="Previous day" nextLabel="Next day" previous={()=>chooseDay(-1)} next={()=>chooseDay(1)} onChooseDate={()=>setDateOpen(true)}/>}
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:8*scale}}>
        <Text style={rowMeta}>{needsActivity&&error?'Activity unavailable':needsActivity&&!index?'Reading activity…':count+' '+(needsActivity?'pages':category==='notes'?'notebooks':'files')+(category==='opened'&&!range?' · all dates':'')}</Text>
        <View style={{flexDirection:'row',alignItems:'center'}}>
          {category==='opened'&&recentMode==='modified'&&<PrettyResultUnitControls unit={unit} scale={scale} onChange={next=>{setUnit(next);setMetadata(DEFAULT_METADATA);setPage(0);}}/>}
          <PrettyResultMenu value={displayMetadata} change={changeMetadata} scale={scale} fields={metadataFields} pageCreated={category==='pages'} open={filterOpen&&!picker}
            onOpen={()=>setFilterOpen(true)} close={()=>setFilterOpen(false)} reset={resetResults}
            date={dateLabel} folder={scope} pickDate={()=>setPicker('date')} pickFolder={()=>setPicker('folder')}/>
          <PrettyResultViewControls mode={mode} scale={scale} onChange={m=>save(category,m)}/>
        </View>
      </View>
      {(scope||boundFields(metadata).length>0)&&<Text style={rowMeta}>{[scope?.split('/').pop(),...boundFields(metadata).map(metadataLabel)].filter(Boolean).join(' · ')}</Text>}
      {modifiedPages&&<Text style={{...rowMeta,marginBottom:6*scale}}>Recorded handwriting modifications only; standard notebook edits may not have page timestamps.</Text>}
      {(metadata.sort!=='default'||metadataFilterActive(metadata))&&<Text style={{...rowMeta,marginBottom:6*scale}}>{metadata.sort!=='default'?'Sort: '+metadataLabel(metadata.sort)+(metadata.descending?' ↓':' ↑'):''}{metadataFilterActive(metadata)?'  Filter: '+metadataLabel(metadata.filter):''}</Text>}
      {metadataLoading&&<Text style={rowMeta}>Reading saved file metadata…</Text>}{!metadataLoading&&metadataUnknown>0&&<Text style={rowMeta}>{metadataUnknown} results without the selected metadata.</Text>}
      {retry&&<View style={{flexDirection:'row',alignItems:'center'}}>
        <Text accessibilityRole="alert" style={{...rowMeta,flex:1}}>Some folders could not be checked. Results may be incomplete.</Text>
        <TouchableOpacity accessibilityLabel="Retry recent files" accessibilityRole="button" disabled={retrying}
          onPress={async()=>{setRetrying(true);try{await retry();}finally{setRetrying(false);}}}
          style={{minHeight:44,justifyContent:'center',paddingHorizontal:12*scale,borderWidth:1}}>
          <Text style={rowText}>{retrying?'Reading…':'Retry'}</Text>
        </TouchableOpacity>
      </View>}
      {needsActivity&&!!progress&&<Text style={rowMeta}>{progress}</Text>}{needsActivity&&!!error&&<View><Text accessibilityRole="alert" style={rowMeta}>{error}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry notebook activity" onPress={retryActivity} style={{alignSelf:'flex-start',minHeight:44*scale,justifyContent:'center',paddingHorizontal:12*scale,marginVertical:8*scale,borderWidth:1,borderColor:'#111'}}><Text style={rowText}>Retry</Text></TouchableOpacity></View>}
      <View style={{height:1,backgroundColor:'#aaa'}}/>
    </View>
    {picker==='folder'&&<FolderWindow initial={scope} onCancel={()=>setPicker(null)} onSelect={path=>{setScope(path);setPicker(null);setPage(0);}}/>}
    {picker==='date'&&<PrettyDatePickerWindow range={category==='opened'} value={category==='opened'?range?.[0]??'':day} initialEnd={range?.[1]}
      onCancel={()=>setPicker(null)} onSave={(a,b)=>{if(category==='opened')setRange([a,b||a]);else onDay(a);setPicker(null);setPage(0);}}/>}
    {dateOpen&&<PrettyDatePickerWindow value={day} onCancel={()=>setDateOpen(false)} onSave={value=>{setDateOpen(false);onDay(value);setPage(0);}}/>}
    {mode==='grid'?<>
      {visible.length?<PageGallery index={index} rows={visible} scale={scale} visit={visit} onOpen={row=>onOpen(row.path,row.openPage)}/>:<View style={{flex:1,padding:gutter}}>{!retry&&!(needsActivity&&(progress||error))&&<Text style={rowText}>{empty}</Text>}</View>}
      <PrettyPagination page={shown} total={total} scale={scale} onChange={setPage}/>
    </>:<><ScrollView key={category+day+shown} style={{flex:1}} contentContainerStyle={{paddingHorizontal:gutter,flexGrow:1}}>
      {visible.map(row=><PrettyResultRow path={row.path} index={index} mtime={row.at} key={row.path+':'+row.page} name={stem(row.path)} scale={scale}
        icon={category==='opened'&&!/\.note$/i.test(row.path)?'B70':needsActivity?'B26':category==='notes'?'B83':'B15'}
        page={row.exact?row.page:undefined} onPress={()=>onOpen(row.path,row.openPage)}/>)}

      {!count&&!retry&&!(needsActivity&&(progress||error))&&<Text style={{...rowText,paddingVertical:12*scale}}>{empty}</Text>}
    </ScrollView><PrettyPagination page={shown} total={total} scale={scale} onChange={setPage}/></>}
  </View>;
}
