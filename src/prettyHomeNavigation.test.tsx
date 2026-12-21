/** Regression: Home must not rescan unchanged files while preferences load. */
jest.mock('react-native',()=>{
  const listeners=new Map<string,Set<(value:any)=>void>>();
  return {
    Keyboard:{dismiss:jest.fn()},NativeModules:{SuperSearchNative:{listAll:jest.fn()},DashboardNative:{
      hideBubble:jest.fn(async()=>true),
      getBattery:jest.fn(async()=>({level:70,charging:false})),
      getNetworkStatus:jest.fn(async()=>({wifi:true})),
      listDir:jest.fn(),
      secureLoadCalendarUrl:jest.fn(async()=>''),
      readPrivateCalendarSnapshot:jest.fn(async()=>''),
    }},
    AppState:{currentState:'active',addEventListener:jest.fn(()=>({remove:()=>{}}))},
    DeviceEventEmitter:{
      addListener:(event:string,fn:(value:any)=>void)=>{
        if(!listeners.has(event))listeners.set(event,new Set());
        listeners.get(event)!.add(fn);
        return {remove:()=>listeners.get(event)?.delete(fn)};
      },
      emit:(event:string,value:any)=>listeners.get(event)?.forEach(fn=>fn(value)),
    },
    requireNativeComponent:(name:string)=>name,View:'View',Text:'Text',Pressable:'Pressable',Switch:'Switch',TouchableOpacity:'TouchableOpacity',ScrollView:'ScrollView',
    Image:'Image',Modal:'Modal',TextInput:'TextInput',KeyboardAvoidingView:'KeyboardAvoidingView',
    StyleSheet:{create:(styles:any)=>styles},
    useColorScheme:()=> 'light',
    useWindowDimensions:()=>({width:760,height:950}),
  };
});
jest.mock('sn-plugin-lib',()=>({PluginManager:{},
  PluginCommAPI:{getNoteSystemTemplates:jest.fn(async()=>[
    {name:'style_white',vUri:'white'},{name:'style_list_format',vUri:'list'},
    {name:'style_arabic_line_ruling',vUri:'arabic'},{name:'style_task_list',vUri:'task'},
    {name:'style_5mm_grid',vUri:'grid'},
  ])},PluginFileAPI:{createNote:jest.fn(async()=>({success:true,result:true}))}}));
jest.mock('./config',()=>({loadConfig:jest.fn(async()=>({zones:[]}))}));
jest.mock('./perf',()=>({markOpen:jest.fn(),ready:jest.fn()}));
jest.mock('./bubble',()=>({leavePlugin:jest.fn()}));
jest.mock('./open',()=>({openFile:jest.fn(),openVerifiedTaskPage:jest.fn(async()=>true),openFolder:jest.fn(),launchApp:jest.fn(),openNativeSettings:jest.fn(),openNativeFavorites:jest.fn()}));
jest.mock('./relay',()=>({dayKey:jest.fn(),dueBucket:jest.fn(()=> 'none')}));
jest.mock('./recent',()=>({readRecentDetailed:jest.fn(async()=>({
  paths:['/storage/emulated/0/Note/Project/Example.note'],mode:'opened',
}))}));
jest.mock('./prettyCloud',()=>({
  hasSupernoteLogin:jest.fn(async()=>false),
  readCachedNativeSupernoteTasks:jest.fn(async()=>null),
  currentNativeTaskSnapshot:jest.fn(()=>null),
  nativeTaskSnapshotFresh:jest.fn(()=>false),
  readNativeSupernoteTasks:jest.fn(async()=>({tasks:[],truncated:false})),
  updateNativeTodo:jest.fn(async()=>{}),
  readNativeTaskLists:jest.fn(async()=>[{id:'test-list',name:'Example list'}]),
  createNativeTodo:jest.fn(async()=> 'test-task'),
}));
jest.mock('./prettyPrefs',()=>({
  ...jest.requireActual('./prettyPrefs'),
  loadPrettyPrefs:jest.fn(),
  savePrettyPrefs:jest.fn(async()=>true),
  loadPrettyPrefsStrict:jest.fn(),
}));

jest.mock('./supersearch/SearchScreen',()=>({SearchScreen:'SearchScreen'}));
jest.mock('./PrettyRecentPages',()=>({PrettyRecentPages:'PrettyRecentPages'}));
jest.mock('./supersearch/SearchSettingsPane',()=>({SearchSettingsPane:'SearchSettingsPane'}));
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {NativeModules} from 'react-native';
import App from '../App';
import {PrettyNoteCreate,defaultNoteName,templateLabel} from './PrettyNoteCreate';
import {PluginFileAPI} from 'sn-plugin-lib';
import {setRoute,getRoute} from './route';
import {DEFAULT_PRETTY,loadPrettyPrefs,savePrettyPrefs,loadPrettyPrefsStrict,PrettyPrefs} from './prettyPrefs';
import {PrettyHome} from './PrettyHome';
import {PrettySettings} from './PrettySettings';
import {PrettyWindow} from './PrettyWindow';
import {NativePrompt} from './PrettyNativeControls';
import {launchApp,openNativeSettings,openNativeFavorites,openFile,openFolder,openVerifiedTaskPage} from './open';
import * as taskLinkResolution from './prettyTaskLink';
import {dueBucket} from './relay';
import {readNativeSupernoteTasks,updateNativeTodo,createNativeTodo,currentNativeTaskSnapshot,nativeTaskSnapshotFresh} from './prettyCloud';
import {AgendaRow,HomeAgendaList,scheduleBounds} from './PrettyAgenda';
import {PrettyFitList} from './PrettyFitList';
import {agendaFromFeed,normalizeFeed,dateKey,dayLabel,addCalendarDays,loadCalendarCache} from './prettyCalendar';

const native=NativeModules.DashboardNative;
const load=loadPrettyPrefs as jest.MockedFunction<typeof loadPrettyPrefs>;
const list=native.listDir as jest.Mock;
const project='/storage/emulated/0/Note/Project';
let app:ReactTestRenderer|undefined;
let finishPrefs:(prefs:PrettyPrefs)=>void;
let pending:Array<(items:any[])=>void>;

function doneButton(){
  return app!.root.findAllByType('TouchableOpacity' as any).find(node=>
    node.props.accessibilityLabel==='Close Settings')!;
}

beforeEach(()=>{
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
  setRoute('config');
  load.mockReset();
  (currentNativeTaskSnapshot as jest.Mock).mockReturnValue(null);
  (nativeTaskSnapshotFresh as jest.Mock).mockReturnValue(false);
  list.mockReset();
  pending=[];
  list.mockImplementation((dir:string)=>dir===project
    ? new Promise<any[]>(resolve=>pending.push(resolve))
    : Promise.resolve([]));
});
afterEach(async()=>{
  if(app)await act(async()=>{app!.unmount();});
  app=undefined;
});

it('returns from real Settings and does not repeat metadata reads while Home preferences are pending',async()=>{
  const delayed=new Promise<PrettyPrefs>(resolve=>{finishPrefs=resolve;});
  load.mockReturnValue(delayed); // Home initial load (including nonce refresh)
  await act(async()=>{app=create(<App/>);});
  expect(app!.root.findByType(PrettySettings)).toBeTruthy();
  await act(async()=>{await doneButton().props.onPress();});
  expect(getRoute()).toBe('dashboard');
  expect(app!.root.findByType(PrettyHome)).toBeTruthy();
  const readsBefore=list.mock.calls.filter(([dir])=>dir===project).length;
  expect(readsBefore).toBeGreaterThan(0);
  await act(async()=>{
    pending.splice(0).forEach(resolve=>resolve([{path:project+'/Example.note',mtime:123}]));
  });
  // The resulting metadata state update must NOT trigger another lookup
  // merely because the as-yet-unloaded pinned array is empty.
  expect(list.mock.calls.filter(([dir])=>dir===project)).toHaveLength(readsBefore);
  await act(async()=>{finishPrefs(DEFAULT_PRETTY);});
  expect(app!.root.findByType(PrettyHome)).toBeTruthy();
  await act(async()=>{
    app!.root.findAllByType('TouchableOpacity' as any)
      .find(node=>node.props.accessibilityLabel==='Settings')!.props.onPress();
  });
  expect(getRoute()).toBe('config');
  expect(app!.root.findByType(PrettySettings)).toBeTruthy();
});

it('returns from Settings without rewriting independently saved shortcuts',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  const save=savePrettyPrefs as jest.MockedFunction<typeof savePrettyPrefs>;
  save.mockClear();
  await act(async()=>{app=create(<App/>);});
  expect(load).not.toHaveBeenCalled();
  await act(async()=>{await doneButton().props.onPress();});
  expect(getRoute()).toBe('dashboard');
  expect(save).not.toHaveBeenCalled();
});

it('waits for saved shortcuts before opening an editor that could replace them',async()=>{
  load.mockImplementation(()=>new Promise<PrettyPrefs>(resolve=>{finishPrefs=resolve;}));
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  expect(touch('Add Quick access shortcut').props.disabled).toBe(true);
  await act(async()=>{touch('Add Quick access shortcut').props.onPress();});
  expect(app!.root.findByType('Modal' as any).props.visible).toBe(false);
  await act(async()=>{finishPrefs({...DEFAULT_PRETTY,quick:[{kind:'folder',path:'/storage/emulated/0/Note/Saved',label:'Saved folder',icon:'files'}]});});
  expect(touch('Quick access: Saved folder')).toBeTruthy();
  await act(async()=>{touch('Add Quick access shortcut').props.onPress();});
  expect(touch('Choose Notebook')).toBeTruthy();
  const compactWidth=app!.root.findByProps({testID:'quick-edit-window'}).props.style.width;
  expect(app!.root.findByProps({testID:'quick-edit-window'}).props.style.height).toBeLessThanOrEqual(440);
  expect(app!.root.findByProps({testID:'quick-edit-window'}).props.style).toMatchObject({padding:1,backgroundColor:'#000000'});
  await act(async()=>{touch('Choose Notebook').props.onPress();});
  expect(app!.root.findByProps({testID:'quick-edit-window'}).props.style.width).toBeGreaterThan(compactWidth);
});

it('blocks shortcut edits after an unreadable preference load and offers retry',async()=>{
  load.mockRejectedValueOnce(new Error('read failed')).mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  expect(touch('Add Quick access shortcut').props.disabled).toBe(true);
  await act(async()=>{touch('Retry loading shortcuts').props.onPress();});
  expect(touch('Add Quick access shortcut').props.disabled).toBe(false);
});

it('shows New Note controls and creates portrait notes with the selected template',async()=>{
  const onClose=jest.fn();
  await act(async()=>{app=create(<PrettyNoteCreate onClose={onClose}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(node=>
    node.props.accessibilityLabel===label||node.findAllByType('Text' as any).some(t=>t.props.children===label))!;
  expect(defaultNoteName(new Date(2026,10,25,3,5,46))).toBe('20261125_030546');
  expect(templateLabel('style_arabic_line_ruling')).toBe('Arabic lined ruling');
  expect(touch('Cancel')).toBeTruthy();
  expect(touch('Create')).toBeTruthy();
  await act(async()=>{touch('Clear notebook name').props.onPress();});
  expect(app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='Notebook name')!.props.value).toBe('');
  await act(async()=>{touch('View All ›').props.onPress();});
  await act(async()=>{touch('5 mm grid').props.onPress();});
  expect(touch('Horizontal')).toBeUndefined();
  await act(async()=>{app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel!=='Search query')!.props.onChangeText('Test-native');});
  await act(async()=>{await touch('Create').props.onPress();});
  expect(PluginFileAPI.createNote).toHaveBeenCalledWith({notePath:'/storage/emulated/0/Note/Test-native.note',
    template:'style_5mm_grid',mode:1,isPortrait:true});
  expect(onClose).toHaveBeenCalled();
});

it('calculates +N from measured rows and includes conflicts with events omitted from Home',async()=>{
  const at=(h:number,m=0)=>new Date(2026,10,26,h,m).toISOString();
  const rows=agendaFromFeed(normalizeFeed({events:[
    {summary:'A',start:at(9),end:at(10),all_day:false,calendar:'Work'},
    {summary:'B long title',start:at(9,30),end:at(10,30),all_day:false,calendar:'Work'},
    {summary:'C',start:at(11),end:at(12),all_day:false,calendar:'Work'},
  ]}));
  const onEvent=jest.fn();
  await act(async()=>{app=create(<HomeAgendaList events={rows} scale={1} fontBoost={1} initialHeight={60}
    header={n=>React.createElement('Text',{},'+'+n)} onEvent={onEvent} empty={null}/>);});
  await act(async()=>{
    const nodes=app!.root.findAll(node=>typeof node.type==='string'&&String(node.props.testID).startsWith('measure-event-'));
    expect(nodes).toHaveLength(2);
    nodes.forEach((node,i)=>node.props.onLayout({nativeEvent:{layout:{height:i===0?34:55}}}));
  });
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children==='+2')).toBe(true);
  const body=app!.root.findByProps({testID:'home-agenda-body'});
  const buttons=body.findAllByType('TouchableOpacity' as any);
  const visible=buttons[buttons.length-1];
  expect(visible.props.accessibilityLabel).toContain('A.');
  expect(visible.props.accessibilityLabel).toContain('Conflicts with another appointment');
  await act(async()=>{visible.props.onPress();});
  expect(onEvent).toHaveBeenCalledWith(rows[0]);
});
it('calendar shortcut opens native calendar; dashboard agenda remains separate',async()=>{
  const today=new Date(),todayKey=dateKey(today);
  const start=new Date(today.getFullYear(),today.getMonth(),today.getDate(),9);
  const end=new Date(start.getTime()+3600000);
  const sample={summary:'Calendar acceptance fixture',start:start.toISOString(),end:end.toISOString(),all_day:false,calendar:'Work'};
  native.readPrivateCalendarSnapshot.mockResolvedValueOnce(JSON.stringify({schema:1,fetchedAt:Date.now(),feed:{events:[sample]}}));
  await loadCalendarCache();
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:[{kind:'note-last',path:'app:calendar',label:'Calendar',icon:'calendar'}]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const day=new Date(today);day.setDate(today.getDate()+(today.getDay()===0?-1:1));
  await act(async()=>{touch('Select '+day.toDateString()).props.onPress();});
  const selectedHeading=dayLabel(dateKey(day));
  const selectedEventHeading=dayLabel(dateKey(day))+' Events';
  expect(app!.root.findAllByType('Text' as any).some(n=>(Array.isArray(n.props.children)?n.props.children.join(''):n.props.children)===selectedHeading)).toBe(true);
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children===selectedEventHeading)).toBe(true);
  expect(touch('Calendar')).toBeUndefined();
  await act(async()=>{touch('Quick access: Calendar').props.onPress();});
  expect(launchApp).toHaveBeenCalledWith('com.ratta.supernote.calendar/com.ratta.supernote.calendar.MainActivity');
  await act(async()=>{touch('View all events').props.onPress();});
  expect(touch('Choose date')).toBeUndefined();
  expect(touch('Previous seven days')).toBeTruthy();expect(touch('Next seven days')).toBeTruthy();
  await act(async()=>{touch('Today').props.onPress();});
  // React represents the two JSX date expressions and intervening text as
  // separate children. Compare the visible text, not their array identity.
  const showsRange=(first:string)=>app!.root.findAllByType('Text' as any).some(n=>{
    const children=n.props.children;
    const rendered=Array.isArray(children)?children.join(''):children;
    return rendered===dayLabel(first)+' – '+dayLabel(addCalendarDays(first,6));
  });
  expect(showsRange(todayKey)).toBe(true);
  await act(async()=>{touch('Previous seven days').props.onPress();});
  expect(showsRange(addCalendarDays(todayKey,-7))).toBe(true);
  await act(async()=>{touch('Today').props.onPress();});
  expect(showsRange(todayKey)).toBe(true);
  const event=app!.root.findAllByType('TouchableOpacity' as any).find(n=>String(n.props.accessibilityLabel).includes('Calendar acceptance fixture')&&String(n.props.accessibilityLabel).includes('Select for event details'))!;
  expect(event).toBeTruthy();
  await act(async()=>{event.props.onPress();});
  const detailWindow=app!.root.findByType(PrettyWindow);
  expect(detailWindow.props.testID).toBe('event-details-window');
  expect(detailWindow.props.title).toBe('Event details');
  for(const parent of detailWindow.findAll(n=>typeof n.type==='string'&&String(n.type)!=='Text')){
    expect(parent.children.filter(child=>typeof child==='string')).toEqual([]);
  }
  expect(showsRange(todayKey)).toBe(true);
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children==='Seven-day agenda')).toBe(true);
  expect(app!.root.findAllByType('Text' as any).some(n=>(Array.isArray(n.props.children)?n.props.children.join(''):n.props.children)===selectedHeading)).toBe(true);
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children===selectedEventHeading)).toBe(true);
  await act(async()=>{detailWindow.props.onClose();});
  expect(app!.root.findAllByType(PrettyWindow)).toHaveLength(0);
  expect(showsRange(todayKey)).toBe(true);
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children==='Seven-day agenda')).toBe(true);
});

it('fits complete wrapped rows after actual layout measurement',async()=>{
  await act(async()=>{app=create(<PrettyFitList items={['one','two','three']}
    keyOf={x=>x} renderRow={x=>React.createElement('Text',{},x)}
    minHeight={38} maxHeight={85} initialHeight={100} empty={null}/>);});
  await act(async()=>{
    const rows=app!.root.findAll(n=>typeof n.type==='string'&&String(n.props.testID).startsWith('fit-measure-'));
    expect(rows).toHaveLength(3);
    rows.forEach((n,i)=>n.props.onLayout({nativeEvent:{layout:{height:[38,61,38][i]}}}));
  });
  const count=(value:string)=>app!.root.findAllByType('Text' as any).filter(n=>n.props.children===value).length;
  expect(count('one')).toBe(2);
  expect(count('two')).toBe(2);
  expect(count('three')).toBe(1);
});

it('schedule extends only for timed events and merges overlaps',()=>{
  const day='2026-11-26',at=(h:number)=>new Date(2026,10,26,h).toISOString();
  const events=agendaFromFeed(normalizeFeed({events:[{summary:'Holiday',start:day,end:'2026-11-27',all_day:true,calendar:'Work'},{summary:'Early',start:at(7),end:at(9),all_day:false,calendar:'Work'},{summary:'Overlap',start:at(8),end:at(10),all_day:false,calendar:'Work'},{summary:'Late',start:at(18),end:at(20),all_day:false,calendar:'Work'}]}));
  const rail=scheduleBounds(day,events);
  expect(new Date(rail.start).getHours()).toBe(7);expect(new Date(rail.end).getHours()).toBe(20);expect(rail.merged).toHaveLength(2);
});

it('distinguishes true overlaps from exact back-to-back boundaries',()=>{
  const day='2026-11-26',at=(h:number,m=0)=>new Date(2026,10,26,h,m).toISOString();
  const events=agendaFromFeed(normalizeFeed({events:[
    {summary:'A',start:at(11,45),end:at(12,45),all_day:false,calendar:'Work'},
    {summary:'B',start:at(12),end:at(13),all_day:false,calendar:'Work'},
    {summary:'C',start:at(13),end:at(14),all_day:false,calendar:'Work'},
    {summary:'D',start:at(14),end:at(15),all_day:false,calendar:'Work'},
  ]}));
  const rail=scheduleBounds(day,events);
  expect(rail.overlaps).toEqual([{start:Date.parse(at(12)),end:Date.parse(at(12,45))}]);
  expect(rail.dividers).toEqual([Date.parse(at(13)),Date.parse(at(14))]);
  expect(rail.merged).toHaveLength(1);
});

it('routes completion and tap editing to the real-task write bridge',async()=>{
  const task={id:'abc',title:'Test task',due:null,detail:'',listId:'one'};
  const read=readNativeSupernoteTasks as jest.Mock;
  read.mockResolvedValue({tasks:[task],truncated:false});
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  await act(async()=>{touch('Edit task Test task').props.onPress();});
  await act(async()=>{touch('Rename task Test task').props.onPress();});
  const input=app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel!=='Search query')!;
  await act(async()=>{input.props.onChangeText('Changed task');});
  await act(async()=>{await touch('OK').props.onPress();});
  expect(updateNativeTodo).toHaveBeenCalledWith('abc',{title:'Changed task'});
  read.mockResolvedValue({tasks:[],truncated:false});
  await act(async()=>{await touch('Complete Test task').props.onPress();});
  expect(updateNativeTodo).toHaveBeenCalledWith('abc',{complete:true});
  expect(touch('Complete Test task')).toBeUndefined();
  read.mockResolvedValue({tasks:[],truncated:false});
});

it('launches Search in blank-query Stars mode and keeps exact-page opening',async()=>{
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:[{kind:'note-last',path:'app:stars',label:'Stars',icon:'stars'}]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const input=app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='Search query')!;
  await act(async()=>{input.props.onChangeText('old dashboard query');});
  const pin=app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel==='Quick access: Stars')!;
  await act(async()=>{pin.props.onPress();});
  const result=app!.root.findByType('SearchScreen' as any);
  expect(result.props.initialMode).toBe('stars');
  expect(result.props.initialQuery).toBe('');
  expect(result.props.initialSubmit).toBe(true);
  expect(input.props.value).toBe('');
  await act(async()=>{result.props.openFile('/storage/emulated/0/Note/Example.note',3);});
  expect(openFile).toHaveBeenCalledWith('/storage/emulated/0/Note/Example.note',3);
  expect(app!.root.findAllByType('SearchScreen' as any)).toHaveLength(0);
});

it('puts the black OVERDUE badge above the due date in each task row',async()=>{
  const read=readNativeSupernoteTasks as jest.Mock;
  const bucket=dueBucket as jest.Mock;
  bucket.mockReturnValue('overdue');
  read.mockResolvedValue({tasks:[{id:'overdue-fixture',title:'Overdue test',due:'2026-11-24',detail:'',listId:'one'}],truncated:false});
  load.mockResolvedValue(DEFAULT_PRETTY);
  try{
    await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
    const text=app!.root.findAllByType('Text' as any).map(n=>n.props.children);
    const badge=text.indexOf('OVERDUE'),date=text.indexOf('11/24');
    expect(badge).toBeGreaterThanOrEqual(0);expect(date).toBeGreaterThan(badge);
  }finally{bucket.mockReturnValue('none');read.mockResolvedValue({tasks:[],truncated:false});}
});

it('submits a dashboard query to enhanced search and long press opens native search',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const buttons=app!.root.findAllByType('TouchableOpacity' as any);
  const search=buttons.find(n=>n.props.accessibilityLabel==='Search')!;
  const note=buttons.find(n=>n.props.accessibilityLabel==='Choose note name, type, template')!;
  expect(search).toBeTruthy();expect(note).toBeTruthy();
  expect(buttons.indexOf(search)).toBeLessThan(buttons.indexOf(note));
  expect(search.findAllByType('Text' as any)).toHaveLength(0);
  const input=app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='Search query')!;
  await act(async()=>{input.props.onChangeText('configuration');});
  await act(async()=>{search.props.onPress();});
  const result=app!.root.findByType('SearchScreen' as any);
  expect(result.props.initialQuery).toBe('configuration');expect(result.props.initialSubmit).toBe(true);
  await act(async()=>{result.props.onBack();});
  expect(app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='Search query')!.props.value).toBe('');
  expect(search.props.delayLongPress).toBe(200);
  await act(async()=>{search.props.onLongPress();});
  expect(launchApp).toHaveBeenCalledWith('com.ratta.search/com.ratta.search.MainActivity');
});

it('matches original TRMNL conflict geometry at every display scale',async()=>{
  const {Conflict,CONFLICT_MARKER}=require('./PrettyAgenda');
  expect(CONFLICT_MARKER).toEqual({diameter:12,overlap:2,width:23,height:13});
  for(const scale of [1,1.5]){
    await act(async()=>{app=create(<Conflict scale={scale}/>);});
    const first=app!.root.findAll(n=>typeof n.type==='string'&&n.props.testID==='conflict-dot-first')[0];
    const second=app!.root.findAll(n=>typeof n.type==='string'&&n.props.testID==='conflict-dot-second')[0];
    expect(first.props.style.width).toBe(12*scale);
    expect(first.props.style.height).toBe(12*scale);
    expect(second.props.style.marginLeft).toBe(-2*scale);
    expect(second.props.style.backgroundColor).toBe('#000');
  }
});

it('edits a real task due date through the calendar picker, saving only after task Save',async()=>{
  const read=readNativeSupernoteTasks as jest.Mock;
  read.mockResolvedValue({tasks:[{id:'date-task',title:'Date test',due:'2026-11-24',detail:'',listId:'one'}],truncated:false});
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  await act(async()=>{touch('Edit task Date test').props.onPress();});
  await act(async()=>{touch('Change date Date test').props.onPress();});
  await act(async()=>{touch('2026-11-25').props.onPress();});
  await act(async()=>{await touch('OK').props.onPress();});
  expect(updateNativeTodo).toHaveBeenCalledWith('date-task',{due:'2026-11-25'});
  read.mockResolvedValue({tasks:[],truncated:false});
});
it('ratified S01 geometry is 54% of width, .70 ratio and fits a reduced window',()=>{
  const {taskDatePickerGeometry}=require('./PrettyTaskDatePicker');
  const regular=taskDatePickerGeometry(760,950);
  expect(regular.width).toBeCloseTo(410.4);expect(regular.width/regular.height).toBeCloseTo(.70);
  const constrained=taskDatePickerGeometry(760,400);expect(constrained.height).toBeLessThanOrEqual(400*.94+.00001);
  expect(constrained.scale).toBeLessThan(regular.scale);
});
it('calendar picker month cells include Monday-first and leap day',()=>{
  const {monthCells}=require('./PrettyTaskDatePicker');
  const cells=monthCells(2024,1);
  expect(cells[0]).toBe('2024-01-29');
  expect(cells).toContain('2024-02-29');
  expect(cells).toHaveLength(42);
});

it('retains New Note and Settings without custom symbol search',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  const onSettings=jest.fn();
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={onSettings}/>);});
  const buttons=app!.root.findAllByType('TouchableOpacity' as any);
  const profile=buttons.find(n=>n.props.accessibilityLabel==='Supernote Settings');
  const search=buttons.find(n=>n.props.accessibilityLabel==='Search')!;
  const gear=buttons.find(n=>n.props.accessibilityLabel==='Settings')!;
  expect(profile).toBeUndefined();expect(search).toBeTruthy();
  const symbols=buttons.find(n=>n.props.accessibilityLabel==='Symbol search')!;
  const note=buttons.find(n=>n.props.accessibilityLabel==='Choose note name, type, template')!;
  expect(symbols).toBeUndefined();expect(note).toBeTruthy();
  expect(app!.root.findAll(n=>typeof n.type==='string'&&n.props.testID==='retired-profile-space').length).toBe(0);
  expect(openNativeSettings).not.toHaveBeenCalled();
  await act(async()=>{gear.props.onPress();});
  expect(onSettings).toHaveBeenCalled();
});

it('fits Quick access in measured complete rows beyond six, with exact pin-only overflow',async()=>{
  const pins=Array.from({length:20},(_,i)=>({kind:'folder' as const,path:'/storage/emulated/0/Note/Folder'+i,label:'Folder '+i,icon:'files' as const}));
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:pins});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const body=app!.root.findAll(n=>typeof n.type==='string'&&n.props.testID==='quick-fit-body')[0];
  await act(async()=>{body.props.onLayout({nativeEvent:{layout:{height:260}}});});
  const measurements=()=>app!.root.findAll(n=>typeof n.type==='string'&&String(n.props.testID).startsWith('fit-measure-quick-'));
  await act(async()=>{measurements().forEach(n=>n.props.onLayout({nativeEvent:{layout:{height:36}}}));});
  const visible=()=>app!.root.findAll(n=>typeof n.type==='string'&&String(n.props.testID).startsWith('fit-visible-quick-'));
  const count=(label:string)=>app!.root.findAll(n=>typeof n.type==='string'&&n.props.accessibilityLabel===label).length;
  expect(visible()).toHaveLength(7);
  expect(count('6 additional shortcuts — next group')).toBe(1);
  await act(async()=>{measurements()[0].props.onLayout({nativeEvent:{layout:{height:72}}});});
  expect(visible()).toHaveLength(6);
  expect(count('8 additional shortcuts — next group')).toBe(1);
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  await act(async()=>{touch('8 additional shortcuts — next group').props.onPress();});
  expect(touch('Previous shortcut group')).toBeTruthy();
  expect(touch('Quick access: Folder 12')).toBeTruthy();
  await act(async()=>{touch('Previous shortcut group').props.onPress();});
  expect(touch('Quick access: Folder 0')).toBeTruthy();
});
it('add tile never replaces a saved shortcut and is not counted as hidden',()=>{
  const {quickRows,hiddenQuickPins}=require('./prettyQuickLayout');
  const rows=quickRows([1,2,3,4,5]);
  expect(rows).toEqual([[1,2],[3,4],[5,null]]);
  expect(hiddenQuickPins(rows,1)).toBe(1);
  expect(hiddenQuickPins(quickRows([1,2]),1)).toBe(0);
  expect(quickRows(Array.from({length:30},(_,i)=>i))).toHaveLength(15);
});

it('separates add, edit and reorder shortcut interactions',async()=>{
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:[{kind:'folder',path:'/storage/emulated/0/Note/Example',label:'Example',icon:'files'}]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const hasText=(value:string)=>app!.root.findAllByType('Text' as any).some(n=>n.props.children===value);
  expect(touch('Add Quick access shortcut').props.onLongPress).toBeUndefined();
  expect(touch('Quick access: Example').props.delayLongPress).toBe(200);
  expect(touch('View all Quick access')).toBeUndefined();
  expect(touch('Edit Quick access')).toBeUndefined();
  await act(async()=>{touch('Add Quick access shortcut').props.onPress();});
  expect(hasText('Add shortcut')).toBe(true);
  await act(async()=>{touch('Choose Notebook').props.onPress();});
  await act(async()=>{app!.root.findByType('Modal' as any).props.onRequestClose();});
  expect(hasText('Add shortcut')).toBe(true);
  expect(touch('Choose Notebook')).toBeTruthy();
  await act(async()=>{touch('Cancel').props.onPress();});
  await act(async()=>{touch('Quick access: Example').props.onLongPress();});
  expect(touch('Edit shortcut name and icon')).toBeTruthy();
  expect(touch('Move shortcut left').props.disabled).toBe(true);
  await act(async()=>{touch('Edit shortcut name and icon').props.onPress();});
  expect(hasText('Edit shortcut')).toBe(true);
  await act(async()=>{touch('Choose shortcut icon').props.onPress();});
  expect(touch('Filled star / Favorites')).toBeTruthy();
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children==='Filled star / Favorites')).toBe(false);
  await act(async()=>{touch('Filled star / Favorites').props.onPress();});
  await act(async()=>{touch('Cancel').props.onPress();});
  expect(touch('Change shortcut link type')).toBeTruthy();
  await act(async()=>{touch('Change shortcut link type').props.onPress();});
  expect(hasText('Link type')).toBe(true);expect(touch('Link to Notebook')).toBeTruthy();expect(touch('Link to Folder')).toBeTruthy();expect(touch('Link to Stars')).toBeTruthy();expect(touch('Link to Calendar')).toBeTruthy();
  await act(async()=>{touch('Cancel').props.onPress();});
  expect(touch('Edit shortcut name and icon')).toBeTruthy();
  const actionOrder=app!.root.findAllByProps({testID:'quick-contextual-actions'})[0].findAllByType('TouchableOpacity' as any).map(n=>n.props.accessibilityLabel).filter(s=>!s.startsWith('Deselect shortcut'));
  expect(actionOrder).toEqual(['Edit shortcut name and icon','Change shortcut link type','Move shortcut up','Move shortcut down','Move shortcut left','Move shortcut right','Remove shortcut']);
});

it('places conflicting duration and marker together below the complete time range',async()=>{
  const at=(h:number,m=0)=>new Date(2026,10,26,h,m).toISOString();
  const rows=agendaFromFeed(normalizeFeed({events:[
    {summary:'A',start:at(10),end:at(11),all_day:false,calendar:'Fixture'},
    {summary:'B',start:at(10,30),end:at(11,30),all_day:false,calendar:'Fixture'},
  ]}));
  await act(async()=>{app=create(<AgendaRow event={rows[0]} allEvents={rows} onPress={()=>{}}/>);});
  const line=app!.root.findByProps({testID:'event-duration-line'});
  expect(line.findByProps({testID:'event-duration-group'})).toBeTruthy();
  expect(line.findByProps({testID:'conflict-dot-first'})).toBeTruthy();
  expect(app!.root.findByProps({testID:'event-time'}).props.children).toBe('10:00–11:00 AM');
  expect(app!.root.findByProps({testID:'event-time'}).props.numberOfLines).toBe(1);
});

it('does not redirect a task with an unresolved notebook link to native To-do',async()=>{
  const read=readNativeSupernoteTasks as jest.Mock;
  read.mockResolvedValue({tasks:[{id:'linked',title:'Linked fixture',due:null,detail:'',listId:'one',link:{fileId:'missing'}},{id:'unlinked',title:'Plain fixture',due:null,detail:'',listId:'one'}],truncated:false});
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  expect(touch('Open linked note for Plain fixture')).toBeUndefined();
  expect(touch('Edit task Linked fixture').props.onPress).toBeDefined();
  (launchApp as jest.Mock).mockClear();
  await act(async()=>{await touch('Open linked note for Linked fixture').props.onPress();});
  expect(launchApp).not.toHaveBeenCalled();
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children==='Unable to open the linked page.')).toBe(true);
  const warning=app!.root.findByType(NativePrompt);expect(warning.props.testID).toBe('linked-task-window');
  await act(async()=>warning.props.onClose());
  expect(app!.root.findAllByType(PrettyWindow)).toHaveLength(0);
  expect(touch('Edit task Linked fixture')).toBeTruthy();
  read.mockResolvedValue({tasks:[],truncated:false});
});

it('shows the linked notebook icon and sends its resolved page and stable ID to the exact opener',async()=>{
  const read=readNativeSupernoteTasks as jest.Mock;
  const target={path:'/storage/emulated/0/Note/Renamed notebook.note',page:4};
  const resolve=jest.spyOn(taskLinkResolution,'resolveTaskNote').mockResolvedValue(target);
  const link={path:'/storage/emulated/0/Note/Original.note',name:'Original.note',fileId:'file-1',pageId:'page-origin',page:2};
  read.mockResolvedValue({tasks:[
    {id:'linked-exact',title:'Linked page fixture',due:null,detail:'',listId:'one',link},
    {id:'plain-exact',title:'Unlinked fixture',due:null,detail:'',listId:'one'},
  ],truncated:false});
  load.mockResolvedValue(DEFAULT_PRETTY);
  (openVerifiedTaskPage as jest.Mock).mockClear();
  try{
    await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
    const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
    expect(touch('Open linked note for Unlinked fixture')).toBeUndefined();
    expect(touch('Edit task Linked page fixture').props.onPress).toBeDefined();
    await act(async()=>{touch('Edit task Linked page fixture').props.onPress();});
    expect(touch('Rename task Linked page fixture')).toBeTruthy();
    await act(async()=>{await touch('Open linked note for Linked page fixture').props.onPress();});
    expect(touch('Rename task Linked page fixture')).toBeUndefined();
    expect(resolve.mock.calls[0][0]).toEqual(link);
    expect(openVerifiedTaskPage).toHaveBeenCalledWith(target.path,4,'page-origin');
  }finally{
    resolve.mockRestore();
    read.mockResolvedValue({tasks:[],truncated:false});
  }
});

 it('reserves equal right-aligned due and note columns for linked, unlinked and undated tasks',async()=>{
  const read=readNativeSupernoteTasks as jest.Mock;
  read.mockResolvedValue({tasks:[
    {id:'linked-column',title:'Linked dated fixture',due:'2026-11-24',detail:'',listId:'one',link:{fileId:'fixture'}},
    {id:'plain-column',title:'Plain dated fixture',due:'2026-11-25',detail:'',listId:'one'},
    {id:'no-date-column',title:'Undated fixture',due:null,detail:'',listId:'one'},
  ],truncated:false});
  load.mockResolvedValue(DEFAULT_PRETTY);
  try{
    await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
    // PrettyFitList renders both a hidden measuring copy and the visible prefix.
    // Inspect each of the three measured rows exactly once.
    const measuredRows=app!.root.findAll(n=>typeof n.props.testID==='string'&&
      /^fit-measure-(linked-column|plain-column|no-date-column):/.test(n.props.testID));
    expect(measuredRows).toHaveLength(3);
    const notes=measuredRows.map(n=>n.findByProps({testID:'task-note-column'}));
    const dates=measuredRows.map(n=>n.findByProps({testID:'task-due-column'}));
    expect(notes).toHaveLength(3);expect(dates).toHaveLength(3);
    expect(new Set(notes.map(n=>n.props.style.width)).size).toBe(1);
    expect(new Set(dates.map(n=>n.props.style.width)).size).toBe(1);
    for(const note of notes){
      const siblings=note.parent!.children;
      expect(siblings[siblings.length-1]).toBe(note);
      expect((siblings[siblings.length-2] as any).props.testID).toBe('task-due-column');
    }
    expect(notes.flatMap(n=>n.findAllByType('TouchableOpacity' as any))).toHaveLength(1);
  }finally{read.mockResolvedValue({tasks:[],truncated:false});}
});

it('opens Recent notes with selected date and exact page callback',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const title=app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel==='View all Recent notes');
  // SectionTitle exposes the action through its label; find by text if accessibility wording differs.
  const button=title??app!.root.findAllByType('TouchableOpacity' as any).filter(n=>n.findAllByType('Text' as any).some(t=>t.props.children==='View all')).slice(-1)[0];
  expect(button).toBeTruthy();
  await act(async()=>{button.props.onPress();});
  const recent=app!.root.findByType('PrettyRecentPages' as any);
  expect(recent.props.day).toBe(dateKey(new Date()));
  await act(async()=>{recent.props.onOpen('/storage/emulated/0/Note/Example.note',3);});
  expect(openFile).toHaveBeenCalledWith('/storage/emulated/0/Note/Example.note',3);
});

it('opens native file Favorites from its own Quick access destination',async()=>{
 load.mockResolvedValue({...DEFAULT_PRETTY,quick:[{kind:'note-last',path:'app:favorites',label:'Favorites',icon:'stars-filled'}]});
 await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
 const button=app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel==='Quick access: Favorites')!;
 expect(button).toBeTruthy();await act(async()=>{button.props.onPress();});
 expect(openNativeFavorites).toHaveBeenCalledTimes(1);
});

it('creates a native task from the dashboard while retaining View all',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const buttons=()=>app!.root.findAllByType('TouchableOpacity' as any);
  const add=buttons().find(n=>n.props.accessibilityLabel==='Create new task')!;
  expect(add).toBeTruthy();
  const viewAll=buttons().find(n=>n.props.accessibilityLabel==='View all To-do')!;
  expect(viewAll).toBeTruthy();expect(buttons().indexOf(viewAll)).toBeLessThan(buttons().indexOf(add));
  await act(async()=>{add.props.onPress();});
  const input=app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='New task name')!;
  expect(input).toBeTruthy();
  await act(async()=>{input.props.onChangeText('Example task');});
  const save=buttons().find(n=>n.props.accessibilityLabel==='Add')!;
  expect(save.props.disabled).toBe(false);
  await act(async()=>{save.props.onPress();});
  expect(createNativeTodo).toHaveBeenCalledWith({title:'Example task',due:null,listId:null});
});

it('preserves the Add Task draft through the date picker and displays a friendly due date',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const input=()=>app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='New task name')!;
  await act(async()=>{touch('Create new task').props.onPress();});
  expect(touch('Add').props.disabled).toBe(true);
  await act(async()=>{input().props.onChangeText('Example task');touch('Choose due date').props.onPress();});
  await act(async()=>{touch('Today').props.onPress();});
  await act(async()=>{touch('OK').props.onPress();});
  expect(input().props.value).toBe('Example task');
  const label=new Date().toLocaleDateString('en-US',{month:'long',day:'numeric'});
  expect(app!.root.findAllByType('Text' as any).some(n=>Array.isArray(n.props.children)&&n.props.children.join('')==='Due: '+label)).toBe(true);
  await act(async()=>{touch('Choose due date').props.onPress();});
  await act(async()=>{touch('No due date').props.onPress();});
  await act(async()=>{touch('Cancel').props.onPress();});
  expect(input().props.value).toBe('Example task');
  await act(async()=>{touch('Add').props.onPress();});
  expect(createNativeTodo).toHaveBeenCalledWith({title:'Example task',due:dateKey(new Date()),listId:null});
});

it('opens the due-date picker directly and commits the chosen date once',async()=>{
  const read=readNativeSupernoteTasks as jest.Mock;
  read.mockResolvedValue({tasks:[{id:'direct-date',title:'Date fixture',due:'2026-11-24',detail:'',listId:'one'}],truncated:false});
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  expect(touch('Edit task Date fixture').props.onLongPress).toBeUndefined();
  await act(async()=>{touch('Edit due date for Date fixture').props.onPress();});
  const dialog=app!.root.findByProps({testID:'task-dialog'});expect(dialog.props.style.width).toBeCloseTo(410.4);
  expect(touch('Today')).toBeTruthy();expect(touch('No due date')).toBeTruthy();
  await act(async()=>{touch('2026-11-25').props.onPress();});
  await act(async()=>{touch('OK').props.onPress();});
  expect(updateNativeTodo).toHaveBeenCalledWith('direct-date',{due:'2026-11-25'});
  read.mockResolvedValue({tasks:[],truncated:false});
});

 it('Quick access contextual Edit never invokes the destination and Cancel returns to the dashboard',async()=>{
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:[{kind:'folder',path:'/storage/emulated/0/Note/Example',label:'Example',icon:'files'}]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const previous=(openFolder as jest.Mock).mock.calls.length;
  await act(async()=>{touch('Quick access: Example').props.onLongPress();});
  await act(async()=>{touch('Edit shortcut name and icon').props.onPress();});
  expect(touch('Cancel')).toBeTruthy();await act(async()=>{touch('Cancel').props.onPress();});
  expect(touch('Quick access: Example')).toBeTruthy();expect((openFolder as jest.Mock).mock.calls.length).toBe(previous);
 });

it('disables Move in Inbox with no custom lists and requires a delete confirmation',async()=>{
 const read=readNativeSupernoteTasks as jest.Mock,lists=require('./prettyCloud').readNativeTaskLists as jest.Mock;
 read.mockResolvedValue({tasks:[{id:'inbox-fixture',title:'Inbox fixture',due:null,detail:'',listId:''}],truncated:false});lists.mockResolvedValueOnce([]);load.mockResolvedValue(DEFAULT_PRETTY);
 await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
 const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
 await act(async()=>{touch('Edit task Inbox fixture').props.onPress();});expect(touch('Move task Inbox fixture').props.disabled).toBe(true);
 await act(async()=>{touch('Delete task Inbox fixture').props.onPress();});expect(touch('Delete')).toBeTruthy();
 await act(async()=>{touch('Cancel').props.onPress();});expect(touch('Delete')).toBeUndefined();read.mockResolvedValue({tasks:[],truncated:false});
});

it('moves shortcuts by grid neighbors without wrapping or losing pins',()=>{
 const {quickMoveTarget,swapQuickPins,quickRows}=require('./prettyQuickLayout');
 expect(quickMoveTarget(0,'left',5)).toBeNull();expect(quickMoveTarget(1,'right',5)).toBeNull();
 expect(quickMoveTarget(3,'up',5)).toBe(1);expect(quickMoveTarget(2,'down',5)).toBe(4);
 expect(quickMoveTarget(3,'down',5)).toBeNull();expect(swapQuickPins(['a','b','c'],0,2)).toEqual(['c','b','a']);
 expect(quickRows([1,2,3],false)).toEqual([[1,2],[3,undefined]]);
});


it('keeps Search mounted through integrated Settings and adopts saved snapshots without another task read',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  const read=readNativeSupernoteTasks as jest.Mock;
  read.mockResolvedValue({tasks:[],truncated:false});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const input=app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='Search query')!;
  await act(async()=>input.props.onChangeText('preserved query'));
  await act(async()=>touch('Search').props.onPress());
  const search=app!.root.findByType('SearchScreen' as any);
  await act(async()=>search.props.onOpenSettings('search'));
  expect(app!.root.findByType('SearchScreen' as any)).toBe(search);
  expect(search.props.settingsOpen).toBe(true);
  expect(app!.root.findByType(PrettySettings).props.initialSection).toBe('search');
  const before=read.mock.calls.length;
  (currentNativeTaskSnapshot as jest.Mock).mockReturnValue({tasks:[{id:'updated-settings',title:'Updated saved task',due:null,detail:'',listId:''}],truncated:false});
  (nativeTaskSnapshotFresh as jest.Mock).mockReturnValue(true);
  const settingsModal=app!.root.findAllByType('Modal' as any).slice(-1)[0];
  await act(async()=>settingsModal.props.onRequestClose());
  expect(app!.root.findAllByType(PrettySettings)).toHaveLength(0);
  expect(app!.root.findByType('SearchScreen' as any)).toBe(search);
  expect(search.props.initialQuery).toBe('preserved query');
  expect(search.props.settingsOpen).toBe(false);
  expect(read.mock.calls.length).toBe(before);
  await act(async()=>search.props.onBack());
  expect(touch('Edit task Updated saved task')).toBeTruthy();
});

it('disables duplicate Stars and Calendar link targets while allowing the existing shortcut to keep its own target',async()=>{
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:[
    {kind:'note-last',path:'app:stars',label:'Stars',icon:'B05'},
    {kind:'note-last',path:'app:calendar',label:'Calendar',icon:'B13'},
    {kind:'folder',path:'/storage/emulated/0/Note/Example',label:'Example',icon:'B02'},
  ]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  await act(async()=>touch('Quick access: Stars').props.onLongPress());
  await act(async()=>touch('Change shortcut link type').props.onPress());
  expect(touch('Link to Stars').props.disabled).toBe(false);
  expect(touch('Link to Calendar').props.disabled).toBe(true);
  await act(async()=>touch('Cancel').props.onPress());
  await act(async()=>touch('Quick access: Example').props.onLongPress());
  await act(async()=>touch('Change shortcut link type').props.onPress());
  expect(touch('Link to Stars').props.disabled).toBe(true);
  expect(touch('Link to Calendar').props.disabled).toBe(true);
  (savePrettyPrefs as jest.Mock).mockClear();
  await act(async()=>touch('Link to Stars').props.onPress());
  expect(savePrettyPrefs).not.toHaveBeenCalled();
});


it('preserves offline tasks through Search settings and clears them after an explicit connection change',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  const cached=require('./prettyCloud').readCachedNativeSupernoteTasks as jest.Mock;
  const read=readNativeSupernoteTasks as jest.Mock;
  cached.mockResolvedValueOnce({tasks:[{id:'offline-fixture',title:'Saved offline task',due:null,detail:'',listId:''}],truncated:false});
  read.mockRejectedValueOnce(new Error('Offline task fixture'));
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  expect(touch('Edit task Saved offline task')).toBeTruthy();
  await act(async()=>touch('Search').props.onPress());
  const search=app!.root.findByType('SearchScreen' as any);
  await act(async()=>search.props.onOpenSettings('search'));
  await act(async()=>app!.root.findByType(PrettySettings).props.onClose!());
  expect(touch('Edit task Saved offline task')).toBeTruthy();
  expect(app!.root.findAllByType('Text' as any).some(n=>n.props.children==='Offline task fixture')).toBe(true);
  await act(async()=>search.props.onOpenSettings('todo'));
  await act(async()=>app!.root.findByType(PrettySettings).props.onTaskConnectionChanged!());
  await act(async()=>app!.root.findByType(PrettySettings).props.onClose!());
  expect(touch('Edit task Saved offline task')).toBeUndefined();
});

it('retains compatible Home text and clears it on Dates or leaving Home',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const input=()=>app!.root.findByProps({accessibilityLabel:'Search query'});
  const mode=()=>app!.root.findByProps({compact:true}).props;
  await act(async()=>input().props.onChangeText('review'));
  await act(async()=>mode().onChange('keywords'));
  expect(input().props.value).toBe('review');
  await act(async()=>mode().onChange('dates'));
  expect(input().props.value).toBe('');
  await act(async()=>mode().onChange('all'));
  await act(async()=>input().props.onChangeText('clear me'));
  await act(async()=>app!.root.findByProps({accessibilityLabel:'Choose note name, type, template'}).props.onPress());
  expect(input().props.value).toBe('');
  const button=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.findAllByType('Text' as any).some(t=>t.props.children===label))!;
  await act(async()=>button('View All ›').props.onPress());
  await act(async()=>app!.root.findByType('Modal' as any).props.onRequestClose());
  expect(button('Create')).toBeTruthy();
});

it('blocks case collisions, unreadable directories and duplicate attempts after a lost response',async()=>{
  const createNote=PluginFileAPI.createNote as jest.Mock;
  createNote.mockClear();
  const close=jest.fn();
  await act(async()=>{app=create(<PrettyNoteCreate onClose={close}/>);});
  await act(async()=>app!.root.findByProps({accessibilityLabel:'Notebook name'}).props.onChangeText('Review'));
  const submit=()=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.findAllByType('Text' as any).some(t=>t.props.children==='Create'))!.props.onPress();
  list.mockResolvedValueOnce([{path:'/storage/emulated/0/Note/review.note'}]).mockResolvedValueOnce(null);
  await act(async()=>{await submit();});
  await act(async()=>{await submit();});
  expect(createNote).not.toHaveBeenCalled();
  createNote.mockRejectedValueOnce(new Error('response lost'));
  await act(async()=>{await Promise.all([submit(),submit()]);});
  expect(createNote).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  list.mockResolvedValueOnce([]).mockResolvedValueOnce([{path:'/storage/emulated/0/Note/Review.note'}]);
  createNote.mockResolvedValueOnce({success:false});
  await act(async()=>{await submit();});
  expect(createNote).toHaveBeenCalledTimes(2);
  expect(close).not.toHaveBeenCalled();
});

it('refuses an invalid saved exact page without falling back to last viewed',async()=>{
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:[{kind:'note-page',path:'/storage/emulated/0/Note/Example.note',label:'Invalid page',page:0}]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  (openFile as jest.Mock).mockClear();
  const visible=app!.root.findAll(n=>String(n.props.testID).startsWith('fit-visible-'))
    .flatMap(n=>n.findAllByProps({accessibilityLabel:'Quick access: Invalid page'}));
  await act(async()=>visible[0].props.onPress());
  expect(openFile).not.toHaveBeenCalled();
  expect(app!.root.findAllByType('Text' as any).some(n=>String(n.props.children).startsWith('Invalid shortcut page'))).toBe(true);
});

it('keeps all shortcuts reachable through every legal grid move for one to thirty pins',()=>{
 const {quickMoveTarget,swapQuickPins}=require('./prettyQuickLayout');
 for(let count=1;count<=30;count++){
   const pins=Array.from({length:count},(_,i)=>i);
   for(const from of pins)for(const [dir,delta] of Object.entries({up:-2,down:2,left:-1,right:1})){
     const dest=from+delta;
     const valid=dest>=0&&dest<count&&(Math.abs(delta)===2||Math.floor(from/2)===Math.floor(dest/2));
     const target=quickMoveTarget(from,dir,count);
     expect(target).toBe(valid?dest:null);
     if(valid){
       const moved=swapQuickPins(pins,from,dest);
       expect(moved[dest]).toBe(from);
       expect(swapQuickPins(moved,dest,from)).toEqual(pins);
     }
   }
 }
});

it('uses the chosen custom list and preserves the Add Task draft on list cancel',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const press=async(label:string)=>{await act(async()=>{touch(label).props.onPress();});};
  await press('Create new task');
  const input=()=>app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='New task name')!;
  await act(async()=>input().props.onChangeText('List test'));
  await press('Choose task list');await press('Select Example list');
  await press('Choose task list');await press('Cancel');
  expect(input().props.value).toBe('List test');
  await press('Add');
  expect(createNativeTodo).toHaveBeenLastCalledWith({title:'List test',due:null,listId:'test-list'});
});

it('finds nested notebooks and exits the whole draft with Cancel even with icons open',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  (NativeModules.SuperSearchNative.listAll as jest.Mock).mockResolvedValue(
    ['f\t1\t1\t/storage/emulated/0/Note/Folder/Project.note','f\t1\t1\t/storage/emulated/0/Note/../BadProject.note','f\t1\t1\t/storage/emulated/0/Note/Project.pdf'].join('\n'));
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const press=async(label:string)=>{await act(async()=>{touch(label).props.onPress();});};
  await press('Add Quick access shortcut');await press('Choose Notebook');
  await act(async()=>app!.root.findAllByType('TextInput' as any).find(n=>n.props.accessibilityLabel==='Search notebooks')!.props.onChangeText('pRoJ'));
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,180));});
  expect(touch('Choose BadProject.note')).toBeUndefined();
  expect(touch('Choose Project.pdf')).toBeUndefined();
  await press('Choose Project.note');await press('Choose shortcut icon');expect(touch('Filled star / Favorites')).toBeTruthy();
  await press('Cancel');
  expect(app!.root.findAllByProps({testID:'quick-edit-window'})).toHaveLength(0);
  expect(touch('Quick access: Project')).toBeUndefined();
});


it('removes only the selected shortcut after confirmation and never its destination',async()=>{
  const pins:PrettyPrefs['quick']=[{kind:'folder',path:'/storage/emulated/0/Note/Example',label:'Example',icon:'B02'},{kind:'folder',path:'/storage/emulated/0/Note/Other',label:'Other',icon:'B02'}];
  const original={...DEFAULT_PRETTY,quick:pins};
  const save=savePrettyPrefs as jest.MockedFunction<typeof savePrettyPrefs>;
  const strict=loadPrettyPrefsStrict as jest.MockedFunction<typeof loadPrettyPrefsStrict>;
  save.mockClear();load.mockResolvedValue(original);
  strict.mockResolvedValue({...original,quick:[pins[1]]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  await act(async()=>{touch('Quick access: Example').props.onLongPress();});
  await act(async()=>{touch('Remove shortcut').props.onPress();});
  expect(touch('Confirm remove shortcut')).toBeTruthy();
  await act(async()=>{touch('Cancel').props.onPress();});
  expect(save).not.toHaveBeenCalled();
  await act(async()=>{touch('Remove shortcut').props.onPress();});
  await act(async()=>{touch('Confirm remove shortcut').props.onPress();});
  expect(save).toHaveBeenCalledWith(expect.objectContaining({quick:[pins[1]]}));
  expect(touch('Quick access: Example')).toBeUndefined();
  expect(touch('Quick access: Other')).toBeTruthy();
});

it('preserves dashboard status order, charging-only lightning and note-created date dots',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  const battery=native.getBattery as jest.Mock;
  const network=native.getNetworkStatus as jest.Mock;
  const today=new Date();
  const root='/storage/emulated/0/Note';
  list.mockImplementation(async(dir:string)=>dir===root?[
    {path:root+'/Created.note',name:'Created.note',isDir:false,noteCreatedAt:today.getTime(),mtime:today.getTime()},
    {path:root+'/Modified.note',name:'Modified.note',isDir:false,mtime:today.getTime()},
  ]:[]);
  battery.mockResolvedValue({level:70,charging:false});network.mockResolvedValue({wifi:true});
  try{
    await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
    const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
    const status=()=>app!.root.findByProps({testID:'dashboard-status'});
    const sequence=()=>status().findAll(n=>
      (typeof n.type==='function'&&n.type.name==='Glyph')||
      (n.type==='Text' as any&&n.props.children==='70%')||
      (n.type==='Image' as any&&n.props.testID==='dashboard-battery')
    ).map(n=>n.props.name??n.props.testID??n.props.children);
    await act(async()=>{touch('Refresh dashboard').props.onPress();});
    expect(sequence()).toEqual(['refresh','settings','wifi','70%','dashboard-battery']);
    expect(touch('Select '+today.toDateString()).findAllByProps({testID:'note-created-dot'})).toHaveLength(1);
    expect(app!.root.findAllByProps({testID:'note-created-dot'})).toHaveLength(1);
    list.mockResolvedValue([{path:root+'/Modified.note',name:'Modified.note',isDir:false,mtime:today.getTime()}]);
    battery.mockResolvedValue({level:70,charging:true});network.mockResolvedValue({wifi:false});
    await act(async()=>{touch('Refresh dashboard').props.onPress();});
    expect(sequence()).toEqual(['refresh','settings','wifi-off','70%','dashboard-battery','charging']);
    expect(app!.root.findAllByProps({testID:'note-created-dot'})).toHaveLength(0);
  }finally{battery.mockResolvedValue({level:70,charging:false});network.mockResolvedValue({wifi:true});}
});

it('retains approved icon assignments for planned, recent, all tasks, inbox, list, information and completed',async()=>{
  const {FUNCTIONAL_ICONS}=require('./approvedIcons');
  const labels=Object.fromEntries(FUNCTIONAL_ICONS.map((x:any)=>[x.id,x.label]));
  expect(labels).toMatchObject({B07:'Planned',B83:'Recent',B82:'All tasks',B37:'Small icons',B79:'Task Inbox',B80:'Task List',B81:'Info',B74:'Completed'});
  load.mockResolvedValue(DEFAULT_PRETTY);
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  const icons=(n:any)=>n.findAll((x:any)=>typeof x.type==='function'&&x.type.name==='Glyph').map((x:any)=>x.props.name);
  expect(icons(touch('View all To-do'))).toEqual(['B82']);
  expect(icons(app!.root)).not.toContain('B37');
  await act(async()=>{touch('Create new task').props.onPress();});
  expect(icons(touch('Choose task list'))).toContain('B79');
  await act(async()=>{touch('Choose task list').props.onPress();});
  expect(icons(touch('Select Example list'))).toContain('B80');
});

it('uses the saved notebook header for the dashboard recent note-type icon',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  const bridge=NativeModules.SuperSearchNative;
  const previous=bridge.recognitionNotebook;
  bridge.recognitionNotebook=jest.fn(async()=>true);
  try{
    await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
    const badges=()=>app!.root.findAll(n=>typeof n.type==='function'&&n.type.name==='HomeRecentGlyph');
    expect(badges().length).toBeGreaterThan(0);
    expect(badges()[0].findAll(n=>typeof n.type==='function'&&n.type.name==='Glyph')[0].props.name).toBe('auto-refresh');
    expect(bridge.recognitionNotebook).toHaveBeenCalledWith(project+'/Example.note');
    await act(async()=>app!.unmount());app=undefined;
    bridge.recognitionNotebook.mockResolvedValue(false);
    await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
    expect(badges()[0].findAll(n=>typeof n.type==='function'&&n.type.name==='Glyph')[0].props.name).toBe('notebook');
  }finally{bridge.recognitionNotebook=previous;}
});

it('opens Home event details and preserves Home context on close; switches shortcut selection at the configured threshold',async()=>{
  const now=new Date();
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate(),9);
  const end=new Date(start.getTime()+3600000);
  native.readPrivateCalendarSnapshot.mockResolvedValueOnce(JSON.stringify({schema:1,fetchedAt:Date.now(),feed:{events:[{summary:'Sample event detail',start:start.toISOString(),end:end.toISOString(),all_day:false,calendar:'Example'}]}}));
  await loadCalendarCache();
  load.mockResolvedValue({...DEFAULT_PRETTY,quick:[
    {kind:'folder',path:'/storage/emulated/0/Note/Example',label:'Sample A',icon:'files'},
    {kind:'folder',path:'/storage/emulated/0/Note/Other',label:'Sample B',icon:'files'}
  ]});
  await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  await act(async()=>{app!.root.findAllByProps({testID:'home-agenda-body'})[0].props.onLayout({nativeEvent:{layout:{height:300}}});});
  const icons=(n:any)=>n.findAll((x:any)=>typeof x.type==='function'&&x.type.name==='Glyph').map((x:any)=>x.props.name);
  for(const [label,id] of [['View all events','B49'],['View all To-do','B82'],['Create new task','B50'],['Add Quick access shortcut','B23'],['View all Recent notes','B39']]){
    expect(icons(touch(label))).toEqual([id]);
  }
  const event=app!.root.findAllByType('TouchableOpacity' as any).filter(n=>String(n.props.accessibilityLabel).includes('Sample event detail')).at(-1)!;
  expect(event).toBeTruthy();
  await act(async()=>{event.props.onPress();});
  expect(app!.root.findByType(PrettyWindow).props.testID).toBe('event-details-window');
  await act(async()=>{app!.root.findByType(PrettyWindow).props.onClose();});
  expect(app!.root.findAllByType(PrettyWindow)).toHaveLength(0);
  expect(touch('View all events')).toBeTruthy();
  expect(touch('Quick access: Sample A').props.delayLongPress).toBe(200);
  await act(async()=>{touch('Quick access: Sample A').props.onLongPress();});
  expect(touch('Deselect shortcut Sample A')).toBeTruthy();
  const {approvedIcon}=require('./approvedIcons');
  const tileActions=['Edit shortcut name and icon','Change shortcut link type','Move shortcut up','Move shortcut down','Move shortcut left','Move shortcut right','Remove shortcut'];
  const artwork=['B08','B31','B84','B84','B84','B84','B47'];
  tileActions.forEach((label,i)=>expect(touch(label).findByType('Image' as any).props.source).toEqual(approvedIcon(artwork[i])));
  for(const [direction,rotation,disabled] of [['up','0deg',true],['down','180deg',true],['left','-90deg',true],['right','90deg',false]] as const){
    const button=touch('Move shortcut '+direction);
    expect(button.findByType('Image' as any).props.style.transform).toEqual([{rotate:rotation}]);
    expect(button.props.disabled).toBe(disabled);
  }
  await act(async()=>{touch('Quick access: Sample B').props.onPress();});
  expect(touch('Deselect shortcut Sample B')).toBeTruthy();
  expect(touch('Deselect shortcut Sample A')).toBeUndefined();
  await act(async()=>{touch('Deselect shortcut Sample B').props.onPress();});
  expect(touch('Deselect shortcut Sample B')).toBeUndefined();
});

it('keeps only four Settings categories with live connection controls, attribution and Home return',async()=>{
  load.mockResolvedValue(DEFAULT_PRETTY);
  setRoute('dashboard');
  await act(async()=>{app=create(<App/>);});
  const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
  await act(async()=>{touch('Settings').props.onPress();});
  expect(getRoute()).toBe('config');
  expect(app!.root.findByType(PrettySettings)).toBeTruthy();
  const tabs=app!.root.findAllByType('TouchableOpacity' as any).filter(n=>n.props.accessibilityRole==='tab');
  expect(tabs.map(n=>n.props.accessibilityLabel)).toEqual(['Calendar settings','To Do Sync settings','Search settings','About settings']);
  const texts=()=>app!.root.findAllByType('Text' as any).map(n=>Array.isArray(n.props.children)?n.props.children.join(''):n.props.children).join('\n');
  expect(texts()).toContain('Calendar feed');
  for(const label of ['To Do Sync settings','Search settings','About settings']){
    await act(async()=>{touch(label).props.onPress();});
    expect(touch(label).props.accessibilityState.selected).toBe(true);
    expect(texts()).not.toMatch(/calendar navigation research|task.link diagnostic/i);
  }
  expect(texts()).toContain('Attribution');
  expect(texts()).toContain('SuperDashboard');
  await act(async()=>{touch('Close Settings').props.onPress();});
  expect(app!.root.findByType(PrettyHome)).toBeTruthy();
  expect(getRoute()).toBe('dashboard');
});

it('persists ordinary search mode through the shared compact picker and reloads saved choice',async()=>{
  const {SearchModeSelector,loadSearchMode,rememberSearchMode}=require('./supersearch/SearchMode');
  const native=NativeModules.SuperSearchNative;
  const before={readText:native.readText,writeText:native.writeText,dataDir:native.dataDir};
  let stored='"all"';
  native.readText=jest.fn(async()=>stored);
  native.writeText=jest.fn(async(_path:string,body:string)=>{stored=body;});
  native.dataDir=jest.fn(async()=>'/synthetic');
  try{
    const choose=jest.fn();
    await act(async()=>{app=create(<SearchModeSelector compact mode="all" onChange={choose}/>);});
    const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
    expect(touch('Search type: All').findAllByType('Text' as any)).toHaveLength(0);
    await act(async()=>{touch('Search type: All').props.onPress();});
    expect(touch('Handwriting').findAllByType('Text' as any)[0].props.children).toBe('Handwriting');
    await act(async()=>{touch('Handwriting').props.onPress();});
    expect(choose).toHaveBeenCalledWith('handwriting');
    expect(stored).toBe('"handwriting"');
    expect(await loadSearchMode()).toBe('handwriting');
  }finally{
    rememberSearchMode('all');
    await act(async()=>{await Promise.resolve();});
    Object.assign(native,before);
  }
});

it('preserves complete shortcut text and both tile layout styles during contextual selection',async()=>{
 const label='An intentionally long synthetic shortcut label for layout testing';
 load.mockResolvedValue({...DEFAULT_PRETTY,quick:[
  {kind:'folder',path:'/storage/emulated/0/Note/Example',label,icon:'files'},
  {kind:'folder',path:'/storage/emulated/0/Note/Other',label:'Neighbor',icon:'files'}
 ]});
 await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
 const tile=(i:number)=>app!.root.findAllByProps({testID:'quick-tile-'+i}).at(-1)!;
 const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
 const before=[tile(0).props.style,tile(1).props.style];
 const original=touch('Quick access: '+label).props.style;
 await act(async()=>touch('Quick access: '+label).props.onLongPress());
 expect([tile(0).props.style,tile(1).props.style]).toEqual(before);
 expect(touch('Quick access: '+label).props.style).toEqual({...original,opacity:0});
 const selected=touch('Deselect shortcut '+label).findByType('Text' as any);
 expect(selected.props.numberOfLines).toBe(1);
 expect(selected.props.ellipsizeMode).toBe('tail');
 expect(selected.props.children).toBe(label);
 expect(touch('Deselect shortcut '+label).findAllByType('Image' as any)).toHaveLength(0);
 await act(async()=>touch('Deselect shortcut '+label).props.onPress());
 expect(touch('Quick access: '+label).props.style).toEqual(original);
});

it('moves a task immediately to an eligible alternative, refreshes and returns to Home',async()=>{
 const read=readNativeSupernoteTasks as jest.Mock,lists=require('./prettyCloud').readNativeTaskLists as jest.Mock;
 const update=updateNativeTodo as jest.Mock;
 const fixture={id:'move-fixture',title:'Move fixture',due:null,detail:'',listId:'one'};
 read.mockResolvedValue({tasks:[fixture],truncated:false});
 lists.mockResolvedValueOnce([{id:'one',name:'Current example'},{id:'two',name:'Other example'}]).mockResolvedValueOnce([{id:'one',name:'Current example'},{id:'two',name:'Other example'}]).mockResolvedValueOnce([{id:'one',name:'Current example'},{id:'two',name:'Other example'}]);
 load.mockResolvedValue(DEFAULT_PRETTY);update.mockClear();
 await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
 const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
 await act(async()=>touch('Edit task Move fixture').props.onPress());
 await act(async()=>touch('Move task Move fixture').props.onPress());
 const dialog=app!.root.findByProps({testID:'task-dialog'});
 expect(dialog.props.style.width).toBeCloseTo(334.4);
 expect(dialog.props.style.aspectRatio).toBe(.69);
 expect(touch('Move to Current example')).toBeUndefined();
 expect(touch('Move to Inbox')).toBeTruthy();
 expect(touch('Move to Other example')).toBeTruthy();
 const count=read.mock.calls.length;
 read.mockResolvedValue({tasks:[{...fixture,listId:'two'}],truncated:false});
 await act(async()=>touch('Move to Other example').props.onPress());
 expect(update).toHaveBeenCalledTimes(1);
 expect(update).toHaveBeenCalledWith('move-fixture',{listId:'two'});
 expect(read.mock.calls.length).toBeGreaterThan(count);
 expect(app!.root.findAllByProps({testID:'task-dialog'})).toHaveLength(0);
 expect(touch('Edit task Move fixture')).toBeTruthy();
 expect(app!.root.findAllByProps({testID:'task-list-label'}).every(n=>n.props.children==='Other example')).toBe(true);
 read.mockResolvedValue({tasks:[],truncated:false});
});

it('renders local template artwork and handles a failed native image without inventing a preview',async()=>{
  const {PluginCommAPI}=require('sn-plugin-lib');
  PluginCommAPI.getNoteSystemTemplates.mockResolvedValueOnce([
    {name:'style_white',vUri:'file:///templates/white.png'},
    {name:'style_5mm_grid',vUri:'content://templates/grid'},
  ]);
  await act(async()=>{app=create(<PrettyNoteCreate onClose={()=>{}}/>);});
  const tile=app!.root.findByProps({accessibilityLabel:'5 mm grid'});
  const preview=tile.findByType('Image' as any);
  expect(preview.props.source).toEqual({uri:'content://templates/grid'});
  expect(preview.props.resizeMode).toBe('contain');
  await act(async()=>preview.props.onError());
  expect(tile.findAllByType('Text' as any).some(n=>n.props.children==='Preview unavailable')).toBe(true);
});

it('shows the real list at the same left edge above the task, preserves three title lines and right controls',async()=>{
  const read=readNativeSupernoteTasks as jest.Mock,lists=require('./prettyCloud').readNativeTaskLists as jest.Mock;
  const longTitle='A deliberately long example task name to ensure the existing three line wrapping stays intact';
  read.mockResolvedValue({tasks:[
    {id:'label-one',title:longTitle,due:null,detail:'',listId:'test-list'},
    {id:'label-inbox',title:'Inbox example',due:null,detail:'',listId:''},
    {id:'label-unknown',title:'Unavailable list example',due:null,detail:'',listId:'unknown'},
  ],truncated:false});
  lists.mockResolvedValueOnce([{id:'test-list',name:'Example list'}]);
  load.mockResolvedValue(DEFAULT_PRETTY);
  try{
    await act(async()=>{app=create(<PrettyHome config={null} nonce={0} onSettings={()=>{}}/>);});
    const rows=app!.root.findAll(n=>typeof n.props.testID==='string'&&/^fit-measure-label-/.test(n.props.testID));
    expect(rows).toHaveLength(3);
    expect(rows.map(n=>n.findByProps({testID:'task-list-label'}).props.children)).toEqual(expect.arrayContaining(['Example list','Inbox','List unavailable']));
    for(const row of rows){
      const label=row.findByProps({testID:'task-list-label'});
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.style).toMatchObject({position:'absolute',top:0,left:0,includeFontPadding:false});
      expect(label.parent!.props.style.paddingTop).toBe(label.props.style.lineHeight);
      const title=row.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel?.startsWith('Edit task '))!;
      expect(title.findByType('Text' as any).props.numberOfLines).toBe(3);
      expect(Object.assign({},...title.findByType('Text' as any).props.style).lineHeight).toBeGreaterThan(label.props.style.lineHeight);
      expect(row.findByProps({testID:'task-due-column'}).props.style.width).toBe(66);
      expect(row.findByProps({testID:'task-note-column'}).props.style.width).toBe(30);
    }
    const touch=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
    await act(async()=>{touch('Edit task '+longTitle).props.onPress();});
    expect(touch('Rename task '+longTitle)).toBeTruthy();
    expect(touch('Move task '+longTitle)).toBeTruthy();
    expect(touch('Change date '+longTitle)).toBeTruthy();
    expect(touch('Delete task '+longTitle)).toBeTruthy();
  }finally{read.mockResolvedValue({tasks:[],truncated:false});}
});
