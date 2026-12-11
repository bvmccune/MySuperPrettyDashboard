jest.mock('react-native',()=>({
 View:'View',Text:'Text',Pressable:'Pressable',TouchableOpacity:'TouchableOpacity',TextInput:'TextInput',ScrollView:'ScrollView',Image:'Image',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',
 useWindowDimensions:()=>({width:1200,height:1600}),NativeModules:{DashboardNative:{}},Alert:{alert:jest.fn()},
}));
jest.mock('sn-plugin-lib',()=>({PluginCommAPI:{}}));
jest.mock('../prettyCloud',()=>({readNativeTaskLists:jest.fn(async()=>[{id:'fixture-list',name:'Fixture list'}])}));
jest.mock('../symbols/owned-keywords',()=>({reconcileCurrentPage:jest.fn(async()=>[])}));
jest.mock('../symbols/historical-register',()=>({registerHistoricalHits:jest.fn()}));
jest.mock('../symbols/historical-convert',()=>({convertHistoricalSymbols:jest.fn()}));
jest.mock('../symbols/historical-search',()=>({historicalSearch:jest.fn()}));
jest.mock('../symbols/runtime',()=>({
 snapshot:jest.fn(),list:jest.fn(),routes:jest.fn(),setOptions:jest.fn(),
 add:jest.fn(),setEnabled:jest.fn(),setAutoTasks:jest.fn(),remove:jest.fn(),retrain:jest.fn(),
}));
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {SymbolPanel,SymbolPreferencesPane} from './SymbolPanel';
import {SymbolSettings} from './SymbolSettings';
import {SymbolTeacher} from './SymbolTeacher';
import {SymbolBoundary} from './SymbolBoundary';
import {PrettyWindow} from '../PrettyWindow';
import {historicalSearch} from '../symbols/historical-search';
const runtime=require('../symbols/runtime');
const definitions=()=>require('../symbols/symbol-library').defaults.map((symbol:any)=>({...symbol,name:symbol.id}));
let app:ReactTestRenderer|undefined;
const press=(label:string)=>app!.root.findAllByType('Pressable' as any).find(node=>node.props.accessibilityLabel===label)!;
const action=(label:string)=>app!.root.findAllByType('TouchableOpacity' as any).find(node=>node.props.accessibilityLabel===label)!;
const pad=()=>app!.root.findAllByType('View' as any).find(node=>node.props.testID==='symbol-drawing-pad')!;
const event=(x:number,y:number)=>({nativeEvent:{locationX:x,locationY:y}});
async function drawTwo(){
 await act(async()=>{
  pad().props.onResponderGrant(event(20,20));pad().props.onResponderMove(event(100,100));pad().props.onResponderRelease();
  pad().props.onResponderGrant(event(100,20));pad().props.onResponderMove(event(20,100));pad().props.onResponderRelease();
 });
}
function assertNativeText(node:any,inText=false):void{
 if(Array.isArray(node)){node.forEach(child=>assertNativeText(child,inText));return;}
 if(typeof node==='string'){expect(inText).toBe(true);return;}
 if(!node)return;
 (node.children??[]).forEach((child:any)=>assertNativeText(child,node.type==='Text'||inText));
}
beforeEach(()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();
 runtime.snapshot.mockReturnValue({enabled:true,autoTasks:true,taskStatus:''});
 runtime.list.mockImplementation(async()=>definitions());runtime.routes.mockResolvedValue({});
 runtime.setOptions.mockImplementation(async()=>definitions());runtime.retrain.mockImplementation(async()=>definitions());
 runtime.setEnabled.mockImplementation(async(enabled:boolean)=>{runtime.snapshot.mockReturnValue({...runtime.snapshot(),enabled});});
 runtime.setAutoTasks.mockImplementation(async(autoTasks:boolean)=>{runtime.snapshot.mockReturnValue({...runtime.snapshot(),autoTasks});});
 (historicalSearch as jest.Mock).mockResolvedValue({hits:[],complete:true,failed:0});
});
afterEach(async()=>{if(app){await act(async()=>app!.unmount());app=undefined;}});

it('renders library content, opens a floating symbol editor, and saves the native task assignment',async()=>{
 await act(async()=>{app=create(<SymbolBoundary onClose={()=>{}}><SymbolPanel/></SymbolBoundary>);});
 assertNativeText(app!.toJSON());expect(press('Add symbol').props.disabled).toBe(false);
 expect(press('Automatic recognition')).toBeUndefined();expect(press('Automatic task creation')).toBeUndefined();
 await act(async()=>{press('boxed-x').props.onPress();});
 expect(app!.root.findByType(SymbolSettings)).toBeTruthy();
 expect(app!.root.findByType('Modal' as any).props.transparent).toBe(true);
 expect(app!.root.findByType(PrettyWindow).props.testID).toBe('symbol-settings-window');
 await act(async()=>press('Fixture list').props.onPress());
 await act(async()=>action('Save symbol').props.onPress());
 expect(runtime.setOptions).toHaveBeenCalledWith('boxed-x',expect.objectContaining({route:'fixture-list'}));
 assertNativeText(app!.toJSON());
});

it('keeps global recognition and task preferences in the Settings pane, with one library launcher',async()=>{
 const manage=jest.fn();
 await act(async()=>{app=create(<SymbolPreferencesPane onManageLibrary={manage}/>);});
 expect(press('Automatic recognition')).toBeTruthy();expect(press('Automatic task creation')).toBeTruthy();
 expect(press('Add symbol')).toBeUndefined();expect(app!.root.findAllByType(SymbolPanel)).toHaveLength(0);
 await act(async()=>press('Automatic recognition').props.onPress());
 expect(runtime.setEnabled).toHaveBeenCalledWith(false);expect(press('Automatic recognition').props.accessibilityState.checked).toBe(false);
 await act(async()=>press('Automatic task creation').props.onPress());
 expect(runtime.setAutoTasks).toHaveBeenCalledWith(false);
 await act(async()=>press('Manage symbols').props.onPress());expect(manage).toHaveBeenCalledTimes(1);
 expect(JSON.stringify(app!.toJSON())).not.toContain('GoogleSansFlex');assertNativeText(app!.toJSON());
 runtime.routes.mockResolvedValue({'boxed-x':'fixture-list'});
 await act(async()=>app!.update(<SymbolPreferencesPane onManageLibrary={manage} refreshKey={1}/>));
 expect(app!.root.findAllByType('Text' as any).some(node=>JSON.stringify(node.props.children).includes('assigned symbols')&&JSON.stringify(node.props.children).includes('1'))).toBe(true);
});

it('opens floating teaching, discards a cancelled draft, and scans existing notebooks from management',async()=>{
 await act(async()=>{app=create(<SymbolPanel/>);});
 await act(async()=>press('Add symbol').props.onPress());
 expect(app!.root.findByType(SymbolTeacher)).toBeTruthy();
 expect(app!.root.findByType('Modal' as any).props.transparent).toBe(true);
 await drawTwo();
 await act(async()=>action('Cancel').props.onPress());
 expect(app!.root.findAllByType(SymbolTeacher)).toHaveLength(0);expect(runtime.add).not.toHaveBeenCalled();
 await act(async()=>press('Add symbol').props.onPress());expect(action('Save drawing').props.disabled).toBe(true);
 await act(async()=>action('Cancel').props.onPress());
 await act(async()=>press('Scan existing handwriting').props.onPress());expect(historicalSearch).toHaveBeenCalledTimes(1);
 assertNativeText(app!.toJSON());
});

it('keeps pen ownership while drawing, discards interrupted strokes, and saves two completed strokes',async()=>{
 const save=jest.fn(async()=>{}),close=jest.fn();
 await act(async()=>{app=create(<SymbolTeacher close={close} save={save}/>);});
 await act(async()=>{pad().props.onResponderGrant(event(0,0));pad().props.onResponderMove(event(50,50));});
 expect(app!.root.findByType('ScrollView' as any).props.scrollEnabled).toBe(false);
 expect(pad().props.onResponderTerminationRequest()).toBe(false);expect(action('Save drawing').props.disabled).toBe(true);
 await act(async()=>pad().props.onResponderTerminate());
 expect(app!.root.findByType('ScrollView' as any).props.scrollEnabled).toBe(true);
 await drawTwo();
 expect(action('Save drawing').props.disabled).toBe(false);
 await act(async()=>action('Save drawing').props.onPress());
 expect(save).toHaveBeenCalledWith([{points:[{x:20,y:20},{x:100,y:100}]},{points:[{x:100,y:20},{x:20,y:100}]}]);
 expect(close).toHaveBeenCalledTimes(1);expect(JSON.stringify(app!.toJSON())).not.toContain('GoogleSansFlex');
});

it('locks duplicate saves and closing, then retains the drawing when a save fails',async()=>{
 let rejectSave:(reason:Error)=>void=()=>{};
 const save=jest.fn(()=>new Promise<void>((_resolve,reject)=>{rejectSave=reject;})),close=jest.fn();
 await act(async()=>{app=create(<SymbolTeacher close={close} save={save}/>);});await drawTwo();
 const submit=action('Save drawing').props.onPress;
 await act(async()=>{submit();submit();});expect(save).toHaveBeenCalledTimes(1);
 expect(action('Cancel').props.disabled).toBe(true);expect(action('Save drawing').props.disabled).toBe(true);
 await act(async()=>app!.root.findByType('Modal' as any).props.onRequestClose());expect(close).not.toHaveBeenCalled();
 await act(async()=>rejectSave(new Error('Storage unavailable')));
 expect(action('Save drawing').props.disabled).toBe(false);expect(action('Cancel').props.disabled).toBe(false);
 expect(app!.root.findAllByType('Text' as any).some(node=>String(node.props.children).includes('Unable to teach this symbol'))).toBe(true);
 expect(close).not.toHaveBeenCalled();
});

it('preserves unsaved name, search behavior, and task destination across the retraining window',async()=>{
 const saved=jest.fn(),close=jest.fn();
 await act(async()=>{app=create(<SymbolSettings symbol={definitions()[0]} saved={saved} close={close}/>);});
 await act(async()=>app!.root.findByType('TextInput' as any).props.onChangeText('Draft name'));
 await act(async()=>press('Include in symbol search').props.onPress());
 await act(async()=>press('Recognize new handwriting').props.onPress());
 await act(async()=>press('Fixture list').props.onPress());
 await act(async()=>press('Retrain symbol').props.onPress());
 expect(app!.root.findAllByType(PrettyWindow)).toHaveLength(2);
 expect(app!.root.findAllByType(PrettyWindow).find(node=>node.props.testID==='symbol-settings-window')!.props.closeDisabled).toBe(true);
 await drawTwo();await act(async()=>action('Save drawing').props.onPress());
 expect(runtime.retrain).toHaveBeenCalledTimes(1);expect(app!.root.findAllByType(SymbolTeacher)).toHaveLength(0);
 expect(app!.root.findByType('TextInput' as any).props.value).toBe('Draft name');
 expect(press('Include in symbol search').props.accessibilityState.checked).toBe(false);
 expect(press('Recognize new handwriting').props.accessibilityState.checked).toBe(false);
 expect(press('Fixture list').props.accessibilityState.checked).toBe(true);
 await act(async()=>action('Save symbol').props.onPress());
 expect(runtime.setOptions).toHaveBeenCalledWith(definitions()[0].id,expect.objectContaining({name:'Draft name',searchable:false,live:false,route:'fixture-list'}));
});

it('cancels an active historical scan when its management window unmounts',async()=>{
 let cancelled:()=>boolean=()=>false,finish:(result:any)=>void=()=>{};
 (historicalSearch as jest.Mock).mockImplementation((cancel:()=>boolean)=>{cancelled=cancel;return new Promise(resolve=>{finish=resolve;});});
 await act(async()=>{app=create(<SymbolPanel/>);});
 await act(async()=>press('Scan existing handwriting').props.onPress());expect(cancelled()).toBe(false);
 await act(async()=>app!.unmount());app=undefined;expect(cancelled()).toBe(true);
 await act(async()=>finish({hits:[],complete:false,failed:0}));
});
