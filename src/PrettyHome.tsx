/**
 * SmartyNote — Manta home.
 * One non-scrolling screen, two equal-height bands; no floating OS overlay.
 * The visually themed icons are intentional custom artwork.
 *
 * Calendar: owner's existing read-only feed, not native event mirroring.
 * To-do: owner's real Supernote Cloud tasks, never a second task database.
 */
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {
  AppState,DeviceEventEmitter,Image,ImageSourcePropType,Keyboard,Modal,NativeModules,
  ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View,useWindowDimensions,
} from 'react-native';
import {DashboardConfig,ShortcutItem} from './config';
import {leavePlugin} from './bubble';
import {launchApp,openNativeFavorites,openFile,openFolder,openVerifiedTaskPage} from './open';
import {readRecentDetailed,invalidateRecentCache,currentRecentSnapshot} from './recent';
import {dayKey,dueBucket} from './relay';
import {loadPrettyPrefs,PrettyPrefs,quickIcon,savePrettyPrefs,loadPrettyPrefsStrict,normalPretty} from './prettyPrefs';
import {readCachedNativeSupernoteTasks,readNativeSupernoteTasks,updateNativeTodo,createNativeTodo,readNativeTaskLists,NativeTodo,currentNativeTaskSnapshot,nativeTaskSnapshotFresh} from './prettyCloud';
import {noteStableFileId,taskPageIndex} from './notepage';
import {resolveTaskNote} from './prettyTaskLink';
import {
  AgendaEvent,CalendarResult,CALENDAR_REFRESH_MS,dateKey,dayLabel,
  agendaNavigation,addCalendarDays,agendaFromFeed,eventTimeRange,eventDuration,
  currentCalendar,loadCalendarCache,refreshCalendar,loadCalendarTitleAlias,
} from './prettyCalendar';
import {AgendaRow,Conflict,HomeAgendaList,hasTimeConflict} from './PrettyAgenda';
import {PrettyNoteCreate} from './PrettyNoteCreate';
import {PrettyScreenHeader,PrettyDateNav} from './PrettyScreen';
import {ready} from './perf';
import {PrettyFitList} from './PrettyFitList';
import {quickRows,hiddenQuickPins,quickMoveTarget,swapQuickPins} from './prettyQuickLayout';
import {DESIGN,dashboardFont,DashboardWeight,LONG_PRESS_MS} from './prettyDesign';
import {DottedRule,HeavyRule} from './PrettyDivider';
import {PrettyTaskDatePicker,taskDatePickerGeometry} from './PrettyTaskDatePicker';
import {INK,PAPER,DARK_GRAY,LIGHT_GRAY} from './prettyPalette';
import {PrettyQuickEditor} from './PrettyQuickEditor';
import {BUILD_LABEL} from './prettyBuild';
import {SearchScreen} from './supersearch/SearchScreen';
import {approvedIcon,ApprovedIcon} from './approvedIcons';
import {SearchMode,SearchModeSelector,loadSearchMode} from './supersearch/SearchMode';
import {PrettyRecentPages} from './PrettyRecentPages';
import {PrettyWindow} from './PrettyWindow';
import {NativePrompt} from './PrettyNativeControls';
import {PrettySettings,SettingsSection} from './PrettySettings';
import {useRecognition} from './prettyResultInfo';

const {DashboardNative}=NativeModules;
const NOTE_ROOT='/storage/emulated/0/Note';
const FONT='GoogleSansFlex';
const APPS={
  calendar:'com.ratta.supernote.calendar/com.ratta.supernote.calendar.MainActivity',
  todo:'com.ratta.supernote.task/com.ratta.supernote.task.TaskActivity',
  search:'com.ratta.search/com.ratta.search.MainActivity',
};
const WEEK=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const FILE_RE=/\.(note|pdf|epub|cbz|xps|fb2)$/i;
type IconName='task-notebook'|'check-circle'|'new-note'|'file'|'files'|'calendar'|'recent'|'search'|'stars'|'settings'|'charging'|'notebook'|'plus'|'refresh'|'back'|'lizard'|'plants'|'rocks'|'coffee'|'wifi'|'wifi-off'|'keywords'|'battery'|'calendar-dot'|'open-notebook'|'auto-refresh'|'stars-filled';
const IMAGES:Record<IconName,ImageSourcePropType>={
  'task-notebook':approvedIcon('B15'),
  'check-circle':approvedIcon('B11'),
  'new-note':approvedIcon('B12'),
  'file':approvedIcon('B70'),
  'files':approvedIcon('B02'),
  'calendar':approvedIcon('B13'),
  'recent':approvedIcon('B83'),
  'search':approvedIcon('B16'),
  'stars':approvedIcon('B05'),
  'stars-filled':approvedIcon('B69'),
  'settings':approvedIcon('B17'),
  'charging':approvedIcon('B03'),
  'notebook':approvedIcon('B15'),
  'plus':approvedIcon('B23'),
  'refresh':approvedIcon('B06'),
  'back':approvedIcon('B21'),
  'lizard':approvedIcon('A06'),
  'plants':approvedIcon('A04'),
  'rocks':approvedIcon('A05'),
  'coffee':approvedIcon('A03'),
  'wifi':approvedIcon('B20'),
  'wifi-off':approvedIcon('B67'),
  'keywords':approvedIcon('B09'),
  'battery':require('../assets/pretty/B01-frame.png'),
  'calendar-dot':approvedIcon('B10'),
  'open-notebook':approvedIcon('B18'),
  'auto-refresh':approvedIcon('B14'),
};
type Overlay='search'|'recent'|'agenda'|'new-note'|'quick-edit'|'quick-remove'|'quick-link'|'task-create'|'task-edit'|'task-move'|'task-delete'|null;
type Task=NativeTodo;
interface CreatedNote {path:string;createdAt:number;mtime?:number}
let createdSnapshot:CreatedNote[]=[];
let createdIncomplete=false;
let createdAt=0;
let createdPending:Promise<CreatedNote[]>|null=null;
function getCreatedNotes(force=false):Promise<CreatedNote[]>{
 if(createdPending)return createdPending;
 if(!force&&createdAt>0&&Date.now()-createdAt<60000)return Promise.resolve(createdSnapshot);
 createdPending=(async()=>{
  const queue=[NOTE_ROOT],seen=new Set<string>(),notes:CreatedNote[]=[];
  let incomplete=false;
  while(queue.length&&seen.size<250){
   const dir=queue.shift()!;if(seen.has(dir))continue;seen.add(dir);
   try{
    const list:Array<{path:string;name:string;isDir:boolean;noteCreatedAt?:number;mtime?:number}>=await DashboardNative.listDir(dir);
    if(!Array.isArray(list))throw Error('Invalid directory');
    for(const item of list){
     if(!item.path.startsWith(dir+'/')||item.path.slice(dir.length+1).includes('/')||item.path.split('/').some(p=>p==='..'||p==='.'))continue;
     if(item.isDir&&!item.name.startsWith('.'))queue.push(item.path);
     else if(!item.isDir&&/\.note$/i.test(item.name)&&typeof item.noteCreatedAt==='number'&&Number.isFinite(item.noteCreatedAt)&&item.noteCreatedAt>0)notes.push({path:item.path,createdAt:item.noteCreatedAt,mtime:item.mtime});
    }
   }catch{incomplete=true;}
  }
  if(queue.length)incomplete=true;
  createdIncomplete=incomplete;
  const merged=incomplete?[...new Map([...createdSnapshot,...notes].map(n=>[n.path,n])).values()]:notes;
  createdSnapshot=merged.sort((a,b)=>b.createdAt-a.createdAt);
  createdAt=Date.now();return createdSnapshot;
 })().finally(()=>{createdPending=null;});
 return createdPending;
}
interface FileInfo {mtime?:number;createdAt?:number}
const DATE_COLOR=INK;
const RULE=DARK_GRAY;

function Glyph({name,size=27,tintColor,flipHorizontal=false}:{
  name:IconName|ApprovedIcon;size?:number;tintColor?:string;flipHorizontal?:boolean;
}){
  return <Image source={/^[AB]\d{2}$/.test(name)?approvedIcon(name as ApprovedIcon):IMAGES[name as IconName]} resizeMode="contain"
    style={{width:size,height:size,tintColor,transform:flipHorizontal?[{scaleX:-1}]:undefined}}/>;
}
// Use the same saved-header recognition test as Search and Recent results.
function HomeRecentGlyph({path,mtime,size}:{path:string;mtime:number;size:number}){
  const ocr=useRecognition(path,mtime);
  return <Glyph name={/\.note$/i.test(path)?ocr?'auto-refresh':'notebook':'file'} size={size}/>;
}
function Txt({children,size=17,bold=false,muted=false,lines,style,weight,native=false}:{
  children:React.ReactNode;size?:number;bold?:boolean;muted?:boolean;
  lines?:number;style?:any;weight?:DashboardWeight;native?:boolean;
}){
  return <Text numberOfLines={lines} ellipsizeMode="tail"
    style={[{fontFamily:native?undefined:weight?dashboardFont(weight):FONT,fontSize:size,fontWeight:native?(bold||(weight??0)>=600?'600':weight===500?'500':'400'):weight?'normal':bold?'600':'400',
      color:muted?DATE_COLOR:INK,includeFontPadding:false},style]}>{children}</Text>;
}
function IconTap({icon,label,onPress,size=27,flipHorizontal=false}:{
  icon:IconName|ApprovedIcon;label:string;onPress:()=>void;size?:number;flipHorizontal?:boolean;
}){
  return <TouchableOpacity onPress={onPress} accessibilityRole="button"
    accessibilityLabel={label} hitSlop={{top:10,bottom:10,left:10,right:10}}
    style={{height:size+12,width:size+13,alignItems:'center',justifyContent:'center'}}>
    <Glyph name={icon} size={size} flipHorizontal={flipHorizontal}/>
  </TouchableOpacity>;
}
const CIRCLE=48;
function SectionTitle({icon,label,scale,action,actionLabel,extra,actionAccessibilityLabel,aboveAction,extraAccessibilityLabel,extraAction,secondaryAction,actionId,actionDisabled=false}:{
  icon:IconName;label:string;scale:number;action?:()=>void;
  actionLabel?:string;extra?:string;actionAccessibilityLabel?:string;aboveAction?:string;extraAccessibilityLabel?:string;extraAction?:()=>void;secondaryAction?:{label:string;placeholder:ApprovedIcon;onPress:()=>void;disabled?:boolean};actionId?:ApprovedIcon;actionDisabled?:boolean;
}){
  const circle=CIRCLE*scale,fs=DESIGN.heading*scale;
  return <View style={{height:DESIGN.headingHeight*scale,flexDirection:'row',alignItems:'center',minWidth:0}}>
    <View style={{height:circle,width:circle,alignItems:'center',justifyContent:'center',marginRight:6*scale}}>
      <Glyph name={icon} size={circle*120/113}/>
    </View>
    <Txt size={fs} weight={650} lines={1} style={{flexShrink:1}}>{label}</Txt>
    {!!extra&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={extraAccessibilityLabel??extra+' additional events'}
      onPress={extraAction??action} style={{paddingHorizontal:4*scale,paddingVertical:8*scale}}>
      <Txt size={DESIGN.overflow*scale} weight={700}>{extra}</Txt>
    </TouchableOpacity>}
    <View style={{flex:1}}/>
    {!!action&&<TouchableOpacity accessibilityRole="button"
      disabled={actionDisabled} accessibilityState={{disabled:actionDisabled}}
      accessibilityLabel={actionAccessibilityLabel??actionLabel+' '+label} onPress={action}
      hitSlop={{top:8,bottom:8,left:7,right:7}} style={{marginLeft:7*scale,alignItems:'flex-end'}}>
      {!!aboveAction&&<Txt size={(aboveAction.includes('+')?DESIGN.overflow:DESIGN.action)*scale} weight={aboveAction.includes('+')?700:600}>{aboveAction}</Txt>}
      {actionId?<Glyph name={actionId} size={25*scale}/>:<Txt size={DESIGN.action*scale} weight={500}>{actionLabel}</Txt>}
    </TouchableOpacity>}
    {secondaryAction&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={secondaryAction.label} disabled={secondaryAction.disabled} onPress={secondaryAction.onPress} style={{paddingHorizontal:6*scale,paddingVertical:8*scale,opacity:secondaryAction.disabled?0.4:1}}><Glyph name={secondaryAction.placeholder} size={25*scale}/></TouchableOpacity>}
  </View>;
}
function keyOf(d:Date){return dayKey(d);}
function mondayOf(d:Date){
  const v=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  v.setDate(v.getDate()-((v.getDay()+6)%7));return v;
}
function fileTitle(path:string){
  return path.split('/').pop()?.replace(/\.(note|pdf|epub|cbz|xps|fb2)$/i,'')||path;
}
function dateSmall(time?:number){
  if(!time||!Number.isFinite(time))return '';
  const d=new Date(time);return (d.getMonth()+1)+'/'+d.getDate();
}
function clockSmall(time?:number){
  if(!time||!Number.isFinite(time))return '';
  return new Date(time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}
function dateAndTime(time?:number){return time?dateSmall(time)+' '+clockSmall(time).toLowerCase():'';}
function dateLong(now:Date){
  return now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
}
function timeLong(now:Date){
  return now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true}).replace(/\u202f/g,' ');
}
function sortTasks(data:Task[],now:Date):Task[]{
  const rank:Record<string,number>={overdue:0,today:1,tomorrow:2,week:3,later:4,none:5};
  return [...data].sort((a,b)=>
    rank[dueBucket(a.due,now)]-rank[dueBucket(b.due,now)]||
    (a.due??'9999').localeCompare(b.due??'9999')||a.title.localeCompare(b.title));
}
function dueShort(due:string):string{
  const pieces=due.slice(0,10).split('-');
  return pieces.length===3?pieces[1]+'/'+pieces[2]:due;
}

export function PrettyHome({config,nonce,onSettings}:{
  config:DashboardConfig|null;nonce:number;onSettings:()=>void;
}):React.JSX.Element{
  const {width,height}=useWindowDimensions();
  const s=Math.max(0.8,Math.min(width/760,height/950,1.27));
  const [prefs,setPrefs]=useState<PrettyPrefs|null>(null);
  // The retired plugin text-size preference must not keep scaling any view.
  const fontBoost=1;
  const body=DESIGN.body*s*fontBoost;
  // Native-reference proportions use screen width independently of dashboard typography.
  const taskDialogScale=Math.min(width/760,1.5);
  const td=taskDialogScale;
  const dateDialog=taskDatePickerGeometry(width,height);
  const secondary=DESIGN.secondary*s*fontBoost;
  const [now,setNow]=useState(()=>new Date());
  const [selectedDay,setSelectedDay]=useState(()=>dateKey(new Date()));
  const [agendaStart,setAgendaStart]=useState(()=>dateKey(new Date()));
  const [battery,setBattery]=useState<{level:number;charging:boolean}|null>(null);
  const [network,setNetwork]=useState<{wifi:boolean}|null>(null);
  const [recent,setRecent]=useState<string[]>(()=>currentRecentSnapshot?.()?.paths.filter(p=>FILE_RE.test(p))??[]);
  const [recentMode,setRecentMode]=useState<'opened'|'modified'>(()=>currentRecentSnapshot?.()?.mode??'modified');
  const [tasks,setTasks]=useState<Task[]>(()=>currentNativeTaskSnapshot?.()?.tasks??[]);
  const [taskError,setTaskError]=useState('');
  const [taskLoading,setTaskLoading]=useState(()=>!currentNativeTaskSnapshot?.());
  const [taskFresh,setTaskFresh]=useState(()=>nativeTaskSnapshotFresh?.()??false);
  const taskReadPending=useRef(false);
  const lastRecentRead=useRef(0);
  const [fileInfo,setFileInfo]=useState<Record<string,FileInfo>>({});
  const metadataReads=useRef(new Map<string,{at:number;rows:Array<{path:string;mtime:number;createdAt?:number}>}>());
  const metadataRefresh=useRef(0);
  const [createdNotes,setCreatedNotes]=useState<CreatedNote[]>(()=>createdSnapshot);
  const [createdDays,setCreatedDays]=useState<Set<string>>(()=>new Set(createdSnapshot.map(n=>dateKey(new Date(n.createdAt)))));
  const [calendar,setCalendar]=useState<CalendarResult>(()=>currentCalendar());
  const [taskBusy,setTaskBusy]=useState(false);
  const taskMutation=useRef(false);
  const taskReadGeneration=useRef(0);
  const [editingTask,setEditingTask]=useState<Task|null>(null);
  const [linkFailure,setLinkFailure]=useState<Task|null>(null);
  const [taskLists,setTaskLists]=useState<{id:string;name:string}[]>([]);
  const [dashboardTaskLists,setDashboardTaskLists]=useState<{id:string;name:string}[]>([]);
  const refreshTaskListLabels=useCallback((items:Task[],generation:number)=>{
    if(!items.some(item=>!!item.listId)){setDashboardTaskLists([]);return;}
    void readNativeTaskLists().then(lists=>{
      if(generation===taskReadGeneration.current)setDashboardTaskLists(old=>JSON.stringify(old)===JSON.stringify(lists)?old:lists);
    }).catch(()=>{if(generation===taskReadGeneration.current)setDashboardTaskLists([]);});
  },[]);
  const [selectedTask,setSelectedTask]=useState<string|null>(null);
  const [listsReady,setListsReady]=useState(false);
  const [createUncertain,setCreateUncertain]=useState(false);
  const [listsLoading,setListsLoading]=useState(false);
  const [createList,setCreateList]=useState('');
  const [choosingList,setChoosingList]=useState(false);
  const createVisit=useRef(0);
  const [editTitle,setEditTitle]=useState('');
  const [editDue,setEditDue]=useState('');
  const [datePickerOpen,setDatePickerOpen]=useState(false);
  const [directDue,setDirectDue]=useState(false);
  const [mutationError,setMutationError]=useState('');
  const [overlay,setOverlay]=useState<Overlay>(null);
  const [settingsPane,setSettingsPane]=useState<SettingsSection|null>(null);
  const settingsBack=useRef<(()=>void)|null>(null);
  const settingsInitialTasks=useRef<ReturnType<typeof currentNativeTaskSnapshot>>(null);
  const settingsTaskConnectionChanged=useRef(false);
  const setSettingsBackHandler=useCallback((handler:(()=>void)|null)=>{settingsBack.current=handler;},[]);
  const openIntegratedSettings=useCallback((section:SettingsSection)=>{
    settingsInitialTasks.current=currentNativeTaskSnapshot?.()??null;
    settingsTaskConnectionChanged.current=false;
    setSettingsPane(section);
  },[]);
  const [calendarTitleAlias,setCalendarTitleAlias]=useState('');
  useEffect(()=>{let live=true;void loadCalendarTitleAlias().then(alias=>{if(live)setCalendarTitleAlias(alias);}).catch(()=>{});return()=>{live=false;};},[]);
  const closeIntegratedSettings=useCallback(()=>{
    // Adopt connection changes without another calendar request or note scan.
    setCalendar(currentCalendar());
    void loadCalendarTitleAlias().then(setCalendarTitleAlias).catch(()=>{});
    const snapshot=currentNativeTaskSnapshot?.();
    // A Search-only settings visit must not erase an offline disk snapshot.
    if(settingsTaskConnectionChanged.current||snapshot!==settingsInitialTasks.current){
      const generation=++taskReadGeneration.current;
      setDashboardTaskLists([]);
      setTasks(snapshot?.tasks??[]);
      refreshTaskListLabels(snapshot?.tasks??[],generation);
      setTaskFresh(nativeTaskSnapshotFresh?.()??false);
      setTaskLoading(false);
      setTaskError(snapshot?.truncated?'Saved task list is incomplete.':'');
    }
    setSettingsPane(null);
  },[refreshTaskListLabels]);
  const [searchMode,setSearchMode]=useState<SearchMode>('all');
  const searchModeChanged=useRef(false);
  useEffect(()=>{let live=true;void loadSearchMode().then(m=>{if(live&&!searchModeChanged.current)setSearchMode(m);});return()=>{live=false;};},[]);
  const changeSearchMode=(m:SearchMode)=>{searchModeChanged.current=true;setSearchMode(m);if(m==='dates'||searchMode==='dates')setSearchText('');};
  const [searchText,setSearchText]=useState('');
  useEffect(()=>{if(overlay||settingsPane)setSearchText('');},[overlay,settingsPane]);
  const [searchQuery,setSearchQuery]=useState('');
  const [searchLaunchMode,setSearchLaunchMode]=useState<SearchMode>('all');
  const openSearch=()=>{setSearchLaunchMode(searchMode);setSearchQuery(searchText.trim());setSearchText('');setOverlay('search');};
  const openStarsSearch=()=>{setSearchLaunchMode('stars');setSearchQuery('');setSearchText('');setOverlay('search');};
  const nativeSearch=()=>{setSearchText('');setSearchQuery('');setOverlay(null);launchApp(APPS.search);};
  const [quickCompact,setQuickCompact]=useState(false);
  const [prefsLoadError,setPrefsLoadError]=useState(false);
  const [prefsRetry,setPrefsRetry]=useState(0);
  const [quickEditIndex,setQuickEditIndex]=useState<number|null>(null);
  const [quickAction,setQuickAction]=useState<'create'|'rename'|'link'>('create');
  const [quickBrowseKind,setQuickBrowseKind]=useState<'note'|'document'|'folder'|undefined>(undefined);
  const searchBack=useRef<(()=>void)|null>(null);
  const setSearchBackHandler=useCallback((handler:(()=>void)|null)=>{searchBack.current=handler;},[]);
  const noteBack=useRef<(()=>void)|null>(null);
  const setNoteBackHandler=useCallback((handler:(()=>void)|null)=>{noteBack.current=handler;},[]);
  const quickBack=useRef<(()=>void)|null>(null);
  const setQuickBackHandler=useCallback((handler:(()=>void)|null)=>{quickBack.current=handler;},[]);
  const [quickSelected,setQuickSelected]=useState<number|null>(null);
  const [quickOffset,setQuickOffset]=useState(0);
  const [quickPrevious,setQuickPrevious]=useState<number[]>([]);
  const [quickVisibleRows,setQuickVisibleRows]=useState(0);
  const [quickBusy,setQuickBusy]=useState(false),[quickError,setQuickError]=useState('');
  const quickSaving=useRef(false);
  const openQuickEditor=(index:number,action:'create'|'rename'|'link'=index===-1?'create':'rename',browseKind?:'note'|'document'|'folder')=>{if(!prefs||quickSaving.current||index===-1&&prefs.quick.length>=30)return;setQuickError('');setQuickEditIndex(index);setQuickCompact(action==='create'||action==='link'&&!browseKind);setQuickAction(action);setQuickBrowseKind(browseKind);setOverlay('quick-edit');};
  const saveQuick=async(next:PrettyPrefs,after:()=>void)=>{
    if(quickSaving.current)return;quickSaving.current=true;setQuickBusy(true);setQuickError('');
    try{
      const normalized=normalPretty(next);
      if(!await savePrettyPrefs(normalized))throw Error('Could not save shortcuts.');
      const verified=await loadPrettyPrefsStrict();
      if(JSON.stringify(verified)!==JSON.stringify(normalized))throw Error('Could not verify saved shortcuts.');
      setPrefs(verified);after();
    }catch{setQuickError('Could not verify saved shortcuts. Retry or cancel.');}
    finally{quickSaving.current=false;setQuickBusy(false);}
  };
  const clearQuickSelection=()=>{setQuickSelected(null);setQuickError('');};
  const [selectedEvent,setSelectedEvent]=useState<AgendaEvent|null>(null);
  const [agendaVisit,setAgendaVisit]=useState(0);
  const [refreshTick,setRefreshTick]=useState(0);
  const [topH,setTopH]=useState(245*s);
  const [middleH,setMiddleH]=useState(245*s);
  // Keep the empty lists stable while preferences load. Otherwise the file
  // metadata effect sees a new dependency on every render and schedules itself.
  const pinned=useMemo(()=>prefs?.quick??[],[prefs]);
  const allShortcutRows=useMemo(()=>quickRows(pinned,false),[pinned]);
  const shortcutStart=Math.min(quickOffset,Math.max(0,allShortcutRows.length-1));
  const shortcutRows=allShortcutRows.slice(shortcutStart);
  const quickIndex=quickSelected!==null&&quickSelected<pinned.length?quickSelected:null;
  useEffect(()=>{if(quickIndex===null)return;const row=Math.floor(quickIndex/2);if(row>shortcutStart&&row>=shortcutStart+quickVisibleRows){setQuickPrevious(v=>[...v,shortcutStart]);setQuickOffset(row);}},[quickIndex,quickVisibleRows,shortcutStart]);
  const moveQuick=(direction:'up'|'left'|'right'|'down')=>{
    if(!prefs||quickIndex===null||quickSaving.current)return;
    const target=quickMoveTarget(quickIndex,direction,prefs.quick.length);
    if(target===null)return;
    void saveQuick({...prefs,quick:swapQuickPins(prefs.quick,quickIndex,target)},()=>{
      setQuickSelected(target);
      const row=Math.floor(target/2);
      if(row<shortcutStart||row>=shortcutStart+Math.max(1,quickVisibleRows)){setQuickOffset(row);setQuickPrevious([]);}
    });
  };
  const quickLinkUnavailable=(path:string)=>!!prefs&&(path==='app:stars'||path==='app:calendar')&&prefs.quick.some((pin,i)=>i!==quickIndex&&pin.path===path);
  const changeQuickAppLink=(path:'app:calendar'|'app:stars')=>{
    if(!prefs||quickIndex===null||quickSaving.current)return;
    const old=prefs.quick[quickIndex];
    if(prefs.quick.some((pin,i)=>i!==quickIndex&&pin.path===path)){setQuickError('That destination already has a shortcut.');return;}
    const next=prefs.quick.map((pin,i)=>i===quickIndex?{kind:'note-last' as const,path,label:old.label,icon:quickIcon(old)}:pin);
    void saveQuick({...prefs,quick:next},()=>{setOverlay(null);clearQuickSelection();});
  };

  useEffect(()=>{
    let live=true;
    loadPrettyPrefs(config).then(p=>{if(live){setPrefsLoadError(false);setPrefs(old=>JSON.stringify(old)===JSON.stringify(p)?old:p);}}).catch(()=>{if(live){setPrefsLoadError(true);setPrefs(null);}});
    // A previously installed version may have left its floating bubble visible.
    DashboardNative.hideBubble().catch(()=>{});
    return ()=>{live=false;};
  },[config,nonce,prefsRetry]);

  const [recentIncomplete,setRecentIncomplete]=useState(false);
  const [notesIncomplete,setNotesIncomplete]=useState(createdIncomplete);
  const scanRecent=useCallback(async(force=false)=>{
    lastRecentRead.current=Date.now();
    try{
      const result=await readRecentDetailed(force);
      setRecentIncomplete(!!result.partial);
      setRecentMode(result.mode);
      const next=result.paths.filter(p=>FILE_RE.test(p));
      setRecent(old=>old.length===next.length&&old.every((v,i)=>v===next[i])?old:next);
    }catch{setRecentIncomplete(true);}
  },[]);
  const scanCreated=useCallback(async(force=false)=>{
    const notes=await getCreatedNotes(force);
    setNotesIncomplete(createdIncomplete);
    setCreatedNotes(old=>old===notes?old:notes);
    setCreatedDays(old=>{const next=new Set(notes.map(n=>dateKey(new Date(n.createdAt))));return old.size===next.size&&[...old].every(k=>next.has(k))?old:next;});
  },[]);

  const refresh=useCallback((force=false,tasksOnly=false)=>{
    const started=Date.now();
    if(!tasksOnly){
    const today=new Date();
    setNow(today);
    DashboardNative.getBattery().then(setBattery).catch(()=>{});
    DashboardNative.getNetworkStatus().then(setNetwork).catch(()=>{});
    // Independent refresh paths: no network request gates the note scan.
    void refreshCalendar(force).then(value=>{setCalendar(value);}).catch(()=>{});
    if(force||started-lastRecentRead.current>=30000){
      void scanRecent(force);
    }
    void scanCreated(force).catch(()=>{});
    }
    if(taskMutation.current||taskReadPending.current)return;
    taskReadPending.current=true;
    const generation=++taskReadGeneration.current;
    // Fresh session data stays visible and actionable on a warm return.
    if(!nativeTaskSnapshotFresh?.())setTaskLoading(true);
    let resolved=false;
    void readCachedNativeSupernoteTasks().then(result=>{
      if(!resolved&&generation===taskReadGeneration.current&&result){
        setTasks(old=>JSON.stringify(old)===JSON.stringify(result.tasks)?old:result.tasks);
        ready('tasks cached',String(Date.now()-started)+'ms');
        setTaskError(result.truncated?'Saved task list is incomplete.':'');
      }
    }).catch(()=>{});
    void readNativeSupernoteTasks(force).then(result=>{
      resolved=true;
      if(generation!==taskReadGeneration.current)return;
      setTasks(old=>JSON.stringify(old)===JSON.stringify(result.tasks)?old:result.tasks);setTaskFresh(true);
      refreshTaskListLabels(result.tasks,generation);
      ready('tasks live',String(Date.now()-started)+'ms');
      setTaskError(result.truncated?'Supernote returned an incomplete task list.':'');
    }).catch(e=>{if(generation===taskReadGeneration.current){setTaskFresh(false);setTaskError(String(e?.message||'Supernote To-do unavailable'));}})
      .finally(()=>{taskReadPending.current=false;if(generation===taskReadGeneration.current)setTaskLoading(false);});
  },[scanCreated,scanRecent,refreshTaskListLabels]);

  useEffect(()=>{
    let live=true;
    if(!currentCalendar().snapshot)loadCalendarCache().then(saved=>{if(live)setCalendar(saved);}).catch(()=>{});
    return()=>{live=false;};
  },[]);
  useEffect(()=>{
    refresh();
    const minute=setInterval(()=>{
      setNow(new Date());
      DashboardNative.getBattery().then(setBattery).catch(()=>{});
      DashboardNative.getNetworkStatus().then(setNetwork).catch(()=>{});
      // Check tasks while Home is actually active, without polling notes or
      // calendar more frequently than their own refresh policy.
      if(AppState.currentState==='active')refresh(false,true);
    },60000);
    const calendarTimer=setInterval(()=>{
      if(AppState.currentState==='active')refreshCalendar(false).then(setCalendar).catch(()=>{});
    },CALENDAR_REFRESH_MS);
    const wake=AppState.addEventListener('change',state=>{
      if(state==='active')refresh();else if(state==='background')setSearchText('');
    });
    const sub=DeviceEventEmitter.addListener('dashboard_refresh_all',()=>refresh(true));
    return()=>{clearInterval(minute);clearInterval(calendarTimer);wake.remove();sub.remove();};
  },[refresh,nonce]);

  useEffect(()=>{
    const items=[...pinned.map(p=>p.path),...recent.slice(0,20)].filter(p=>p.startsWith('/storage/'));
    const dirs=[...new Set(items.map(p=>p.substring(0,p.lastIndexOf('/'))))];
    let live=true;
    const force=metadataRefresh.current!==refreshTick;metadataRefresh.current=refreshTick;
    Promise.all(dirs.map(async d=>{
      const cached=metadataReads.current.get(d);
      if(!force&&cached&&Date.now()-cached.at<60000)return cached.rows;
      try{const rows=(await DashboardNative.listDir(d)) as Array<{path:string;mtime:number;createdAt?:number}>;
        if(!Array.isArray(rows))throw Error('Invalid directory');
        if(metadataReads.current.size>=64&&!metadataReads.current.has(d))metadataReads.current.delete(metadataReads.current.keys().next().value!);
        metadataReads.current.set(d,{at:Date.now(),rows});return rows;
      }catch{return cached?.rows??[];}
    })).then(groups=>{
      if(!live)return;
      const next:Record<string,FileInfo>={};
      groups.flat().forEach(e=>next[e.path]={mtime:e.mtime,createdAt:e.createdAt});
      setFileInfo(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
    }).catch(()=>{});
    return()=>{live=false;};
  },[pinned,recent,nonce,refreshTick]);

  const agenda=useMemo(()=>calendar.snapshot?agendaFromFeed(calendar.snapshot.feed,calendarTitleAlias):[],[calendar.snapshot,calendarTitleAlias]);
  const events=useMemo(()=>agenda.filter(e=>e.startDay<=selectedDay&&selectedDay<e.endDayExclusive),
    [agenda,selectedDay]);
  const notes=useMemo(()=>createdNotes.filter(n=>dateKey(new Date(n.createdAt))===selectedDay),
    [createdNotes,selectedDay]);
  const mergedNotes=useMemo(()=>{const created=notes.slice(0,3);const shown=new Set(notes.map(n=>n.path));return [...created,...recent.filter(p=>!shown.has(p)).map(path=>({path,createdAt:0}))];},[notes,recent]);
  const activeTasks=useMemo(()=>sortTasks(tasks,now),[tasks,now]);
  const weekStart=mondayOf(now);
  const days=WEEK.map((label,i)=>{
    const date=new Date(weekStart);date.setDate(weekStart.getDate()+i);
    const key=dateKey(date);
    return {label,date,key,today:key===dateKey(now),hasNotes:createdDays.has(key)};
  });
  const mutateTask=async(item:Task,change:{complete?:true;title?:string;due?:string|null;listId?:string|null;delete?:true})=>{
    if(taskMutation.current)return;taskMutation.current=true;++taskReadGeneration.current;setTaskLoading(false);setTaskBusy(true);setMutationError('');
    try{
      await updateNativeTodo(item.id,change);
      setSelectedTask(null);setDatePickerOpen(false);setOverlay(null);setTaskFresh(false);
      try{
        const result=await readNativeSupernoteTasks();
        setTasks(result.tasks);setTaskFresh(true);refreshTaskListLabels(result.tasks,taskReadGeneration.current);
        setTaskError(result.truncated?'Supernote returned an incomplete task list.':'');
      }catch{setTaskError('Task updated. Refresh the dashboard to update the list.');}
    }
    catch(e:any){setMutationError(String(e?.message??e));}finally{taskMutation.current=false;setTaskBusy(false);}
  };
  const fetchLists=()=>{
    const visit=++createVisit.current,generation=taskReadGeneration.current;
    setListsReady(false);setTaskLists([]);setListsLoading(true);setMutationError('');
    void readNativeTaskLists().then(l=>{if(visit===createVisit.current){setTaskLists(l);setListsReady(true);if(generation===taskReadGeneration.current)setDashboardTaskLists(l);}}).catch(()=>{if(visit===createVisit.current)setListsReady(false);}).finally(()=>{if(visit===createVisit.current)setListsLoading(false);});
  };
  const openCreateTask=()=>{
    if(taskMutation.current)return;
    setSelectedTask(null);setEditingTask(null);setDatePickerOpen(false);setDirectDue(false);
    setEditTitle('');setEditDue('');setCreateUncertain(false);setChoosingList(false);
    setCreateList('');setOverlay('task-create');fetchLists();
  };
  const selectTask=(item:Task)=>{
    if(selectedTask===item.id){setSelectedTask(null);++createVisit.current;return;}
    setSelectedTask(item.id);fetchLists();
  };
  const picking=overlay==='task-create'&&choosingList;
  const moving=overlay==='task-move'||picking;
  const lists=[{id:'',name:'Inbox'},...taskLists];
  const taskDestinations=(item:Task)=>[{id:'',name:'Inbox'},...taskLists].filter(l=>l.id!==item.listId);
  const openTaskAction=(item:Task,kind:'task-move'|'task-delete')=>{setEditingTask(item);setMutationError('');setDatePickerOpen(false);setOverlay(kind);};
  const closeTaskDialog=()=>{if(taskBusy)return;setDatePickerOpen(false);setDirectDue(false);setOverlay(null);setMutationError('');};
  const submitCreateTask=async(verifyOnly=false)=>{
    if(taskMutation.current||(!verifyOnly&&createUncertain)||!editTitle.trim())return;
    taskMutation.current=true;++taskReadGeneration.current;setTaskLoading(false);setTaskBusy(true);setMutationError('');
    try{const draft={title:editTitle,due:editDue||null,listId:createList||null};if(verifyOnly)await createNativeTodo(draft,true);else await createNativeTodo(draft);setOverlay(null);setTaskFresh(false);
      try{const result=await readNativeSupernoteTasks();setTasks(result.tasks);setTaskFresh(true);refreshTaskListLabels(result.tasks,taskReadGeneration.current);setTaskError(result.truncated?'Supernote returned an incomplete task list.':'');}
      catch{setTaskError('Task created. Refresh the dashboard to update the list.');}
    }catch(e:any){const message=String(e?.message??e);setMutationError(message);if(message.includes('could not be confirmed'))setCreateUncertain(true);}
    finally{taskMutation.current=false;setTaskBusy(false);}
  };
  const editTask=(item:Task,dueOnly=false)=>{setDirectDue(dueOnly);setDatePickerOpen(dueOnly);setCreateUncertain(false);setEditingTask(item);setEditTitle(item.title);setEditDue(item.due??'');setMutationError('');setOverlay('task-edit');};
  const openTaskNote=async(item:Task)=>{
    const link=item.link;if(!link||taskMutation.current)return;
    taskMutation.current=true;setTaskBusy(true);setMutationError('');
    try{
      const target=await resolveTaskNote(link,async dir=>DashboardNative.listTaskNoteDir(dir),noteStableFileId,taskPageIndex);
      if(target&&await openVerifiedTaskPage(target.path,target.page,link.pageId)){setSelectedTask(null);setEditingTask(null);++createVisit.current;return;}
      setLinkFailure(item);
    }catch(e:any){setMutationError(String(e?.message??e));setLinkFailure(item);}
    finally{taskMutation.current=false;setTaskBusy(false);}
  };
  const openEvent=(event:AgendaEvent)=>setSelectedEvent(event);
  const eventDetails=(event:AgendaEvent)=><>
                <View style={{padding:17*s,borderWidth:1,borderColor:DARK_GRAY,
                  borderRadius:0,marginTop:8*s}}>
                  <Txt native size={30*s} bold style={{marginTop:10*s,marginBottom:18*s}}>
                    {event.summary}
                  </Txt>
                  <View style={{height:1,backgroundColor:RULE,marginBottom:18*s}}/>
                  <View style={{flexDirection:'row',flexWrap:'wrap'}}>
                    <View style={{width:'50%',paddingRight:12*s,marginBottom:18*s}}>
                      <Txt native size={15*s} muted>Date</Txt>
                      <Txt native size={21*s} bold>
                        {dayLabel(event.startDay)}
                        {addCalendarDays(event.endDayExclusive,-1)!==event.startDay
                          ?' – '+dayLabel(addCalendarDays(event.endDayExclusive,-1)):''}
                      </Txt>
                    </View>
                    <View style={{width:'50%',marginBottom:18*s}}>
                      <Txt native size={15*s} muted>{event.all_day?'Schedule':'Time'}</Txt>
                      <Txt native size={21*s} bold>{eventTimeRange(event)}</Txt>
                    </View>
                    {!event.all_day&&event.endMillis>event.startMillis&&<View style={{width:'50%',marginBottom:8*s}}>
                      <Txt native size={15*s} muted>Duration</Txt>
                      <Txt native size={21*s} bold>{eventDuration(event)}</Txt>
                    </View>}
                    <View style={{width:'50%',marginBottom:8*s}}>
                      <Txt native size={15*s} muted>Calendar</Txt>
                      <Txt native size={21*s} bold>{event.calendar}</Txt>
                    </View>
                  </View>
                  {hasTimeConflict(event,agenda)&&<View style={{flexDirection:'row',
                    alignItems:'center',marginTop:15*s}}>
                    <Conflict scale={s}/><Txt native size={16*s} style={{marginLeft:7*s}}>Overlaps another appointment</Txt>
                  </View>}
                </View>
                {([
                  ['Location',event.location],
                  ['Notes',event.description],
                  ['Event URL',event.url],
                  ['Organizer',event.organizer],
                  ['Attendees',event.attendees],
                ] as const).map(([label,value])=>value?<View key={label} style={{marginTop:18*s,paddingTop:12*s,borderTopWidth:1,borderColor:RULE}}>
                  <Txt native size={16*s} bold>{label}</Txt>
                  <Txt native size={20*s} style={{marginTop:7*s,lineHeight:28*s}}>{value}</Txt>
                </View>:null)}
</>;
  const doOpenPinned=(item:ShortcutItem)=>{
    clearQuickSelection();setOverlay(null);
    if(item.path==='app:calendar')launchApp(APPS.calendar);
    else if(item.path==='app:stars')openStarsSearch();
    else if(item.path==='app:favorites')openNativeFavorites();
    else if(item.kind==='folder')openFolder(item.path);
    else if(item.kind==='note-page'&&(!Number.isSafeInteger(item.page)||item.page<1||item.page>2147483647))
      setQuickError('Invalid shortcut page. Hold the shortcut to edit its link.');
    else openFile(item.path,item.kind==='note-page'?item.page:0);
  };
  const close=()=>{setOverlay(null);setSelectedEvent(null);setLinkFailure(null);setSettingsPane(null);leavePlugin();};
  const refreshAll=()=>{setRefreshTick(v=>v+1);refresh(true);};
  const listRule={position:'relative' as const};
  const rowLine=body*DESIGN.rowLine;
  const rowMin=DESIGN.rowMin*s;
  const rowMax=Math.max(rowMin,rowLine*3+2*DESIGN.rowPadY*s);
  const fitKey=width+':'+s+':'+fontBoost;
  const rowStamp=(value:string)=><Txt size={secondary} weight={500} style={{maxWidth:105*s,
    textAlign:'right',flexShrink:0,lineHeight:secondary*1.15}}>{value}</Txt>;
  const rowFile=(path:string,i:number,stamp?:number)=>(
    <TouchableOpacity key={path+i} onPress={()=>{setOverlay(null);openFile(path);}}
      style={{minHeight:rowMin,paddingVertical:DESIGN.rowPadY*s,flexShrink:0,flexDirection:'row',alignItems:'center',paddingHorizontal:4*s,...listRule}}>
      <DottedRule scale={s}/><HomeRecentGlyph path={path} mtime={stamp??0} size={24*s}/>
      <Txt lines={3} size={body} weight={500} style={{flex:1,minWidth:0,marginHorizontal:DESIGN.iconGap*s,lineHeight:rowLine}}>{fileTitle(path)}</Txt>
      {rowStamp(dateAndTime(stamp))}
    </TouchableOpacity>
  );
  const rowTask=(item:Task,i:number)=>{
    const selected=selectedTask===item.id;
    const locked=taskBusy||taskLoading||!taskFresh;
    const contextual=(id:ApprovedIcon,label:string,onPress:()=>void,disabled=false)=><TouchableOpacity accessibilityRole="button" accessibilityLabel={label} disabled={locked||disabled} onPress={onPress} style={{width:32*s,minHeight:38*s,alignItems:'center',justifyContent:'center',opacity:(locked||disabled)?0.35:1}}><Glyph name={id} size={24*s}/></TouchableOpacity>;
    const overdue=dueBucket(item.due,now)==='overdue';
    const listName=item.listId?dashboardTaskLists.find(l=>l.id===item.listId)?.name??'List unavailable':'Inbox';
    // Use the existing total vertical padding for the list label, preserving
    // the title's 3-line capacity and every right-column width.
    const labelHeight=2*DESIGN.rowPadY*s;
    return <View testID="dashboard-task-row" key={item.id+i} style={{minHeight:rowMin,flexShrink:0,flexDirection:'row',alignItems:'center',paddingHorizontal:DESIGN.rowPadX*s,backgroundColor:selected?PAPER:i%2===0?LIGHT_GRAY:PAPER,...listRule,...(selected?{borderWidth:1.5,borderColor:INK,borderRadius:3}: {})}}>
      <DottedRule scale={s}/>
      <View style={{flex:1,minWidth:0,alignSelf:'stretch',justifyContent:'center',paddingTop:labelHeight}}>
        <Text testID="task-list-label" numberOfLines={1} ellipsizeMode="tail" style={{position:'absolute',top:0,left:0,right:0,fontFamily:dashboardFont(400),fontSize:labelHeight*.94,lineHeight:labelHeight,includeFontPadding:false,color:INK}}>{listName}</Text>
        <View style={{flexDirection:'row',alignItems:'center',flexGrow:1}}>
      <TouchableOpacity disabled={taskBusy||taskLoading||!taskFresh} accessibilityLabel={'Complete '+item.title} onPress={()=>mutateTask(item,{complete:true})} style={{padding:3*s}}>
        <Glyph name="check-circle" size={25*s}/>
      </TouchableOpacity>
      <TouchableOpacity disabled={taskBusy||taskLoading||!taskFresh} onPress={()=>selectTask(item)} accessibilityRole="button" accessibilityLabel={'Edit task '+item.title} accessibilityState={{selected}} style={{flex:1,minWidth:0,marginLeft:4*s,marginRight:5*s}}>
        <Txt size={body} weight={500} lines={3} style={{lineHeight:rowLine}}>{item.title}</Txt>
      </TouchableOpacity>
        </View>
      </View>
      {selected?<View style={{flexDirection:'row',alignItems:'center',paddingVertical:DESIGN.rowPadY*s}}>{contextual('B08','Rename task '+item.title,()=>editTask(item))}{contextual('B75','Move task '+item.title,()=>openTaskAction(item,'task-move'),!listsReady||listsLoading||!taskDestinations(item).length)}{contextual('B13','Change date '+item.title,()=>editTask(item,true))}{contextual('B47','Delete task '+item.title,()=>openTaskAction(item,'task-delete'))}</View>:<TouchableOpacity testID="task-due-column" accessibilityRole="button" accessibilityLabel={'Edit due date for '+item.title} disabled={taskBusy||taskLoading||!taskFresh} onPress={()=>editTask(item,true)} style={{width:DESIGN.taskDueWidth*s,alignItems:'flex-end',flexShrink:0,alignSelf:'stretch',justifyContent:'center',paddingVertical:DESIGN.rowPadY*s}}>
        {!!item.due&&<>
          {overdue&&<View style={{backgroundColor:INK,paddingHorizontal:5*s,paddingVertical:2*s,borderRadius:3,marginBottom:3*s}}>
            <Text testID="overdue-label" style={{fontFamily:dashboardFont(700),fontSize:DESIGN.overdue*s,color:PAPER,fontWeight:'normal'}}>OVERDUE</Text>
          </View>}
          <Txt size={secondary} weight={500}>{dueShort(item.due)}</Txt>
        </>}
      </TouchableOpacity>}
      <View testID="task-note-column" style={{width:DESIGN.taskNoteWidth*s,alignItems:'center',justifyContent:'center',flexShrink:0,paddingVertical:DESIGN.rowPadY*s}}>
        {!!item.link&&<TouchableOpacity disabled={taskBusy||!taskFresh} accessibilityRole="button" accessibilityLabel={'Open linked note for '+item.title} onPress={()=>openTaskNote(item)} style={{padding:4*s}}><Glyph name="notebook" size={22*s}/></TouchableOpacity>}
      </View>
    </View>;
  };
  const rowNote=(note:CreatedNote,i:number)=>(
    <TouchableOpacity key={note.path+i} onPress={()=>openFile(note.path)}
      style={{minHeight:rowMin,paddingVertical:DESIGN.rowPadY*s,flexShrink:0,flexDirection:'row',alignItems:'center',paddingHorizontal:4*s,...listRule}}>
      <DottedRule scale={s}/><Glyph name="recent" size={23*s}/>
      <Txt size={body} weight={500} lines={3} style={{marginHorizontal:DESIGN.iconGap*s,flex:1,minWidth:0,lineHeight:rowLine}}>{fileTitle(note.path)}</Txt>
      {rowStamp(clockSmall(note.createdAt).toLowerCase())}
    </TouchableOpacity>
  );
  const headerH=113*s,weekH=93*s;

  return <View style={{flex:1,backgroundColor:PAPER,paddingHorizontal:15*s,
    paddingTop:8*s,paddingBottom:8*s}}>
    <View style={{height:headerH,justifyContent:'center'}}>
      <View style={{height:35*s,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <TouchableOpacity onPress={()=>setSelectedDay(dateKey(new Date()))}
          accessibilityRole="button" accessibilityLabel="Select today" style={{flex:1,zIndex:1}}>
          <Txt size={DESIGN.date*s} weight={600}>{dateLong(now)}</Txt>
        </TouchableOpacity>
        <View pointerEvents="box-none" style={{position:'absolute',left:0,right:0,alignItems:'center',zIndex:2}}>
          <TouchableOpacity onPress={close} accessibilityLabel="Close SmartyNote" style={{alignItems:'center',justifyContent:'center',paddingVertical:2*s,paddingHorizontal:5*s}}><Txt size={DESIGN.brand*s} weight={600}>SmartyNote</Txt><Txt size={10*s} muted style={{marginTop:2*s}}>{BUILD_LABEL}</Txt></TouchableOpacity>
        </View>
        <View testID="dashboard-status" style={{flexDirection:'row',alignItems:'center'}}>
          <IconTap icon="refresh" label="Refresh dashboard" size={23*s} onPress={refreshAll}/>
          <IconTap icon="settings" label="Settings" size={23*s} onPress={onSettings}/>
          <Glyph name={network?.wifi?'wifi':'wifi-off'} size={22*s}/>
          <View style={{marginLeft:7*s,flexDirection:'row',alignItems:'center'}}>
            <Txt size={14*s} style={{marginRight:5*s}}>{battery?.level!=null&&battery.level>=0?battery.level+'%':'—'}</Txt>
            <View style={{width:34*s,height:22*s}}>
              <Image testID="dashboard-battery" source={IMAGES.battery} resizeMode="contain" style={{width:34*s,height:22*s}}/>
              <View style={{position:'absolute',left:4*s,top:5.5*s,
                width:23*s*Math.max(0,Math.min(100,battery?.level??0))/100,height:11*s,backgroundColor:'#000'}}/>
            </View>
            {!!battery?.charging&&<Glyph name="charging" size={17*s}/>}
          </View>
        </View>
      </View>
      <View style={{flexDirection:'row',alignItems:'center',height:75*s}}>
        <View style={{flex:1,minWidth:0}}><Txt size={DESIGN.clock*s} weight={DESIGN.clockWeight}>{timeLong(now)}</Txt></View>
        <View style={{width:1,marginHorizontal:7*s}}/>
        <View style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',justifyContent:'flex-end',paddingLeft:4*s}}>
        <View testID="dashboard-search-box" style={{flex:1,minWidth:0,height:43.5*s,borderWidth:1,borderColor:INK,borderRadius:5*s,flexDirection:'row',alignItems:'center'}}>
          <SearchModeSelector compact scale={s} mode={searchMode} onChange={changeSearchMode}/>
          <TextInput accessibilityLabel="Search query" value={searchText} onChangeText={setSearchText} onSubmitEditing={openSearch}
            placeholder="Search..." placeholderTextColor="#777777" returnKeyType="search" autoCorrect={false} autoCapitalize="none"
            style={{flex:1,minWidth:0,color:INK,fontFamily:FONT,fontSize:17*s,paddingHorizontal:7*s,paddingVertical:0}}/>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Search" onPress={openSearch}
            delayLongPress={LONG_PRESS_MS} onLongPress={nativeSearch}
            style={{width:39*s,height:43.5*s,alignItems:'center',justifyContent:'center'}}>
            <Glyph name="search" size={27*s}/>
          </TouchableOpacity>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose note name, type, template"
          onPress={()=>setOverlay('new-note')} hitSlop={{left:5*s,right:5*s,top:6*s,bottom:6*s}}
          style={{marginLeft:14*s,marginRight:11.75*s,width:43.5*s,height:55*s,alignItems:'center',justifyContent:'center'}}>
          <Glyph name="new-note" size={43.5*s}/>
        </TouchableOpacity>
        </View>
      </View>
    </View>

    <View style={{height:weekH,flexDirection:'row',borderBottomWidth:1,borderColor:RULE}}>
      {days.map(day=><TouchableOpacity key={day.key} onPress={()=>setSelectedDay(day.key)}
        accessibilityRole="button" accessibilityLabel={'Select '+day.date.toDateString()}
        style={{flex:1,alignItems:'center',justifyContent:'center'}}>
        <Txt size={DESIGN.weekday*s} weight={500} style={{marginBottom:3*s}}>{day.label}</Txt>
        <View style={{width:CIRCLE*s,height:CIRCLE*s,borderRadius:CIRCLE*s/2,
          backgroundColor:day.today?INK:PAPER,
          borderWidth:!day.today&&selectedDay===day.key?1.2:0,borderColor:DARK_GRAY,
          alignItems:'center',justifyContent:'center'}}>
          <Txt size={DESIGN.dateNumber*s} weight={day.today?600:400} style={{color:day.today?PAPER:INK}}>
            {day.date.getDate()}
          </Txt>
        </View>
        <View style={{height:6*s,marginTop:2*s}}>
          {day.hasNotes&&<View testID="note-created-dot" style={{height:5*s,width:5*s,borderRadius:99,backgroundColor:INK}}/>}
        </View>
      </TouchableOpacity>)}
    </View>

    <View style={{flex:1,minHeight:0}}>
      <View onLayout={e=>setTopH(e.nativeEvent.layout.height)}
        style={{flex:1,minHeight:0,flexDirection:'row',borderBottomWidth:1,borderColor:RULE}}>
        <View style={[styles.cell,{paddingRight:5*s}]}>
          <HomeAgendaList key={selectedDay+':'+width+':'+fontBoost+':'+JSON.stringify(events.map(e=>[e.key,e.summary,e.startMillis,e.endMillis]))}
            day={selectedDay} events={events} scale={s} fontBoost={fontBoost} initialHeight={Math.max(0,topH-53*s)}
            header={hidden=><SectionTitle icon="coffee" label={dayLabel(selectedDay)+' Events'}
              extra={hidden>0?'+'+hidden:undefined} scale={s} actionLabel="View all" actionId="B49"
              actionAccessibilityLabel="View all events" action={()=>{
                setSelectedEvent(null);setAgendaStart(selectedDay);setAgendaVisit(v=>v+1);setOverlay('agenda');
              }}/>}
            onEvent={event=>openEvent(event)}
            empty={!calendar.snapshot?(calendar.status==='loading'?<Txt size={body} muted>Loading calendar…</Txt>:<TouchableOpacity onPress={onSettings}>
              <Txt size={body} muted>Connect the existing calendar feed in Settings.</Txt>
            </TouchableOpacity>):<Txt size={body} muted>{calendar.status==='cached'?'No events in saved snapshot.':'No events in current feed for this day.'}</Txt>}/>
        </View>
        <View style={[styles.splitter,{marginHorizontal:7*s,marginVertical:9*s}]}/>
        <View style={[styles.cell,{paddingLeft:4*s}]}>
          <SectionTitle icon="plants" label="To-do" scale={s} actionLabel="View all" actionId="B82"
            secondaryAction={{label:"Create new task",placeholder:"B50",onPress:()=>void openCreateTask(),disabled:taskBusy}} action={()=>launchApp(APPS.todo)}/>
          {!!mutationError&&overlay!=='task-edit'&&overlay!=='task-create'&&overlay!=='task-move'&&overlay!=='task-delete'&&<Txt size={secondary}>{mutationError}</Txt>}
          {!taskFresh&&tasks.length>0&&<Txt size={secondary} muted>{taskLoading?'Saved tasks · updating…':'Saved tasks · refresh required'}</Txt>}
          {!!taskError&&tasks.length>0&&<Txt size={secondary}>{taskError}</Txt>}
          <PrettyFitList key={'tasks:'+fitKey+':'+(selectedTask??'')} items={activeTasks}
            keyOf={(item,i)=>item.id+':'+i+':'+item.title+':'+item.due}
            renderRow={rowTask} minHeight={rowMin} maxHeight={rowMax} initialHeight={topH-53*s}
            empty={<Txt muted size={body}>{taskLoading?'Loading tasks…':taskError||'No incomplete tasks.'}</Txt>}/>
        </View>
      </View>

      <View onLayout={e=>setMiddleH(e.nativeEvent.layout.height)} style={{flex:1,minHeight:0,flexDirection:'row'}}>
        <View style={[styles.cell,{paddingRight:5*s}]}>
          <PrettyFitList key={'quick:'+fitKey+':'+shortcutStart} testID="quick-fit-body" items={shortcutRows}
            keyOf={(row,i)=>'quick-'+(shortcutStart+i)+':'+JSON.stringify(row)}
            initialHeight={Math.max(0,middleH-DESIGN.headingHeight*s)}
            minHeight={DESIGN.quickRow*s}
            maxHeight={Math.max(DESIGN.quickRow*s,rowLine*3+(2*DESIGN.quickPadY+2*DESIGN.quickGap)*s+2)}
            onVisibleCount={setQuickVisibleRows}
            header={hidden=>{
              const shown=shortcutRows.length-hidden,count=hiddenQuickPins(shortcutRows,hidden);
              return <SectionTitle icon="rocks" label="Quick access" scale={s}
                extra={count?'+'+count:undefined} extraAccessibilityLabel={count+' additional shortcuts — next group'}
                extraAction={()=>{if(shown>0){clearQuickSelection();setQuickPrevious(v=>[...v,shortcutStart]);setQuickOffset(shortcutStart+shown);}}}
                action={()=>{clearQuickSelection();openQuickEditor(-1);}} actionLabel="Add" actionId="B23" actionAccessibilityLabel="Add Quick access shortcut" actionDisabled={!prefs||quickBusy||pinned.length>=30}
                secondaryAction={shortcutStart>0?{label:'Previous shortcut group',placeholder:'B21',onPress:()=>{clearQuickSelection();setQuickOffset(quickPrevious[quickPrevious.length-1]??Math.max(0,shortcutStart-Math.max(1,shown)));setQuickPrevious(v=>v.slice(0,-1));}}:undefined}/>;
            }}
            renderRow={(row,i)=><View style={{flexDirection:'row',alignItems:'stretch',minHeight:DESIGN.quickRow*s}}>
              {row.map((item,col)=>{
                const index=(shortcutStart+i)*2+col,selected=quickIndex===index;
                if(item==null)return <View key={col} style={{flex:1,minWidth:0,margin:DESIGN.quickGap*s}}/>;
                const select=()=>quickIndex!==null?(selected?clearQuickSelection():setQuickSelected(index)):doOpenPinned(item);
                const label=item.label+(item.path==='app:favorites'?' (unavailable)':'');
                const actions:[string,ApprovedIcon,number,()=>void,boolean][]=[
                  ['Edit shortcut name and icon','B08',0,()=>openQuickEditor(index,'rename'),false],
                  ['Change shortcut link type','B31',0,()=>{setQuickError('');setOverlay('quick-link');},false],
                  ...(['up','down','left','right'] as const).map((direction):[string,ApprovedIcon,number,()=>void,boolean]=>['Move shortcut '+direction,'B84',({up:0,down:180,left:-90,right:90})[direction],()=>moveQuick(direction),quickMoveTarget(index,direction,pinned.length)===null]),
                  ['Remove shortcut','B47',0,()=>setOverlay('quick-remove'),false]
                ];
                return <View key={col} testID={'quick-tile-'+index} style={{flex:1,minWidth:0,margin:DESIGN.quickGap*s,borderWidth:1,borderRadius:7*s,borderColor:INK,backgroundColor:PAPER}}>
                  {/* The original row measures the same height in both states. */}
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Quick access: '+item.label}
                    disabled={!prefs||quickBusy||selected} accessibilityState={{disabled:!prefs||quickBusy||selected,selected}}
                    importantForAccessibility={selected?'no-hide-descendants':'auto'} accessible={!selected}
                    onPress={select} delayLongPress={LONG_PRESS_MS} onLongPress={()=>{setQuickSelected(index);setQuickError('');}}
                    style={{minHeight:DESIGN.quickRow*s-2,flexDirection:'row',alignItems:'center',paddingHorizontal:DESIGN.quickPadX*s,paddingVertical:DESIGN.quickPadY*s,opacity:selected?0:1}}>
                      <Glyph name={quickIcon(item)} size={DESIGN.quickIcon*s}/>
                      <Txt size={body} weight={500} lines={3} style={{flex:1,minWidth:0,marginLeft:DESIGN.iconGap*s,lineHeight:rowLine}}>{label}</Txt>
                  </TouchableOpacity>
                  {selected&&<View testID="quick-contextual-actions" style={{position:'absolute',top:0,bottom:0,left:0,right:0,flexDirection:'row',alignItems:'center',paddingHorizontal:2*s}}>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Deselect shortcut '+item.label} accessibilityState={{selected:true}} disabled={quickBusy} onPress={clearQuickSelection} style={{flex:1,minWidth:0,alignSelf:'stretch',justifyContent:'center',paddingHorizontal:2*s}}>
                      <Txt size={body} weight={500} lines={1} style={{minWidth:0}}>{label}</Txt>
                    </TouchableOpacity>
                    {actions.map(([name,icon,rotation,press,disabled])=><TouchableOpacity key={name} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{disabled:quickBusy||disabled}} disabled={quickBusy||disabled} onPress={press} style={{width:18*s,alignSelf:'stretch',alignItems:'center',justifyContent:'center',opacity:(quickBusy||disabled)?0.35:1}}><Image source={approvedIcon(icon)} resizeMode="contain" style={{width:15.5*s,height:15.5*s,transform:[{rotate:rotation+'deg'}]}}/></TouchableOpacity>)}
                  </View>}
                </View>;
              })}
            </View>}
            empty={prefsLoadError?<TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry loading shortcuts" onPress={()=>setPrefsRetry(v=>v+1)}><Txt size={13*s}>Could not load saved shortcuts. Tap to retry.</Txt></TouchableOpacity>:null}/>
          {!!quickError&&overlay!=='quick-remove'&&overlay!=='quick-link'&&<Txt size={13*s}>{quickError}</Txt>}

        </View>
        <View style={[styles.splitter,{marginHorizontal:7*s,marginVertical:9*s}]}/>
        <View style={[styles.cell,{paddingLeft:4*s}]}>
          <PrettyFitList key={'merged:'+fitKey+':'+selectedDay} items={mergedNotes}
            keyOf={(item,i)=>item.path+':'+item.createdAt+':'+i}
            header={hidden=>{const visible=mergedNotes.length-hidden;const overflow=notes.length-Math.min(3,notes.length,visible);
              return <SectionTitle icon="lizard" label="Recent notes" scale={s} actionLabel="View all" actionId="B39"
                aboveAction={(selectedDay===dateKey(now)?'Today':dayLabel(selectedDay))+(overflow>0?' +'+overflow:'')}
                action={()=>setOverlay('recent')}/>;}}
            renderRow={(item,i)=>item.createdAt?rowNote({path:item.path,createdAt:item.createdAt},i):
              <View>{i===Math.min(3,notes.length)&&i>0&&<HeavyRule scale={s}/>}{rowFile(item.path,i,fileInfo[item.path]?.mtime)}</View>}
            minHeight={rowMin} maxHeight={rowMax} initialHeight={middleH-53*s}
            empty={<Txt size={body} muted>No recent notes.</Txt>}/>
        </View>
      </View>
    </View>

    <Modal transparent={overlay==='quick-edit'||overlay==='quick-remove'||overlay==='quick-link'||overlay==='task-create'||overlay==='task-edit'||overlay==='task-move'||overlay==='task-delete'} animationType="none" visible={overlay!==null}
      onRequestClose={()=>{if(settingsPane){settingsBack.current?.();return;}if(overlay==='new-note'){noteBack.current?.();return;}if(overlay==='search'&&searchBack.current){searchBack.current();return;}if(overlay==='quick-edit'){quickBack.current?.();return;}if(!taskBusy&&!quickBusy){if(picking){setChoosingList(false);return;}if(datePickerOpen){setDatePickerOpen(false);if(overlay==='task-edit'&&directDue){setDirectDue(false);setOverlay(null);}}else setOverlay(null);}}}>
      <View style={overlay==='quick-edit'||overlay==='quick-remove'||overlay==='quick-link'||overlay==='task-create'||overlay==='task-edit'||overlay==='task-move'||overlay==='task-delete'?{flex:1,backgroundColor:'rgba(0,0,0,0.12)',justifyContent:'center',alignItems:'center',padding:18*s}:styles.screen}>
          {overlay==='recent'?<PrettyRecentPages recentIncomplete={recentIncomplete} notesIncomplete={notesIncomplete}
            onRetryRecent={()=>{setRefreshTick(v=>v+1);return scanRecent(true);}} onRetryNotes={()=>scanCreated(true)} day={selectedDay} onDay={setSelectedDay} onClose={()=>setOverlay(null)} opened={recent.map(path=>({path,mtime:fileInfo[path]?.mtime??0}))} created={notes.map(n=>({path:n.path,createdAt:n.createdAt,mtime:n.mtime??fileInfo[n.path]?.mtime??0}))} recentMode={recentMode} bodySize={body} secondarySize={secondary} scale={s} onOpen={(path,page)=>{setOverlay(null);openFile(path,page);}}/>:overlay==='search'?<SearchScreen settingsOpen={settingsPane!==null} onOpenSettings={openIntegratedSettings} onBackHandler={setSearchBackHandler} initialSubmit initialMode={searchLaunchMode} onModeChange={changeSearchMode} initialQuery={searchQuery} onClose={()=>setOverlay(null)} onBack={()=>setOverlay(null)} onNativeSearch={nativeSearch}
            openFile={(path,page)=>{setOverlay(null);openFile(path,page);}} openFolder={path=>{setOverlay(null);openFolder(path);}}
            openDocument={path=>{setOverlay(null);openFile(path);}}
            version={BUILD_LABEL} credit="Based on SuperSearch by weedwhitesandwine · MIT license"/>:overlay==='quick-edit'?<View testID="quick-edit-window" style={{width:width*(quickCompact?0.44:quickAction==='rename'?0.70:0.76),...(quickAction==='rename'?{}:quickCompact?{height:Math.min(height*.66,440)}:{height:height*.76}),maxHeight:'94%',...(quickCompact?{padding:1,backgroundColor:INK}:{borderWidth:1,borderColor:INK,backgroundColor:PAPER})}}><PrettyQuickEditor windowAction={quickAction} initialBrowseKind={quickBrowseKind} prefs={prefs} initialIndex={quickEditIndex??-1} onBackHandler={setQuickBackHandler} onCompactChange={setQuickCompact} onSaved={next=>{setPrefs(next);setOverlay(null);clearQuickSelection();}} onClose={()=>setOverlay(null)}/></View>:overlay==='quick-link'&&quickIndex!==null&&prefs?<View testID="quick-link-window" style={{width:width*.44,aspectRatio:.69,maxHeight:'94%',borderWidth:1,borderColor:INK,backgroundColor:PAPER}}><View style={{paddingVertical:17*td,paddingHorizontal:23*td,borderBottomWidth:1,borderColor:DARK_GRAY}}><Txt native size={18*td} weight={400} style={{textAlign:'center'}}>Link type</Txt></View><ScrollView style={{flex:1}} contentContainerStyle={{paddingHorizontal:23*td,paddingVertical:18*td,gap:5*td}}><Txt native size={14*td} muted>Current link</Txt><View style={{flexDirection:'row',alignItems:'center',gap:10*td,paddingVertical:8*td,opacity:.65}}><Glyph name={quickIcon({...prefs.quick[quickIndex],icon:undefined})} size={24*td}/><Txt native size={17*td} lines={2} style={{flex:1}}>{prefs.quick[quickIndex].path==='app:calendar'?'Calendar':prefs.quick[quickIndex].path==='app:stars'?'Stars':prefs.quick[quickIndex].path==='app:favorites'?'Favorites (unavailable)':fileTitle(prefs.quick[quickIndex].path)}</Txt></View><View style={{height:1,backgroundColor:INK}}/>{([['Notebook','B15','note'],['Folder','B02','folder'],['Document','B70','document'],['Stars','B05','app:stars'],['Calendar','B13','app:calendar']] as const).map(([label,icon,dest])=><TouchableOpacity key={dest} accessibilityRole="button" accessibilityLabel={'Link to '+label} disabled={quickBusy||quickLinkUnavailable(dest)} accessibilityState={{disabled:quickBusy||quickLinkUnavailable(dest)}} onPress={()=>dest==='app:stars'||dest==='app:calendar'?changeQuickAppLink(dest):openQuickEditor(quickIndex,'link',dest)} style={{minHeight:42*td,flexDirection:'row',alignItems:'center',gap:10*td,opacity:quickLinkUnavailable(dest)?0.4:1}}><Glyph name={icon} size={24*td}/><Txt native size={17*td}>{label}</Txt></TouchableOpacity>)}{!!quickError&&<Txt native size={15*td}>{quickError}</Txt>}</ScrollView><View style={{paddingVertical:20*td,borderTopWidth:1,borderColor:DARK_GRAY,alignItems:'center'}}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel" disabled={quickBusy} onPress={()=>{setOverlay(null);setQuickError('');}} style={{minWidth:110*td,paddingVertical:10*td,borderWidth:1,borderColor:INK,alignItems:'center'}}><Txt native size={17*td}>Cancel</Txt></TouchableOpacity></View></View>:overlay==='quick-remove'&&quickIndex!==null&&prefs?<View style={{width:width*.70,borderWidth:1,borderColor:INK,backgroundColor:PAPER,padding:22*td,gap:18*td}}><Txt native size={18*td}>Prompt</Txt><View style={{flexDirection:'row',alignItems:'center',gap:12*td}}><Glyph name="B81" size={34*td}/><View style={{flex:1}}><Txt native size={17*td}>Remove this shortcut? The original file or folder will be kept.</Txt></View></View>{!!quickError&&<Txt native size={16*td}>{quickError}</Txt>}<View style={{flexDirection:'row',justifyContent:'flex-end',gap:12*td}}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel" disabled={quickBusy} onPress={()=>{setOverlay(null);setQuickError('');}} style={{padding:10*td,borderWidth:1,borderColor:INK}}><Txt native size={17*td}>Cancel</Txt></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel="Confirm remove shortcut" disabled={quickBusy} onPress={()=>void saveQuick({...prefs,quick:prefs.quick.filter((_,i)=>i!==quickIndex)},()=>{clearQuickSelection();setOverlay(null);})} style={{padding:10*td,backgroundColor:INK}}><Txt native size={17*td} style={{color:PAPER}}>Remove</Txt></TouchableOpacity></View></View>:overlay==='task-create'||overlay==='task-edit'||overlay==='task-move'||overlay==='task-delete'?<View testID="task-dialog" style={{width:datePickerOpen?dateDialog.width:moving?width*.44:overlay==='task-delete'?width*.73:width*.70,maxHeight:'94%',...(datePickerOpen?{height:dateDialog.height,aspectRatio:.70}:moving?{aspectRatio:.69}:{}),borderWidth:1,borderColor:INK,backgroundColor:PAPER}}>
            {datePickerOpen?<PrettyTaskDatePicker scale={dateDialog.scale} value={editDue} onCancel={()=>{setDatePickerOpen(false);if(directDue)closeTaskDialog();}} onSave={value=>{setEditDue(value);setDatePickerOpen(false);if(directDue&&editingTask){setDirectDue(false);void mutateTask(editingTask,{due:value||null});}}}/>:<>
              <View style={{paddingVertical:17*td,paddingHorizontal:23*td,borderBottomWidth:overlay==='task-delete'?0:1,borderColor:DARK_GRAY}}><Txt native size={18*td} weight={400} style={{textAlign:overlay==='task-delete'?'left':'center'}}>{picking?'Choose list':overlay==='task-create'?'Add Task':overlay==='task-edit'?'Edit Task':overlay==='task-move'?'Move to':'Prompt'}</Txt></View>
              <ScrollView keyboardShouldPersistTaps="handled" style={moving?{flex:1}:{flexGrow:0}} contentContainerStyle={{paddingHorizontal:23*td,paddingVertical:overlay==='task-delete'?6*td:18*td,gap:10*td}}>
                {!picking&&(overlay==='task-create'||overlay==='task-edit')?<>
                  <View style={{borderWidth:1,borderColor:INK,minHeight:46*td,flexDirection:'row',alignItems:'center'}}>
                    <TextInput autoFocus accessibilityLabel={overlay==='task-create'?'New task name':'Task name'} editable={!taskBusy&&!createUncertain} maxLength={500} value={editTitle} onChangeText={setEditTitle} placeholder="Enter task" placeholderTextColor="#777" style={{flex:1,minWidth:0,padding:10*td,fontSize:17*td,color:INK}}/>
                    {!!editTitle&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear task name" disabled={taskBusy||createUncertain} onPress={()=>setEditTitle('')} style={{padding:12*s}}><Glyph name="B56" size={24*s}/></TouchableOpacity>}
                    {overlay==='task-create'&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose due date" disabled={taskBusy||createUncertain} onPress={()=>{Keyboard?.dismiss?.();setDatePickerOpen(true);}} style={{padding:10*td}}><Glyph name="B13" size={24*td}/></TouchableOpacity>}
                  </View>
                  {overlay==='task-create'&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose task list"
                    disabled={taskBusy||createUncertain||listsLoading||(listsReady&&!taskLists.length)}
                    onPress={()=>{Keyboard?.dismiss?.();if(!listsReady){fetchLists();return;}if(taskLists.length)setChoosingList(true);}}
                    style={{minHeight:45*td,flexDirection:'row',alignItems:'center',gap:10*td}}>
                    <Glyph name={createList?'B80':'B79'} size={24*td}/>
                    <View style={{flex:1}}><Txt native size={17*td}>{lists.find(l=>l.id===createList)?.name??'Inbox'}</Txt></View>
                    {listsLoading?<Txt native muted size={15*td}>Loading…</Txt>:!listsReady?<Txt native size={15*td}>Retry lists</Txt>:taskLists.length?<Glyph name="B22" size={22*td}/>:null}
                  </TouchableOpacity>}
                  {overlay==='task-create'&&!!editDue&&<Txt native size={16*td}>Due: {new Date(editDue+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric'})}</Txt>}
                </>:moving&&(editingTask||picking)?<>
                  <Txt native size={14*td} muted>{picking?"Selected list":"Current list"}</Txt>
                  <View style={{flexDirection:'row',alignItems:'center',gap:10*td,paddingVertical:8*td,opacity:.65}}><Glyph name={(picking?createList:editingTask?.listId)?'B80':'B79'} size={24*td}/><Txt native size={17*td}>{picking?lists.find(l=>l.id===createList)?.name:editingTask?.listId?(taskLists.find(l=>l.id===editingTask?.listId)?.name??'Unavailable list'):'Inbox'}</Txt></View>
                  <View style={{height:1,backgroundColor:INK}}/>
                  {(picking?lists.filter(l=>l.id!==createList):editingTask?taskDestinations(editingTask):[]).map(l=><TouchableOpacity key={l.id} accessibilityRole="button" accessibilityLabel={(picking?'Select ':'Move to ')+l.name} disabled={taskBusy} onPress={()=>{if(picking){setCreateList(l.id);setChoosingList(false);}else if(editingTask)void mutateTask(editingTask,{listId:l.id||null});}} style={{minHeight:45*td,flexDirection:'row',alignItems:'center',gap:10*td}}><Glyph name={l.id?'B80':'B79'} size={24*td}/><Txt native size={17*td}>{l.name}</Txt></TouchableOpacity>)}
                </>:<View style={{flexDirection:'row',alignItems:'center',gap:14*td,paddingVertical:7*td}}><Glyph name="B81" size={38*td}/><View style={{flex:1}}><Txt native size={18*td}>Delete this task? This action cannot be undone.</Txt></View></View>}
                {!!mutationError&&<Txt native size={18*s}>{mutationError}</Txt>}
                {createUncertain&&overlay==='task-create'&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Check task submission" disabled={taskBusy} onPress={()=>void submitCreateTask(true)} style={{minHeight:48*s,justifyContent:'center'}}><Txt native>Check again</Txt></TouchableOpacity>}
                {taskBusy&&<Txt native size={18*s}>Saving to Supernote…</Txt>}
              </ScrollView>
              <View style={{paddingHorizontal:23*td,paddingVertical:overlay==='task-delete'?26*td:20*td,borderTopWidth:overlay==='task-delete'?0:1,borderColor:DARK_GRAY,flexDirection:'row',justifyContent:moving?'center':'flex-end',gap:20*td}}>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel" disabled={taskBusy} onPress={picking?()=>setChoosingList(false):closeTaskDialog} style={{minWidth:110*td,paddingVertical:10*td,borderWidth:1,borderColor:INK,alignItems:'center'}}><Txt native size={17*td}>Cancel</Txt></TouchableOpacity>
                {!moving&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={overlay==='task-create'?'Add':overlay==='task-delete'?'Delete':'OK'} disabled={taskBusy||(overlay==='task-create'||overlay==='task-edit')&&(!editTitle.trim()||createUncertain)} onPress={()=>{if(overlay==='task-create')void submitCreateTask();else if(editingTask)void mutateTask(editingTask,overlay==='task-delete'?{delete:true}:{title:editTitle});}} style={{minWidth:110*td,paddingVertical:10*td,backgroundColor:INK,alignItems:'center',opacity:(taskBusy||((overlay==='task-create'||overlay==='task-edit')&&(!editTitle.trim()||createUncertain)))?0.4:1}}><Txt native size={17*td} style={{color:PAPER}}>{overlay==='task-create'?'Add':overlay==='task-delete'?'Delete':'OK'}</Txt></TouchableOpacity>}
              </View>
            </>}
          </View>:overlay==='new-note'?<PrettyNoteCreate onBackHandler={setNoteBackHandler} onClose={()=>setOverlay(null)} onCreated={path=>{
            const add=(rows:CreatedNote[])=>[{path,createdAt:Date.now()},...rows.filter(n=>n.path!==path)];
            createdSnapshot=add(createdSnapshot);createdAt=0;setCreatedNotes(createdSnapshot);
            setCreatedDays(old=>new Set([...old,dateKey(new Date())]));
            invalidateRecentCache();lastRecentRead.current=0;
            // A scan already in progress may have started before creation. Refresh
            // after it completes, but do not refresh unrelated calendar or tasks.
            const pending=createdPending;
            if(pending)void pending.then(()=>scanCreated(true)).catch(()=>{});
          }}/>:overlay==='agenda'?<>
            <PrettyScreenHeader title="Seven-day agenda" left={{label:'Close',onPress:()=>setOverlay(null)}}
              right={{label:'Today',onPress:()=>{setSelectedEvent(null);setAgendaStart(dateKey(new Date()));setAgendaVisit(v=>v+1);}}}/>
            <View style={{flex:1,paddingHorizontal:19*s,paddingTop:15*s,paddingBottom:12*s}}>
              <View style={{flex:1}}>
                <PrettyDateNav {...agendaNavigation(agendaStart,dateKey(now),agenda)} scale={s} title={dayLabel(agendaStart)+' – '+dayLabel(addCalendarDays(agendaStart,6))} previousLabel="Previous seven days" nextLabel="Next seven days"
                  previous={()=>{setSelectedEvent(null);setAgendaStart(addCalendarDays(agendaStart,-7));}} next={()=>{setSelectedEvent(null);setAgendaStart(addCalendarDays(agendaStart,7));}}/>
                <View style={{paddingBottom:8*s}}>
                  {calendar.snapshot&&Number.isFinite(calendar.snapshot.fetchedAt)&&<Txt native size={13*s} muted>Last retrieved: {new Date(calendar.snapshot.fetchedAt).toLocaleString('en-US')}</Txt>}
                  {calendar.error&&<Txt native size={13*s} muted>{calendar.error}</Txt>}
                </View>
                <ScrollView key={agendaVisit+':'+agendaStart} contentContainerStyle={{paddingBottom:24*s}}>
                  <View>
                    {Array.from({length:7},(_,i)=>addCalendarDays(agendaStart,i)).map(day=>{
                      const dayEvents=agenda.filter(e=>e.startDay<=day&&day<e.endDayExclusive);
                      const [weekday,date]=dayLabel(day).split(' ');
                      return <View key={day} testID={'agenda-day-'+day} style={{flexDirection:'row',borderTopWidth:1,borderColor:DARK_GRAY,paddingVertical:5*s}}>
                        <View style={{width:65*s,paddingTop:5*s,paddingRight:5*s,borderRightWidth:1,borderColor:DARK_GRAY}}>
                          <Txt native size={16*s} weight={650}>{weekday}</Txt>
                          <Txt native size={14*s} weight={500}>{date}</Txt>
                        </View>
                        <View style={{flex:1,minWidth:0,paddingLeft:5*s}}>
                          {Array.from({length:Math.ceil(dayEvents.length/2)},(_,r)=><React.Fragment key={r}><View testID={'agenda-pair-'+day+'-'+r} style={{flexDirection:'row',alignItems:'flex-start'}}>
                            {[dayEvents[r*2],dayEvents[r*2+1]].map((e,c)=><View key={c} style={{flex:1,minWidth:0,paddingHorizontal:3*s}}>
                              {e&&<AgendaRow event={e} allEvents={dayEvents} scale={s} fontBoost={fontBoost} showSelect onPress={()=>openEvent(e)}/>}
                            </View>)}
                          </View></React.Fragment>)}
                          {!dayEvents.length&&<Txt native size={14*s} muted style={{padding:7*s}}>No events in current feed</Txt>}
                        </View>
                      </View>;
                    })}
                  </View>

                </ScrollView>
              </View>
            </View>
          </>:null}
      </View>
    </Modal>
    {selectedEvent&&<PrettyWindow title="Event details" testID="event-details-window" widthFraction={.82} heightFraction={selectedEvent.description||selectedEvent.attendees||selectedEvent.organizer||selectedEvent.url||selectedEvent.location ? .72 : .42} onClose={()=>setSelectedEvent(null)}>
      <ScrollView contentContainerStyle={{padding:20}}>{eventDetails(selectedEvent)}</ScrollView>
    </PrettyWindow>}
    {linkFailure&&<NativePrompt testID="linked-task-window" message="Unable to open the linked page."
      onClose={()=>{setLinkFailure(null);setMutationError('');}}
      actions={[{label:'OK',onPress:()=>{setLinkFailure(null);setMutationError('');}}]}/>}

    {settingsPane&&<Modal visible animationType="none" onRequestClose={()=>settingsBack.current?.()}>
      <PrettySettings initialSection={settingsPane} onClose={closeIntegratedSettings} onBackHandler={setSettingsBackHandler} onTaskConnectionChanged={()=>{settingsTaskConnectionChanged.current=true;}}/>
    </Modal>}
  </View>;
}
const styles=StyleSheet.create({
  cell:{flex:1,minWidth:0,minHeight:0,overflow:'hidden'},
  splitter:{width:1,backgroundColor:DARK_GRAY},
  screen:{flex:1,backgroundColor:PAPER},
});
