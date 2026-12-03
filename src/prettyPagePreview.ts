/** SDK-private page previews, serial rendering and bounded generated-file cache. */
import {FileUtils,PluginFileAPI,PluginManager} from 'sn-plugin-lib';
import {NativeModules} from 'react-native';
import {unwrap} from './supersearch/engine';
import type {ActivityPage} from './recentPageActivity';
export type Preview={ink:string;template?:string};
let queue:Promise<unknown>=Promise.resolve();
async function render(row:ActivityPage,alive:()=>boolean):Promise<Preview|null>{
  if(!alive())return null;
  const base=await PluginManager.getPluginDirPath();
  if(typeof base!=='string'||!base.startsWith('/')||base==='/'||base.includes('..'))throw Error('Preview directory unavailable');
  const dir=base.replace(/\/+$/,'')+'/smartynote-page-previews-v2';
  try{await FileUtils.makeDir(dir);}catch{throw Error('Preview directory unavailable');}
  const key=await NativeModules.DashboardNative.hashHex('SHA-256',row.path+':'+row.mtime+':'+row.page);
  if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))throw Error('Preview key unavailable');
  const ink=dir+'/'+key+'_ink.png',template=dir+'/'+key+'_template.png';
  const raw:any=await FileUtils.listFiles(dir);
  const list=Array.isArray(raw)?raw:Array.isArray(raw?.result)?raw.result:null;
  if(!list)throw Error('Preview cache unavailable');
  const names=[...new Set<string>(list.map((e:any)=>typeof e==='string'?e:e?.path??e?.filePath??e?.absolutePath??e?.name??e?.fileName??'').filter((v:any)=>typeof v==='string').map((v:string)=>v.split('/').pop()??'').filter((v:string)=>/^[a-f0-9]{64}_(ink|template)\.png$/.test(v)))];
  for(const n of names.filter(n=>dir+'/'+n!==ink&&dir+'/'+n!==template).slice(0,Math.max(0,names.length-52))){
    if(!alive())return null;
    if(!await FileUtils.deleteFile(dir+'/'+n))throw Error('Preview cache full');
  }
  if(!alive())return null;
  const page=row.page-1;
  if(!await FileUtils.exists(ink)){
    if(typeof PluginFileAPI.generateNotePng!=='function')throw Error('Preview API unavailable');
    let result:unknown;
    try{result=await PluginFileAPI.generateNotePng({notePath:row.path,page,times:1,pngPath:ink,type:0});}catch{throw Error('Ink render failed');}
    if(!unwrap<boolean>(result))throw Error('Ink render refused');
    if(!await FileUtils.exists(ink))throw Error('Rendered file missing');
  }
  if(!alive())return null;
  let hasTemplate=false;
  try{
    hasTemplate=!!await FileUtils.exists(template);
    if(!hasTemplate&&typeof PluginFileAPI.generateNoteTemplatePng==='function'){
      hasTemplate=!!unwrap<boolean>(await PluginFileAPI.generateNoteTemplatePng(row.path,page,template))&&!!await FileUtils.exists(template);
    }
  }catch{}
  return {ink:'file://'+ink,...(hasTemplate?{template:'file://'+template}:{})};
}
export function renderPagePreview(row:ActivityPage,alive:()=>boolean):Promise<Preview|null>{
  const next=queue.catch(()=>{}).then(()=>render(row,alive));queue=next;return next;
}
