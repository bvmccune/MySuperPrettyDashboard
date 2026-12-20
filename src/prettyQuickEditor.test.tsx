jest.mock('react-native',()=>({
  NativeModules:{DashboardNative:{listDir:jest.fn(async()=>[])}},
  Keyboard:{dismiss:jest.fn()},
  View:'View',Text:'Text',TouchableOpacity:'TouchableOpacity',ScrollView:'ScrollView',Image:'Image',TextInput:'TextInput',
}));
jest.mock('./prettyPrefs',()=>({
  ...jest.requireActual('./prettyPrefs'),
  savePrettyPrefs:jest.fn(),loadPrettyPrefsStrict:jest.fn(),
}));

import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {NativeModules} from 'react-native';
import {PrettyQuickEditor} from './PrettyQuickEditor';
import {DEFAULT_PRETTY,PrettyPrefs,QuickPin,loadPrettyPrefsStrict,savePrettyPrefs} from './prettyPrefs';

const storage='/storage/emulated/0';
const folder=(label:string):QuickPin=>({kind:'folder',label,path:storage+'/Note/'+label,icon:'B02'});
const write=savePrettyPrefs as jest.Mock;
const read=loadPrettyPrefsStrict as jest.Mock;
const list=NativeModules.DashboardNative.listDir as jest.Mock;
let app:ReactTestRenderer;
let disk:PrettyPrefs;
let onSaved:jest.Mock;
let onClose:jest.Mock;
const touch=(label:string)=>app.root.findAllByType('TouchableOpacity' as any).find(node=>node.props.accessibilityLabel===label)!;
const input=(label:string)=>app.root.findAllByType('TextInput' as any).find(node=>node.props.accessibilityLabel===label)!;
const hasText=(text:string)=>app.root.findAllByType('Text' as any).some(node=>node.props.children===text);
const press=async(label:string)=>{await act(async()=>{touch(label).props.onPress();});};
const change=async(label:string,value:string)=>{await act(async()=>{input(label).props.onChangeText(value);});};
async function render(index:number,pins:QuickPin[]=[],options:{action?:'create'|'rename'|'link';browseKind?:'note'|'document'|'folder';onBackHandler?:(handler:(()=>void)|null)=>void}={}){
  disk={...DEFAULT_PRETTY,quick:pins};
  await act(async()=>{app=create(<PrettyQuickEditor prefs={disk} initialIndex={index} windowAction={options.action??(index<0?'create':'rename')} initialBrowseKind={options.browseKind} onSaved={onSaved} onClose={onClose} onBackHandler={options.onBackHandler}/>);});
}

beforeEach(()=>{
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
  jest.clearAllMocks();onSaved=jest.fn();onClose=jest.fn();
  list.mockResolvedValue([]);
  write.mockImplementation(async(next:PrettyPrefs)=>{disk=next;return true;});
  read.mockImplementation(async()=>disk);
});
afterEach(async()=>{if(app)await act(async()=>{app.unmount();});});

it('creates a notebook page shortcut with an explicit Add and validates the page before writing',async()=>{
  list.mockResolvedValue([{path:storage+'/Note/Example.note',name:'Example.note',isDir:false}]);
  await render(-1);
  expect(touch('Choose Notebook')).toBeTruthy();expect(touch('Choose Document')).toBeTruthy();expect(touch('Choose Folder')).toBeTruthy();
  await press('Choose Notebook');await press('Choose Example.note');
  expect(input('Shortcut name').props.value).toBe('Example');
  expect(hasText('Note › Example.note')).toBe(true);
  await press('Specific page');await change('Page number','0');await press('Add');
  expect(write).not.toHaveBeenCalled();expect(hasText('Enter a whole page number of 1 or higher.')).toBe(true);
  await change('Page number','2.5');await press('Add');expect(write).not.toHaveBeenCalled();
  await change('Page number','12');await change('Shortcut name','  Meeting notes  ');await press('Add');
  expect(write).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({quick:[{kind:'note-page',path:storage+'/Note/Example.note',label:'Meeting notes',page:12,icon:'B26'}]}));
});

it('renames through the compact window and icon-only keyboard without changing the exact destination',async()=>{
  await render(0,[{kind:'note-page',path:storage+'/Note/Original.note',page:8,label:'Original',icon:'notebook'},folder('Untouched')]);
  await change('Shortcut name','My custom name');await press('Choose shortcut icon');
  expect(app.root.findAllByType('TouchableOpacity' as any).filter(node=>node.props.accessibilityRole==='radio')).toHaveLength(84);
  expect(input('Filter icons')).toBeUndefined();expect(hasText('Filled star / Favorites')).toBe(false);
  await press('Filled star / Favorites');
  expect(app.root.findAllByProps({testID:'quick-icon-keyboard'})).toHaveLength(0);
  expect(input('Page number')).toBeUndefined();expect(touch('Change destination')).toBeUndefined();
  await press('OK');
  expect(disk.quick).toEqual([{kind:'note-page',path:storage+'/Note/Original.note',page:8,label:'My custom name',icon:'B69'},folder('Untouched')]);
});

it.each(['B15','B69'] as const)('changes a link while preserving its name and %s artwork',async icon=>{
  list.mockResolvedValue([{path:storage+'/Note/New.note',name:'New.note',isDir:false}]);
  await render(0,[{kind:'note-last',path:storage+'/Note/Original.note',label:'Keep this name',icon}],{action:'link',browseKind:'note'});
  await press('Choose New.note');await press('Specific page');await change('Page number','3');
  expect(input('Shortcut name')).toBeUndefined();expect(touch('Choose shortcut icon')).toBeUndefined();
  await press('Save');
  expect(disk.quick[0]).toEqual({kind:'note-page',path:storage+'/Note/New.note',page:3,label:'Keep this name',icon});
});

it('distinguishes a folder from a file, limits breadcrumb navigation to allowed locations and hides Android prefixes',async()=>{
  list.mockImplementation(async(path:string)=>path===storage+'/Note'?[
    {path:storage+'/Note/Personal',name:'Personal',isDir:true},
    {path:storage+'/Note/Ignore.note',name:'Ignore.note',isDir:false},
    {path:storage+'/Document/Outside',name:'Outside',isDir:true},
  ]:[]);
  await render(-1);await press('Choose Folder');
  expect(touch('Up one folder')).toBeUndefined();expect(touch('Go to folder Note')).toBeUndefined();
  expect(touch('Choose Ignore.note')).toBeUndefined();expect(touch('Open folder Outside')).toBeUndefined();
  await press('Open folder Personal');expect(touch('Up one folder')).toBeUndefined();
  expect(touch('Go to folder Note')).toBeTruthy();expect(touch('Go to folder Personal')).toBeUndefined();
  await press('Use this folder');
  expect(input('Shortcut name').props.value).toBe('Personal');expect(hasText('Note › Personal')).toBe(true);
  expect(touch('Specific page')).toBeUndefined();
  expect(app.root.findAllByType('Text' as any).some(node=>typeof node.props.children==='string'&&node.props.children.includes('/storage/'))).toBe(false);
  await press('Add');expect(disk.quick[0]).toEqual(folder('Personal'));
});

it('retries a folder read and cancels destination changes without losing the saved pin',async()=>{
  list.mockRejectedValueOnce(Error('unavailable')).mockResolvedValue([]);
  const pin=folder('Keep original');
  await render(0,[pin],{action:'link',browseKind:'document'});
  expect(hasText('Could not read this folder.')).toBe(true);await press('Retry');
  expect(list).toHaveBeenCalledTimes(2);expect(hasText('Could not read this folder.')).toBe(false);
  await press('Back');await press('Back');expect(hasText('Note › Keep original')).toBe(true);
  await press('Cancel');expect(onClose).toHaveBeenCalledTimes(1);expect(write).not.toHaveBeenCalled();expect(disk.quick).toEqual([pin]);
});

it('uses a document icon and last viewed mode for a new document',async()=>{
  list.mockResolvedValue([
    {path:storage+'/Document/Book.pdf',name:'Book.pdf',isDir:false},
    {path:storage+'/Document/Notebook.note',name:'Notebook.note',isDir:false},
  ]);
  await render(-1);await press('Choose Document');expect(touch('Choose Notebook.note')).toBeUndefined();await press('Choose Book.pdf');
  expect(touch('Last viewed page').props.accessibilityState.selected).toBe(true);
  await press('Add');expect(disk.quick[0]).toEqual({kind:'note-last',path:storage+'/Document/Book.pdf',label:'Book',icon:'B70'});
});

it('prevents concurrent saves and leaves a failed rename editable for retry',async()=>{
  await render(0,[folder('Original')]);await change('Shortcut name','Changed');
  let finish:(value:boolean)=>void=()=>{};
  write.mockImplementationOnce(()=>new Promise<boolean>(resolve=>{finish=resolve;}));
  const save=touch('OK').props.onPress;
  await act(async()=>{save();save();});expect(write).toHaveBeenCalledTimes(1);
  expect(touch('OK').props.disabled).toBe(true);
  await act(async()=>{finish(false);});
  expect(onSaved).not.toHaveBeenCalled();expect(input('Shortcut name').props.value).toBe('Changed');expect(input('Shortcut name').props.editable).toBe(true);
  await press('OK');expect(write).toHaveBeenCalledTimes(2);expect(onSaved).toHaveBeenCalledTimes(1);
});

it('allows different pages of the same notebook and blocks only an exact new destination',async()=>{
  list.mockResolvedValue([{path:storage+'/Note/Example.note',name:'Example.note',isDir:false}]);
  await render(-1,[{kind:'note-page',path:storage+'/Note/Example.note',label:'Page one',page:1,icon:'notebook'}]);
  await press('Choose Notebook');await press('Choose Example.note');await press('Specific page');await press('Add');
  expect(write).not.toHaveBeenCalled();expect(hasText('That destination already has a shortcut. Choose another destination or page.')).toBe(true);
  await change('Page number','2');await press('Add');expect(disk.quick).toHaveLength(2);
});

it('retains all thirty shortcuts and blocks a thirty-first add',async()=>{
  const pins=Array.from({length:30},(_,index)=>folder('Folder '+index));
  await render(-1,pins);await press('Choose Calendar');await press('Add');
  expect(write).not.toHaveBeenCalled();expect(hasText('You can save up to 30 shortcuts. Remove one before adding another.')).toBe(true);expect(disk.quick).toEqual(pins);
});

it('keeps an edited draft open when saved preferences cannot be read back',async()=>{
  await render(0,[folder('Only shortcut')]);await change('Shortcut name','Changed');
  read.mockRejectedValueOnce(Error('read failed'));
  await press('OK');
  expect(write).toHaveBeenCalledTimes(1);expect(onSaved).not.toHaveBeenCalled();
  expect(hasText('Could not verify the saved shortcuts. Your changes are still here. Please try Save again.')).toBe(true);
  expect(input('Shortcut name').props.value).toBe('Changed');expect(touch('OK').props.disabled).toBe(false);
});

it('routes device Back through destination navigation and ignores Back during a save',async()=>{
  let back:(()=>void)|null=null;
  await render(0,[folder('Personal')],{action:'link',onBackHandler:handler=>{back=handler;}});
  await press('Choose Folder');
  await act(async()=>{back?.();});expect(touch('Choose Folder')).toBeTruthy();
  await act(async()=>{back?.();});expect(hasText('Note › Personal')).toBe(true);expect(onClose).not.toHaveBeenCalled();
  let finish:(value:boolean)=>void=()=>{};
  write.mockImplementationOnce(()=>new Promise<boolean>(resolve=>{finish=resolve;}));
  await press('Save');await act(async()=>{back?.();});
  expect(onClose).not.toHaveBeenCalled();expect(touch('Saving…')).toBeTruthy();
  await act(async()=>{finish(false);});await act(async()=>{back?.();});
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('does not offer new Favorites but preserves an inherited Favorites pin when renamed',async()=>{
  await render(-1);expect(touch('Choose Favorites')).toBeUndefined();expect(input('Shortcut name')).toBeUndefined();
  await act(async()=>app.unmount());
  await render(0,[{kind:'note-last',path:'app:favorites',label:'Favorites',icon:'B69'}]);
  await change('Shortcut name','Saved favorite link');await press('OK');
  expect(disk.quick[0]).toEqual({kind:'note-last',path:'app:favorites',label:'Saved favorite link',icon:'B69'});
});

it('disables already-used Calendar and Stars choices while allowing the current app link',async()=>{
  const pins:QuickPin[]=[{kind:'note-last',path:'app:calendar',label:'Dates',icon:'B13'},{kind:'note-last',path:'app:stars',label:'Marks',icon:'B05'}];
  await render(-1,pins);
  expect(touch('Choose Calendar').props.disabled).toBe(true);expect(touch('Choose Stars').props.disabled).toBe(true);
  await press('Choose Calendar');expect(input('Shortcut name')).toBeUndefined();expect(write).not.toHaveBeenCalled();
  await act(async()=>app.unmount());
  await render(0,pins,{action:'link'});
  expect(touch('Choose Calendar').props.disabled).toBe(false);expect(touch('Choose Stars').props.disabled).toBe(true);
  await press('Choose Calendar');await press('Save');expect(disk.quick).toEqual(pins);
});

it('uses the path to skip levels and returns to a virtual Supernote root',async()=>{
  const base=storage+'/Note';
  list.mockImplementation(async(path:string)=>{
    const name=path===base?'Books':path===base+'/Books'?'Drafts':'';
    return name?[{path:path+'/'+name,name,isDir:true}]:[];
  });
  await render(-1);await press('Choose Folder');
  await press('Open folder Books');await press('Open folder Drafts');
  await press('Go to folder Books');await press('Open folder Drafts');
  await press('Go to folder Note');await press('Open folder Books');
  await press('Go to folder Supernote');
  expect(list).not.toHaveBeenCalledWith(storage);
  expect(touch('Use this folder')).toBeUndefined();
  for(const root of ['Note','Document','MyStyle'])expect(touch('Open folder '+root)).toBeTruthy();
  await press('Open folder Document');expect(list).toHaveBeenLastCalledWith(storage+'/Document');
});
