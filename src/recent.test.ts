jest.mock('react-native',()=>({NativeModules:{DashboardNative:{readTextFile:jest.fn(),appendLog:jest.fn(async()=>true),deleteLegacyOpenedHistory:jest.fn(async()=>true)}}}));
jest.mock('./scanner',()=>({recentModifiedFiles:jest.fn()}));
jest.mock('./paths',()=>({cacheDir:jest.fn(async()=>'/private/plugin/'),LEGACY_CACHE_DIR:'/legacy/plugin/'}));
import {NativeModules} from 'react-native';
import {recentModifiedFiles} from './scanner';
import {readRecentDetailed,invalidateRecentCache,currentRecentSnapshot} from './recent';
const read=NativeModules.DashboardNative.readTextFile as jest.Mock;
const modified=recentModifiedFiles as jest.Mock;
it('coalesces concurrent recent reads, reuses a warm snapshot, and preserves it when both native sources fail',async()=>{
  const fixture='/storage/emulated/0/Note/Example.note';
  read.mockResolvedValue(fixture);
  const a=readRecentDetailed(),b=readRecentDetailed();
  expect(a).toBe(b);
  expect(await a).toEqual({paths:[fixture],mode:'opened'});
  expect(await readRecentDetailed()).toEqual({paths:[fixture],mode:'opened'});
  expect(NativeModules.DashboardNative.deleteLegacyOpenedHistory).toHaveBeenCalledWith('/private/plugin/');expect(NativeModules.DashboardNative.deleteLegacyOpenedHistory).toHaveBeenCalledWith('/legacy/plugin/');
  expect(read).toHaveBeenCalledTimes(1);expect(currentRecentSnapshot()).toEqual({paths:[fixture],mode:'opened'});
  invalidateRecentCache();
  read.mockRejectedValue(Error('Unavailable'));modified.mockRejectedValue(Error('Unavailable'));
  expect(await readRecentDetailed()).toEqual({paths:[fixture],mode:'opened',partial:true});
  expect(read).toHaveBeenCalledTimes(2);
  modified.mockResolvedValue(['/storage/emulated/0/Note/New.note']);
  expect(await readRecentDetailed(true)).toEqual({paths:['/storage/emulated/0/Note/New.note'],mode:'modified'});
});

it('retains modified results across incomplete walks and bypasses the scanner cache on retry',async()=>{
 read.mockRejectedValue(Error('No history'));
 modified.mockResolvedValueOnce(['/storage/Note/A.note']);
 await readRecentDetailed(true);
 modified.mockImplementationOnce(async(_,force,partial)=>{expect(force).toBe(true);partial();return ['/storage/Note/B.note'];});
 expect(await readRecentDetailed(true)).toEqual({mode:'modified',partial:true,paths:['/storage/Note/B.note','/storage/Note/A.note']});
 modified.mockResolvedValueOnce([]);
 expect(await readRecentDetailed(true)).toEqual({mode:'modified',paths:[]});
});
