jest.mock('react-native',()=>({NativeModules:{DashboardNative:{hashHex:jest.fn(async()=> 'a'.repeat(64))}}}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{getPluginDirPath:jest.fn(async()=>'/private/plugin')},FileUtils:{makeDir:jest.fn(async()=>true),listFiles:jest.fn(async()=>[]),exists:jest.fn(),deleteFile:jest.fn()},PluginFileAPI:{generateNotePng:jest.fn(async()=>({success:true,result:true})),generateNoteTemplatePng:jest.fn(async()=>({success:true,result:true}))}}));
jest.mock('./supersearch/engine',()=>({unwrap:(r:any)=>r.success?r.result:null}));
import {FileUtils,PluginFileAPI} from 'sn-plugin-lib';
import {renderPagePreview} from './prettyPagePreview';
import type {ActivityPage} from './recentPageActivity';
const row:ActivityPage={path:'/storage/emulated/0/Note/Fixture.note',page:3,at:1,reason:'Added',starred:false,mtime:1};
it('renders zero-based page in SDK directory and checks existence',async()=>{
  (FileUtils.exists as jest.Mock).mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const image=await renderPagePreview(row,()=>true);
  expect(PluginFileAPI.generateNotePng).toHaveBeenCalledWith({notePath:row.path,page:2,times:1,pngPath:'/private/plugin/smartynote-page-previews-v2/'+'a'.repeat(64)+'_ink.png',type:0});
  expect(image?.ink).toContain('file:///private/plugin/');
  expect(image?.template).toContain('_template.png');
});
it('reports render refusal without exposing file contents or path',async()=>{
  (FileUtils.exists as jest.Mock).mockResolvedValue(false);
  (PluginFileAPI.generateNotePng as jest.Mock).mockResolvedValueOnce({success:false,result:false});
  await expect(renderPagePreview(row,()=>true)).rejects.toThrow('Ink render refused');
});
