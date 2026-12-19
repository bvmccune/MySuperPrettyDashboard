jest.mock('react-native',()=>({NativeModules:{DashboardNative:{listDir:jest.fn()}}}));
jest.mock('sn-plugin-lib',()=>({}));
jest.mock('./starText',()=>({}));
jest.mock('./paths',()=>({}));
jest.mock('./perf',()=>({}));
jest.mock('./storage',()=>({sdRoots:async()=>[],SD_SYSTEM_DIR:/^Android$/}));
import {NativeModules} from 'react-native';
import {recentModifiedFiles} from './scanner';

it('reports unreadable folders without caching an empty walk over useful files',async()=>{
 const list=NativeModules.DashboardNative.listDir as jest.Mock;
 const entry={path:'/storage/emulated/0/Note/Test.note',name:'Test.note',mtime:12,isDir:false};
 list.mockResolvedValueOnce([entry]).mockResolvedValueOnce([]);
 expect(await recentModifiedFiles(20)).toEqual([entry.path]);
 const partial=jest.fn();
 list.mockRejectedValue(new Error('Unavailable'));
 expect(await recentModifiedFiles(20,true,partial)).toEqual([]);
 expect(partial).toHaveBeenCalledTimes(1);
 expect(await recentModifiedFiles(20)).toEqual([entry.path]);
 list.mockResolvedValue([]);
 expect(await recentModifiedFiles(20,true,partial)).toEqual([]);
 expect(partial).toHaveBeenCalledTimes(1);
});
