jest.mock('react-native',()=>({
 View:'View',Text:'Text',Pressable:'Pressable',TouchableOpacity:'TouchableOpacity',TextInput:'TextInput',ScrollView:'ScrollView',Image:'Image',Modal:'Modal',
 NativeModules:{DashboardNative:{}},Alert:{alert:jest.fn()},
}));
jest.mock('sn-plugin-lib',()=>({PluginCommAPI:{}}));
jest.mock('../prettyCloud',()=>({readNativeTaskLists:jest.fn(async()=>[{id:'fixture-list',name:'Fixture list'}])}));
jest.mock('../symbols/owned-keywords',()=>({reconcileCurrentPage:jest.fn(async()=>[])}));
jest.mock('../symbols/historical-register',()=>({registerHistoricalHits:jest.fn()}));
jest.mock('../symbols/historical-convert',()=>({convertHistoricalSymbols:jest.fn()}));
jest.mock('../symbols/historical-search',()=>({historicalSearch:jest.fn(async()=>({hits:[],complete:true,failed:0})),cachedSymbolHits:jest.fn(async()=>[])}));
jest.mock('../scanner',()=>({scanKeywords:jest.fn(async()=>({hits:[]}))}));
jest.mock('../symbols/runtime',()=>({
 snapshot:jest.fn(()=>({enabled:true,autoTasks:true,taskStatus:''})),
 list:jest.fn(async()=>require('../symbols/symbol-library').defaults.map((s:any)=>({...s,name:s.id}))),
 routes:jest.fn(async()=>({})),setOptions:jest.fn(async()=>require('../symbols/symbol-library').defaults),
 add:jest.fn(),setEnabled:jest.fn(),setAutoTasks:jest.fn(),remove:jest.fn(),retrain:jest.fn(),
}));
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {SymbolPanel} from './SymbolPanel';
import {SymbolSettings} from './SymbolSettings';
import {SymbolTeacher} from './SymbolTeacher';
import {SymbolBoundary} from './SymbolBoundary';
import {historicalSearch} from '../symbols/historical-search';
const runtime=require('../symbols/runtime');
let app:ReactTestRenderer;
const press=(label:string)=>app.root.findAllByType('Pressable' as any).find(x=>x.props.accessibilityLabel===label)!;
function assertNativeText(node:any,inText=false):void{
 if(Array.isArray(node)){node.forEach(n=>assertNativeText(n,inText));return;}
 if(typeof node==='string'){expect(inText).toBe(true);return;}
 if(!node)return;
 (node.children??[]).forEach((child:any)=>assertNativeText(child,node.type==='Text'||inText));
}
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();});
afterEach(async()=>{if(app)await act(async()=>app.unmount());});
it('renders actual symbol management without raw native text, opens settings, and exposes the assigned list',async()=>{
 await act(async()=>{app=create(<SymbolBoundary onClose={()=>{}}><SymbolPanel management openFile={()=>{}}/></SymbolBoundary>);});
 assertNativeText(app.toJSON());expect(press('Add symbol').props.disabled).toBe(false);
 await act(async()=>{press('boxed-x').props.onPress();});
 expect(app.root.findByType(SymbolSettings)).toBeTruthy();
 assertNativeText(app.toJSON());
 const radio=app.root.findAllByType('Pressable' as any).filter(x=>x.props.accessibilityRole==='radio').find(x=>x.findAllByType('Text' as any).some(t=>t.props.children==='Fixture list'))!;
 expect(radio).toBeTruthy();await act(async()=>radio.props.onPress());
 const save=app.root.findAllByType('TouchableOpacity' as any).find(x=>x.props.accessibilityLabel==='Save')!;
 await act(async()=>save.props.onPress());expect(runtime.setOptions).toHaveBeenCalledWith('boxed-x',expect.objectContaining({route:'fixture-list'}));
});
it('opens teaching and scans existing notebooks from the actual management screen',async()=>{
 await act(async()=>{app=create(<SymbolPanel management openFile={()=>{}}/>);});
 await act(async()=>press('Add symbol').props.onPress());
 expect(app.root.findByType(SymbolTeacher)).toBeTruthy();assertNativeText(app.toJSON());
 const cancel=app.root.findAllByType('TouchableOpacity' as any).find(x=>x.props.accessibilityLabel==='Cancel')!;
 await act(async()=>cancel.props.onPress());
 const scan=app.root.findAllByType('Pressable' as any).find(x=>x.findAllByType('Text' as any).some(t=>t.props.children==='Scan existing handwriting'))!;
 await act(async()=>scan.props.onPress());expect(historicalSearch).toHaveBeenCalledTimes(1);
 assertNativeText(app.toJSON());
});

it('accepts two strokes on the dedicated drawing surface and forwards them to save',async()=>{
 const save=jest.fn(async()=>{}),close=jest.fn();await act(async()=>{app=create(<SymbolTeacher close={close} save={save}/>);});
 const pad=app.root.findAllByType('View' as any).find(x=>x.props.testID==='symbol-drawing-pad')!;
 const e=(x:number,y:number)=>({nativeEvent:{locationX:x,locationY:y}});
 await act(async()=>{pad.props.onResponderGrant(e(20,20));pad.props.onResponderMove(e(100,100));pad.props.onResponderRelease();pad.props.onResponderGrant(e(100,20));pad.props.onResponderMove(e(20,100));pad.props.onResponderRelease();});
 const button=app.root.findAllByType('TouchableOpacity' as any).find(x=>x.props.accessibilityLabel==='Save')!;expect(button.props.disabled).toBe(false);await act(async()=>button.props.onPress());expect(save).toHaveBeenCalledWith([{points:[{x:20,y:20},{x:100,y:100}]},{points:[{x:100,y:20},{x:20,y:100}]}]);expect(close).toHaveBeenCalled();
});
it('forwards explicitly disabled tracking and live recognition on save',async()=>{
 await act(async()=>{app=create(<SymbolPanel management openFile={()=>{}}/>);});await act(async()=>press('boxed-x').props.onPress());
 await act(async()=>press('Include in symbol search').props.onPress());await act(async()=>press('Recognize new handwriting').props.onPress());
 expect(press('Include in symbol search').props.accessibilityState.checked).toBe(false);expect(press('Recognize new handwriting').props.accessibilityState.checked).toBe(false);
 const save=app.root.findAllByType('TouchableOpacity' as any).find(x=>x.props.accessibilityLabel==='Save')!;await act(async()=>save.props.onPress());expect(runtime.setOptions).toHaveBeenCalledWith('boxed-x',expect.objectContaining({searchable:false,live:false}));
});
