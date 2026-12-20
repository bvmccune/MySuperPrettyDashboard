import {SearchFolderScope} from './SearchFolderScope';
jest.mock('react-native',()=>({NativeModules:{},requireNativeComponent:(name:string)=>name,Image:'Image',Pressable:'Pressable',TouchableOpacity:'TouchableOpacity',ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput',Switch:'Switch',View:'View',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',StyleSheet:{create:(s:any)=>s},useWindowDimensions:()=>({width:760,height:950})}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>1),requestPermission:jest.fn(async()=>1)},PluginNoteAPI:{}}));
jest.mock('../PrettyPageGallery',()=>({PageGallery:'PageGallery'}));
jest.mock('../scanner',()=>({scanKeywords:jest.fn(async()=>({hits:[],truncated:false}))}));
jest.mock('./headings',()=>({cachedHeadings:jest.fn(async()=>[]),refreshHeadings:jest.fn(async()=>({rows:[],failed:0}))}));
jest.mock('./engine',()=>{const empty={v:1,filesSig:0,files:[],notes:{},marks:{}};const real=jest.requireActual('./engine');return {...real,loadSettings:jest.fn(),saveSettings:jest.fn(),loadIndex:jest.fn(async()=>empty),loadModeIndex:jest.fn(async()=>empty),updateIndex:jest.fn(async()=>empty),currentFile:jest.fn(async()=>null)};});
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {Pressable,Text} from 'react-native';
import {SearchScreen,SearchScreenProps} from './SearchScreen';
import {SearchSettingsPane,persistSearchSettings} from './SearchSettingsPane';
import {DEFAULT_SETTINGS,Index,loadSettings,saveSettings,Settings,updateIndex,UpdateOptions} from './engine';
import {PluginManager} from 'sn-plugin-lib';
let app:ReactTestRenderer;
let back:(()=>void)|null=null;
let stored:Settings;
const empty:Index={v:1,filesSig:0,files:[],notes:{},marks:{}};
const annotations:Index={...empty,marks:{'/fixture.pdf.mark':{mtime:0,size:1,rv:1,kws:[],pages:[{p:1,created:'',boxes:'',sig:'fixture'}]}}};
const closed=jest.fn(),openSettings=jest.fn();
const find=(name:string)=>app.root.findAll(n=>typeof n.type==='string'&&n.props.accessibilityLabel===name)[0];
const byId=(id:string)=>app.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
const text=(name:string)=>app.root.findAllByType('Text' as any).some(n=>n.props.children===name);
const press=async(name:string)=>{await act(async()=>{const node=find(name);if(node.props.onValueChange)node.props.onValueChange(!node.props.value);else node.props.onPress();});};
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
});
afterEach(async()=>{if(app)await act(async()=>app.unmount());});

it('keeps Search mounted under its filter window and sends its retained state to shared Settings',async()=>{
 await render();const query=find('Search query');expect(query.props.value).toBe('Fixture');expect(updateIndex).toHaveBeenCalledTimes(1);
 await press('Filter / Sort');expect(byId('search-filter-window')).toBeTruthy();expect(find('Search query')).toBe(query);
 await press('Choose folder scope');await act(async()=>app.root.findByType(SearchFolderScope).props.onSelect('/storage/emulated/0/Note'));await press('Done');expect(byId('search-filter-window')).toBeUndefined();expect(find('Remove filter Note')).toBeTruthy();
 await press('Settings');expect(openSettings).toHaveBeenCalledWith('search');expect(find('Search query')).toBe(query);expect(find('Remove filter Note')).toBeTruthy();expect(byId('search-settings-pane')).toBeUndefined();
 await act(async()=>{await persistSearchSettings({added:false});});expect(find('Search query').props.value).toBe('Fixture');expect(find('Remove filter Note')).toBeTruthy();
 await press('Remove filter Note');expect(find('Remove filter Note')).toBeUndefined();expect(updateIndex).toHaveBeenCalledTimes(1);
 await act(async()=>back?.());expect(closed).toHaveBeenCalledTimes(1);
});

it('hardware Back closes a folder picker, then its floating filters, then Search',async()=>{
 await render();await press('Filter / Sort');await press('Choose folder scope');expect(find('Cancel folder selection')).toBeTruthy();
 await act(async()=>app.root.findAllByType('Modal' as any)[0].props.onRequestClose());expect(find('Cancel folder selection')).toBeUndefined();expect(byId('search-filter-window')).toBeTruthy();expect(closed).not.toHaveBeenCalled();
 await act(async()=>app.root.findAllByType('Modal' as any)[0].props.onRequestClose());expect(byId('search-filter-window')).toBeUndefined();expect(find('Search query').props.value).toBe('Fixture');expect(closed).not.toHaveBeenCalled();
 await act(async()=>back?.());expect(closed).toHaveBeenCalledTimes(1);
});

it('a date window closes back to the same filter window without closing Search',async()=>{
 await render();await press('Filter / Sort');await press('Choose dates…');await press('Choose dates…');expect(byId('shared-date-window')).toBeTruthy();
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

it('keeps one annotation switch, fixed US dates and retained settings after a failed save',async()=>{
 stored={...DEFAULT_SETTINGS,recent:['Saved query']};await renderSettings();
 expect(find('Month first (11/21)')).toBeUndefined();expect(find('Day first (21/11)')).toBeUndefined();
 const label='Recognize handwritten annotations in PDFs and books';
 expect(find(label).props.accessibilityState.checked).toBe(false);
 await press(label);expect(stored.pdfInk).toBe(true);expect(stored.monthFirst).toBe(true);
 await press('Include newly added pages');expect(stored.added).toBe(false);expect(stored.recent).toEqual(['Saved query']);
 (saveSettings as jest.Mock).mockRejectedValueOnce(Error('storage unavailable'));await press(label);
 expect(text('Search settings could not be saved. Please retry.')).toBe(true);
 expect(find(label).props.accessibilityState.checked).toBe(true);expect(stored.pdfInk).toBe(true);
});

it('an undecided legacy annotation setting cannot start an implicit recognition job or a second consent UI',async()=>{
 (updateIndex as jest.Mock).mockResolvedValue(annotations);
 await render({initialMode:'all'});
 expect(text('Search handwritten PDF annotations?')).toBe(false);
 const options=(updateIndex as jest.Mock).mock.calls[0][2];expect(options.decideInk).toBeUndefined();
 expect(stored.pdfInk).toBeNull();await press('Settings');expect(openSettings).toHaveBeenCalledWith('search');
 expect(find('Search query').props.value).toBe('Fixture');
});

it('closing Settings cancels in-flight index work without changing the annotation preference',async()=>{
 let options:UpdateOptions|undefined,finish:(()=>void)|undefined;
 (updateIndex as jest.Mock).mockImplementationOnce(async(_index:Index,settings:Settings,o:UpdateOptions)=>{options=o;expect(settings.pdfInk).toBe(false);await new Promise<void>(resolve=>{finish=resolve;});return empty;});
 await renderSettings();await press('Refresh search index');expect(options?.isCancelled?.()).toBe(false);
 await act(async()=>app.unmount());expect(options?.isCancelled?.()).toBe(true);
 await act(async()=>finish?.());expect(saveSettings).not.toHaveBeenCalled();expect(stored.pdfInk).toBeNull();
});

it('refreshing from shared Settings keeps Search context and reports completion in the same pane',async()=>{
 await renderWithSettings({initialMode:'all'});await press('Settings');
 expect(byId('search-settings-pane')).toBeTruthy();await press('Refresh search index');
 expect((updateIndex as jest.Mock).mock.calls.filter(call=>call[2].fresh)).toHaveLength(1);
 expect(text('Search index refreshed.')).toBe(true);expect(text('Search handwritten PDF annotations?')).toBe(false);
 await press('Return from shared Settings');expect(find('Search query').props.value).toBe('Fixture');
});

it('temporary metadata sorting does not overwrite the saved Newest first preference',async()=>{
 stored={...DEFAULT_SETTINGS,sort:'newest'};await render();await press('Filter / Sort');
 await press('File size');expect(stored.sort).toBe('newest');
 await press('Done');expect(find('Remove filter File size ↓')).toBeTruthy();
});

it('preserves a pending settings save through return and merges every subsequently submitted query',async()=>{
 await renderWithSettings();await press('Settings');
 let finishSave:(()=>void)|undefined;
 (saveSettings as jest.Mock).mockClear().mockImplementationOnce((next:Settings)=>new Promise<boolean>(resolve=>{finishSave=()=>{stored={...next,recent:[...next.recent]};resolve(true);};}));
 await press('Include newly added pages');expect(saveSettings).toHaveBeenCalledTimes(1);expect(stored.added).toBe(true);
 await press('Return from shared Settings');
 await act(async()=>find('Search query').props.onChangeText('Second query'));await press('Search');
 await act(async()=>find('Search query').props.onChangeText('Latest query'));await press('Search');expect(saveSettings).toHaveBeenCalledTimes(1);
 await act(async()=>finishSave?.());expect(stored.added).toBe(false);expect(stored.monthFirst).toBe(true);expect(stored.recent).toEqual(['Latest query','Second query','Fixture']);expect(find('Search query').props.value).toBe('Latest query');
 await press('Settings');expect(find('Include newly added pages').props.accessibilityState.checked).toBe(false);
});

const keywordPath='/storage/emulated/0/Note/Review.note';
const keywordIndex=(p:number):Index=>({...empty,notes:{[keywordPath]:{
 mtime:1,size:100,rv:4,kws:[{p,kw:'Follow up'}],pages:[{p,created:'',first:0,last:0,text:'',boxes:''}]
}}});
it('browses blank Keywords from Home and opens the updated exact page after refresh',async()=>{
 const openFile=jest.fn();
 (updateIndex as jest.Mock).mockResolvedValue(keywordIndex(1));
 await renderWithSettings({initialMode:'keywords',initialQuery:'',openFile});
 expect(find('Open Review page 1')).toBeTruthy();
 expect((updateIndex as jest.Mock).mock.calls[0][2].metadataOnly).toBe(true);
 (updateIndex as jest.Mock).mockResolvedValue(keywordIndex(3));
 await press('Settings');await press('Refresh search index');await press('Return from shared Settings');
 expect(find('Open Review page 1')).toBeUndefined();
 await press('Open Review page 3');expect(openFile).toHaveBeenCalledWith(keywordPath,3);
});
it('switching from a blank file query to Keywords runs without a second tap',async()=>{
 (updateIndex as jest.Mock).mockResolvedValue(keywordIndex(1));
 await render({initialQuery:''});expect(updateIndex).not.toHaveBeenCalled();
 await press('Search type: Files and folders');await press('Keywords');
 expect(find('Open Review page 1')).toBeTruthy();
});

it('counts distinct starred pages, groups by full path and opens the selected file or exact page',async()=>{
 const openFile=jest.fn();
 const note=(n:number)=>({mtime:12345,size:100,rv:4,kws:[],pages:Array.from({length:n},(_,i)=>({
  p:i+1,created:'',first:0,last:0,text:'',boxes:'',blank:i===0,stars:i+1
 }))});
 const other='/storage/emulated/0/Note/sub/Review.note';
 (updateIndex as jest.Mock).mockResolvedValue({...empty,notes:{[keywordPath]:note(2),[other]:note(1)}});
 await render({initialMode:'stars',initialQuery:'Rev',openFile});
 expect(text('Search results:  3')).toBe(true);
 await press('Open Review page 2');expect(openFile).toHaveBeenCalledWith(keywordPath,2);
 await press('File');expect(text('Search results:  2')).toBe(true);
 await press('Open Review (2 pages with stars)');expect(openFile).toHaveBeenCalledWith(keywordPath,0);
 await press('Page');expect(find('Open Review page 2')).toBeTruthy();
});
it('paginates eleven rows and eight previews, keeping page navigation in bounds',async()=>{
 const files=Array.from({length:17},(_,i)=>({path:'/storage/emulated/0/Note/Fixture'+i+'.note',dir:false,mtime:i+1}));
 (updateIndex as jest.Mock).mockResolvedValue({...empty,files});
 await render();
 const count=()=>app.root.findAllByType('TouchableOpacity' as any).filter(n=>n.props.accessibilityLabel?.startsWith('Open Fixture')).length;
 expect(count()).toBe(11);await press('Next page');expect(count()).toBe(6);
 await press('Page previews');
 const grid=()=>app.root.findByType('PageGallery' as any).props.rows;
 for(const label of ['Page number','Go to results page','Go to page'])expect(app.root.findAllByProps({accessibilityLabel:label})).toHaveLength(0);
 expect(grid()).toHaveLength(8);await press('Next page');
 expect(grid()).toHaveLength(8);await press('Next page');expect(grid()).toHaveLength(1);
 await press('Previous page');expect(grid()).toHaveLength(8);
 await press('First page');await press('Last page');expect(grid()).toHaveLength(1);
 await press('First page');expect(grid()).toHaveLength(8);
});

it('uses a single-selection file format menu and supports a blank filename search',async()=>{
 const files=[{path:'/storage/emulated/0/Note/Example.note',dir:false,mtime:1},{path:'/storage/emulated/0/Document/Example.pdf',dir:false,mtime:2}];
 (updateIndex as jest.Mock).mockResolvedValue({...empty,files});
 await render({initialQuery:''});
 await press('File format: All Formats');expect(find('All Formats').props.accessibilityState.checked).toBe(true);
 await press('NOTE');await press('Search');expect(text('Search results:  1')).toBe(true);
 expect(find('Open Example.note')).toBeTruthy();expect(find('Open Example.pdf')).toBeUndefined();
 await press('File format: NOTE');expect(find('NOTE').props.accessibilityState.checked).toBe(true);
 await press('PDF');expect(find('Open Example.pdf')).toBeTruthy();expect(find('Open Example.note')).toBeUndefined();
 await press('File format: PDF');expect(find('NOTE').props.accessibilityState.checked).toBe(false);expect(find('PDF').props.accessibilityState.checked).toBe(true);
 await press('All Formats');expect(text('Search results:  2')).toBe(true);
});
it('groups keyword matches at file level and restores exact page navigation',async()=>{
 const openFile=jest.fn();
 (updateIndex as jest.Mock).mockResolvedValue(keywordIndex(3));
 await render({initialMode:'keywords',initialQuery:'',openFile});
 await press('File');await press('Open Review');expect(openFile).toHaveBeenCalledWith(keywordPath,0);
 await press('Page');await press('Open Review page 3');expect(openFile).toHaveBeenCalledWith(keywordPath,3);
 await press('File format: All Formats');expect(find('JPG').props.disabled).toBe(true);
});
it('reverses the active sort and returns to best match without changing saved defaults',async()=>{
 stored={...DEFAULT_SETTINGS,sort:'newest'};await render();await press('Filter / Sort');
 await press('Name');expect(text('A–Z')).toBe(true);
 await press('Name');expect(text('Z–A')).toBe(true);
 await press('Best match');expect(find('Best match').props.accessibilityState.checked).toBe(true);
 expect(stored.sort).toBe('newest');
});
it('opens compact date and content controls, applies and removes independent search filters',async()=>{
 await render({initialMode:'all'});
 await press('Filter / Sort');await press('Choose dates…');await press('Last week');
 await press('Content');
 expect(find('Close matches').props.accessibilityRole).toBe('checkbox');
 expect(find('Starred pages').props.accessibilityRole).toBe('checkbox');
 const prior=find('Close matches').props.accessibilityState.checked;
 await press('Close matches');expect(find('Close matches').props.accessibilityState.checked).toBe(!prior);
 await press('Starred pages');expect(find('Starred pages').props.accessibilityState.checked).toBe(true);
 expect(find('Close matches').props.accessibilityState.checked).toBe(!prior);
 await press('Back');await press('Done');
 expect(find('Remove filter Starred pages')).toBeTruthy();
 await press('Remove filter Starred pages');expect(find('Remove filter Starred pages')).toBeUndefined();
 await press('Filter / Sort');await press('Reset');await press('Done');
 expect(find('Remove filter Close matches')).toBeUndefined();
});
it('retains numeric bound chips and removes them with one tap',async()=>{
 await render();await press('Filter / Sort');await press('Filter Size (KB)');
 await act(async()=>find('Size (KB) min').props.onChangeText('5'));
 await press('Done');expect(find('Remove filter File size')).toBeTruthy();
 await press('Remove filter File size');expect(find('Remove filter File size')).toBeUndefined();
 await press('Filter / Sort');await press('Filter Size (KB)');
 expect(find('Size (KB) min').props.value).toBe('');
});
it('clears mode-specific restrictions when changing the search source',async()=>{
 await render({initialMode:'all'});
 await press('Filter / Sort');await press('Content');await press('Starred pages');await press('Back');
 await press('Choose folder scope');await act(async()=>app.root.findByType(SearchFolderScope).props.onSelect('/storage/emulated/0/Note'));
 await press('Done');expect(find('Remove filter Starred pages')).toBeTruthy();expect(find('Remove filter Note')).toBeTruthy();
 await press('Search type: All');await press('Files and folders');
 expect(find('Remove filter Starred pages')).toBeUndefined();expect(find('Remove filter Note')).toBeUndefined();
 await press('Filter / Sort');await press('Content');expect(find('Starred pages')).toBeUndefined();await press('Back');await press('Done');
 for(const [previous,next] of [['Files and folders','Handwriting'],['Handwriting','Typed text'],['Typed text','Headings'],['Headings','Keywords'],['Keywords','Stars']]){
  await press('Search type: '+previous);await press(next);
  expect(find('Remove filter Starred pages')).toBeUndefined();expect(find('Remove filter Note')).toBeUndefined();
  await press('Filter / Sort');expect(byId('search-filter-window')).toBeTruthy();await press('Done');
 }
});
it('removes notebook-only metadata criteria when a document format is chosen',async()=>{
 await render({initialMode:'all'});
 await press('Filter / Sort');await press('Filter Pages');
 await act(async()=>find('Pages min').props.onChangeText('3'));
 await press('Done');expect(find('Remove filter Number of pages')).toBeTruthy();
 await press('File format: All Formats');await press('PDF');
 expect(find('Remove filter Number of pages')).toBeUndefined();
 await press('Filter / Sort');expect(find('Filter Pages')).toBeUndefined();await press('Done');
 await press('File format: PDF');await press('NOTE');
 await press('Filter / Sort');expect(find('Filter Pages')).toBeTruthy();
});
