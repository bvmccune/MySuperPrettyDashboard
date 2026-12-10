jest.mock('react-native',()=>({NativeModules:{DashboardNative:{
  openTaskNote:jest.fn(),openNote:jest.fn(),openDocument:jest.fn(),
  launchActivity:jest.fn(async()=>true),launchNativeFavorites:jest.fn(),openFolder:jest.fn(async()=>true),
}}}));
jest.mock('sn-plugin-lib',()=>({
  PluginFileAPI:{openFile:jest.fn()},
  NativeUIUtils:{showRattaDialog:jest.fn()},
}));
jest.mock('./bubble',()=>({leavePlugin:jest.fn()}));

import {NativeModules} from 'react-native';
import {PluginFileAPI,NativeUIUtils} from 'sn-plugin-lib';
import {leavePlugin} from './bubble';
import {launchApp,openFile,openVerifiedTaskPage,openNativeFavorites} from './open';

const native=NativeModules.DashboardNative;
const sdk=PluginFileAPI.openFile as jest.Mock;
const dialog=NativeUIUtils.showRattaDialog as jest.Mock;
const note='/storage/emulated/0/Note/Linked note.note';

beforeEach(()=>{
  jest.clearAllMocks();
  sdk.mockReset().mockResolvedValue({success:true,result:true});
  native.openTaskNote.mockReset().mockResolvedValue(true);
});

it('opens linked page zero through the SDK without losing the first page',async()=>{
  expect(await openVerifiedTaskPage(note,0,'page-a')).toBe(true);
  expect(sdk).toHaveBeenCalledWith(note,0);
  expect(native.openTaskNote).not.toHaveBeenCalled();
  expect(leavePlugin).toHaveBeenCalledTimes(1);
});

it.each([{success:true,result:false},{success:false,result:true},{success:true},{},null])(
  'does not mistake an unsuccessful SDK response %p for opening a page',async response=>{
    sdk.mockResolvedValue(response);
    expect(await openVerifiedTaskPage(note,4,'stable-page')).toBe(true);
    expect(native.openTaskNote).toHaveBeenCalledWith(note,5,'stable-page');
    expect(leavePlugin).toHaveBeenCalledTimes(1);
  },
);

it('uses the native task link fallback if the SDK throws',async()=>{
  sdk.mockRejectedValue(new Error('SDK unavailable'));
  expect(await openVerifiedTaskPage(note,2,'stable-page')).toBe(true);
  expect(native.openTaskNote).toHaveBeenCalledWith(note,3,'stable-page');
});

it('keeps the plugin open if neither exact-page route accepts the target',async()=>{
  sdk.mockResolvedValue({success:true,result:false});
  native.openTaskNote.mockRejectedValue(new Error('missing note'));
  expect(await openVerifiedTaskPage(note,1,'stable-page')).toBe(false);
  expect(leavePlugin).not.toHaveBeenCalled();
});

it.each([-1,NaN,0.5])('rejects an unresolved or invalid page %p before either opener',async page=>{
  expect(await openVerifiedTaskPage(note,page,'stable-page')).toBe(false);
  expect(sdk).not.toHaveBeenCalled();
  expect(native.openTaskNote).not.toHaveBeenCalled();
});

it('preserves the existing one-based Quick Access conversion',async()=>{
  await openFile(note,3);
  expect(sdk).toHaveBeenCalledWith(note,2);
  expect(native.openNote).not.toHaveBeenCalled();
});

it('launches native Calendar without any automated date navigation',async()=>{
  const component='com.ratta.supernote.calendar/com.ratta.supernote.calendar.MainActivity';
  await launchApp(component);
  expect(native.launchActivity).toHaveBeenCalledWith(component);
  expect(leavePlugin).toHaveBeenCalledTimes(1);
  expect(dialog).not.toHaveBeenCalled();
});

it('uses native Favorites directly if exposed',async()=>{
 native.launchNativeFavorites.mockResolvedValueOnce(true);
 await openNativeFavorites();expect(native.openFolder).not.toHaveBeenCalled();expect(dialog).not.toHaveBeenCalled();expect(leavePlugin).toHaveBeenCalledTimes(1);
});
it('does not misroute Favorites to Files when direct Favorites is not exposed',async()=>{
 native.launchNativeFavorites.mockResolvedValueOnce(false);
 await openNativeFavorites();expect(dialog).toHaveBeenCalled();
 expect(native.openFolder).not.toHaveBeenCalled();expect(leavePlugin).not.toHaveBeenCalled();
});

it('does not open a random last-viewed PDF page when an exact result cannot be opened',async()=>{
 sdk.mockResolvedValue(false);await openFile('/storage/emulated/0/Document/Example.pdf',3);
 expect(native.openDocument).not.toHaveBeenCalled();expect(leavePlugin).not.toHaveBeenCalled();expect(dialog).toHaveBeenCalled();
});
it('does not use a task-link return route for an ordinary exact notebook page',async()=>{
 sdk.mockResolvedValue(false);await openFile(note,3);
 expect(sdk).toHaveBeenCalledTimes(1);expect(native.openTaskNote).not.toHaveBeenCalled();expect(native.openNote).not.toHaveBeenCalled();expect(leavePlugin).not.toHaveBeenCalled();expect(dialog).toHaveBeenCalled();
});
