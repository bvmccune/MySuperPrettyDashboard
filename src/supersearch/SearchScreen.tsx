/** Integrated Search results with floating filters and shared plugin Settings. */
import {SearchMode,SearchModeSelector,rememberSearchMode} from './SearchMode';
import {approvedIcon,ApprovedIcon} from '../approvedIcons';
import {PageGallery} from '../PrettyPageGallery';
import {PrettyDatePickerWindow} from '../PrettyTaskDatePicker';
import {PrettyWindow} from '../PrettyWindow';
import {PrettyResultMenu} from '../PrettyResultMenu';
import {PrettyResultRow} from '../PrettyResultRow';
import {observeSearchIndex,observeSearchSettings,persistSearchSettings,readSearchSettings,SearchSettingsUpdate} from './SearchSettingsPane';
import {PrettyMetadataControls} from '../PrettyMetadataControls';
import {DEFAULT_METADATA,MetadataCriteria,metadataLabel,metadataFilterActive,relevantMetadata,applicableMetadata,useNativeResultMetadata} from '../prettyMetadataSort';
import {SearchFolderScope} from './SearchFolderScope';
import {refreshHeadings,cachedHeadings} from './headings';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions} from 'react-native';
import {PluginManager, PluginNoteAPI} from 'sn-plugin-lib';
import {PrettyScreenHeader,PrettyPagination,PrettyResultViewControls} from '../PrettyScreen';
import {DottedRule} from '../PrettyDivider';

import {DayKey,keyOf,shortDay} from './dates';
import {
  busyDays,
  currentFile,
  DEFAULT_SETTINGS,
  FileHit,
  Filter,
  Index,
  isNote,
  KIND_FILTER,
  ListHit,
  loadModeIndex,
  NameHit,
  openHow,
  parentOf,
  Results,
  search,
  Seg,
  Settings,
  snippet,
  updateIndex,
  When,
  whenRange,
} from './engine';

const {contentFilters,resultOrder,galleryRows,sourceKey,hasTextQuery}=require('./search-presentation');
const INK = '#000000';
const GREY = '#555555';
const LINE = '#bbbbbb';

export interface SearchScreenProps {
  /** Leave the plugin. */
  onClose: () => void;
  initialQuery?: string;
  initialMode?: SearchMode;
  initialSubmit?: boolean;
  onModeChange?: (mode:SearchMode)=>void;
  onNativeSearch?: () => void;
  /** Show shared plugin Settings over this mounted Search visit. */
  onOpenSettings?: (section:'search') => void;
  settingsOpen?: boolean;
  /** Back to the page that opened it (SuperHubOne's home screen). */
  onBack?: () => void;
  onBackHandler?: (handler:(()=>void)|null)=>void;
  /** Open a notebook or document at a page (1-based; 0 = where it was left). */
  openFile: (path: string, page: number) => void;
  /** Open a file the plugin API can't (TXT) in the document viewer. */
  openDocument: (path: string) => void;
  openFolder: (path: string) => void;
  /** Headings already read by the host plugin, to search too. */
  headings?: () => Promise<ListHit[]>;
  /** Save the open notebook before reading it, so writing not saved yet is found. SuperHubOne
   *  leaves this off: a save brings the notebook's editor forward under it. */
  saveOpenNote?: boolean;
  version: string;
  /** "MIT licence · github…" line in the settings. */
  credit: string;
}

async function grant(): Promise<boolean> {
  const p = 'plugin.permission.FILE:READ';
  try {
    const existing=await PluginManager.hasPermission(p);
    if (existing===1||existing===2) return true;
    const r = await PluginManager.requestPermission(p, 'SmartyNote Search reads your notebooks, documents and file names to search them. It never changes them.');
    return r === 1 || r === 2;
  } catch {
    return true; // older firmware has no permission API
  }
}

const whenLabel = (w: When) => (w.kind === 'all' ? 'All time' : w.kind === 'week' ? 'Last week' : w.kind === 'month' ? 'Last month' : `${shortDay(w.from)} – ${shortDay(w.to)}`);
const pl = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;

// ------------------------------------------------------------------ small parts
function Btn({label, onPress, filled, small}: {label: string; onPress: () => void; filled?: boolean; small?: boolean}) {
  return (
    <Pressable onPress={onPress} style={[st.btn, small && st.btnSmall, filled && {backgroundColor: INK}]}>
      <Text style={[st.btnText, small && {fontSize: 19}, filled && {color: '#ffffff'}]}>{label}</Text>
    </Pressable>
  );
}

function Tick({on, label, onPress}: {on: boolean; label: string; onPress: () => void}) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:on}} onPress={onPress} style={st.tick}>
      <Image source={approvedIcon(on?'B61':'B60')} style={{width:24,height:24,marginRight:10}} resizeMode="contain"/>
      <Text style={st.tickText}>{label}</Text>
    </Pressable>
  );
}

function Label({left, right}: {left: string; right?: string}) {
  return (
    <View style={st.lbl}>
      <Text style={st.lblText}>{left}</Text>
      {right ? <Text style={st.lblText}>{right}</Text> : null}
    </View>
  );
}

function Snip({segs}: {segs: Seg[]}) {
  if (!segs.length) return null;
  return (
    <Text style={st.snip} numberOfLines={1}>
      {segs.map((s, i) =>
        s.hit ? (
          <Text key={i} style={st.hit}>
            {s.t}
          </Text>
        ) : (
          s.t
        ),
      )}
    </Text>
  );
}

/** Shared native-style range window, retaining date activity dots. */
function SearchDateWindow({busy,onDone,onCancel,from='',to=''}:{busy:Set<DayKey>;onDone:(from:DayKey,to:DayKey)=>void;onCancel:()=>void;from?:DayKey|'';to?:DayKey|''}){
 return <PrettyDatePickerWindow value={from} initialEnd={to} range activityDays={busy} onCancel={onCancel} onSave={(a,b)=>onDone(a as DayKey,(b||a) as DayKey)}/>;
}

// ------------------------------------------------------------------ the screen
interface Active {
  q: string;
  when: When;
  scope: string | null;
  starred: boolean;
}

type UnifiedResult={starCount?:number;key:string;path:string;page:number;name:string;body:string;icon:ApprovedIcon;mtime:number;nameHit?:NameHit;pageHit?:FileHit['pages'][number]};
function unifiedResults(res:Results|null,filter:Filter,index:Index|null,mode:SearchMode):UnifiedResult[]{
 if(!res)return [];
 const rows:UnifiedResult[]=[];
 const pageIcon:ApprovedIcon=mode==='stars'?'B69':mode==='handwriting'?'B51':mode==='typed'?'B24':mode==='dates'?'B13':'B26';
 const show=(f:Filter)=>filter==='all'||filter===f;
 for(const h of [...res.folders,...res.files])if(show(KIND_FILTER[h.kind]))rows.push({key:'name:'+h.path,path:h.path,page:h.kind==='folder'?-1:0,name:h.name,body:h.folder,icon:h.kind==='folder'?'B02':h.kind==='note'?'B15':h.kind==='picture'?'B72':'B70',mtime:h.mtime,nameHit:h});
 for(const [list,kind] of [[res.pages,'pages'],[res.pdf,'docs'],[res.mentions,'pages']] as const)if(show(kind))for(const h of list){for(const pg of h.pages)rows.push({key:'page:'+h.open+':'+pg.p,path:h.open,page:pg.p,name:h.name,body:pg.body,icon:kind==='docs'&&mode==='all'?'B70':pageIcon,mtime:pg.at??h.recent,pageHit:pg});if(!h.pages.length)rows.push({key:'doc:'+h.open,path:h.open,page:0,name:h.name,body:h.note??h.folder,icon:'B70',mtime:h.recent});}
 if(show('pages'))for(const [list,icon] of [[res.keywords,'B09'],[res.headings,'B45']] as const)for(const h of list)rows.push({key:icon+':'+h.path+':'+h.p+':'+h.t,path:h.path,page:h.p,name:h.name,body:h.t,icon,mtime:index?.notes[h.path]?.mtime??index?.marks[h.path+'.mark']?.mtime??0});
 return [...new Map(rows.map(row=>[row.key,row])).values()];
}
export function groupStarFiles(rows:UnifiedResult[]):UnifiedResult[]{
 const files=new Map<string,UnifiedResult>(),seen=new Map<string,Set<number>>();
 for(const row of rows){
   if(row.page<1)continue;
   if(!files.has(row.path)){
     files.set(row.path,{...row,key:'star-file:'+row.path,page:0,pageHit:undefined,body:'',icon:/[.]note$/i.test(row.path)?'B15':'B70'});
     seen.set(row.path,new Set());
   }
   const pages=seen.get(row.path)!;
   pages.add(row.page);
   files.get(row.path)!.starCount=pages.size;
 }
 return Array.from(files.values());
}
export function SearchScreen(props: SearchScreenProps): React.JSX.Element {
  const [page, setPage] = useState<'search' | 'filters'>('search');
  const [searchDates,setSearchDates]=useState(!!props.initialSubmit&&props.initialMode==='dates'&&!props.initialQuery?.trim());
  const [mode,setMode]=useState<SearchMode>(props.initialMode??'all');
  const modeRef=useRef(mode);
  const activeRef=useRef<Active|null>(null);
  const generation=useRef(0);
  const [granted,setGranted]=useState(false);
  const grantedRef=useRef(granted);grantedRef.current=granted;
  const [permissionBusy,setPermissionBusy]=useState(false);
  const [permissionRetry,setPermissionRetry]=useState(0);
  const refreshedSource=useRef<string|null>(null);
  const [starUnit,setStarUnit]=useState<'Page'|'File'>('Page');
  const [format,setFormat]=useState('');
  const unsupported=(ext:string)=>mode==='stars'&&!['','NOTE','PDF','XPS','CBZ','FB2','EPUB'].includes(ext);
  const [resultPage,setResultPage]=useState(0);
  const [viewMode,setViewMode]=useState<'list'|'grid'>('list');

  const {width,height}=useWindowDimensions();
  const scale=Math.max(.8,Math.min(width/760,height/950,1.27));
  const [index, setIndexState] = useState<Index | null>(null);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [metadata,setMetadata]=useState<MetadataCriteria>(DEFAULT_METADATA);
  const [progress, setProgress] = useState<{what: string; done: number; total: number} | null>(null);
  const [query, setQuery] = useState(props.initialQuery?.trim() ?? '');
  const [active, setActive] = useState<Active | null>(()=>props.initialQuery?.trim()||(props.initialSubmit&&(props.initialMode==='stars'||props.initialMode==='keywords'))?{q:props.initialQuery?.trim()??'',when:{kind:'all'},scope:null,starred:false}:null);
  activeRef.current=active;
  const [when, setWhen] = useState<When>({kind: 'all'});
  const [filterDetail,setFilterDetail]=useState<'dates'|'scope'|null>(null);
  const [scope, setScope] = useState<string | null>(null);
  const [starred, setStarred] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [error, setError] = useState('');
  const [allowed, setAllowed] = useState(true);
  const [heads, setHeads] = useState<ListHit[]>([]);
  const indexRef = useRef<Index | null>(null);
  const settingsRef = useRef(settings);
  const settingsRevision=useRef(0);
  const running = useRef(false);
  const again = useRef<boolean | null>(null);
  const firstRun = useRef(true);
  const alive = useRef(true);

  const setIndex = (i: Index) => {
    if(!alive.current)return;
    indexRef.current = i;
    setIndexState(i);
  };
  const setSettings = (update: SearchSettingsUpdate) => {
    if(!alive.current)return;
    const s={...settingsRef.current,...(typeof update==='function'?update(settingsRef.current):update)};
    const startInk = s.pdfInk === true && settingsRef.current.pdfInk !== true;
    settingsRef.current = s;
    setSettingsState(s);
    persistSearchSettings(update).catch(() => {});
    if(startInk&&(modeRef.current==='all'||modeRef.current==='handwriting')&&activeRef.current)refresh();
  };

  /** Bring the index up to date. One at a time: a request while one runs is done after it. */
  const refresh = async (fresh = false): Promise<void> => {
    const currentMode=modeRef.current,gen=generation.current;
    const q=activeRef.current?.q??'',source=sourceKey(currentMode,q);
    if (!alive.current) return;
    if (running.current) {
      again.current = (again.current ?? false) || fresh;
      return;
    }
    running.current = true;
    try {
      const base = indexRef.current&&refreshedSource.current===source?indexRef.current:await loadModeIndex(currentMode,q);
      if(!alive.current||gen!==generation.current)throw Error('Search mode changed');
      // A metadata-only result must never be displayed as a full-text index.
      if(!indexRef.current)setIndex(base);
      const open = await currentFile();
      if (currentMode!=='files' && firstRun.current && props.saveOpenNote && open && isNote(open)) await Promise.resolve(PluginNoteAPI.saveCurrentNote()).catch(() => {});
      if(currentMode!=='files')firstRun.current = false;
      const next = await updateIndex(base, currentMode==='all'||currentMode==='handwriting'?settingsRef.current:{...settingsRef.current,pdfInk:false}, {
        namesOnly:currentMode==='files',
        metadataOnly:currentMode==='keywords'||currentMode==='headings'||(currentMode==='stars'&&!q.trim()),
        fresh,
        isCancelled:()=>!alive.current||gen!==generation.current,
        openFile: open,
        onProgress: (what, done, total) => {if(alive.current&&gen===generation.current)setProgress(total ? {what, done, total} : null);},
        onReady: i=>{if(gen===generation.current)setIndex(i);},

      });
      if(gen===generation.current){refreshedSource.current=source;setIndex(next);
       if(currentMode==='headings'){const result=await refreshHeadings(next,()=>!alive.current||gen!==generation.current,(done,total)=>{if(alive.current&&gen===generation.current)setProgress({what:'Reading native headings',done,total});},fresh);if(alive.current&&gen===generation.current){setHeads(result.rows);if(result.failed)setError(result.failed+' headings could not be read; other results are available.');}}
       else if(currentMode==='all'){const cached=await cachedHeadings(next);if(alive.current&&gen===generation.current)setHeads(cached);}
      }

    } catch (e: any) {
      if(alive.current&&gen===generation.current)setError(e?.message==='Search engine unavailable in this build.'?e.message:'Could not index files. Try Refresh in Settings.');
    } finally {
      if(alive.current)setProgress(null);
      running.current = false;
    }
    if (alive.current && again.current !== null) {
      const f = again.current;
      again.current = null;
      await refresh(f);
    }
  };

  useEffect(()=>{
    const stopSettings=observeSearchSettings(next=>{
      if(!alive.current)return;
      settingsRevision.current++;
      const startInk=next.pdfInk===true&&settingsRef.current.pdfInk!==true;
      settingsRef.current=next;setSettingsState(next);
      if(startInk&&grantedRef.current&&activeRef.current&&(modeRef.current==='all'||modeRef.current==='handwriting'))void refresh();
    });
    const stopIndex=observeSearchIndex(()=>{
      if(alive.current&&grantedRef.current&&activeRef.current)void refresh();
    });
    return()=>{stopSettings();stopIndex();};
  },[]);

  useEffect(() => {
    alive.current=true;
    (async () => {
      const revision=settingsRevision.current;
      const loaded=await readSearchSettings();
      if(!alive.current)return;
      const s=revision===settingsRevision.current?loaded:settingsRef.current;
      const initial=props.initialQuery?.trim();
      settingsRef.current = s;
      setSettingsState(s);
      if(initial)setSettings(current=>({recent:[initial,...current.recent.filter(x=>x.toLowerCase()!==initial.toLowerCase())].slice(0,8)}));
      props.headings?.().then(setHeads).catch(() => {});
      if(alive.current)setPermissionRetry(n=>n+1);
    })().catch(()=>{if(alive.current)setError('Search initialization failed. Close Search and try again.');});
    return ()=>{alive.current=false;};
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{if(!permissionRetry)return;let live=true;setPermissionBusy(true);void grant().then(ok=>{if(live&&alive.current){setAllowed(ok);setGranted(ok);if(ok)setError('');}}).finally(()=>{if(live)setPermissionBusy(false);});return()=>{live=false};},[permissionRetry]);
  const activeSource=active?sourceKey(mode,active.q):null;
  useEffect(()=>{if(granted&&activeSource&&refreshedSource.current!==activeSource)void refresh();},[granted,activeSource,mode]);
  const changeMode=(m:SearchMode)=>{if(m===modeRef.current)return;generation.current++;modeRef.current=m;setMode(m);setFormat('');setStarUnit('Page');rememberSearchMode(m);props.onModeChange?.(m);const q=hasTextQuery(m)&&hasTextQuery(mode)?query:'';setQuery(q);setActive(m==='stars'||m==='keywords'||q.trim()?{q,when:{kind:'all'},scope:null,starred:false}:null);setError('');setResultPage(0);refreshedSource.current=null;indexRef.current=null;setIndexState(null);setHeads([]);setFilter('all');setStarred(false);setWhen({kind:'all'});setScope(null);setSearchDates(m==='dates');};
  // The results follow the index (it grows while reading) and the options, without losing the chosen chip.
  const res = useMemo(
    () => (index && active ? search(index, active.q, {mode,when: active.when, settings, headings: heads, scope: active.scope, starred: active.starred}) : null),
    [index, active, mode, settings.fuzzy, settings.added, settings.sort, heads], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // A date picker can open before an active search has populated the index.
  // Reuse the last metadata snapshot for activity dots, without OCR.
  const [dateIndex,setDateIndex]=useState<Index|null>(null);
  useEffect(()=>{if(!searchDates&&!(page==='filters'&&filterDetail==='dates'))return;let live=true;void loadModeIndex('stars').then(i=>{if(live)setDateIndex(i);}).catch(()=>{});return()=>{live=false;};},[searchDates,page,filterDetail]);
  const busy = useMemo(() => ((searchDates||(page==='filters'&&filterDetail==='dates'))&&(dateIndex||index) ? busyDays(dateIndex&&dateIndex.files.length?dateIndex:index??dateIndex!) : new Set<DayKey>()), [searchDates,page,filterDetail,index,dateIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (q: string, w: When = when, sc: string | null = scope, star: boolean = starred) => {
    setQuery(q);
    setResultPage(0);
    const t = q.trim();
    if (t) setSettings(current=>({recent:[t,...current.recent.filter(x=>x.toLowerCase()!==t.toLowerCase())].slice(0,8)}));
    if (!t && w.kind === 'all' && (!sc||(mode!=='all'&&mode!=='files')) && !star && mode!=='stars' && mode!=='keywords') {
      setActive(null);
      setError('');
      return;
    }
    if(sourceKey(mode,activeRef.current?.q??'')!==sourceKey(mode,q)){generation.current++;refreshedSource.current=null;indexRef.current=null;setIndexState(null);}
    setActive({q, when: w, scope: sc, starred: star});
    setError('');
  };
  useEffect(() => {
    if (res && active && active.q.trim() && !res.words && !res.range) setError(`“${active.q}” can’t be searched. Type a word, a file name or a day.`);
  }, [res, active]);

  const pickWhen = (w: When) => {
    setWhen(w);
    go(query, w);
  };
  const searchIn = (path: string | null) => {
    setScope(path);
    go(query, when, path);
  };
  const open = (path: string, page: number) => {
    if (page < 0) return props.openFolder(path);
    const how = openHow(path);
    if (how === 'api') props.openFile(path, page);
    else if (how === 'viewer') props.openDocument(path);
    else props.openFolder(parentOf(path));
  };

  const closeWindow=()=>{setFilterDetail(null);setPage('search');};
  const openSettings=()=>props.onOpenSettings?.('search');
  const back=()=>{if(page==='filters'&&filterDetail){setFilterDetail(null);return;}if(page!=='search'){closeWindow();return;}if(searchDates){setSearchDates(false);return;}(props.onBack??props.onClose)();};
  useEffect(()=>{props.onBackHandler?.(back);return()=>props.onBackHandler?.(null);},[page,filterDetail,searchDates,props.onBackHandler,props.onBack,props.onClose]);
  const baseRows=useMemo(()=>{
    return resultOrder(unifiedResults(res,filter,index,mode),settings.sort) as UnifiedResult[];
  },[res,filter,index,mode,settings.sort]);
  const metadataFields=relevantMetadata(baseRows,true);
  const metadataFieldsKey=metadataFields.map(f=>f.key).join(',');
  const availableMetadata=applicableMetadata(metadata,metadataFields);
  useEffect(()=>{setMetadata(current=>applicableMetadata(current,metadataFields));},[metadataFieldsKey]);
  const currentMetadata=metadata.sort==='default'&&settings.sort==='newest'
    ? {...availableMetadata,sort:'activity' as const,descending:true}:availableMetadata;
  const changeMetadata=(next:MetadataCriteria)=>{
    setMetadata(applicableMetadata(next,metadataFields));setResultPage(0);
    // Retain the existing persisted Best match/Newest choice when a temporary
    // metadata sort or filter is selected. Only an explicit legacy sort changes it.
    if(next.sort==='default'||next.sort==='activity'){
      const sort=next.sort==='activity'&&next.descending?'newest':'best';
      if(settings.sort!==sort)setSettings({sort});
    }
  };
  const {rows,loading:metadataLoading,unknown:metadataUnknown}=useNativeResultMetadata(baseRows,currentMetadata,index);
  const dateReason=(row:UnifiedResult)=>res?.range?(row.nameHit?.why??row.pageHit?.chips.filter(c=>!c.t.startsWith('⛤')).map(c=>c.t).join(' · ')):undefined;
  const showingResults=!!res;
  const byPath=useMemo(()=>new Map(index?.files.map(f=>[f.path,f.mtime] as const)),[index]);
  const formats=['','NOTE','DOC','PDF','XPS','CBZ','FB2','TXT','EPUB','WEBP','BMP','PNG','JPG','SPD'];
  const displayRows=useMemo(()=>{
    const selected=rows.filter(row=>!format||row.path.toUpperCase().endsWith('.'+format)||
      (format==='JPG'&&/\.jpeg$/i.test(row.path)));
    if(mode==='stars'&&starUnit==='File')return groupStarFiles(selected);
    return viewMode==='grid'?galleryRows(selected) as UnifiedResult[]:selected;
  },[rows,format,mode,starUnit,viewMode]);
  const perPage=viewMode==='grid'?8:11,totalPages=Math.max(1,Math.ceil(displayRows.length/perPage)),shown=Math.min(resultPage,totalPages-1);
  const visible=displayRows.slice(shown*perPage,(shown+1)*perPage);
  const modified=(row:UnifiedResult)=>byPath.get(row.path)??index?.notes[row.path]?.mtime??row.mtime;
  const countText=(n:number)=>'('+n+(n===1?' page':' pages')+' with stars)';
  const action=(id:ApprovedIcon,label:string,onPress:()=>void,filled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{minWidth:48,minHeight:48,justifyContent:'center',alignItems:'center',backgroundColor:filled?'#111':'#fff'}}><Image source={approvedIcon(id)} resizeMode="contain" style={{width:25,height:25,tintColor:filled?'#fff':undefined}}/></Pressable>;
  const chips: [Filter, string][] = [
    ['folders', 'Folders'],
    ['notes', 'Notes'],
    ['docs', 'PDFs and books'],
    ['pictures', 'Pictures and other'],
    ['pages', 'Pages'],
  ];
  const radio=(label:string,checked:boolean,onPress:()=>void,key=label)=><View key={key} style={{position:'relative'}}><Pressable accessibilityRole="radio" accessibilityState={{checked}} onPress={onPress} style={{minHeight:56,flexDirection:'row',alignItems:'center',gap:14}}><Image source={approvedIcon(checked?'B59':'B58')} resizeMode="contain" style={{width:25,height:25}}/><Text style={[st.rowName,{flex:1}]}>{label}</Text></Pressable><DottedRule/></View>;
  const filterChip=(label:string,clear:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={'Remove filter '+label} onPress={clear} style={{minHeight:44,maxWidth:'100%',paddingHorizontal:10,borderWidth:1,borderColor:LINE,flexDirection:'row',alignItems:'center',gap:6}}><Text numberOfLines={1} style={{fontSize:16,color:INK,flexShrink:1}}>{label}</Text><Image source={approvedIcon('B57')} style={{width:16,height:16}}/></Pressable>;
  const filterKinds=contentFilters(mode) as Filter[];
  const showFuzzy=mode==='all'||mode==='files'||mode==='keywords'||mode==='headings'||mode==='handwriting'||mode==='typed'||(mode==='stars'&&!!query.trim())||(mode==='dates'&&!!query.trim());
  const chooseDates=()=>setFilterDetail(d=>d==='dates'?null:'dates');
  const filterWindow=page==='filters'?<PrettyWindow title="Filter / Sort" testID="search-filter-window" widthFraction={.76} heightFraction={.8} onClose={back} rightAction={{label:'Done',onPress:closeWindow}}>
   <ScrollView contentContainerStyle={{padding:22,paddingBottom:32}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={st.small}>Filters apply immediately.</Text><Btn small label="Reset filters" onPress={()=>{setFilterDetail(null);setFormat('');setWhen({kind:'all'});setScope(null);setStarred(false);setFilter('all');setSettings({fuzzy:false,sort:'best'});setMetadata(DEFAULT_METADATA);setResultPage(0);go(query,{kind:'all'},null,false);}}/></View>
    <Label left={mode==='files'?'File modified date':'When'}/>
    {([{kind:'all'},{kind:'week'},{kind:'month'}] as When[]).map(w=>radio(whenLabel(w),when.kind===w.kind,()=>pickWhen(w),w.kind))}
    {radio(when.kind==='custom'?whenLabel(when):'Choose dates…',when.kind==='custom',chooseDates,'custom')}{filterDetail==='dates'&&<SearchDateWindow busy={busy} from={when.kind==='custom'?when.from:''} to={when.kind==='custom'?when.to:''} onCancel={()=>setFilterDetail(null)} onDone={(from,to)=>{pickWhen({kind:'custom',from,to});setFilterDetail(null);}}/>}
    <PrettyMetadataControls value={currentMetadata} onChange={changeMetadata} fields={metadataFields} search defaultLabel={'Best match'} scale={scale}/>
    {showFuzzy&&<Tick on={settings.fuzzy} label="Close matches" onPress={()=>{setSettings({fuzzy:!settings.fuzzy});setResultPage(0);}}/>}
    {mode==='all'&&<Tick on={starred} label="Starred pages" onPress={()=>{setStarred(!starred);go(query,when,scope,!starred);}}/>}
    {!!filterKinds.length&&<><Label left="Content"/>{([['all','Everything'],...chips] as [Filter,string][]).filter(([f])=>filterKinds.includes(f)).map(([f,l])=>radio(l,filter===f,()=>{setFilter(f);setResultPage(0);},f))}</>}
    <Label left="Folder scope"/><View style={{flexDirection:'row',alignItems:'center',minHeight:56}}><Pressable accessibilityRole="button" accessibilityLabel="Choose folder scope" onPress={()=>setFilterDetail(d=>d==='scope'?null:'scope')} style={{flex:1,flexDirection:'row',alignItems:'center',paddingVertical:12}}><Image source={approvedIcon('B02')} style={{width:24,height:24,marginRight:12}}/><Text style={[st.rowName,{flex:1}]} numberOfLines={2}>{scope?scope.replace(/^\/storage\/emulated\/0\//,''):'All folders'}</Text><Image source={approvedIcon('B22')} style={{width:22,height:22}}/></Pressable>{scope&&action('B57','Clear folder scope',()=>searchIn(null))}</View>{filterDetail==='scope'&&<SearchFolderScope initial={scope} notebooksOnly={false} onCancel={()=>setFilterDetail(null)} onSelect={path=>{searchIn(path);setFilterDetail(null);}}/>}
   </ScrollView></PrettyWindow>:null;
  return <View style={st.screen}>
    <PrettyScreenHeader light title="Search" left={{label:'Close',icon:'B57',onPress:props.onBack??props.onClose}} right={{label:'Settings',icon:'B17',onPress:openSettings,disabled:!props.onOpenSettings}}/>
    <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:INK,minHeight:52}}>
      <SearchModeSelector scale={scale} mode={mode} onChange={changeMode}/>
      <TextInput accessibilityLabel="Search query" value={query} onChangeText={setQuery} onSubmitEditing={()=>{setSearchDates(false);go(query);}} placeholder={mode==='dates'?'Choose a date':mode==='stars'?'Enter file name':'Search'} placeholderTextColor="#777" returnKeyType="search" autoCorrect={false} autoCapitalize="none" style={{flex:1,minWidth:0,fontSize:13*scale,color:INK,paddingHorizontal:12}}/>
      {!!query&&action('B56','Clear search',()=>go(''))}
      {mode==='dates'&&action('B13','Choose dates',()=>setSearchDates(v=>!v))}{action('B16','Search',()=>mode==='dates'&&!query&&when.kind==='all'?setSearchDates(true):(setSearchDates(false),go(query)),true)}

    </View>
    {(mode==='stars'||mode==='files')&&<View style={{flexDirection:'row',flexWrap:'wrap',borderBottomWidth:1,borderColor:LINE,paddingVertical:8*scale}}>
      {formats.map((ext,i)=><Pressable key={ext} accessibilityRole="button" disabled={unsupported(ext)} accessibilityState={{selected:format===ext,disabled:unsupported(ext)}}
        onPress={()=>{setFormat(ext);setResultPage(0);}}
        style={{width:i===0?'18%':'10.2%',marginLeft:i===9?'18%':0,minHeight:33*scale,alignItems:'center',justifyContent:'center'}}>
        <Text style={{fontSize:11*scale,paddingHorizontal:8*scale,paddingVertical:4*scale,borderRadius:16,backgroundColor:format===ext&&ext?'#111':'#fff',color:unsupported(ext)?'#999':format===ext&&ext?'#fff':INK,fontWeight:format===ext?'600':'400'}}>{ext||'All Formats'}</Text>
      </Pressable>)}
    </View>}
    <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:LINE,paddingLeft:18*scale,minHeight:46*scale}}>
      <Text style={{flex:1,color:INK,fontSize:13*scale}}>{permissionBusy?'Checking access…':(!index&&active)?'Searching…':showingResults?'Search results:  '+displayRows.length:'Search your notebooks and files'}</Text>
      {mode==='stars'&&<View style={{flexDirection:'row',borderRightWidth:1,borderColor:LINE}}>
        {(['Page','File'] as const).map(unit=><Pressable accessibilityRole="radio" accessibilityLabel={unit} accessibilityState={{checked:starUnit===unit}}
         key={unit} onPress={()=>{setStarUnit(unit);setResultPage(0);}} style={{flexDirection:'row',alignItems:'center',gap:6*scale,minHeight:42*scale,paddingHorizontal:12*scale}}>
         <Image source={approvedIcon(starUnit===unit?'B59':'B58')} style={{width:21*scale,height:21*scale}}/>
         <Text style={{color:INK,fontSize:13*scale}}>{unit}</Text>
        </Pressable>)}
      </View>}
      <PrettyResultMenu value={currentMetadata} change={changeMetadata} mode={viewMode} scale={scale}
        onView={m=>{setViewMode(m);setResultPage(0);}} onFilters={()=>{setFilterDetail(null);setPage('filters');}}/>
    </View>
    {(when.kind!=='all'||scope||filter!=='all'||starred||(settings.fuzzy&&showFuzzy)||currentMetadata.sort!=='default'||metadataFilterActive(currentMetadata))&&<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,padding:8,borderBottomWidth:1,borderColor:LINE}}>{when.kind!=='all'&&filterChip(whenLabel(when),()=>pickWhen({kind:'all'}))}{scope&&filterChip(scope.split('/').pop()??'Folder',()=>searchIn(null))}{filter!=='all'&&filterChip(chips.find(c=>c[0]===filter)?.[1]??filter,()=>{setFilter('all');setResultPage(0);})}{starred&&filterChip('Starred pages',()=>{setStarred(false);go(query,when,scope,false);})}{settings.fuzzy&&showFuzzy&&filterChip('Close matches',()=>{setSettings({fuzzy:false});setResultPage(0);})}{currentMetadata.sort!=='default'&&filterChip(currentMetadata.sort==='activity'?(currentMetadata.descending?'Newest first':'Oldest first'):metadataLabel(currentMetadata.sort)+(currentMetadata.descending?' ↓':' ↑'),()=>changeMetadata({...currentMetadata,sort:'default',descending:false}))}{metadataFilterActive(currentMetadata)&&filterChip('Filter: '+metadataLabel(currentMetadata.filter),()=>changeMetadata({...currentMetadata,filter:'none'}))}</View>}
    {metadataLoading&&<Text style={[st.small,{paddingHorizontal:18,paddingVertical:6}]}>Reading saved file metadata…</Text>}{!metadataLoading&&metadataUnknown>0&&<Text style={[st.small,{paddingHorizontal:18,paddingVertical:6}]}>{metadataUnknown} results without the selected metadata.</Text>}
    {!searchDates&&showingResults&&viewMode==='grid'&&visible.length>0&&<>{!!error&&<Text style={[st.small,{paddingHorizontal:18,paddingTop:8}]}>{error}</Text>}{progress&&<Text style={[st.small,{paddingHorizontal:18}]}>{progress.what}… {progress.done} / {progress.total}</Text>}</>}
    {searchDates&&<SearchDateWindow busy={busy} from={when.kind==='custom'?when.from:''} to={when.kind==='custom'?when.to:''} onCancel={()=>setSearchDates(false)} onDone={(from,to)=>{setSearchDates(false);pickWhen({kind:'custom',from,to});}}/>}{showingResults&&viewMode==='grid'&&visible.length>0?<PageGallery index={index} rows={visible.map(row=>({path:row.path,page:Math.max(1,row.page),openPage:row.page,mtime:index?.notes[row.path]?.mtime??index?.marks[row.path+'.mark']?.mtime??index?.files.find(f=>f.path===row.path)?.mtime??row.mtime,at:modified(row),exact:row.page>0,reason:row.starCount?countText(row.starCount):dateReason(row)}))} scale={scale} onOpen={row=>open(row.path,row.openPage)}/>:<ScrollView key={mode+starUnit+format+shown} style={{flex:1}} contentContainerStyle={{flexGrow:1,paddingHorizontal:16*scale}} keyboardShouldPersistTaps="handled">
      {<>
      {!!error&&<Text style={st.p}>{error}</Text>}
      {!allowed&&<><Text style={st.p}>Allow file access to search your notebooks and documents.</Text><Btn label="Allow file access" onPress={()=>setPermissionRetry(n=>n+1)}/></>}
      {progress&&<Text style={st.small}>{progress.what}… {progress.done} / {progress.total}</Text>}
      {showingResults?<>{res?.range&&<Text style={st.h2}>{shortDay(res.range.from)} – {shortDay(res.range.to)}</Text>}{!displayRows.length&&!progress&&granted&&<><Text style={st.p}>No matching results.</Text><Text style={st.small}>Try a different term or remove an applied filter.</Text></>}{viewMode==='grid'?null:visible.map(row=><View key={row.key} style={{flexGrow:1,maxHeight:76*scale}}><PrettyResultRow name={row.name} path={row.path} index={index} mtime={modified(row)} scale={scale}
        icon={row.page>0&&!/[.]note$/i.test(row.path)?'B70':row.icon} trailing={row.starCount?countText(row.starCount):undefined}
        page={row.page>0?row.page:undefined} onPress={()=>open(row.path,row.page)}
        detail={mode==='stars'||(row.nameHit&&mode==='files'&&!res?.range)?undefined:<>{row.pageHit&&res?<Snip segs={snippet(row.body,res.match,res.dayWords)}/>:<Text style={st.rowPath} numberOfLines={2}>{row.body}</Text>}{dateReason(row)&&<Text style={st.small}>{dateReason(row)}</Text>}</>}/>
       {row.page===-1&&<Pressable onPress={()=>searchIn(row.path)}><Text style={st.small}>Search in folder</Text></Pressable>}</View>)}</>:settings.recent.length>0&&<><Label left="Recent searches"/>{settings.recent.map(q=><Pressable key={q} onPress={()=>go(q)} style={st.row}><Image source={approvedIcon('B83')} style={{width:22,height:22,marginRight:12}}/><Text style={st.rowName}>{q}</Text></Pressable>)}</>}
      </>}
    </ScrollView>}
    {!searchDates&&showingResults&&displayRows.length>0&&<PrettyPagination page={shown} total={totalPages} onChange={setResultPage} scale={scale}/> }
    {filterWindow}
  </View>;
}

const st = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#ffffff'},
  h2: {fontSize: 26, fontWeight: '700', color: INK, marginTop: 22, marginBottom: 8},
  p: {fontSize: 19, color: GREY, lineHeight: 28, marginBottom: 10, marginTop: 4},
  small: {fontSize: 17, color: GREY, lineHeight: 25, marginBottom: 8},
  rowWrap: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 8},
  btn: {minHeight: 44, minWidth: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: INK, borderRadius: 4, backgroundColor: '#ffffff', marginRight: 10, marginBottom: 10},
  btnSmall: {minHeight: 48, minWidth: 48, paddingHorizontal: 14, marginBottom: 0},
  btnText: {fontSize: 21, fontWeight: '600', color: INK},
  tick: {flexDirection: 'row', alignItems: 'center', minHeight: 54, marginBottom: 10, marginRight: 22},
  tickText: {fontSize: 20, color: INK},
  lbl: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, marginBottom: 6},
  lblText: {fontSize: 16, letterSpacing: 0, color: GREY, fontWeight: '600'},
  row: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#dddddd'},
  rowName: {fontSize: 21, fontWeight: 'normal', color: INK},
  rowPath: {fontSize: 13, color: GREY, marginTop: 2},
  noteName: {fontSize: 22, fontWeight: 'normal', color: INK},
  pageNo: {fontSize: 20, fontWeight: '700', color: INK, marginRight: 12},
  snip: {fontSize: 13, color: GREY, lineHeight: 16, marginTop: 1},
  hit: {color: INK, fontWeight: '700', textDecorationLine: 'underline'},
});
