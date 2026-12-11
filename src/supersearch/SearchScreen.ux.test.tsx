jest.mock('react-native',()=>({NativeModules:{},Image:'Image',Pressable:'Pressable',TouchableOpacity:'TouchableOpacity',ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput',View:'View',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',StyleSheet:{create:(s:any)=>s},useWindowDimensions:()=>({width:760,height:950})}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>1),requestPermission:jest.fn(async()=>1)},PluginNoteAPI:{}}));
jest.mock('../PrettyPageGallery',()=>({PageGallery:'PageGallery'}));
jest.mock('../symbols/historical-search',()=>({cachedSymbolHits:jest.fn(async()=>[])}));
jest.mock('../scanner',()=>({scanKeywords:jest.fn(async()=>({hits:[],truncated:false}))}));
jest.mock('./headings',()=>({cachedHeadings:jest.fn(async()=>[]),refreshHeadings:jest.fn(async()=>({rows:[],failed:0}))}));
jest.mock('./SymbolPanel',()=>({SymbolPanel:'SymbolPanel'}));
jest.mock('../symbols/runtime',()=>({list:jest.fn(async()=>[])}));
jest.mock('./engine',()=>{const empty={v:1,filesSig:0,files:[],notes:{},marks:{}};const real=jest.requireActual('./engine');return {...real,loadSettings:jest.fn(),saveSettings:jest.fn(),loadIndex:jest.fn(async()=>empty),loadModeIndex:jest.fn(async()=>empty),updateIndex:jest.fn(async()=>empty),currentFile:jest.fn(async()=>null)};});
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {Pressable,Text} from 'react-native';
import {SearchScreen,SearchScreenProps} from './SearchScreen';
import {SearchSettingsPane,persistSearchSettings} from './SearchSettingsPane';
import {DEFAULT_SETTINGS,Index,loadSettings,saveSettings,Settings,updateIndex,UpdateOptions} from './engine';
import {PluginManager} from 'sn-plugin-lib';
import {cachedSymbolHits} from '../symbols/historical-search';
let app:ReactTestRenderer;
let back:(()=>void)|null=null;
let stored:Settings;
const empty:Index={v:1,filesSig:0,files:[],notes:{},marks:{}};
const annotations:Index={...empty,marks:{'/fixture.pdf.mark':{mtime:0,size:1,rv:1,kws:[],pages:[{p:1,created:'',boxes:'',sig:'fixture'}]}}};
const closed=jest.fn(),openSettings=jest.fn();
const find=(name:string)=>app.root.findAll(n=>typeof n.type==='string'&&n.props.accessibilityLabel===name)[0];
const byId=(id:string)=>app.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
const text=(name:string)=>app.root.findAllByType('Text' as any).some(n=>n.props.children===name);
const press=async(name:string)=>{await act(async()=>find(name).props.onPress());};
const selectRadio=async(label:string)=>{const radio=app.root.findAllByType('Pressable' as any).find(n=>n.props.accessibilityRole==='radio'&&n.findAllByType('Text' as any).some(t=>t.props.children===label))!;await act(async()=>radio.props.onPress());};
const render=async(props:Partial<SearchScreenProps>={})=>{await act(async()=>{app=create(<SearchScreen initialSubmit initialQuery="Fixture" initialMode="files" onBackHandler={h=>{back=h;}} onClose={closed} onOpenSettings={openSettings} openFile={jest.fn()} openFolder={jest.fn()} openDocument={jest.fn()} version="test" credit="test" {...props}/>);});};
const renderSettings=async()=>{await act(async()=>{app=create(<SearchSettingsPane/>);});};
const renderWithSettings=async(props:Partial<SearchScreenProps>={})=>{
 function Visit(){
  const [settingsOpen,setSettingsOpen]=React.useState(false);
  return <><SearchScreen initialSubmit initialQuery="Fixture" initialMode="files" onClose={closed} onBackHandler={h=>{back=h;}} openFile={jest.fn()} openFolder={jest.fn()} openDocument={jest.fn()} version="test" credit="test" {...props} settingsOpen={settingsOpen} onOpenSettings={section=>{openSettings(section);setSettingsOpen(true);}}/>
   {settingsOpen&&<><SearchSettingsPane/><Pressable accessibilityLabel="Return from shared Settings" onPress={()=>setSettingsOpen(false)}><Text>Return</Text></Pressable></>}
  </>;
 }
 await act(async()=>{app=create(<Visit/>);});
};
beforeEach(()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();back=null;stored={...DEFAULT_SETTINGS,recent:[]};
 (loadSettings as jest.Mock).mockReset().mockImplementation(async()=>({...stored,recent:[...stored.recent]}));
 (saveSettings as jest.Mock).mockReset().mockImplementation(async(next:Settings)=>{stored={...next,recent:[...next.recent]};return true;});
 (updateIndex as jest.Mock).mockReset().mockResolvedValue(empty);
 (cachedSymbolHits as jest.Mock).mockReset().mockResolvedValue([]);
 (require('../symbols/runtime').list as jest.Mock).mockReset().mockResolvedValue([]);
});
afterEach(async()=>{if(app)await act(async()=>app.unmount());});

it('keeps Search mounted under its filter window and sends its retained state to shared Settings',async()=>{
 await render();const query=find('Search query');expect(query.props.value).toBe('Fixture');expect(updateIndex).toHaveBeenCalledTimes(1);
 await press('Filter / Sort');expect(byId('search-filter-window')).toBeTruthy();expect(find('Search query')).toBe(query);
 await selectRadio('Last week');await press('Done');expect(byId('search-filter-window')).toBeUndefined();expect(find('Remove filter Last week')).toBeTruthy();
 await press('Settings');expect(openSettings).toHaveBeenCalledWith('search');expect(find('Search query')).toBe(query);expect(find('Remove filter Last week')).toBeTruthy();expect(byId('search-settings-pane')).toBeUndefined();
 await act(async()=>{await persistSearchSettings({monthFirst:false});});expect(find('Search query').props.value).toBe('Fixture');expect(find('Remove filter Last week')).toBeTruthy();
 await press('Remove filter Last week');expect(find('Remove filter Last week')).toBeUndefined();expect(updateIndex).toHaveBeenCalledTimes(1);
 await act(async()=>back?.());expect(closed).toHaveBeenCalledTimes(1);
});

it('hardware Back closes a folder picker, then its floating filters, then Search',async()=>{
 await render();await press('Filter / Sort');await press('Choose folder scope');expect(find('Cancel folder selection')).toBeTruthy();
 await act(async()=>app.root.findAllByType('Modal' as any)[0].props.onRequestClose());expect(find('Cancel folder selection')).toBeUndefined();expect(byId('search-filter-window')).toBeTruthy();expect(closed).not.toHaveBeenCalled();
 await act(async()=>app.root.findAllByType('Modal' as any)[0].props.onRequestClose());expect(byId('search-filter-window')).toBeUndefined();expect(find('Search query').props.value).toBe('Fixture');expect(closed).not.toHaveBeenCalled();
 await act(async()=>back?.());expect(closed).toHaveBeenCalledTimes(1);
});

it('a date window closes back to the same filter window without closing Search',async()=>{
 await render();await press('Filter / Sort');await selectRadio('Choose dates…');expect(byId('shared-date-window')).toBeTruthy();
 const modals=app.root.findAllByType('Modal' as any);await act(async()=>modals[modals.length-1].props.onRequestClose());
 expect(byId('shared-date-window')).toBeUndefined();expect(byId('search-filter-window')).toBeTruthy();expect(find('Search query').props.value).toBe('Fixture');expect(closed).not.toHaveBeenCalled();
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

it('keeps Symbol search separate and opens management as a window over its current mode',async()=>{
 await render();await press('Search type: Files and folders');expect(find('Symbols')).toBeUndefined();await press('Dismiss search type menu');await press('Symbol search');expect(find('Choose symbol')).toBeTruthy();expect(find('Search query')).toBeUndefined();
 await press('Settings');expect(openSettings).toHaveBeenCalledWith('symbols');await press('Choose symbol');await press('Manage symbols');expect(byId('search-symbol-window')).toBeTruthy();expect(find('Choose symbol')).toBeTruthy();
 await act(async()=>app.root.findAllByType('Modal' as any)[0].props.onRequestClose());expect(byId('search-symbol-window')).toBeUndefined();expect(find('Choose symbol')).toBeTruthy();expect(closed).not.toHaveBeenCalled();
});

it('shared Search settings merge stored preferences and recent queries, and preserve them on failed writes',async()=>{
 stored={...DEFAULT_SETTINGS,recent:['Saved query']};await renderSettings();expect(find('Month first (11/21)').props.accessibilityState.checked).toBe(true);
 await press('Day first (21/11)');expect(saveSettings).toHaveBeenLastCalledWith({...DEFAULT_SETTINGS,monthFirst:false,recent:['Saved query']});expect(find('Day first (21/11)').props.accessibilityState.checked).toBe(true);
 await press('Include newly added pages');expect(stored.added).toBe(false);expect(stored.monthFirst).toBe(false);expect(stored.recent).toEqual(['Saved query']);
 (saveSettings as jest.Mock).mockRejectedValueOnce(Error('storage unavailable'));await press('Month first (11/21)');expect(text('Search settings could not be saved. Please retry.')).toBe(true);expect(find('Day first (21/11)').props.accessibilityState.checked).toBe(true);expect(stored.monthFirst).toBe(false);
});

it('opening shared Settings releases hidden Search consent without deciding the saved OCR preference',async()=>{
 let accepted:boolean|undefined;
 (updateIndex as jest.Mock).mockImplementationOnce(async(_index:Index,_settings:Settings,o:UpdateOptions)=>{accepted=await o.decideInk?.(80,2000);return annotations;});
 await render({initialMode:'all'});expect(text('Search handwritten PDF annotations?')).toBe(true);
 await press('Settings');expect(openSettings).toHaveBeenCalledWith('search');expect(accepted).toBe(false);expect(text('Search handwritten PDF annotations?')).toBe(false);expect(stored.pdfInk).toBeNull();expect(find('Search query').props.value).toBe('Fixture');
});

it('closing Settings cancels pending index consent without changing the saved handwriting choice',async()=>{
 let options:UpdateOptions|undefined;
 (updateIndex as jest.Mock).mockImplementationOnce(async(_index:Index,_settings:Settings,o:UpdateOptions)=>{options=o;await o.decideInk?.(80,2000);return empty;});
 await renderSettings();await press('Index maintenance');await press('Refresh search index');expect(find('Read annotations')).toBeTruthy();expect(options?.isCancelled?.()).toBe(false);
 await act(async()=>app.unmount());expect(options?.isCancelled?.()).toBe(true);expect(saveSettings).not.toHaveBeenCalled();expect(stored.pdfInk).toBeNull();
});

it('does not open a late Search consent under Settings or block its later index refresh',async()=>{
 let continueIndex:(()=>void)|undefined,accepted:boolean|undefined;
 (updateIndex as jest.Mock).mockImplementationOnce(async(_index:Index,_settings:Settings,o:UpdateOptions)=>{
  await new Promise<void>(resolve=>{continueIndex=resolve;});accepted=await o.decideInk?.(80,2000);return annotations;
 });
 await renderWithSettings({initialMode:'all'});expect(text('Search handwritten PDF annotations?')).toBe(false);
 await press('Settings');expect(byId('search-settings-pane')).toBeTruthy();await act(async()=>continueIndex?.());
 expect(accepted).toBe(false);expect(text('Search handwritten PDF annotations?')).toBe(false);expect(stored.pdfInk).toBeNull();
 await press('Index maintenance');await press('Refresh search index');expect((updateIndex as jest.Mock).mock.calls.filter(call=>call[2].fresh)).toHaveLength(1);expect(text('Search index refreshed.')).toBe(true);
 await press('Return from shared Settings');expect(find('Search query').props.value).toBe('Fixture');
});

it('closes visible filter surfaces before answering the inline consent behind them',async()=>{
 let accepted:boolean|undefined;
 (updateIndex as jest.Mock).mockImplementationOnce(async(_index:Index,_settings:Settings,o:UpdateOptions)=>{accepted=await o.decideInk?.(80,2000);return annotations;});
 await render({initialMode:'all'});await press('Filter / Sort');await press('Choose folder scope');
 await act(async()=>app.root.findAllByType('Modal' as any)[0].props.onRequestClose());expect(find('Cancel folder selection')).toBeUndefined();expect(byId('search-filter-window')).toBeTruthy();expect(accepted).toBeUndefined();
 await act(async()=>app.root.findAllByType('Modal' as any)[0].props.onRequestClose());expect(byId('search-filter-window')).toBeUndefined();expect(text('Search handwritten PDF annotations?')).toBe(true);expect(accepted).toBeUndefined();expect(stored.pdfInk).toBeNull();
 await act(async()=>back?.());expect(accepted).toBe(false);expect(stored.pdfInk).toBe(false);expect(closed).not.toHaveBeenCalled();
 await act(async()=>back?.());expect(closed).toHaveBeenCalledTimes(1);
});

it('preserves a pending settings save through return and merges every subsequently submitted query',async()=>{
 await renderWithSettings();await press('Settings');
 let finishSave:(()=>void)|undefined;
 (saveSettings as jest.Mock).mockClear().mockImplementationOnce((next:Settings)=>new Promise<boolean>(resolve=>{finishSave=()=>{stored={...next,recent:[...next.recent]};resolve(true);};}));
 await press('Day first (21/11)');expect(saveSettings).toHaveBeenCalledTimes(1);expect(stored.monthFirst).toBe(true);
 await press('Return from shared Settings');
 await act(async()=>find('Search query').props.onChangeText('Second query'));await press('Search');
 await act(async()=>find('Search query').props.onChangeText('Latest query'));await press('Search');expect(saveSettings).toHaveBeenCalledTimes(1);
 await act(async()=>finishSave?.());expect(stored.monthFirst).toBe(false);expect(stored.recent).toEqual(['Latest query','Second query','Fixture']);expect(find('Search query').props.value).toBe('Latest query');
 await press('Settings');expect(find('Day first (21/11)').props.accessibilityState.checked).toBe(true);
});

it('reloads edited symbols on Settings return and clears a deleted selection without resetting filters',async()=>{
 const library=require('../symbols/runtime').list as jest.Mock;
 const original={id:'fixture',name:'Original symbol',keyword:'original',icon:[],registerKeyword:false};
 library.mockResolvedValue([original]);
 (cachedSymbolHits as jest.Mock).mockResolvedValue([{file:'/storage/emulated/0/Note/Fixture.note',page:2,keyword:'original',mtime:Date.now()}]);
 await renderWithSettings({initialMode:'symbols',initialQuery:'',initialSymbolId:'fixture'});expect(text('Original symbol')).toBe(true);
 await press('Filter / Sort');await selectRadio('Last week');await press('Done');const readsBeforeSettings=library.mock.calls.length;await press('Settings');expect(library).toHaveBeenCalledTimes(readsBeforeSettings);
 library.mockResolvedValue([{...original,name:'Updated symbol',keyword:'updated'},{id:'new',name:'New symbol',keyword:'new',icon:[],registerKeyword:false}]);
 (cachedSymbolHits as jest.Mock).mockResolvedValue([{file:'/storage/emulated/0/Note/Fixture.note',page:3,keyword:'updated',mtime:Date.now()}]);
 await press('Return from shared Settings');expect(library).toHaveBeenCalledTimes(readsBeforeSettings+1);expect(text('Updated symbol')).toBe(true);expect(text('Original symbol')).toBe(false);expect(cachedSymbolHits).toHaveBeenCalledTimes(2);expect(find('Remove filter Last week')).toBeTruthy();
 await press('Choose symbol');expect(find('New symbol')).toBeTruthy();await press('Dismiss symbol menu');await press('Settings');library.mockResolvedValue([]);await press('Return from shared Settings');
 expect(text('Select symbol')).toBe(true);expect(text('Updated symbol')).toBe(false);expect(find('Remove filter Last week')).toBeTruthy();expect(closed).not.toHaveBeenCalled();
});
