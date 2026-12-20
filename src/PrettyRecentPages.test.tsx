jest.mock('react-native',()=>({
 Pressable:'Pressable',View:'View',Text:'Text',TextInput:'TextInput',TouchableOpacity:'TouchableOpacity',ScrollView:'ScrollView',Image:'Image',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',
 NativeModules:{DashboardNative:{},SuperSearchNative:{}},useWindowDimensions:()=>({width:760,height:950}),
}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>1),requestPermission:jest.fn(async()=>1)}}));
jest.mock('./PrettyPageGallery',()=>({PageGallery:'PageGallery'}));
jest.mock('./supersearch/engine',()=>({
 loadIndex:jest.fn(),loadSettings:jest.fn(),updateIndex:jest.fn(),requireSearchBridge:jest.fn(),
 stem:(path:string)=>path.split('/').pop()?.replace(/\.note$/i,'')??path,
}));

import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {PrettyRecentPages} from './PrettyRecentPages';
import {PrettyWindow} from './PrettyWindow';
import {PrettyResultMenu} from './PrettyResultMenu';
import {PrettyDateNav,PrettyResultViewControls} from './PrettyScreen';
import {Index,loadIndex,loadSettings,updateIndex} from './supersearch/engine';
import {longDay} from './supersearch/dates';

const day='2026-12-10';
const path='/storage/emulated/0/Note/Recovered.note';
const empty:Index={v:4,filesSig:0,files:[],notes:{},marks:{}};
const recovered:Index={...empty,notes:{[path]:{mtime:1,size:1,rv:1,kws:[],pages:[
 {p:2,created:'20261210110000',first:0,last:0,text:'',boxes:''},
 {p:3,created:'20261211110000',first:0,last:0,text:'',boxes:''},
]}}};
const onDay=jest.fn(),onClose=jest.fn(),onOpen=jest.fn();
let app:ReactTestRenderer;
const find=(label:string)=>app.root.findAll(node=>typeof node.type==='string'&&node.props.accessibilityLabel===label)[0];
const press=async(label:string)=>{await act(async()=>find(label).props.onPress());};
const text=(value:string)=>app.root.findAllByType('Text' as any).some(node=>node.props.children===value);
const render=async()=>{await act(async()=>{app=create(<PrettyRecentPages day={day} onDay={onDay} onClose={onClose} onOpen={onOpen}
 opened={[{path:'/storage/emulated/0/Note/Zebra.note',mtime:2},{path:'/storage/emulated/0/Note/Alpha.note',mtime:1}]} created={[]} recentMode="modified" bodySize={21} secondarySize={16} scale={1}/>);});};
beforeEach(()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();
 (loadIndex as jest.Mock).mockReset().mockResolvedValue(empty);
 (loadSettings as jest.Mock).mockReset().mockResolvedValue({pdfInk:true,recent:[]});
 (updateIndex as jest.Mock).mockReset().mockResolvedValue(recovered);
});
afterEach(async()=>{if(app)await act(async()=>app.unmount());});

it('retries a failed activity index locally and preserves New pages, the selected date, and previews',async()=>{
 (updateIndex as jest.Mock).mockRejectedValueOnce(Error('Storage unavailable')).mockResolvedValueOnce(recovered);
 await render();expect(updateIndex).not.toHaveBeenCalled();
 await press('New pages');expect(text('Could not index notebook activity.')).toBe(true);expect(find('Retry notebook activity')).toBeTruthy();
 await press('Page previews');
 expect(app.root.findByType(PrettyResultViewControls).props.mode).toBe('grid');
 expect(app.root.findByType(PrettyDateNav).props.title).toBe(longDay(day));
 await press('Retry notebook activity');
 expect(updateIndex).toHaveBeenCalledTimes(2);
 for(const call of (updateIndex as jest.Mock).mock.calls){
  expect(call[1]).toEqual(expect.objectContaining({pdfInk:false}));
  expect(call[2]).toEqual(expect.objectContaining({metadataOnly:true,isCancelled:expect.any(Function)}));
  expect(call[2].decideInk).toBeUndefined();
 }
 expect(loadIndex).toHaveBeenNthCalledWith(2,true);
 expect(find('Retry notebook activity')).toBeUndefined();expect(text('Could not index notebook activity.')).toBe(false);
 expect(find('New pages').props.accessibilityState.selected).toBe(true);
 expect(app.root.findByType(PrettyDateNav).props.title).toBe(longDay(day));
 expect(app.root.findByType(PrettyResultViewControls).props.mode).toBe('grid');
 expect(app.root.findByType('PageGallery' as any).props.rows).toEqual([expect.objectContaining({path,page:2,openPage:2})]);
 expect(onDay).not.toHaveBeenCalled();expect(onClose).not.toHaveBeenCalled();
});

it('returns from the shared filter window with Close, Done, or native Back while preserving its sort and category',async()=>{
 await render();await press('Filter / Sort');
 expect(app.root.findAllByProps({testID:'recent-filter-window'})).toHaveLength(1);
 await press('Name');await press('Done');
 expect(app.root.findAllByType(PrettyWindow)).toHaveLength(0);
 const labels=()=>app.root.findAllByType('TouchableOpacity' as any).map(node=>node.props.accessibilityLabel).filter(label=>typeof label==='string'&&label.startsWith('Open '));
 expect(labels()).toEqual(['Open Alpha','Open Zebra']);expect(find('Modified').props.accessibilityState.selected).toBe(true);
 await press('Filter / Sort');expect(find('Name').props.accessibilityState.checked).toBe(true);
 const close=find('Close menu');
 await act(async()=>close.props.onPress());expect(app.root.findAllByType(PrettyWindow)).toHaveLength(0);expect(labels()).toEqual(['Open Alpha','Open Zebra']);
 await press('Filter / Sort');await act(async()=>app.root.findByType('Modal' as any).props.onRequestClose());
 expect(app.root.findAllByType(PrettyWindow)).toHaveLength(0);expect(labels()).toEqual(['Open Alpha','Open Zebra']);
 expect(find('Modified').props.accessibilityState.selected).toBe(true);expect(onClose).not.toHaveBeenCalled();expect(onDay).not.toHaveBeenCalled();expect(updateIndex).not.toHaveBeenCalled();
});

it('routes incomplete folder retries only to the selected category and keeps Today',async()=>{
 const recent=jest.fn(async()=>{}),notes=jest.fn(async()=>{});
 await act(async()=>{app=create(<PrettyRecentPages day={day} onDay={onDay} onClose={onClose} onOpen={onOpen}
  opened={[]} created={[]} recentMode="modified" bodySize={21} secondarySize={16} scale={1}
  recentIncomplete notesIncomplete onRetryRecent={recent} onRetryNotes={notes}/>);});
 expect(text('No recent files.')).toBe(false);
 await press('Retry recent files');
 expect(recent).toHaveBeenCalledTimes(1);
 expect(notes).not.toHaveBeenCalled();
 await press('New notes');
 await press('Retry recent files');
 expect(notes).toHaveBeenCalledTimes(1);
 expect(recent).toHaveBeenCalledTimes(1);
 expect(updateIndex).not.toHaveBeenCalled();
 expect(find('Today')).toBeTruthy();
});

it('keeps advanced sort and metadata filter reachable in a single menu and preserves default ordering on filter edits',async()=>{
 await render();await press('Filter / Sort');await press('More sort');
 expect(find('Handwriting last updated')).toBeTruthy();
 expect(find('File type')).toBeTruthy();
 expect(find('Folder')).toBeTruthy();
 await press('Folder');expect(text('A–Z')).toBe(true);await press('Folder');expect(text('Z–A')).toBe(true);await press('Back');await press('Reset');await press('Metadata');
 await press('Name');
 await act(async()=>find('Filter value').props.onChangeText('Alpha'));
 await press('Back');expect(find('Last modified').props.accessibilityState.checked).toBe(true);await press('Done');
 const labels=app.root.findAllByType('TouchableOpacity' as any).map(node=>node.props.accessibilityLabel).filter(label=>typeof label==='string'&&label.startsWith('Open '));
 expect(labels).toEqual(['Open Alpha']);
});
