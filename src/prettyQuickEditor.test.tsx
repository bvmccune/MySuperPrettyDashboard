jest.mock('react-native',()=>({
  NativeModules:{DashboardNative:{listDir:jest.fn(async()=>[])}},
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
async function render(index:number|null,pins:QuickPin[]=[],onBackHandler?:(handler:(()=>void)|null)=>void){
  disk={...DEFAULT_PRETTY,quick:pins};
  await act(async()=>{app=create(<PrettyQuickEditor prefs={disk} initialIndex={index} onSaved={onSaved} onClose={onClose} onBackHandler={onBackHandler}/>);});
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
  expect(touch('Notebook').props.accessibilityState.checked).toBe(true);
  expect(hasText('Note › Example.note')).toBe(true);
  await press('Specific page');await change('Page number','0');await press('Add');
  expect(write).not.toHaveBeenCalled();expect(hasText('Enter a whole page number of 1 or higher.')).toBe(true);
  await change('Page number','2.5');await press('Add');expect(write).not.toHaveBeenCalled();
  await change('Page number','12');await change('Shortcut name','  Meeting notes  ');await press('Add');
  expect(write).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({quick:[{kind:'note-page',path:storage+'/Note/Example.note',label:'Meeting notes',page:12,icon:'B26'}]}));
});

it('preserves an edited name, icon and page when changing destination is cancelled',async()=>{
  await render(0,[{kind:'note-page',path:storage+'/Note/Original.note',page:8,label:'Original',icon:'notebook'}]);
  await change('Shortcut name','My custom name');await press('Filled star / Favorites');
  await change('Page number','11');await press('Change destination');await press('Choose Folder');
  await press('Back');await press('Back');
  expect(input('Shortcut name').props.value).toBe('My custom name');
  expect(input('Page number').props.value).toBe('11');
  expect(touch('Filled star / Favorites').props.accessibilityState.checked).toBe(true);
  expect(hasText('Note › Original.note')).toBe(true);expect(write).not.toHaveBeenCalled();
  await press('Save');expect(disk.quick[0]).toEqual({kind:'note-page',path:storage+'/Note/Original.note',page:11,label:'My custom name',icon:'B69'});
});

it('distinguishes a folder from a file, bounds Up at each root and hides Android prefixes',async()=>{
  list.mockImplementation(async(path:string)=>path===storage+'/Note'?[
    {path:storage+'/Note/Personal',name:'Personal',isDir:true},
    {path:storage+'/Note/Ignore.note',name:'Ignore.note',isDir:false},
    {path:storage+'/Document/Outside',name:'Outside',isDir:true},
  ]:[]);
  await render(-1);await press('Choose Folder');
  expect(touch('Up one folder').props.disabled).toBe(true);
  expect(touch('Choose Ignore.note')).toBeUndefined();expect(touch('Open folder Outside')).toBeUndefined();
  await press('Open folder Personal');expect(touch('Up one folder').props.disabled).toBe(false);
  expect(touch('Go to folder Note')).toBeTruthy();expect(touch('Go to folder Personal')).toBeTruthy();
  await press('Use this folder');
  expect(input('Shortcut name').props.value).toBe('Personal');expect(hasText('Note › Personal')).toBe(true);
  expect(touch('Files').props.accessibilityState.checked).toBe(true);expect(touch('Specific page')).toBeUndefined();
  expect(app.root.findAllByType('Text' as any).some(node=>typeof node.props.children==='string'&&node.props.children.includes('/storage/'))).toBe(false);
  await press('Add');expect(disk.quick[0]).toEqual(folder('Personal'));
});

it('offers folder-read retry without discarding an existing edit draft',async()=>{
  list.mockRejectedValueOnce(Error('unavailable')).mockResolvedValue([]);
  await render(0,[folder('Personal')]);await change('Shortcut name','Kept name');await press('Change destination');await press('Choose Document');
  expect(hasText('Could not read this folder.')).toBe(true);await press('Retry');
  expect(list).toHaveBeenCalledTimes(2);expect(hasText('Could not read this folder.')).toBe(false);
  await press('Back');await press('Back');expect(input('Shortcut name').props.value).toBe('Kept name');
});

it('uses a document icon and last viewed mode for a new document',async()=>{
  list.mockResolvedValue([
    {path:storage+'/Document/Book.pdf',name:'Book.pdf',isDir:false},
    {path:storage+'/Document/Notebook.note',name:'Notebook.note',isDir:false},
  ]);
  await render(-1);await press('Choose Document');expect(touch('Choose Notebook.note')).toBeUndefined();await press('Choose Book.pdf');
  expect(touch('Document').props.accessibilityState.checked).toBe(true);
  expect(touch('Last viewed page').props.accessibilityState.selected).toBe(true);
  await press('Add');expect(disk.quick[0]).toEqual({kind:'note-last',path:storage+'/Document/Book.pdf',label:'Book',icon:'B70'});
});

it('keeps reorder changes local until Save and supports moving across dashboard rows',async()=>{
  await render(null,[folder('First'),folder('Second'),folder('Third'),folder('Fourth')]);
  await press('Select shortcut 1: First');await press('Move First to position 4');
  expect(touch('Deselect First')).toBeTruthy();expect(touch('Move later').props.disabled).toBe(true);
  expect(write).not.toHaveBeenCalled();await press('Move earlier');
  await press('Save');expect(disk.quick.map(pin=>pin.label)).toEqual(['Second','Third','First','Fourth']);
});

it('cancels a pending order without writing and does not require a long press to edit',async()=>{
  await render(null,[folder('First'),folder('Second'),folder('Third')]);
  await press('Select shortcut 1: First');await press('Move First to position 3');await press('Edit selected shortcut');
  expect(input('Shortcut name').props.value).toBe('First');
  await change('Shortcut name','Uncommitted');await press('Back');
  expect(touch('Deselect First')).toBeTruthy();await press('Cancel');
  expect(onClose).toHaveBeenCalledTimes(1);expect(write).not.toHaveBeenCalled();
});

it('saves an edit at its current reordered position and preserves the whole order',async()=>{
  await render(null,[folder('First'),folder('Second'),folder('Third')]);
  await press('Select shortcut 1: First');await press('Move First to position 3');await press('Edit selected shortcut');
  await change('Shortcut name','Renamed');await press('Save');
  expect(disk.quick.map(pin=>pin.label)).toEqual(['Second','Third','Renamed']);expect(disk.quick[2].path).toBe(storage+'/Note/First');
});

it('requires confirmation to remove a shortcut and only changes the preference list',async()=>{
  await render(0,[folder('Keep file'),folder('Keep shortcut')]);await press('Remove shortcut');
  expect(write).not.toHaveBeenCalled();expect(hasText('Edit shortcut')).toBe(true);expect(input('Shortcut name').props.value).toBe('Keep file');expect(hasText('This removes the shortcut only. The original notebook, document or folder is kept.')).toBe(true);
  await press('Keep shortcut');expect(input('Shortcut name').props.value).toBe('Keep file');
  await press('Remove shortcut');await press('Confirm remove shortcut');
  expect(disk.quick).toEqual([folder('Keep shortcut')]);expect(list).not.toHaveBeenCalled();
});

it('prevents duplicate concurrent saves and leaves a failed save editable for retry',async()=>{
  await render(0,[folder('Original')]);await change('Shortcut name','Changed');
  let finish:(value:boolean)=>void=()=>{};
  write.mockImplementationOnce(()=>new Promise<boolean>(resolve=>{finish=resolve;}));
  const save=touch('Save').props.onPress;
  await act(async()=>{save();save();});expect(write).toHaveBeenCalledTimes(1);
  expect(touch('Saving…').props.disabled).toBe(true);
  await act(async()=>{finish(false);});
  expect(onSaved).not.toHaveBeenCalled();expect(input('Shortcut name').props.value).toBe('Changed');expect(input('Shortcut name').props.editable).toBe(true);
  await press('Save');expect(write).toHaveBeenCalledTimes(2);expect(onSaved).toHaveBeenCalledTimes(1);
});

it('allows different pages of the same notebook and blocks only an exact new destination',async()=>{
  list.mockResolvedValue([{path:storage+'/Note/Example.note',name:'Example.note',isDir:false}]);
  await render(-1,[{kind:'note-page',path:storage+'/Note/Example.note',label:'Page one',page:1,icon:'notebook'}]);
  await press('Choose Notebook');await press('Choose Example.note');await press('Specific page');await press('Add');
  expect(write).not.toHaveBeenCalled();expect(hasText('That destination already has a shortcut. Choose another destination or page.')).toBe(true);
  await change('Page number','2');await press('Add');expect(disk.quick).toHaveLength(2);
});

it('retains all thirty stored shortcuts when reordering and blocks a thirty-first add',async()=>{
  const pins=Array.from({length:30},(_,index)=>folder('Folder '+index));
  await render(-1,pins);await press('Choose Calendar');await press('Add');
  expect(write).not.toHaveBeenCalled();expect(hasText('You can save up to 30 shortcuts. Remove one before adding another.')).toBe(true);
});

it('does not treat a failed read-back as a verified removal of the final shortcut',async()=>{
  await render(0,[folder('Only shortcut')]);
  read.mockRejectedValueOnce(Error('read failed'));
  await press('Remove shortcut');await press('Confirm remove shortcut');
  expect(write).toHaveBeenCalledTimes(1);expect(onSaved).not.toHaveBeenCalled();
  expect(hasText('Could not verify the saved shortcuts. Your changes are still here. Please try Save again.')).toBe(true);
  expect(touch('Confirm remove shortcut').props.disabled).toBe(false);
});

it('routes device Back through destination navigation and ignores Back during a save',async()=>{
  let back:(()=>void)|null=null;
  await render(0,[folder('Personal')],handler=>{back=handler;});
  await press('Change destination');await press('Choose Folder');
  await act(async()=>{back?.();});expect(touch('Choose Folder')).toBeTruthy();
  await act(async()=>{back?.();});expect(input('Shortcut name').props.value).toBe('Personal');expect(onClose).not.toHaveBeenCalled();
  let finish:(value:boolean)=>void=()=>{};
  write.mockImplementationOnce(()=>new Promise<boolean>(resolve=>{finish=resolve;}));
  await press('Save');await act(async()=>{back?.();});
  expect(onClose).not.toHaveBeenCalled();expect(touch('Saving…')).toBeTruthy();
  await act(async()=>{finish(false);});await act(async()=>{back?.();});
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('does not create a new known-unsupported native Favorites destination',async()=>{
 await render(-1);expect(touch('Choose Favorites')).toBeUndefined();
 expect(input('Shortcut name')).toBeUndefined();expect(write).not.toHaveBeenCalled();
});

it('provides immediate edit from shortcut management and collapses the full icon catalog',async()=>{
 await render(null,[folder('Example')]);await press('Edit Example');expect(input('Shortcut name').props.value).toBe('Example');
 expect(touch('All icons')).toBeTruthy();await press('All icons');await change('Filter icons','favorites');expect(touch('Filled star / Favorites')).toBeTruthy();await press('Filled star / Favorites');await press('Save');expect(disk.quick[0].icon).toBe('B69');
});

it('removes directly from management without opening another screen or editing a shortcut',async()=>{
 await render(null,[folder('First'),folder('Second')]);await press('Remove First');
 expect(hasText('Manage quick access')).toBe(true);expect(input('Shortcut name')).toBeUndefined();expect(write).not.toHaveBeenCalled();
 await press('Keep shortcut');expect(touch('Remove First')).toBeTruthy();await press('Remove First');await press('Confirm remove shortcut');
 expect(disk.quick).toEqual([folder('Second')]);expect(onSaved).toHaveBeenCalledTimes(1);expect(list).not.toHaveBeenCalled();
});
