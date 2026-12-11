jest.mock('react-native',()=>({
  View:'View',Text:'Text',TextInput:'TextInput',ScrollView:'ScrollView',TouchableOpacity:'TouchableOpacity',
  StyleSheet:{create:(value:any)=>value},
}));
jest.mock('./route',()=>({setRoute:jest.fn()}));
jest.mock('./PrettyScreen',()=>({SCREEN_BODY:21,PrettyScreenHeader:(props:any)=>require('react').createElement('SettingsHeader',props)}));
jest.mock('./PrettyDivider',()=>({DottedRule:()=>require('react').createElement('DottedRule')}));
jest.mock('./PrettyWindow',()=>({PrettyWindow:({children,...props}:any)=>require('react').createElement('SettingsWindow',props,children)}));
jest.mock('./supersearch/SearchSettingsPane',()=>({SearchSettingsPane:(props:any)=>require('react').createElement('SearchSettingsPane',props)}));
jest.mock('./supersearch/SymbolPanel',()=>({
  SymbolPreferencesPane:(props:any)=>require('react').createElement('SymbolPreferencesPane',props),
  SymbolPanel:()=>require('react').createElement('SymbolLibrary'),
}));
jest.mock('./supersearch/SymbolBoundary',()=>({SymbolBoundary:({children}:any)=>children}));
jest.mock('./prettyCloud',()=>({
  hasSupernoteLogin:jest.fn(async()=>false),
  readNativeSupernoteTasks:jest.fn(async()=>({tasks:[],truncated:false})),
  disconnectSupernote:jest.fn(async()=>{}),
  startSupernoteLogin:jest.fn(async()=>({kind:'verify',key:'test-key',timestamp:123})),
  verifySupernoteLogin:jest.fn(async()=>{}),
}));
jest.mock('./prettyCalendar',()=>({
  currentCalendar:()=>({status:'empty',snapshot:null}),
  loadCalendarCache:jest.fn(async()=>({status:'empty',snapshot:null})),
  refreshCalendar:jest.fn(async()=>({status:'fresh',snapshot:{feed:{events:[]},fetchedAt:1}})),
  configureCalendarSource:jest.fn(async()=>{}),
  configureCalendarToken:jest.fn(async()=>{}),
  isCalendarSourceConfigured:jest.fn(async()=>false),
  isCalendarTokenConfigured:jest.fn(async()=>false),
}));

import React from 'react';
import {act,create,ReactTestRenderer,ReactTestInstance} from 'react-test-renderer';
import {PrettySettings} from './PrettySettings';
import {setRoute} from './route';
import {configureCalendarSource,configureCalendarToken} from './prettyCalendar';
import {startSupernoteLogin,verifySupernoteLogin} from './prettyCloud';

let screen:ReactTestRenderer;
const host=(name:string)=>name as any;
const tab=(label:string)=>screen.root.findAllByType(host('TouchableOpacity')).find(node=>node.props.accessibilityLabel===label+' settings')!;
const input=(placeholder:string)=>screen.root.findAllByType(host('TextInput')).find(node=>node.props.placeholder===placeholder)!;
const button=(label:string)=>screen.root.findAllByType(host('TouchableOpacity')).find(node=>node.findAllByType(host('Text')).some(text=>text.props.children===label))!;
const press=async(node:ReactTestInstance)=>{await act(async()=>{await node.props.onPress();});};
beforeEach(()=>{jest.clearAllMocks();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;});
afterEach(async()=>{if(screen)await act(async()=>screen.unmount());});

it('keeps the category rail and drafts while switching the right pane and returns to its caller',async()=>{
  const onClose=jest.fn();
  await act(async()=>{screen=create(<PrettySettings initialSection="todo" onClose={onClose}/>);});
  expect(screen.root.findAllByType(host('TouchableOpacity')).filter(node=>node.props.accessibilityRole==='tab').map(node=>node.props.accessibilityLabel)).toEqual(['Calendar settings','To-do settings','Search settings','Symbols settings','About settings']);
  expect(tab('To-do').props.accessibilityState.selected).toBe(true);
  await act(async()=>input('Supernote account email').props.onChangeText('test@example.test'));
  await press(tab('Calendar'));
  expect(tab('Calendar').props.accessibilityState.selected).toBe(true);
  expect(screen.root.findAllByType(host('TextInput')).some(node=>node.props.placeholder==='Supernote account email')).toBe(false);
  await act(async()=>input('https://your-worker.workers.dev/calendar').props.onChangeText('https://calendar.example.test/events'));
  await press(tab('To-do'));
  expect(input('Supernote account email').props.value).toBe('test@example.test');
  await press(tab('Calendar'));
  expect(input('https://your-worker.workers.dev/calendar').props.value).toBe('https://calendar.example.test/events');
  await act(async()=>screen.root.findByType(host('SettingsHeader')).props.right.onPress());
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(setRoute).not.toHaveBeenCalled();
});

it('retains immediate calendar saves and the native To-do verification flow in their panes',async()=>{
  const onTaskConnectionChanged=jest.fn();
  await act(async()=>{screen=create(<PrettySettings onTaskConnectionChanged={onTaskConnectionChanged}/>);});
  await act(async()=>input('https://your-worker.workers.dev/calendar').props.onChangeText('https://calendar.example.test/events'));
  await press(button('Connect existing Pretty Calendar feed'));
  expect(configureCalendarSource).toHaveBeenCalledWith('https://calendar.example.test/events');
  expect(input('Replace feed URL (optional)').props.value).toBe('');
  await act(async()=>input('Enter API token').props.onChangeText('synthetic-test-token'));
  await press(button('Save API token'));
  expect(configureCalendarToken).toHaveBeenCalledWith('synthetic-test-token');
  await press(tab('To-do'));
  await act(async()=>{input('Supernote account email').props.onChangeText('test@example.test');input('Supernote account password').props.onChangeText('synthetic-password');});
  await press(button('Connect Supernote To-do'));
  expect(startSupernoteLogin).toHaveBeenCalledWith('test@example.test','synthetic-password');
  await act(async()=>input('Verification code from Supernote email').props.onChangeText('123456'));
  await press(button('Verify and connect'));
  expect(verifySupernoteLogin).toHaveBeenCalledWith('test@example.test','123456','test-key',123);
  expect(onTaskConnectionChanged).toHaveBeenCalledTimes(1);
  await press(button('Disconnect'));
  expect(onTaskConnectionChanged).toHaveBeenCalledTimes(2);
  expect(button('Connect Supernote To-do')).toBeTruthy();
  await act(async()=>screen.root.findByType(host('SettingsHeader')).props.left.onPress());
  expect(setRoute).toHaveBeenCalledWith('dashboard');
});

it('opens symbol management in a window above the active Settings pane',async()=>{
  await act(async()=>{screen=create(<PrettySettings initialSection="search"/>);});
  await act(async()=>screen.root.findByType(host('SearchSettingsPane')).props.onManageSymbols());
  expect(screen.root.findByType(host('SymbolLibrary'))).toBeTruthy();
  expect(tab('Search').props.accessibilityState.selected).toBe(true);
  expect(screen.root.findByType(host('SearchSettingsPane'))).toBeTruthy();
  await act(async()=>screen.root.findByType(host('SettingsWindow')).props.onClose());
  expect(screen.root.findAllByType(host('SettingsWindow'))).toHaveLength(0);
  await press(tab('Symbols'));
  expect(screen.root.findByType(host('SymbolPreferencesPane')).props.refreshKey).toBe(1);
  await act(async()=>screen.root.findByType(host('SymbolPreferencesPane')).props.onManageLibrary());
  expect(screen.root.findByType(host('SettingsWindow')).props.title).toBe('Symbol management');
  expect(tab('Symbols').props.accessibilityState.selected).toBe(true);
});


it('keeps hardware Back guarded while a credential save is pending',async()=>{
  const onClose=jest.fn();
  let back:(()=>void)|null=null;
  let finish!:()=>void;
  (configureCalendarToken as jest.Mock).mockImplementationOnce(()=>new Promise<void>(resolve=>{finish=resolve;}));
  await act(async()=>{screen=create(<PrettySettings onClose={onClose} onBackHandler={handler=>{back=handler;}}/>);});
  await act(async()=>input('Enter API token').props.onChangeText('synthetic-new-token'));
  await act(async()=>{button('Save API token').props.onPress();});
  expect(screen.root.findByType(host('SettingsHeader')).props.left.disabled).toBe(true);
  await act(async()=>{back?.();});
  expect(onClose).not.toHaveBeenCalled();
  await act(async()=>{finish();});
  await act(async()=>{back?.();});
  expect(onClose).toHaveBeenCalledTimes(1);
});
