jest.mock('react-native',()=>({NativeModules:{DashboardNative:{hashHex:jest.fn(async()=> 'a'.repeat(64))},SuperSearchNative:{prepareSdkPreview:jest.fn(async()=>({ink:'/private/plugin/smartynote-page-previews-v3/'+'a'.repeat(64)+'_ink.png',template:'/private/plugin/smartynote-page-previews-v3/'+'a'.repeat(64)+'_template.png',hasInk:false,hasTemplate:false})),verifySdkPreview:jest.fn(async()=>true),dataDir:jest.fn(async()=>'/private/index'),readText:jest.fn(async()=>null),writeText:jest.fn(async()=>true)}}}));
jest.mock('sn-plugin-lib',()=>({PluginManager:{getPluginDirPath:jest.fn(async()=>'/private/plugin')},FileUtils:{listFiles:jest.fn(async()=>null),makeDir:jest.fn(async()=>true),exists:jest.fn(),deleteFile:jest.fn(async()=>true)},PluginFileAPI:{generateNotePng:jest.fn(async()=>({success:true,result:true})),generateNoteTemplatePng:jest.fn(async()=>({success:true,result:true}))}}));
jest.mock('./supersearch/engine',()=>({unwrap:(r:any)=>r&&typeof r==='object'&&'result' in r?r.success===false?null:r.result:r}));
import {NativeModules} from 'react-native';
import {FileUtils,PluginFileAPI} from 'sn-plugin-lib';
import {renderPagePreview} from './prettyPagePreview';
const row={path:'/storage/emulated/0/Note/Fixture.note',page:3,mtime:1};
it('renders zero-based page without invoking the unsupported SDK directory listing',async()=>{
 const image=await renderPagePreview(row,()=>true);
 expect(FileUtils.listFiles).not.toHaveBeenCalled();
 expect(NativeModules.SuperSearchNative.prepareSdkPreview).toHaveBeenCalledWith('/private/plugin','a'.repeat(64));
 expect(PluginFileAPI.generateNotePng).toHaveBeenCalledWith({notePath:row.path,page:2,times:1,pngPath:'/private/plugin/smartynote-page-previews-v3/'+'a'.repeat(64)+'_ink.png',type:0});
 expect(image?.ink).toContain('file:///private/plugin/');expect(image?.template).toContain('_template.png');
});
it('reports render refusal without exposing file contents or path',async()=>{
 (PluginFileAPI.generateNotePng as jest.Mock).mockResolvedValueOnce({success:false,result:false});
 await expect(renderPagePreview(row,()=>true)).rejects.toThrow('Ink render refused');
});
it('reports missing render output',async()=>{
 NativeModules.SuperSearchNative.verifySdkPreview.mockResolvedValueOnce(false);
 await expect(renderPagePreview(row,()=>true)).rejects.toThrow('Rendered ink file missing');
});

it('renders with a bounded manifest when the SDK directory cannot be listed natively',async()=>{
 NativeModules.SuperSearchNative.prepareSdkPreview.mockRejectedValueOnce(Error('private SDK context'));
 (FileUtils.exists as jest.Mock).mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockResolvedValueOnce(true);
 const image=await renderPagePreview(row,()=>true);
 expect(FileUtils.listFiles).not.toHaveBeenCalled();
 expect(NativeModules.SuperSearchNative.writeText).toHaveBeenCalledWith('/private/index/preview-manifest.json',JSON.stringify(['a'.repeat(64)]));
 expect(image?.ink).toContain('smartynote-page-previews-v4/');
 expect(image?.template).toContain('_template.png');
});
it('reduces templates at display pixel width without replacing the ink image',async()=>{
 const bridge=NativeModules.SuperSearchNative;
 bridge.reduceTemplate=jest.fn(async()=> 'data:image/png;base64,AA==');
 const image=await renderPagePreview({...row,targetWidth:317},()=>true);
 expect(bridge.reduceTemplate).toHaveBeenCalledWith('/private/plugin','a'.repeat(64),317,false);
 expect(image?.template).toBe('data:image/png;base64,AA==');
 expect(image?.ink).toContain('_ink.png');
 bridge.reduceTemplate.mockResolvedValueOnce(null);
 const fallback=await renderPagePreview({...row,targetWidth:317},()=>true);
 expect(fallback?.template).toContain('_template.png');
});
