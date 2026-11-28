jest.mock('react-native',()=>({NativeModules:{DashboardNative:{
  openTaskNote:jest.fn(),openNote:jest.fn(),openDocument:jest.fn(),
  preflightCalendarToday:jest.fn(),launchCalendarToday:jest.fn(),cancelCalendarToday:jest.fn(),
}}}));
jest.mock('sn-plugin-lib',()=>({
  PluginFileAPI:{openFile:jest.fn()},
  PluginManager:{closePluginView:jest.fn()},
  NativeUIUtils:{showRattaDialog:jest.fn()},
}));
jest.mock('./bubble',()=>({leavePlugin:jest.fn(),showBubbleFromConfig:jest.fn(async()=>true)}));

import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginManager,NativeUIUtils} from 'sn-plugin-lib';
import {leavePlugin} from './bubble';
import {openCalendarToday,openFile,openVerifiedTaskPage} from './open';

const native=NativeModules.DashboardNative;
const sdk=PluginFileAPI.openFile as jest.Mock;
const close=PluginManager.closePluginView as jest.Mock;
const dialog=NativeUIUtils.showRattaDialog as jest.Mock;
const note='/storage/emulated/0/Note/Linked note.note';

beforeEach(()=>{
  jest.clearAllMocks();
  sdk.mockReset().mockResolvedValue({success:true,result:true});
  native.openTaskNote.mockReset().mockResolvedValue(true);
  native.preflightCalendarToday.mockReset().mockResolvedValue('request-1');
  native.launchCalendarToday.mockReset().mockResolvedValue({actionAccepted:true,viewMode:'day'});
  native.cancelCalendarToday.mockResolvedValue(true);
  close.mockReset().mockResolvedValue(true);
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

it('preflights Calendar, closes the overlay, then awaits the native Today action',async()=>{
  await openCalendarToday();
  expect(native.launchCalendarToday).toHaveBeenCalledWith('request-1');
  expect(native.preflightCalendarToday.mock.invocationCallOrder[0]).toBeLessThan(close.mock.invocationCallOrder[0]);
  expect(close.mock.invocationCallOrder[0]).toBeLessThan(native.launchCalendarToday.mock.invocationCallOrder[0]);
  expect(leavePlugin).not.toHaveBeenCalled();
  expect(dialog).not.toHaveBeenCalled();
});

it('leaves SmartyNote open when Calendar capability preflight fails',async()=>{
  native.preflightCalendarToday.mockRejectedValue({code:'CALENDAR_UNAVAILABLE',message:'Calendar is unavailable.'});
  await openCalendarToday();
  expect(close).not.toHaveBeenCalled();
  expect(native.launchCalendarToday).not.toHaveBeenCalled();
  expect(dialog).toHaveBeenCalledWith('Calendar is unavailable.','','OK',false);
});

it('releases the prepared request if the plugin overlay cannot close',async()=>{
  close.mockResolvedValue(false);
  await openCalendarToday();
  expect(native.cancelCalendarToday).toHaveBeenCalledWith('request-1');
  expect(native.launchCalendarToday).not.toHaveBeenCalled();
});

it('reports a blocked native Calendar editor without claiming Today succeeded',async()=>{
  native.launchCalendarToday.mockRejectedValue({code:'CALENDAR_BLOCKED',message:'Close the event editor and try again.'});
  await openCalendarToday();
  expect(dialog).toHaveBeenCalledWith('Close the event editor and try again.','','OK',false);
});

it('coalesces repeated Calendar taps into one request and permits a later request',async()=>{
  let finish!:(value:unknown)=>void;
  native.launchCalendarToday.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  const first=openCalendarToday(),second=openCalendarToday();
  expect(second).toBe(first);
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  expect(native.launchCalendarToday).toHaveBeenCalledTimes(1);
  finish({actionAccepted:true,viewMode:'month-week'});
  await first;
  await openCalendarToday();
  expect(native.launchCalendarToday).toHaveBeenCalledTimes(2);
});
