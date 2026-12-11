jest.mock('react-native',()=>({NativeModules:{DashboardNative:{listDir:jest.fn()}},View:'View',Text:'Text',TouchableOpacity:'TouchableOpacity',ScrollView:'ScrollView',Image:'Image',TextInput:'TextInput'}));
jest.mock('sn-plugin-lib',()=>({PluginCommAPI:{},PluginFileAPI:{}}));
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {NativeModules} from 'react-native';
import {SearchFolderScope} from './SearchFolderScope';
it('selects a direct notebook folder without indexing files and rejects outside paths',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const root='/storage/emulated/0/Note';
 const list=NativeModules.DashboardNative.listDir as jest.Mock;
 list.mockImplementation(async(path:string)=>path===root?[{path:root+'/Project',name:'Project',isDir:true},{path:root+'/bad.note',name:'bad.note',isDir:false},{path:'/outside',name:'Outside',isDir:true}]:[]);
 const selected=jest.fn(),cancel=jest.fn();let app!:ReactTestRenderer;
 await act(async()=>{app=create(<SearchFolderScope initial={null} notebooksOnly onCancel={cancel} onSelect={selected}/>)});
 const touch=(label:string)=>app.root.findAllByType('TouchableOpacity' as any).find(n=>n.props.accessibilityLabel===label)!;
 const press=async(label:string)=>{await act(async()=>touch(label).props.onPress())};
 expect(list).not.toHaveBeenCalled();expect(touch('Use folder').props.disabled).toBe(true);
 await press('Cancel folder selection');expect(cancel).toHaveBeenCalledTimes(1);expect(selected).not.toHaveBeenCalled();
 await press('Open folder Note');expect(touch('Open folder Outside')).toBeUndefined();expect(touch('Open folder bad.note')).toBeUndefined();await press('Open folder Project');await press('Use folder');expect(selected).toHaveBeenCalledWith(root+'/Project');expect(list.mock.calls.map(x=>x[0])).toEqual([root,root+'/Project']);await act(async()=>app.unmount());
});
