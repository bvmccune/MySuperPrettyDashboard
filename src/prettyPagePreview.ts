/** SDK rendering with native, bounded housekeeping inside the host-private plugin directory. */
import {PluginFileAPI,PluginManager} from 'sn-plugin-lib';
import {NativeModules} from 'react-native';
import {unwrap} from './supersearch/engine';
export type PreviewRow={path:string;page:number;mtime:number};
export type Preview={ink:string;template?:string};
let queue:Promise<unknown>=Promise.resolve();
async function render(row:PreviewRow,alive:()=>boolean):Promise<Preview|null>{
  if(!alive())return null;
  if(!/\.note$/i.test(row.path))throw Error('Preview not supported for this file type');
  if(typeof PluginFileAPI.generateNotePng!=='function')throw Error('Preview API unavailable');
  const base=await PluginManager.getPluginDirPath();
  if(typeof base!=='string'||!base.startsWith('/')||base==='/'||base.includes('..'))throw Error('SDK preview directory unavailable');
  const key=await NativeModules.DashboardNative.hashHex('SHA-256',row.path+':'+row.mtime+':'+row.page);
  if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))throw Error('Preview key unavailable');
  const n=NativeModules.SuperSearchNative;
  if(typeof n?.prepareSdkPreview!=='function')throw Error('Preview bridge unavailable');
  const p=await n.prepareSdkPreview(base,key);
  if(!alive())return null;
  const page=row.page-1;
  if(!p.hasInk){
    let result:unknown;
    try{result=await PluginFileAPI.generateNotePng({notePath:row.path,page,times:1,pngPath:p.ink,type:0});}catch{throw Error('Ink render failed');}
    if(!unwrap<boolean>(result))throw Error('Ink render refused');
    if(!await n.verifySdkPreview(base,key,'ink'))throw Error('Rendered ink file missing');
  }
  if(!alive())return null;
  let hasTemplate=p.hasTemplate;
  try{
    if(!hasTemplate&&typeof PluginFileAPI.generateNoteTemplatePng==='function'){
      hasTemplate=!!unwrap<boolean>(await PluginFileAPI.generateNoteTemplatePng(row.path,page,p.template))&&await n.verifySdkPreview(base,key,'template');
    }
  }catch{}
  return {ink:'file://'+p.ink,...(hasTemplate?{template:'file://'+p.template}:{})};
}
export function renderPagePreview(row:PreviewRow,alive:()=>boolean):Promise<Preview|null>{
  const next=queue.catch(()=>{}).then(()=>render(row,alive));queue=next;return next;
}
