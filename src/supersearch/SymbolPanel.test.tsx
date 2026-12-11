jest.mock('react-native',()=>({
 View:'View',Text:'Text',Pressable:'Pressable',TouchableOpacity:'TouchableOpacity',TextInput:'TextInput',ScrollView:'ScrollView',Image:'Image',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',Switch:'Switch',
 Keyboard:{dismiss:jest.fn()},StyleSheet:{create:(value:any)=>value},useWindowDimensions:()=>({width:1200,height:1600}),NativeModules:{DashboardNative:{listSymbolBackups:jest.fn(async()=>'[]'),exportSymbolBackup:jest.fn(async()=>{})}},Alert:{alert:jest.fn()},
}));
jest.mock('../approvedIcons',()=>({approvedIcon:(id:string)=>({uri:id})}));
jest.mock('../PrettyInkPad',()=>({PrettyInkPad:'NativeInkPad'}));
jest.mock('sn-plugin-lib',()=>({PluginCommAPI:{}}));
jest.mock('../prettyCloud',()=>({readNativeTaskLists:jest.fn(async()=>[{id:'fixture-list',name:'Fixture list'}])}));
jest.mock('../symbols/owned-keywords',()=>({reconcileCurrentPage:jest.fn(async()=>[])}));
jest.mock('../symbols/historical-register',()=>({registerHistoricalHits:jest.fn()}));
jest.mock('../symbols/historical-convert',()=>({convertHistoricalSymbols:jest.fn()}));
jest.mock('../symbols/historical-search',()=>({historicalSearch:jest.fn()}));
jest.mock('../symbols/runtime',()=>({snapshot:jest.fn(),subscribe:jest.fn(()=>()=>{}),list:jest.fn(),routes:jest.fn(),setOptions:jest.fn(),add:jest.fn(),setEnabled:jest.fn(),setAutoTasks:jest.fn(),remove:jest.fn(),retrain:jest.fn(),retryRetiredKeywordCleanup:jest.fn()}));
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {SymbolPanel,SymbolPreferencesPane} from './SymbolPanel';
import {SymbolSettings,SymbolSettingsHandle} from './SymbolSettings';
import {SymbolTeacher,SymbolIcon} from './SymbolTeacher';
import {PrettyWindow} from '../PrettyWindow';
import {historicalSearch} from '../symbols/historical-search';
import {readNativeTaskLists} from '../prettyCloud';
const runtime=require('../symbols/runtime');
const definition=()=>({id:'custom-4',keyword:'SS0004',name:'Test line',icon:[[[0,0],[.48,.52],[1,.97]]],example:[[[0,0],[.48,.52],[1,.97]]],digitalKind:'line',digitalIcon:[[[0,0],[1,1]]],convert:false});
const definitions=()=>[definition()];
let app:ReactTestRenderer|undefined;
const h=(name:string)=>name as any;
const control=(label:string)=>[...app!.root.findAllByType(h('Pressable')),...app!.root.findAllByType(h('TouchableOpacity'))].find(node=>node.props.accessibilityLabel===label)!;
const toggle=(label:string)=>app!.root.findAllByType(h('Switch')).find(node=>node.props.accessibilityLabel===label)!;
const nativePad=()=>app!.root.findAllByType(h('NativeInkPad')).find(node=>typeof node.props.onStrokesChange==='function')!;
const tap=async(label:string)=>{await act(async()=>control(label).props.onPress());};
const emit=async(strokes:any[],isDrawing=false)=>{await act(async()=>nativePad().props.onStrokesChange({nativeEvent:{strokes,isDrawing,width:500,height:360}}));};
beforeEach(()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();runtime.snapshot.mockReturnValue({enabled:true,autoTasks:true,taskStatus:''});
 runtime.list.mockImplementation(async()=>definitions());runtime.routes.mockResolvedValue({});runtime.setOptions.mockImplementation(async()=>definitions());runtime.retrain.mockImplementation(async()=>definitions());
 runtime.setEnabled.mockImplementation(async(enabled:boolean)=>{runtime.snapshot.mockReturnValue({...runtime.snapshot(),enabled});});runtime.setAutoTasks.mockImplementation(async(autoTasks:boolean)=>{runtime.snapshot.mockReturnValue({...runtime.snapshot(),autoTasks});});
 (readNativeTaskLists as jest.Mock).mockResolvedValue([{id:'fixture-list',name:'Fixture list'}]);
 (historicalSearch as jest.Mock).mockResolvedValue({hits:[],complete:true,failed:0});
});
afterEach(async()=>{if(app){await act(async()=>app!.unmount());app=undefined;}});

it('starts with an honest empty library and puts saved rows directly in Settings',async()=>{
 runtime.list.mockResolvedValueOnce([]);const select=jest.fn(),manage=jest.fn();
 await act(async()=>{app=create(<SymbolPreferencesPane onManageLibrary={manage} onSelectSymbol={select}/>);});
 expect(JSON.stringify(app!.toJSON())).toContain('No symbols yet. Teach your first symbol');expect(control('Teach a new symbol').props.disabled).toBe(false);
 expect(toggle('Automatic recognition')).toBeTruthy();expect(toggle('Automatic task creation')).toBeTruthy();
 await act(async()=>app!.update(<SymbolPreferencesPane onManageLibrary={manage} onSelectSymbol={select} refreshKey={1}/>));
 await tap('Test line');expect(select).toHaveBeenCalledWith(expect.objectContaining({id:'custom-4'}));expect(app!.root.findAllByType(SymbolSettings)).toHaveLength(0);
 await tap('Symbol management');expect(manage).toHaveBeenCalledTimes(1);
});

it('persists independent global switches and counts Inbox and named routes',async()=>{
 runtime.routes.mockResolvedValue({'custom-4':{kind:'inbox'}});
 await act(async()=>{app=create(<SymbolPreferencesPane onManageLibrary={()=>{}} onSelectSymbol={()=>{}}/>);});
 await act(async()=>toggle('Automatic recognition').props.onValueChange(false));expect(runtime.setEnabled).toHaveBeenCalledWith(false);
 await act(async()=>toggle('Automatic task creation').props.onValueChange(false));expect(runtime.setAutoTasks).toHaveBeenCalledWith(false);
 expect(JSON.stringify(app!.toJSON())).toContain('assigned');expect(JSON.stringify(app!.toJSON())).not.toContain('GoogleSansFlex');
});

it('keeps one flat maintenance body and cancels an operation on unmount',async()=>{
 let cancelled=()=>false,finish:(value:any)=>void=()=>{};
 (historicalSearch as jest.Mock).mockImplementation((cancel:()=>boolean)=>{cancelled=cancel;return new Promise(resolve=>{finish=resolve;});});
 await act(async()=>{app=create(<SymbolPanel/>);});
 expect(control('Teach a new symbol')).toBeUndefined();expect(control('Test line')).toBeUndefined();expect(control('Refresh current page keywords')).toBeTruthy();expect(control('Refresh recovery copies')).toBeTruthy();
 expect(JSON.stringify(app!.toJSON())).not.toContain('Advanced maintenance');
 await tap('Scan existing handwriting');expect(cancelled()).toBe(false);
 await act(async()=>app!.unmount());app=undefined;expect(cancelled()).toBe(true);await act(async()=>finish({hits:[],complete:false,failed:0}));
});

it.each([1,12])('accepts %i native strokes without a count limit or scrolling pad',async(count)=>{
 const save=jest.fn(async()=>{}),close=jest.fn();await act(async()=>{app=create(<SymbolTeacher close={close} save={save}/>);});
 const strokes=Array.from({length:count},(_,i)=>({points:count===1?[{x:20,y:20}]:[{x:i,y:0},{x:i+20,y:20}]}));
 const staleSubmit=control('Save drawing').props.onPress;
 await emit(strokes,true);expect(control('Save drawing').props.disabled).toBe(true);await act(async()=>staleSubmit());expect(save).not.toHaveBeenCalled();
 await emit(strokes,false);expect(control('Save drawing').props.disabled).toBe(false);expect(app!.root.findAllByType(h('ScrollView'))).toHaveLength(0);
 await tap('Save drawing');expect(save).toHaveBeenCalledWith(strokes);expect(close).toHaveBeenCalledTimes(1);
});

it('locks duplicate native drawing saves and retains the full sample after failure',async()=>{
 let reject!:(value:Error)=>void;const save=jest.fn(()=>new Promise<void>((_resolve,fail)=>{reject=fail;})),close=jest.fn();
 await act(async()=>{app=create(<SymbolTeacher close={close} save={save}/>);});const strokes=[{points:[{x:20,y:20}]}];await emit(strokes);
 const submit=control('Save drawing').props.onPress;await act(async()=>{submit();submit();});expect(save).toHaveBeenCalledTimes(1);expect(nativePad().props.enabled).toBe(false);
 await act(async()=>app!.root.findByType(PrettyWindow).props.onClose());expect(close).not.toHaveBeenCalled();
 await act(async()=>reject(new Error('Storage unavailable')));expect(control('Save drawing').props.disabled).toBe(false);expect(nativePad().props.enabled).toBe(true);
 save.mockResolvedValueOnce();await tap('Save drawing');expect(save).toHaveBeenLastCalledWith(strokes);
});

it('keeps native drawing Clear/Cancel separate from saved library data',async()=>{
 const save=jest.fn(async()=>{}),close=jest.fn();await act(async()=>{app=create(<SymbolTeacher close={close} save={save}/>);});
 await emit([{points:[{x:5,y:5},{x:50,y:5}]}]);await tap('Clear drawing');expect(control('Save drawing').props.disabled).toBe(true);expect(nativePad().props.clearToken).toBe(1);
 await tap('Cancel');expect(close).toHaveBeenCalledTimes(1);expect(save).not.toHaveBeenCalled();
});

it('keeps task destination chooser changes in the draft and distinguishes Inbox from no task',async()=>{
 const close=jest.fn();await act(async()=>{app=create(<SymbolSettings symbol={definition()} close={close} saved={()=>{}}/>);});
 await tap('Task destination');await tap('Fixture list');await act(async()=>app!.root.findByType(PrettyWindow).props.onClose());
 await tap('Save symbol');expect(runtime.setOptions).toHaveBeenLastCalledWith('custom-4',expect.objectContaining({route:{kind:'none'}}));
 await tap('Task destination');await tap('Inbox');await act(async()=>app!.root.findByType(PrettyWindow).props.rightAction!.onPress());
 expect(runtime.setOptions).toHaveBeenCalledTimes(1);await tap('Save symbol');expect(runtime.setOptions).toHaveBeenLastCalledWith('custom-4',expect.objectContaining({route:{kind:'inbox'}}));
});

it('preserves an unavailable current list and failed route reads without inventing a destination',async()=>{
 runtime.routes.mockResolvedValueOnce({'custom-4':{kind:'list',id:'missing',name:'Saved list'}});(readNativeTaskLists as jest.Mock).mockRejectedValueOnce(Error('Offline'));
 await act(async()=>{app=create(<SymbolSettings symbol={definition()} close={()=>{}} saved={()=>{}}/>);});
 await tap('Task destination');expect(control('Saved list (unavailable)')).toBeTruthy();await act(async()=>app!.root.findByType(PrettyWindow).props.onClose());
 await tap('Save symbol');expect(runtime.setOptions).toHaveBeenLastCalledWith('custom-4',expect.objectContaining({route:{kind:'list',id:'missing',name:'Saved list'}}));
 await act(async()=>app!.unmount());app=undefined;runtime.routes.mockRejectedValueOnce(Error('Unavailable'));
 await act(async()=>{app=create(<SymbolSettings symbol={definition()} close={()=>{}} saved={()=>{}}/>);});
 expect(control('Task destination').props.disabled).toBe(true);await tap('Save symbol');expect(runtime.setOptions.mock.calls.at(-1)[1]).not.toHaveProperty('route');
});

it('preserves option drafts across a separately saved drawing, then discards only options',async()=>{
 const close=jest.fn(),ref=React.createRef<SymbolSettingsHandle>();
 await act(async()=>{app=create(<SymbolSettings ref={ref} symbol={definition()} close={close} saved={()=>{}}/>);});
 await tap('Rename symbol');await act(async()=>app!.root.findByType(h('TextInput')).props.onChangeText('Draft name'));
 await act(async()=>toggle('Include in symbol search').props.onValueChange(false));await tap('Edit symbol drawing');
 await emit([{points:[{x:50,y:50}]}]);await tap('Save drawing');expect(runtime.retrain).toHaveBeenCalledTimes(1);
 expect(app!.root.findByType(h('TextInput')).props.value).toBe('Draft name');expect(toggle('Include in symbol search').props.value).toBe(false);
 const depart=jest.fn();await act(async()=>ref.current!.requestLeave(depart));await tap('Keep editing');expect(depart).not.toHaveBeenCalled();
 await act(async()=>ref.current!.requestLeave(depart));await tap('Discard');expect(depart).toHaveBeenCalledTimes(1);expect(runtime.setOptions).not.toHaveBeenCalled();expect(runtime.retrain).toHaveBeenCalledTimes(1);
});

it('shows canonical output independently of the handwriting and keeps conversion disabled until chosen',async()=>{
 await act(async()=>{app=create(<SymbolSettings symbol={{...definition(),digitalKind:null,digitalIcon:null}} close={()=>{}} saved={()=>{}}/>);});
 expect(toggle('Digital symbol conversion').props.disabled).toBe(true);
 await tap('Choose digital output');await tap('Circle');
 expect(toggle('Digital symbol conversion').props.disabled).toBe(false);
 const previews=app!.root.findAllByType(SymbolIcon);expect(previews[0].props.paths).toEqual(definition().example);expect(previews[1].props.paths).not.toEqual(definition().example);
 await tap('Save symbol');expect(runtime.setOptions).toHaveBeenCalledWith('custom-4',expect.objectContaining({digitalKind:'circle'}));
});

it('keeps unknown cleanup distinct from completion and offers one retry without a nested page',async()=>{
 runtime.snapshot.mockReturnValue({enabled:true,autoTasks:false,cleanup:null,cleanupStatus:'Cleanup status unavailable.'});
 let finish!:(value:any)=>void;
 runtime.retryRetiredKeywordCleanup.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
 await act(async()=>{app=create(<SymbolPanel/>);});
 expect(JSON.stringify(app!.toJSON())).not.toContain('generated keywords removed');
 await tap('Retry symbol keyword cleanup');expect(runtime.retryRetiredKeywordCleanup).toHaveBeenCalledTimes(1);expect(control('Retry symbol keyword cleanup').props.disabled).toBe(true);
 runtime.snapshot.mockReturnValue({enabled:true,autoTasks:false,cleanup:{complete:false,removed:3,pending:2,blocked:1,unverified:4,busy:false},cleanupStatus:'Some generated keywords remain.'});
 await act(async()=>finish({complete:false,removed:3,pending:2,blocked:1}));
 expect(JSON.stringify(app!.toJSON())).toContain('generated keywords removed');expect(JSON.stringify(app!.toJSON())).toContain('4 unverified (preserved)');expect(control('Retry symbol keyword cleanup').props.disabled).toBe(false);expect(app!.root.findAllByType(PrettyWindow)).toHaveLength(0);
});
