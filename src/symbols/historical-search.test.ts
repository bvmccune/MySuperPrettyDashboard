jest.mock('react-native',()=>{let disk:string|null=null;return {NativeModules:{DashboardNative:{
 loadSymbolIndex:jest.fn(async()=>disk),saveSymbolIndex:jest.fn(async(v:string)=>{disk=v;return true;}),symbolFileStamp:jest.fn(async()=> '1:100')
 }}};});
jest.mock('sn-plugin-lib',()=>({PluginCommAPI:{getCurrentFilePath:jest.fn(async()=>'/storage/emulated/0/Note/Other.note'),getCurrentPageNum:jest.fn(async()=>0)},PluginFileAPI:{},PluginNoteAPI:{}}));
jest.mock('../scanner',()=>({discoverSymbolNotes:jest.fn(async()=>({files:[],truncated:false})),flushCurrentNote:jest.fn(async()=>null)}));
jest.mock('../notepage',()=>({readSymbolPageRevs:jest.fn(async()=>[{page:0,rev:'p:one'}])}));
jest.mock('./page-reader',()=>({readPage:jest.fn()}));
jest.mock('./runtime',()=>({list:jest.fn(async()=>[{...require('../../tests/symbol-fixtures.cjs').boxed,registerKeyword:false,searchable:true}])}));
import {NativeModules} from 'react-native';
import {cachedSymbolHits,refreshConvertedSymbolPage,historicalSearch} from './historical-search';
import {discoverSymbolNotes} from '../scanner';
const {readPage}=require('./page-reader');
const native=NativeModules.DashboardNative;
const path='/storage/emulated/0/Note/Example.note';
const box=[{x:20,y:20},{x:40,y:20},{x:60,y:20},{x:60,y:40},{x:60,y:60},{x:40,y:60},{x:20,y:60},{x:20,y:40},{x:20,y:20}];
it('reindexes a converted closed notebook for private symbol search without a full historical scan',async()=>{
 readPage.mockResolvedValue([box,[{x:28,y:28},{x:52,y:52}],[{x:52,y:28},{x:28,y:52}]].map(points=>({points})));
 expect(await refreshConvertedSymbolPage({path,page:0},()=>false)).toBe(true);
 expect(await cachedSymbolHits()).toEqual([{keyword:'SS0001',file:path,page:1,mtime:1}]);
 expect(discoverSymbolNotes).not.toHaveBeenCalled();
 expect(readPage).toHaveBeenCalledTimes(1);
 expect(await refreshConvertedSymbolPage({path,page:0},()=>false)).toBe(true);
 expect(readPage).toHaveBeenCalledTimes(1);
});
it('never overwrites a private symbol index after a transient read failure',async()=>{
 native.loadSymbolIndex.mockRejectedValueOnce(Error('Unavailable'));
 const writes=native.saveSymbolIndex.mock.calls.length;
 await expect(historicalSearch(()=>false,()=>{})).rejects.toThrow('Unavailable');
 expect(native.saveSymbolIndex.mock.calls).toHaveLength(writes);
});
