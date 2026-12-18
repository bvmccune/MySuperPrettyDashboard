jest.mock('react-native',()=>{
 const store=new Map<string,string>();
 const scan=jest.fn(async()=>({pages:[],kws:[{kw:'Old',p:1}]}));
 return {NativeModules:{SuperSearchNative:{
  dataDir:async()=>'/cache',readText:async(p:string)=>store.get(p)??null,
  writeText:async(p:string,t:string)=>{store.set(p,t);return true;},
  listAll:async()=>'f\t42\t100\t/storage/emulated/0/Note/Test.note',
  scanNote:scan,scanNoteMetadata:scan,scanMark:jest.fn(),scanMarkMetadata:jest.fn()
 }}};
});
jest.mock('sn-plugin-lib',()=>({PluginCommAPI:{}}));
import {NativeModules} from 'react-native';
import {DEFAULT_SETTINGS,loadIndex,search,updateIndex} from './engine';

it('updates keyword browsing on explicit refresh even when path, mtime and byte count are unchanged',async()=>{
 const run=async(metadataOnly:boolean,fresh=false)=>updateIndex(await loadIndex(metadataOnly),DEFAULT_SETTINGS,{metadataOnly,fresh,onProgress:()=>{}});
 const browse=async()=>search(await run(true),'',{settings:DEFAULT_SETTINGS,mode:'keywords',when:{kind:'all'}}).keywords.map(h=>[h.t,h.p]);
 expect(await browse()).toEqual([['Old',1]]);
 NativeModules.SuperSearchNative.scanNote.mockResolvedValue({pages:[],kws:[{kw:'New',p:2}]});
 await run(false,true);
 expect(await browse()).toEqual([['New',2]]);
});
