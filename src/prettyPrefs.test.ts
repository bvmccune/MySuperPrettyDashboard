jest.mock('sn-plugin-lib',()=>({PluginManager:{}}));
jest.mock('react-native',()=>({NativeModules:{DashboardNative:{readTextFile:jest.fn(),fileExists:jest.fn(),readPrettyPreferences:jest.fn(),writePrettyPreferences:jest.fn()}}}));
import {NativeModules} from 'react-native';
import {DEFAULT_PRETTY,loadPrettyPrefs,savePrettyPrefs,loadPrettyPrefsStrict,normalPretty,QUICK_ICONS} from './prettyPrefs';

describe('SmartyNote preference migration',()=>{
  it('defaults to only live settings',()=>{
    const result=normalPretty(null);
    expect(result).toEqual(DEFAULT_PRETTY);
    expect(Object.keys(result).sort()).toEqual(['favorites','quick']);
  });
  it('preserves saved links while dropping retired settings',async()=>{
    const quick=[{kind:'note-last',path:'/storage/emulated/0/Note/Demo.note',label:'Demo',icon:'B15'},
      {kind:'note-page',path:'/storage/emulated/0/Note/Reference.note',label:'Reference page',page:3,icon:'B26'}];
    const favorites=[{kind:'folder',path:'/storage/emulated/0/Note/Project',label:'Project'}];
    const saved={shortcuts:['calendar','files','favorites','search','stars','last-note'],
      size:'large',quick,favorites,bubbleSpot:'top-right',starPreview:'text',noteMode:'standard'};
    const p=normalPretty(saved);
    expect(p).toEqual({quick,favorites});
    for(const key of ['size','shortcuts','starPreview','bubbleSpot','noteMode'])expect(p).not.toHaveProperty(key);
    NativeModules.DashboardNative.readPrettyPreferences.mockResolvedValueOnce(JSON.stringify(saved)).mockResolvedValueOnce(JSON.stringify(p));
    await expect(loadPrettyPrefsStrict()).resolves.toEqual(p);
    await expect(loadPrettyPrefsStrict()).resolves.toEqual(p);
  });
});

it('drops retired weather and work hours settings',()=>{
  const prefs=normalPretty({size:'large',weatherLocation:{name:'Custom',latitude:40,longitude:-75},workHours:{start:'08:30',end:'16:30'}});
  expect(prefs).not.toHaveProperty('size');expect(prefs).not.toHaveProperty('weatherLocation');expect(prefs).not.toHaveProperty('workHours');
});
it('persists the Stars shortcut as a separate destination',()=>{
  expect(normalPretty({quick:[{kind:'note-last',path:'app:stars',label:'Stars'}]}).quick).toEqual([{kind:'note-last',path:'app:stars',label:'Stars',icon:'B05'}]);
});

it('preserves Calendar link and custom icon',()=>{
 const pin={kind:'note-last',path:'app:calendar',label:'My calendar',icon:'B13'};
 expect(normalPretty({quick:[pin]}).quick).toEqual([pin]);
});

it('reconciles duplicate app destinations while preserving first choices and distinct notebook pages',async()=>{
 const quick=[
  {kind:'note-last',path:'app:stars',label:'First Stars',icon:'B05'},
  {kind:'note-page',path:'/storage/emulated/0/Note/Example.note',label:'Page two',page:2},
  {kind:'note-last',path:'app:calendar',label:'First Calendar',icon:'B13'},
  {kind:'folder',path:'app:stars',label:'Duplicate Stars',icon:'B69'},
  {kind:'note-page',path:'/storage/emulated/0/Note/Example.note',label:'Page three',page:3},
  {kind:'note-last',path:'app:calendar',label:'Duplicate Calendar',icon:'B10'},
 ];
 const expected=normalPretty({quick,favorites:[]});
 expect(expected.quick.map(p=>p.label)).toEqual(['First Stars','Page two','First Calendar','Page three']);
 expect(expected.quick.filter(p=>p.path.endsWith('.note')).map(p=>p.kind==='note-page'?p.page:undefined)).toEqual([2,3]);
 NativeModules.DashboardNative.readPrettyPreferences.mockResolvedValueOnce(JSON.stringify({quick,favorites:[]}));
 await expect(loadPrettyPrefsStrict()).resolves.toEqual(expected);
});

it('supports all 84 registered functional icons and migrates disallowed choices',()=>{
 expect(QUICK_ICONS.filter(x=>/^B\d{2}$/.test(x))).toEqual(Array.from({length:84},(_,i)=>'B'+String(i+1).padStart(2,'0')));
 const p=normalPretty({quick:[{kind:'note-last',label:'A',path:'/storage/emulated/0/Note/A.note',icon:'stardust'},{kind:'folder',label:'B',path:'/storage/emulated/0/Note/B',icon:'star-filled'}]});
 expect(p.quick.map(x=>x.icon)).toEqual(['B15','B02']);
});

it('preserves the filled star through preference normalization',()=>{
 const pin={kind:'folder',path:'/storage/emulated/0/Note/Project',label:'Project',icon:'B69'};
 expect(normalPretty({quick:[pin]}).quick).toEqual([pin]);
});

it('keeps native file Favorites distinct from handwritten Stars',()=>{
 expect(normalPretty({quick:[{kind:'note-last',path:'app:favorites',label:'Favorites'},{kind:'note-last',path:'app:stars',label:'Stars'}]}).quick).toEqual([{kind:'note-last',path:'app:favorites',label:'Favorites',icon:'B69'},{kind:'note-last',path:'app:stars',label:'Stars',icon:'B05'}]);
});

it('migrates legacy choices without changing the destination and defaults specific pages to B26',()=>{
 const path='/storage/emulated/0/Note/Example.note';
 expect(normalPretty({quick:[{kind:'note-page',path,label:'Example',page:2}]}).quick[0]).toEqual({kind:'note-page',path,label:'Example',page:2,icon:'B26'});
 expect(normalPretty({quick:[{kind:'note-last',path,label:'Example',icon:'stars-filled'}]}).quick[0]).toEqual({kind:'note-last',path,label:'Example',icon:'B69'});
});


const native=NativeModules.DashboardNative;
describe('Quick access storage recovery',()=>{
 beforeEach(()=>{
   jest.resetAllMocks();
   native.readPrettyPreferences.mockResolvedValue(null);
   native.readTextFile.mockResolvedValue('');
   native.fileExists.mockResolvedValue(false);
   native.writePrettyPreferences.mockResolvedValue(true);
 });
 const saved=normalPretty({quick:[{kind:'note-page',path:'/storage/emulated/0/Note/Example.note',page:3,label:'Example',icon:'B26'}],favorites:[]});
 it('migrates existing links without changing the original file',async()=>{
   native.readTextFile.mockResolvedValueOnce(JSON.stringify(saved));
   expect(await loadPrettyPrefs()).toEqual(saved);
   expect(native.writePrettyPreferences).toHaveBeenCalledWith(JSON.stringify(saved));
 });
 it('recovers a valid temporary file only if the main file is absent',async()=>{
   native.readTextFile.mockResolvedValueOnce('').mockResolvedValueOnce(JSON.stringify(saved));
   expect(await loadPrettyPrefs()).toEqual(saved);
 });
 it('never replaces unreadable, malformed or empty existing preferences with defaults',async()=>{
   native.readTextFile.mockRejectedValueOnce(new Error('read failure'));
   await expect(loadPrettyPrefs()).rejects.toThrow();
   native.readTextFile.mockResolvedValueOnce('{invalid');
   await expect(loadPrettyPrefs()).rejects.toThrow();
   native.fileExists.mockResolvedValueOnce(true);
   await expect(loadPrettyPrefs()).rejects.toThrow();
   expect(native.writePrettyPreferences).not.toHaveBeenCalled();
 });
 it('uses private preferences after migration, including intentional empty saves',async()=>{
   native.readPrettyPreferences.mockResolvedValueOnce(JSON.stringify(saved)).mockResolvedValueOnce(JSON.stringify(DEFAULT_PRETTY));
   expect(await loadPrettyPrefs()).toEqual(saved);
   expect(await loadPrettyPrefs()).toEqual(DEFAULT_PRETTY);
   expect(native.readTextFile).not.toHaveBeenCalled();
 });
 it('does not persist empty state on initial load; verifies explicit saves',async()=>{
   expect(await loadPrettyPrefs()).toEqual(DEFAULT_PRETTY);
   expect(native.writePrettyPreferences).not.toHaveBeenCalled();
   expect(await savePrettyPrefs(saved)).toBe(true);
   native.readPrettyPreferences.mockResolvedValueOnce(JSON.stringify(saved));
   expect(await loadPrettyPrefsStrict()).toEqual(saved);
   native.writePrettyPreferences.mockResolvedValueOnce(false);
   expect(await savePrettyPrefs(saved)).toBe(false);
 });
});
