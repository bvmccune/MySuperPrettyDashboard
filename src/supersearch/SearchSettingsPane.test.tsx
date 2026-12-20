jest.mock('react-native',()=>({View:'View',Text:'Text',Pressable:'Pressable',Image:'Image',Switch:'Switch',ScrollView:'ScrollView',Modal:'Modal',TouchableOpacity:'TouchableOpacity',KeyboardAvoidingView:'KeyboardAvoidingView',useWindowDimensions:()=>({width:1200,height:1600})}));
jest.mock('../approvedIcons',()=>({approvedIcon:(id:string)=>({uri:id})}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{hasPermission:jest.fn(async()=>1),requestPermission:jest.fn(async()=>1)}}));
jest.mock('./engine',()=>({
 DEFAULT_SETTINGS:{added:true,fuzzy:false,pdfInk:null,monthFirst:true,sort:'best',recent:[]},
 loadSettings:jest.fn(),saveSettings:jest.fn(),loadIndex:jest.fn(async()=>({notes:{},marks:{},files:[]})),
 currentFile:jest.fn(async()=>null),updateIndex:jest.fn(async(before:any)=>before),indexStats:()=>({notebooks:0,pages:0,files:0}),inkCounts:()=>({total:0,left:0}),
}));
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {SearchSettingsPane,observeSearchSettings,persistSearchSettings} from './SearchSettingsPane';
import {DEFAULT_SETTINGS,loadSettings,saveSettings,updateIndex} from './engine';
let app:ReactTestRenderer|undefined,stored:any;
const action=(label:string)=>app!.root.findAllByType('Pressable' as any).find(node=>node.props.accessibilityLabel===label)!;
const toggle=(label:string)=>app!.root.findAllByType('Pressable' as any).filter(n=>n.props.accessibilityRole==='switch').find(node=>node.props.accessibilityLabel===label)!;
const pdfLabel='Recognize handwritten annotations in PDFs and books';
beforeEach(()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();stored={...DEFAULT_SETTINGS,recent:[]};
 (loadSettings as jest.Mock).mockImplementation(async()=>({...stored,recent:[...stored.recent]}));
 (saveSettings as jest.Mock).mockImplementation(async(next:any)=>{stored=next;});
 (updateIndex as jest.Mock).mockImplementation(async(before:any)=>before);
});
afterEach(async()=>{if(app){await act(async()=>app!.unmount());app=undefined;}});

it('offers one explicit annotation switch, contextual help and direct maintenance without retired controls',async()=>{
 await act(async()=>{app=create(<SearchSettingsPane/>);});
 expect(app!.root.findAllByType('Pressable' as any).filter(n=>n.props.accessibilityRole==='switch').map(node=>node.props.accessibilityLabel)).toEqual([pdfLabel,'Close matches','Newest first by default','Include newly added pages']);
 expect(toggle(pdfLabel).props.accessibilityState.checked).toBe(false);expect(action('Refresh search index')).toBeTruthy();expect(action('Clear recent searches')).toBeTruthy();
 const rendered=JSON.stringify(app!.toJSON());expect(rendered).not.toMatch(/Month first|Day first|Symbol management|Numeric dates/);
 await act(async()=>action('Help: '+pdfLabel).props.onPress());expect(app!.root.findAllByType('Modal' as any)).toHaveLength(1);
});

it('requires explicit annotation enablement and preserves unrelated settings in serialized writes',async()=>{
 stored={...stored,pdfInk:null,sort:'newest',recent:['saved query'],monthFirst:false};
 const notifications:any[]=[];const stop=observeSearchSettings(value=>notifications.push(value));
 await act(async()=>{app=create(<SearchSettingsPane/>);});
 await act(async()=>action('Refresh search index').props.onPress());expect((updateIndex as jest.Mock).mock.calls[0][1].pdfInk).toBe(false);expect((updateIndex as jest.Mock).mock.calls[0][2]).not.toHaveProperty('decideInk');
 await act(async()=>toggle(pdfLabel).props.onPress());expect(stored.pdfInk).toBe(true);expect(stored.sort).toBe('newest');expect(stored.recent).toEqual(['saved query']);expect(stored.monthFirst).toBe(true);
 await act(async()=>{await Promise.all([persistSearchSettings({added:false}),persistSearchSettings({monthFirst:false,recent:['new query']})]);});
 expect(stored.added).toBe(false);expect(stored.pdfInk).toBe(true);expect(stored.monthFirst).toBe(true);expect(notifications.every(value=>value.monthFirst===true)).toBe(true);stop();
});

it('shows progress inline, cancels without a second prompt and cancels again on pane departure',async()=>{
 let options:any,finish!:(value:any)=>void;
 (updateIndex as jest.Mock).mockImplementation((_before:any,_settings:any,next:any)=>{options=next;next.onProgress('Reading notebooks',1,4);return new Promise(resolve=>{finish=resolve;});});
 await act(async()=>{app=create(<SearchSettingsPane/>);});await act(async()=>{action('Refresh search index').props.onPress();});
 expect(app!.root.findAllByType('Modal' as any)).toHaveLength(0);expect(action('Cancel search index refresh')).toBeTruthy();expect(options.isCancelled()).toBe(false);
 await act(async()=>action('Cancel search index refresh').props.onPress());expect(options.isCancelled()).toBe(true);
 await act(async()=>finish({notes:{},marks:{},files:[]}));expect(JSON.stringify(app!.toJSON())).toContain('Refresh cancelled');
 await act(async()=>{action('Refresh search index').props.onPress();});expect(options.isCancelled()).toBe(false);
 await act(async()=>app!.unmount());app=undefined;expect(options.isCancelled()).toBe(true);await act(async()=>finish({notes:{},marks:{},files:[]}));
});

it('persists both independent switches across a pane close and reopen',async()=>{
 await act(async()=>{app=create(<SearchSettingsPane/>);});
 for(const label of [pdfLabel,'Close matches','Newest first by default','Include newly added pages']){
   await act(async()=>toggle(label).props.onPress());
 }
 await act(async()=>app!.unmount());
 await act(async()=>{app=create(<SearchSettingsPane/>);});
 expect(toggle(pdfLabel).props.accessibilityState.checked).toBe(true);
 expect(toggle('Include newly added pages').props.accessibilityState.checked).toBe(false);
 await act(async()=>toggle(pdfLabel).props.onPress());
 expect(stored.pdfInk).toBe(false);
 expect(stored.added).toBe(false);
});

it('renders the reference ON and OFF states inside a single hit target',async()=>{
 await act(async()=>{app=create(<SearchSettingsPane/>);});
 const check=(isOn:boolean)=>{
   const sw=toggle(pdfLabel);
   expect(sw.props.accessibilityState.checked).toBe(isOn);
   expect(sw.findByProps({testID:'toggle-track'}).props.style).toMatchObject({
     justifyContent:isOn?'flex-end':'flex-start',backgroundColor:isOn?'#fff':'#000'
   });
   expect(sw.findByProps({testID:'toggle-thumb'}).props.style.backgroundColor).toBe(isOn?'#000':'#fff');
   expect(sw.findByType('Text' as any).props.children).toBe(isOn?'ON':'OFF');
 };
 check(false);await act(async()=>toggle(pdfLabel).props.onPress());check(true);
 await act(async()=>toggle(pdfLabel).props.onPress());check(false);
});
