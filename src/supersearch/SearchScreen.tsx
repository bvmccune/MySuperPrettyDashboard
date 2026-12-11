/** Integrated Search results with floating filters and shared plugin Settings. */
import {SearchMode,SearchModeSelector,SymbolSelector,rememberSearchMode} from './SearchMode';
import {approvedIcon,ApprovedIcon} from '../approvedIcons';
import {PageGallery} from '../PrettyPageGallery';
import {PrettyDatePickerWindow} from '../PrettyTaskDatePicker';
import {PrettyWindow} from '../PrettyWindow';
import {observeSearchIndex,observeSearchSettings,persistSearchSettings,readSearchSettings,SearchSettingsUpdate} from './SearchSettingsPane';
import {PrettyMetadataControls} from '../PrettyMetadataControls';
import {DEFAULT_METADATA,MetadataCriteria,metadataLabel,metadataFilterActive,relevantMetadata,useNativeResultMetadata} from '../prettyMetadataSort';
import {SearchFolderScope} from './SearchFolderScope';
import {SymbolBoundary} from './SymbolBoundary';
import {SymbolIcon,SymbolDefinition} from './SymbolTeacher';
import {cachedSymbolHits} from '../symbols/historical-search';
import {scanKeywords,KeywordHit} from '../scanner';
import {refreshHeadings,cachedHeadings} from './headings';
import {SymbolPanel} from './SymbolPanel';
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
  inkCounts,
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

const {sameKeyword}=require('../symbols/symbol-keywords');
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
  initialSymbolId?: string;
  onModeChange?: (mode:SearchMode)=>void;
  onNativeSearch?: () => void;
  /** Show shared plugin Settings over this mounted Search visit. */
  onOpenSettings?: (section:'search'|'symbols') => void;
  /** Parent Settings overlay state; keeps consent and symbol data in sync. */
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
const minutes = (ms: number) => (ms < 90000 ? `about ${Math.max(1, Math.round(ms / 1000))} seconds` : `about ${Math.round(ms / 60000)} minutes`);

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
    <Text style={st.snip} numberOfLines={2}>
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

type UnifiedResult={key:string;path:string;page:number;name:string;body:string;icon:ApprovedIcon;mtime:number;nameHit?:NameHit;pageHit?:FileHit['pages'][number]};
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
export function SearchScreen(props: SearchScreenProps): React.JSX.Element {
  const [page, setPage] = useState<'search' | 'filters' | 'symbols'>('search');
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
  const [resultPage,setResultPage]=useState(0);
  const [symbolDefs,setSymbolDefs]=useState<SymbolDefinition[]>([]),[symbolId,setSymbolId]=useState(props.initialSymbolId??''),[symbolHits,setSymbolHits]=useState<KeywordHit[]>([]),[symbolSearched,setSymbolSearched]=useState(false),[symbolBusy,setSymbolBusy]=useState(false);
  const symbolGeneration=useRef(0);
  const [symbolRequest,setSymbolRequest]=useState(!!props.initialSubmit&&!!props.initialSymbolId);
  const symbolState=useRef({definitions:symbolDefs,id:symbolId,searched:symbolSearched,busy:symbolBusy});
  symbolState.current={definitions:symbolDefs,id:symbolId,searched:symbolSearched,busy:symbolBusy};
  const symbolRuntime=require('../symbols/runtime');
  const [viewMode,setViewMode]=useState<'list'|'grid'>('list');

  const {width,height}=useWindowDimensions();
  const scale=Math.max(.8,Math.min(width/760,height/950,1.27));
  const [index, setIndexState] = useState<Index | null>(null);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [metadata,setMetadata]=useState<MetadataCriteria>(DEFAULT_METADATA);
  const [progress, setProgress] = useState<{what: string; done: number; total: number} | null>(null);
  const [query, setQuery] = useState(props.initialQuery?.trim() ?? '');
  const [active, setActive] = useState<Active | null>(()=>props.initialQuery?.trim()||(props.initialSubmit&&props.initialMode==='stars')?{q:props.initialQuery?.trim()??'',when:{kind:'all'},scope:null,starred:false}:null);
  activeRef.current=active;
  const [when, setWhen] = useState<When>({kind: 'all'});
  const [filterDetail,setFilterDetail]=useState<'dates'|'scope'|null>(null);
  const [scope, setScope] = useState<string | null>(null);
  const [starred, setStarred] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [error, setError] = useState('');
  const [allowed, setAllowed] = useState(true);
  const [heads, setHeads] = useState<ListHit[]>([]);
  const [inkAsk, setInkAsk] = useState<{pages: number; per: number} | null>(null);
  const inkAnswer = useRef<((yes: boolean) => void) | null>(null);
  const indexRef = useRef<Index | null>(null);
  const settingsRef = useRef(settings);
  const settingsRevision=useRef(0);
  const settingsOpenRef=useRef(!!props.settingsOpen);settingsOpenRef.current=!!props.settingsOpen;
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
    if(currentMode==='symbols')return;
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
      let askedForInk=false;
      const next = await updateIndex(base, currentMode==='all'||currentMode==='handwriting'?settingsRef.current:{...settingsRef.current,pdfInk:false}, {
        namesOnly:currentMode==='files',
        metadataOnly:currentMode==='keywords'||currentMode==='headings'||(currentMode==='stars'&&!q.trim()),
        fresh,
        isCancelled:()=>!alive.current||gen!==generation.current,
        openFile: open,
        onProgress: (what, done, total) => {if(alive.current&&gen===generation.current)setProgress(total ? {what, done, total} : null);},
        onReady: i=>{if(gen===generation.current)setIndex(i);},
        decideInk: (pages, per) =>
          new Promise<boolean>(resolve => {
            askedForInk=true;
            if(!alive.current||gen!==generation.current||settingsOpenRef.current){resolve(false);return;}
            inkAnswer.current = resolve;
            setInkAsk({pages, per});
          }),
      });
      if(gen===generation.current){refreshedSource.current=source;setIndex(next);
       if(currentMode==='headings'){const result=await refreshHeadings(next,()=>!alive.current||gen!==generation.current,(done,total)=>{if(alive.current&&gen===generation.current)setProgress({what:'Reading native headings',done,total});},fresh);if(alive.current&&gen===generation.current){setHeads(result.rows);if(result.failed)setError(result.failed+' headings could not be read; other results are available.');}}
       else if(currentMode==='all'){const cached=await cachedHeadings(next);if(alive.current&&gen===generation.current)setHeads(cached);}
      }
      // a short first read of PDF handwriting needs no question: it is simply on from now
      if (!askedForInk&&gen===generation.current&&(currentMode==='all'||currentMode==='handwriting')&&alive.current && settingsRef.current.pdfInk === null && inkCounts(next).total) setSettings({pdfInk: true});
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
      if(alive.current&&grantedRef.current&&activeRef.current&&modeRef.current!=='symbols')void refresh();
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
    return ()=>{alive.current=false;inkAnswer.current?.(false);inkAnswer.current=null;};
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{if(!permissionRetry)return;let live=true;setPermissionBusy(true);void grant().then(ok=>{if(live&&alive.current){setAllowed(ok);setGranted(ok);if(ok)setError('');}}).finally(()=>{if(live)setPermissionBusy(false);});return()=>{live=false};},[permissionRetry]);
  const activeSource=active?sourceKey(mode,active.q):null;
  useEffect(()=>{if(granted&&activeSource&&mode!=='symbols'&&refreshedSource.current!==activeSource)void refresh();},[granted,activeSource,mode]);
  useEffect(()=>{
    let live=true;
    if(mode==='symbols'&&page==='search'&&!props.settingsOpen){
      void symbolRuntime.list().then((defs:SymbolDefinition[])=>{
        if(!live)return;
        const available=defs.filter(d=>d.searchable!==false),current=symbolState.current;
        const before=current.definitions.find(d=>d.id===current.id),after=available.find(d=>d.id===current.id);
        setSymbolDefs(available);
        if(current.id&&(!after||(before&&(before.keyword!==after.keyword||before.registerKeyword!==after.registerKeyword)))){
          symbolGeneration.current++;setSymbolHits([]);setSymbolSearched(false);setSymbolBusy(false);setResultPage(0);
          if(!after)setSymbolId('');
          setSymbolRequest(!!after&&(current.searched||current.busy));
        }
      }).catch(()=>{if(live)setError('Private symbol library unavailable.');});
    }
    return()=>{live=false;};
  },[mode,page,props.settingsOpen]);
  const chooseSymbol=(id:string)=>{symbolGeneration.current++;setSymbolId(id);setSymbolHits([]);setSymbolSearched(false);setSymbolBusy(false);setResultPage(0);setError('');setSymbolRequest(true);};
  async function runSymbolSearch(){const def=symbolDefs.find(d=>d.id===symbolId);if(symbolBusy||!granted)return;if(!def){setError('Select a searchable symbol first.');return;}const gen=++symbolGeneration.current;setSymbolBusy(true);setSymbolSearched(true);setError('');setSymbolHits([]);setResultPage(0);try{const cached=await cachedSymbolHits();let hits=cached;let partial=false;if(def.registerKeyword!==false){const native=await scanKeywords(['/storage/emulated/0/Note','/storage/emulated/0/Document'],false);hits=[...hits,...native.hits];partial=native.truncated;}if(alive.current&&gen===symbolGeneration.current){const unique=new Map<string,KeywordHit>();for(const hit of hits)if(sameKeyword(hit.keyword,def.keyword))unique.set(JSON.stringify([hit.file,hit.page]),hit);setSymbolHits([...unique.values()].sort((a,b)=>b.mtime-a.mtime||a.file.localeCompare(b.file)||a.page-b.page));if(partial)setError('Some notebooks were not scanned; results may be incomplete.');}}catch{if(alive.current&&gen===symbolGeneration.current)setError('Symbol search could not be completed.');}finally{if(alive.current&&gen===symbolGeneration.current)setSymbolBusy(false);}}
  useEffect(()=>{if(granted&&mode==='symbols'&&symbolRequest&&symbolDefs.some(d=>d.id===symbolId)){setSymbolRequest(false);void runSymbolSearch();}},[granted,mode,symbolDefs,symbolId,symbolRequest]);
  const changeMode=(m:SearchMode)=>{if(m===modeRef.current)return;inkAnswer.current?.(false);inkAnswer.current=null;setInkAsk(null);symbolGeneration.current++;setSymbolBusy(false);setSymbolSearched(false);setSymbolHits([]);generation.current++;modeRef.current=m;setMode(m);rememberSearchMode(m);props.onModeChange?.(m);const q=hasTextQuery(m)&&hasTextQuery(mode)?query:'';setQuery(q);setActive(m==='stars'||q.trim()?{q,when:{kind:'all'},scope:null,starred:false}:null);setError('');setResultPage(0);refreshedSource.current=null;indexRef.current=null;setIndexState(null);setHeads([]);setFilter('all');setStarred(false);setWhen({kind:'all'});setScope(null);setSearchDates(m==='dates');setSymbolRequest(m==='symbols'&&!!symbolId);};
  // The results follow the index (it grows while reading) and the options, without losing the chosen chip.
  const res = useMemo(
    () => (index && active && mode!=='symbols' ? search(index, active.q, {mode,when: active.when, settings, headings: heads, scope: active.scope, starred: active.starred}) : null),
    [index, active, mode, settings.fuzzy, settings.added, settings.sort, settings.monthFirst, heads], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // A date picker can open before an active search has populated the index.
  // Reuse the last metadata snapshot for activity dots, without OCR.
  const [dateIndex,setDateIndex]=useState<Index|null>(null);
  useEffect(()=>{if(!searchDates&&!(page==='filters'&&filterDetail==='dates'))return;let live=true;void loadModeIndex('stars').then(i=>{if(live)setDateIndex(i);}).catch(()=>{});return()=>{live=false;};},[searchDates,page,filterDetail]);
  const busy = useMemo(() => ((searchDates||(page==='filters'&&filterDetail==='dates'))&&(dateIndex||index) ? busyDays(dateIndex&&dateIndex.files.length?dateIndex:index??dateIndex!) : new Set<DayKey>()), [searchDates,page,filterDetail,index,dateIndex, settings.monthFirst]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (q: string, w: When = when, sc: string | null = scope, star: boolean = starred) => {
    setQuery(q);
    setResultPage(0);
    const t = q.trim();
    if (t) setSettings(current=>({recent:[t,...current.recent.filter(x=>x.toLowerCase()!==t.toLowerCase())].slice(0,8)}));
    if (!t && w.kind === 'all' && (!sc||(mode!=='all'&&mode!=='files')) && !star && mode!=='stars') {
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
    if(mode==='symbols'){setResultPage(0);return;}
    go(query, w);
  };
  const searchIn = (path: string | null) => {
    setScope(path);
    if(mode==='symbols'){setResultPage(0);return;}
    go(query, when, path);
  };
  const open = (path: string, page: number) => {
    if (page < 0) return props.openFolder(path);
    const how = openHow(path);
    if (how === 'api') props.openFile(path, page);
    else if (how === 'viewer') props.openDocument(path);
    else props.openFolder(parentOf(path));
  };

  const selectedSymbol=symbolDefs.find(d=>d.id===symbolId);
  const closeWindow=()=>{setFilterDetail(null);setPage('search');};
  const openSettings=()=>{
    // Do not leave the index queue waiting for a consent prompt hidden by the
    // Settings overlay. Dismissing this prompt is not a saved OCR preference.
    settingsOpenRef.current=true;
    const resolve=inkAnswer.current;inkAnswer.current=null;setInkAsk(null);resolve?.(false);
    props.onOpenSettings?.(mode==='symbols'?'symbols':'search');
  };
  const back=()=>{if(page==='filters'&&filterDetail){setFilterDetail(null);return;}if(page!=='search'){closeWindow();return;}if(searchDates){setSearchDates(false);return;}if(inkAsk){answerInk(false);return;}(props.onBack??props.onClose)();};
  const answerInk=(yes:boolean)=>{const resolve=inkAnswer.current;inkAnswer.current=null;setInkAsk(null);const next={...settingsRef.current,pdfInk:yes};settingsRef.current=next;setSettingsState(next);void persistSearchSettings({pdfInk:yes}).catch(()=>{});resolve?.(yes);};
  useEffect(()=>{if(props.settingsOpen){const resolve=inkAnswer.current;inkAnswer.current=null;setInkAsk(null);resolve?.(false);}},[props.settingsOpen]);
  useEffect(()=>{props.onBackHandler?.(back);return()=>props.onBackHandler?.(null);},[page,filterDetail,searchDates,inkAsk,props.onBackHandler,props.onBack,props.onClose]);
  const baseRows=useMemo(()=>{
    if(mode!=='symbols')return resultOrder(unifiedResults(res,filter,index,mode),settings.sort) as UnifiedResult[];
    const range=whenRange(when);
    return symbolHits.filter(h=>{
      if(scope&&h.file!==scope&&!h.file.startsWith(scope+'/'))return false;
      if(!range)return true;
      const day=h.mtime>0?keyOf(new Date(h.mtime)):null;
      return !!day&&day>=range.from&&day<=range.to;
    }).sort((a,b)=>settings.sort==='newest'?b.mtime-a.mtime||a.file.localeCompare(b.file)||a.page-b.page:a.file.localeCompare(b.file)||a.page-b.page)
    .map(h=>({key:'symbol:'+h.file+':'+h.page,path:h.file,page:h.page,name:h.file.split('/').pop()??h.file,body:selectedSymbol?.name??selectedSymbol?.keyword??'',icon:'A01' as ApprovedIcon,mtime:h.mtime} as UnifiedResult));
  },[res,filter,index,mode,symbolHits,scope,selectedSymbol,when,settings.sort]);
  const currentMetadata=useMemo(()=>metadata.sort==='default'&&settings.sort==='newest'?{...metadata,sort:'activity' as const,descending:true}:metadata,[metadata,settings.sort]);
  const metadataFields=relevantMetadata(baseRows,true);
  const changeMetadata=(next:MetadataCriteria)=>{setMetadata(next);setResultPage(0);const sort=next.sort==='activity'&&next.descending?'newest':'best';if(settings.sort!==sort)setSettings({sort});};
  const {rows,loading:metadataLoading,unknown:metadataUnknown}=useNativeResultMetadata(baseRows,currentMetadata,index);
  const dateReason=(row:UnifiedResult)=>res?.range?(row.nameHit?.why??row.pageHit?.chips.filter(c=>!c.t.startsWith('⛤')).map(c=>c.t).join(' · ')):undefined;
  const showingResults=mode==='symbols'?symbolSearched:!!res;
  const displayRows:UnifiedResult[]=viewMode==='grid'?galleryRows(rows):rows;
  const perPage=9,totalPages=Math.max(1,Math.ceil(displayRows.length/perPage)),shown=Math.min(resultPage,totalPages-1);
  const visible=viewMode==='grid'?displayRows.slice(shown*perPage,(shown+1)*perPage):displayRows;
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
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={st.small}>Filters apply immediately.</Text><Btn small label="Reset filters" onPress={()=>{setFilterDetail(null);setWhen({kind:'all'});setScope(null);setStarred(false);setFilter('all');setSettings({fuzzy:false,sort:'best'});setMetadata(DEFAULT_METADATA);setResultPage(0);if(mode!=='symbols')go(query,{kind:'all'},null,false);}}/></View>
    <Label left={mode==='symbols'?'Notebook modified date':mode==='files'?'File modified date':'When'}/>
    {([{kind:'all'},{kind:'week'},{kind:'month'}] as When[]).map(w=>radio(whenLabel(w),when.kind===w.kind,()=>pickWhen(w),w.kind))}
    {radio(when.kind==='custom'?whenLabel(when):'Choose dates…',when.kind==='custom',chooseDates,'custom')}{filterDetail==='dates'&&<SearchDateWindow busy={busy} from={when.kind==='custom'?when.from:''} to={when.kind==='custom'?when.to:''} onCancel={()=>setFilterDetail(null)} onDone={(from,to)=>{pickWhen({kind:'custom',from,to});setFilterDetail(null);}}/>}
    <PrettyMetadataControls value={currentMetadata} onChange={changeMetadata} fields={metadataFields} search defaultLabel={mode==='symbols'?'Notebook name':'Best match'} scale={scale}/>
    {showFuzzy&&<Tick on={settings.fuzzy} label="Close matches" onPress={()=>{setSettings({fuzzy:!settings.fuzzy});setResultPage(0);}}/>}
    {mode==='all'&&<Tick on={starred} label="Starred pages" onPress={()=>{setStarred(!starred);go(query,when,scope,!starred);}}/>}
    {!!filterKinds.length&&<><Label left="Content"/>{([['all','Everything'],...chips] as [Filter,string][]).filter(([f])=>filterKinds.includes(f)).map(([f,l])=>radio(l,filter===f,()=>{setFilter(f);setResultPage(0);},f))}</>}
    <Label left="Folder scope"/><View style={{flexDirection:'row',alignItems:'center',minHeight:56}}><Pressable accessibilityRole="button" accessibilityLabel="Choose folder scope" onPress={()=>setFilterDetail(d=>d==='scope'?null:'scope')} style={{flex:1,flexDirection:'row',alignItems:'center',paddingVertical:12}}><Image source={approvedIcon('B02')} style={{width:24,height:24,marginRight:12}}/><Text style={[st.rowName,{flex:1}]} numberOfLines={2}>{scope?scope.replace(/^\/storage\/emulated\/0\//,''):'All folders'}</Text><Image source={approvedIcon('B22')} style={{width:22,height:22}}/></Pressable>{scope&&action('B57','Clear folder scope',()=>searchIn(null))}</View>{filterDetail==='scope'&&<SearchFolderScope initial={scope} notebooksOnly={mode==='symbols'} onCancel={()=>setFilterDetail(null)} onSelect={path=>{searchIn(path);setFilterDetail(null);}}/>}
   </ScrollView></PrettyWindow>:null;
  const symbolWindow=page==='symbols'?<PrettyWindow title="Symbol management" testID="search-symbol-window" onClose={closeWindow}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18}}><SymbolBoundary onClose={closeWindow}><SymbolPanel/></SymbolBoundary></ScrollView></PrettyWindow>:null;
  return <View style={st.screen}>
    <PrettyScreenHeader title="Search" left={{label:'Close',icon:'B57',onPress:props.onBack??props.onClose}} right={{label:'Settings',icon:'B17',onPress:openSettings,disabled:!props.onOpenSettings}}/>
    <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:INK,minHeight:52}}>
      <SearchModeSelector mode={mode} onChange={changeMode}/>
      {mode==='symbols'?<SymbolSelector value={symbolId} onChange={chooseSymbol} definitions={symbolDefs} onManage={()=>setPage('symbols')}/>:<TextInput accessibilityLabel="Search query" value={query} onChangeText={setQuery} onSubmitEditing={()=>{setSearchDates(false);go(query);}} placeholder={mode==='dates'?'Choose a date':'Search'} placeholderTextColor="#777" returnKeyType="search" autoCorrect={false} autoCapitalize="none" style={{flex:1,minWidth:0,fontSize:21,color:INK,paddingHorizontal:12}}/>}
      {!!query&&action('B56','Clear search',()=>go(''))}
      {mode!=='symbols'&&action('A01','Symbol search',()=>changeMode('symbols'))}
      {mode==='dates'&&action('B13','Choose dates',()=>setSearchDates(v=>!v))}{action('B16','Search',()=>mode==='symbols'?void runSymbolSearch():mode==='dates'&&!query&&when.kind==='all'?setSearchDates(true):(setSearchDates(false),go(query)),true)}

    </View>
    <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:LINE,paddingLeft:14,minHeight:48}}>
      <Text style={[st.rowPath,{flex:1}]}>{permissionBusy?'Checking access…':symbolBusy||(!index&&active)?'Searching…':showingResults?pl(displayRows.length,viewMode==='grid'?'preview':'result'):'Search your notebooks and files'}</Text>
      {<>{action('B35','Filter / Sort',()=>{setFilterDetail(null);setPage('filters');})}{showingResults&&<PrettyResultViewControls mode={viewMode} scale={scale} onChange={m=>{setViewMode(m);setResultPage(0);}}/>}</>}
    </View>
    {(when.kind!=='all'||scope||filter!=='all'||starred||(settings.fuzzy&&showFuzzy)||currentMetadata.sort!=='default'||metadataFilterActive(currentMetadata))&&<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,padding:8,borderBottomWidth:1,borderColor:LINE}}>{when.kind!=='all'&&filterChip(whenLabel(when),()=>pickWhen({kind:'all'}))}{scope&&filterChip(scope.split('/').pop()??'Folder',()=>searchIn(null))}{filter!=='all'&&filterChip(chips.find(c=>c[0]===filter)?.[1]??filter,()=>{setFilter('all');setResultPage(0);})}{starred&&filterChip('Starred pages',()=>{setStarred(false);go(query,when,scope,false);})}{settings.fuzzy&&showFuzzy&&filterChip('Close matches',()=>{setSettings({fuzzy:false});setResultPage(0);})}{currentMetadata.sort!=='default'&&filterChip(currentMetadata.sort==='activity'?(currentMetadata.descending?'Newest first':'Oldest first'):metadataLabel(currentMetadata.sort)+(currentMetadata.descending?' ↓':' ↑'),()=>changeMetadata({...currentMetadata,sort:'default',descending:false}))}{metadataFilterActive(currentMetadata)&&filterChip('Filter: '+metadataLabel(currentMetadata.filter),()=>changeMetadata({...currentMetadata,filter:'none'}))}</View>}
    {metadataLoading&&<Text style={[st.small,{paddingHorizontal:18,paddingVertical:6}]}>Reading saved file metadata…</Text>}{!metadataLoading&&metadataUnknown>0&&<Text style={[st.small,{paddingHorizontal:18,paddingVertical:6}]}>{metadataUnknown} results without the selected metadata.</Text>}
    {inkAsk&&<View style={{padding:14,borderBottomWidth:1,borderColor:LINE}}><Text style={st.rowName}>Search handwritten PDF annotations?</Text><Text style={st.small}>{pl(inkAsk.pages,'page')} to read · {minutes(inkAsk.per*inkAsk.pages)}. Other results are available now.</Text><View style={st.rowWrap}><Btn filled label="Read annotations" onPress={()=>answerInk(true)}/><Btn label="Not now" onPress={()=>answerInk(false)}/></View></View>}
    {!searchDates&&showingResults&&viewMode==='grid'&&visible.length>0&&<>{!!error&&<Text style={[st.small,{paddingHorizontal:18,paddingTop:8}]}>{error}</Text>}{progress&&<Text style={[st.small,{paddingHorizontal:18}]}>{progress.what}… {progress.done} / {progress.total}</Text>}</>}
    {searchDates&&<SearchDateWindow busy={busy} from={when.kind==='custom'?when.from:''} to={when.kind==='custom'?when.to:''} onCancel={()=>setSearchDates(false)} onDone={(from,to)=>{setSearchDates(false);pickWhen({kind:'custom',from,to});}}/>}{showingResults&&viewMode==='grid'&&visible.length>0?<PageGallery rows={visible.map(row=>({path:row.path,page:Math.max(1,row.page),openPage:row.page,mtime:index?.notes[row.path]?.mtime??index?.marks[row.path+'.mark']?.mtime??index?.files.find(f=>f.path===row.path)?.mtime??row.mtime,at:row.mtime,exact:row.page>0,reason:dateReason(row)}))} scale={scale} onOpen={row=>open(row.path,row.openPage)}/>:<ScrollView contentContainerStyle={{padding:18,paddingBottom:30}} keyboardShouldPersistTaps="handled">
      {<>
      {!!error&&<Text style={st.p}>{error}</Text>}
      {!allowed&&<><Text style={st.p}>Allow file access to search your notebooks and documents.</Text><Btn label="Allow file access" onPress={()=>setPermissionRetry(n=>n+1)}/></>}
      {progress&&<Text style={st.small}>{progress.what}… {progress.done} / {progress.total}</Text>}
      {symbolBusy&&<Text style={st.small}>Reading symbol index…</Text>}
      {showingResults?<>{res?.range&&<Text style={st.h2}>{shortDay(res.range.from)} – {shortDay(res.range.to)}</Text>}{!rows.length&&!progress&&!symbolBusy&&granted&&<><Text style={st.p}>No matching results.</Text><Text style={st.small}>Try a different term or remove an applied filter.</Text></>}{viewMode==='grid'?null:visible.map(row=><View key={row.key} style={{position:'relative'}}><Pressable onPress={()=>open(row.path,row.page)} style={{minHeight:68,paddingVertical:9,flexDirection:'row',alignItems:'center'}}>{mode==='symbols'&&selectedSymbol?<SymbolIcon symbol={selectedSymbol}/>:<Image source={approvedIcon(row.icon)} style={{width:26,height:26,marginRight:12}} resizeMode="contain"/>}<View style={{flex:1,minWidth:0}}><Text style={st.noteName} numberOfLines={1}>{row.name}</Text>{row.pageHit&&res?<Snip segs={snippet(row.body,res.match,res.dayWords)}/>:<Text style={st.rowPath} numberOfLines={2}>{row.body}</Text>}{dateReason(row)&&<Text style={st.small}>{dateReason(row)}</Text>}</View>{row.page>0&&<Text style={st.pageNo}>Page {row.page}</Text>}</Pressable>{row.page===-1&&<Pressable onPress={()=>searchIn(row.path)}><Text style={st.small}>Search in folder</Text></Pressable>}<DottedRule/></View>)}</>:mode!=='symbols'&&settings.recent.length>0&&<><Label left="Recent searches"/>{settings.recent.map(q=><Pressable key={q} onPress={()=>go(q)} style={st.row}><Image source={approvedIcon('B83')} style={{width:22,height:22,marginRight:12}}/><Text style={st.rowName}>{q}</Text></Pressable>)}</>}
      </>}
    </ScrollView>}
    {!searchDates&&showingResults&&viewMode==='grid'&&rows.length>0&&<PrettyPagination page={shown} total={totalPages} onChange={setResultPage} scale={scale}/> }
    {filterWindow}{symbolWindow}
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
  rowPath: {fontSize: 16, color: GREY, marginTop: 2},
  noteName: {fontSize: 22, fontWeight: 'normal', color: INK},
  pageNo: {fontSize: 20, fontWeight: '700', color: INK, marginRight: 12},
  snip: {fontSize: 18, color: GREY, lineHeight: 26, marginTop: 6},
  hit: {color: INK, fontWeight: '700', textDecorationLine: 'underline'},
});
