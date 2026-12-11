jest.mock('react-native',()=>({
 View:'View',Text:'Text',TextInput:'TextInput',ScrollView:'ScrollView',TouchableOpacity:'TouchableOpacity',Pressable:'Pressable',Image:'Image',Switch:'Switch',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',
 Keyboard:{dismiss:jest.fn()},StyleSheet:{create:(value:any)=>value},useWindowDimensions:()=>({width:1200,height:1600}),
}));
jest.mock('./approvedIcons',()=>({approvedIcon:(id:string)=>({uri:id})}));
jest.mock('./PrettyInkPad',()=>({PrettyInkPad:'NativeInkPad'}));
jest.mock('./route',()=>({setRoute:jest.fn()}));
jest.mock('./PrettyScreen',()=>({SCREEN_BODY:21}));
jest.mock('./PrettyDivider',()=>({DottedRule:()=>require('react').createElement('DottedRule')}));
jest.mock('./PrettyWindow',()=>({PrettyWindow:({children,...props}:any)=>require('react').createElement('SettingsWindow',props,children)}));
jest.mock('./supersearch/SearchSettingsPane',()=>({SearchSettingsPane:(props:any)=>require('react').createElement('SearchSettingsPane',props)}));
jest.mock('./supersearch/SymbolPanel',()=>({
 SymbolPreferencesPane:(props:any)=>require('react').createElement('SymbolPreferencesPane',props),SymbolPanel:()=>require('react').createElement('SymbolLibrary'),
}));
jest.mock('./supersearch/SymbolBoundary',()=>({SymbolBoundary:({children}:any)=>children}));
jest.mock('./symbols/runtime',()=>({routes:jest.fn(async()=>({})),setOptions:jest.fn(async()=>[]),remove:jest.fn(),retrain:jest.fn()}));
jest.mock('./symbols/digital-templates',()=>({choices:()=>[{id:'line',label:'Line',icon:[[[0,0],[1,1]]]}],preview:()=>[[[0,0],[1,1]]]}));
jest.mock('./prettyCloud',()=>({
 hasSupernoteLogin:jest.fn(async()=>false),readNativeSupernoteTasks:jest.fn(async()=>({tasks:[],truncated:false})),readNativeTaskLists:jest.fn(async()=>[]),
 disconnectSupernote:jest.fn(async()=>{}),startSupernoteLogin:jest.fn(async()=>({kind:'verify',key:'test-key',timestamp:123})),verifySupernoteLogin:jest.fn(async()=>{}),
}));
jest.mock('./prettyCalendar',()=>({
 currentCalendar:()=>({status:'empty',snapshot:null}),loadCalendarCache:jest.fn(async()=>({status:'empty',snapshot:null})),refreshCalendar:jest.fn(async()=>({status:'fresh',snapshot:{feed:{events:[]},fetchedAt:1}})),
 configureCalendarSource:jest.fn(async()=>{}),configureCalendarToken:jest.fn(async()=>{}),isCalendarSourceConfigured:jest.fn(async()=>false),isCalendarTokenConfigured:jest.fn(async()=>false),
}));
import React from 'react';
import {act,create,ReactTestRenderer,ReactTestInstance} from 'react-test-renderer';
import {PrettySettings} from './PrettySettings';
import {setRoute} from './route';
import {configureCalendarSource,configureCalendarToken} from './prettyCalendar';
import {startSupernoteLogin,verifySupernoteLogin} from './prettyCloud';
const runtime=require('./symbols/runtime');
let screen:ReactTestRenderer;
const host=(name:string)=>name as any;
const controls=()=>[...screen.root.findAllByType(host('TouchableOpacity')),...screen.root.findAllByType(host('Pressable'))];
const action=(label:string)=>controls().find(node=>node.props.accessibilityLabel===label)!;
const tab=(label:string)=>action(label+' settings');
const input=(placeholder:string)=>screen.root.findAllByType(host('TextInput')).find(node=>node.props.placeholder===placeholder)!;
const button=(label:string)=>controls().find(node=>node.props.accessibilityLabel===label||node.findAllByType(host('Text')).some(text=>text.props.children===label))!;
const press=async(node:ReactTestInstance)=>{await act(async()=>{await node.props.onPress();});};
const fixture={id:'custom-4',keyword:'SS0004',name:'Test symbol',icon:[[[0,0],[1,1]]],digitalKind:'line'};
beforeEach(()=>{jest.clearAllMocks();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;});
afterEach(async()=>{if(screen)await act(async()=>screen.unmount());});

it('keeps the native category rail, connection drafts and renamed To Do Sync pane',async()=>{
 const onClose=jest.fn();await act(async()=>{screen=create(<PrettySettings initialSection="todo" onClose={onClose}/>);});
 expect(controls().filter(node=>node.props.accessibilityRole==='tab').map(node=>node.props.accessibilityLabel)).toEqual(['Calendar settings','To Do Sync settings','Search settings','Symbols settings','About settings']);
 expect(tab('To Do Sync').props.accessibilityState.selected).toBe(true);
 await act(async()=>input('Supernote account email').props.onChangeText('test@example.test'));
 await press(tab('Calendar'));
 await act(async()=>input('https://your-worker.workers.dev/calendar').props.onChangeText('https://calendar.example.test/events'));
 await press(tab('To Do Sync'));expect(input('Supernote account email').props.value).toBe('test@example.test');
 await press(tab('Calendar'));expect(input('https://your-worker.workers.dev/calendar').props.value).toBe('https://calendar.example.test/events');
 await press(action('Close Settings'));expect(onClose).toHaveBeenCalledTimes(1);expect(setRoute).not.toHaveBeenCalled();
});

it('retains immediate calendar saves and native account verification',async()=>{
 const changed=jest.fn();await act(async()=>{screen=create(<PrettySettings onTaskConnectionChanged={changed}/>);});
 await act(async()=>input('https://your-worker.workers.dev/calendar').props.onChangeText('https://calendar.example.test/events'));
 await press(button('Connect existing Pretty Calendar feed'));expect(configureCalendarSource).toHaveBeenCalledWith('https://calendar.example.test/events');
 await act(async()=>input('Enter API token').props.onChangeText('synthetic-token'));await press(button('Save API token'));expect(configureCalendarToken).toHaveBeenCalledWith('synthetic-token');
 await press(tab('To Do Sync'));
 await act(async()=>{input('Supernote account email').props.onChangeText('test@example.test');input('Supernote account password').props.onChangeText('synthetic-password');});
 await press(button('Connect Supernote To-do'));expect(startSupernoteLogin).toHaveBeenCalledWith('test@example.test','synthetic-password');
 await act(async()=>input('Verification code from Supernote email').props.onChangeText('123456'));
 await press(button('Verify and connect'));expect(verifySupernoteLogin).toHaveBeenCalledWith('test@example.test','123456','test-key',123);
 await press(button('Disconnect'));expect(changed).toHaveBeenCalledTimes(2);
 await press(action('Close Settings'));expect(setRoute).toHaveBeenCalledWith('dashboard');
});

it('keeps management in one window and individual options in the right pane',async()=>{
 await act(async()=>{screen=create(<PrettySettings initialSection="search"/>);});
 expect(screen.root.findByType(host('SearchSettingsPane')).props.onManageSymbols).toBeUndefined();
 await press(tab('Symbols'));
 await act(async()=>screen.root.findByType(host('SymbolPreferencesPane')).props.onManageLibrary());
 expect(screen.root.findByType(host('SymbolLibrary'))).toBeTruthy();expect(tab('Symbols').props.accessibilityState.selected).toBe(true);
 await act(async()=>screen.root.findByType(host('SettingsWindow')).props.onClose());
 await act(async()=>screen.root.findByType(host('SymbolPreferencesPane')).props.onSelectSymbol(fixture));
 expect(screen.root.findAllByType(host('View')).some(node=>node.props.testID==='symbol-settings-pane')).toBe(true);
 expect(screen.root.findAllByType(host('SettingsWindow'))).toHaveLength(0);expect(action('Back to Symbols')).toBeTruthy();
 await press(action('Back to Symbols'));expect(screen.root.findByType(host('SymbolPreferencesPane'))).toBeTruthy();
});

it.each(['Back to Symbols','Search settings','Close Settings'])('guards a dirty symbol draft before %s',async(label)=>{
 const onClose=jest.fn();await act(async()=>{screen=create(<PrettySettings initialSection="symbols" onClose={onClose}/>);});
 await act(async()=>screen.root.findByType(host('SymbolPreferencesPane')).props.onSelectSymbol(fixture));
 const switchNode=()=>screen.root.findAllByType(host('Switch')).find(node=>node.props.accessibilityLabel==='Include in symbol search')!;
 await act(async()=>switchNode().props.onValueChange(false));
 await press(action(label));expect(action('Keep editing')).toBeTruthy();expect(onClose).not.toHaveBeenCalled();
 await press(action('Keep editing'));expect(switchNode().props.value).toBe(false);expect(runtime.setOptions).not.toHaveBeenCalled();
 await press(action(label));await press(action('Save'));
 expect(runtime.setOptions).toHaveBeenCalledWith('custom-4',expect.objectContaining({searchable:false}));
 if(label==='Close Settings')expect(onClose).toHaveBeenCalledTimes(1);else expect(action('Back to Symbols')).toBeUndefined();
});

it('keeps hardware Back guarded while credential persistence is pending',async()=>{
 const onClose=jest.fn();let back:(()=>void)|null=null;let finish!:()=>void;
 (configureCalendarToken as jest.Mock).mockImplementationOnce(()=>new Promise<void>(resolve=>{finish=resolve;}));
 await act(async()=>{screen=create(<PrettySettings onClose={onClose} onBackHandler={handler=>{back=handler;}}/>);});
 await act(async()=>input('Enter API token').props.onChangeText('synthetic-new-token'));
 await act(async()=>{button('Save API token').props.onPress();});expect(action('Close Settings').props.disabled).toBe(true);
 await act(async()=>back?.());expect(onClose).not.toHaveBeenCalled();await act(async()=>finish());await act(async()=>back?.());expect(onClose).toHaveBeenCalledTimes(1);
});
