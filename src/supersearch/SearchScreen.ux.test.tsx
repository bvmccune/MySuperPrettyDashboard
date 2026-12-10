jest.mock('react-native',()=>({NativeModules:{},Image:'Image',Pressable:'Pressable',TouchableOpacity:'TouchableOpacity',ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput',View:'View',Modal:'Modal',StyleSheet:{create:(s:any)=>s},useWindowDimensions:()=>({width:760,height:950})}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>1),requestPermission:jest.fn(async()=>1)},PluginNoteAPI:{}}));
jest.mock('../PrettyPageGallery',()=>({PageGallery:'PageGallery'}));
jest.mock('../symbols/historical-search',()=>({cachedSymbolHits:jest.fn(async()=>[])}));
jest.mock('../scanner',()=>({scanKeywords:jest.fn(async()=>({hits:[],truncated:false}))}));
jest.mock('./headings',()=>({cachedHeadings:jest.fn(async()=>[]),refreshHeadings:jest.fn(async()=>({rows:[],failed:0}))}));
jest.mock('./SymbolPanel',()=>({SymbolPanel:'SymbolPanel'}));
jest.mock('../symbols/runtime',()=>({list:jest.fn(async()=>[])}));
jest.mock('./engine',()=>{const empty={v:1,filesSig:0,files:[],notes:{},marks:{}};const real=jest.requireActual('./engine');return {...real,loadSettings:jest.fn(async()=>({...real.DEFAULT_SETTINGS,recent:[]})),saveSettings:jest.fn(async()=>true),loadModeIndex:jest.fn(async()=>empty),updateIndex:jest.fn(async()=>empty),currentFile:jest.fn(async()=>null)};});
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {SearchScreen} from './SearchScreen';
import {updateIndex} from './engine';
import {PluginManager} from 'sn-plugin-lib';
let app:ReactTestRenderer;
let back:(()=>void)|null=null;
const closed=jest.fn();
const find=(name:string)=>app.root.findAll(n=>typeof n.type==='string'&&n.props.accessibilityLabel===name)[0];
const text=(name:string)=>app.root.findAllByType('Text' as any).some(n=>n.props.children===name);
const press=async(name:string)=>{await act(async()=>find(name).props.onPress());};
const render=async()=>{await act(async()=>{app=create(<SearchScreen initialSubmit initialQuery="Fixture" initialMode="files" onBackHandler={h=>{back=h;}} onClose={closed} openFile={jest.fn()} openFolder={jest.fn()} openDocument={jest.fn()} version="test" credit="test"/>);});};
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();back=null;});
afterEach(async()=>{if(app)await act(async()=>app.unmount());});
it('retains query, exposes applied filter removal, reuses the index, and returns from settings before closing Search',async()=>{
 await render();expect(find('Search query').props.value).toBe('Fixture');expect(updateIndex).toHaveBeenCalledTimes(1);
 await press('Filter / Sort');expect(text('Filter / Sort')).toBe(true);
 const week=app.root.findAllByType('Pressable' as any).find(n=>n.props.accessibilityRole==='radio'&&n.findAllByType('Text' as any).some(t=>t.props.children==='Last week'))!;
 await act(async()=>week.props.onPress());await press('Done');expect(find('Remove filter Last week')).toBeTruthy();
 await press('Remove filter Last week');expect(find('Remove filter Last week')).toBeUndefined();expect(updateIndex).toHaveBeenCalledTimes(1);
 await press('Settings');expect(text('Search settings')).toBe(true);
 await act(async()=>back?.());expect(text('Search')).toBe(true);expect(closed).not.toHaveBeenCalled();
 await act(async()=>back?.());expect(closed).toHaveBeenCalledTimes(1);
});
it('switching a compatible text mode keeps the query and executes without another submit',async()=>{
 await render();await press('Search type: Files and folders');await press('Keywords');
 expect(find('Search query').props.value).toBe('Fixture');expect(updateIndex).toHaveBeenCalledTimes(2);
});
it('denied access has a retry action without leaving Search',async()=>{
 (PluginManager.hasPermission as jest.Mock).mockResolvedValueOnce(0);(PluginManager.requestPermission as jest.Mock).mockResolvedValueOnce(0);
 await render();expect(text('Allow file access to search your notebooks and documents.')).toBe(true);expect(updateIndex).not.toHaveBeenCalled();
 const retry=app.root.findAllByType('Pressable' as any).find(n=>n.findAllByType('Text' as any).some(t=>t.props.children==='Allow file access'))!;
 await act(async()=>retry.props.onPress());expect(updateIndex).toHaveBeenCalledTimes(1);
});

it('keeps Symbols out of the ordinary search menu and opens it from its own button',async()=>{
 await render();await press('Search type: Files and folders');expect(find('Symbols')).toBeUndefined();await press('Dismiss search type menu');await press('Symbol search');expect(find('Choose symbol')).toBeTruthy();expect(find('Search query')).toBeUndefined();
});
