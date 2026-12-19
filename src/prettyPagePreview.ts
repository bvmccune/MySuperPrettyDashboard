/** SDK rendering with native, bounded housekeeping inside the host-private plugin directory. */
import {FileUtils,PluginFileAPI,PluginManager} from 'sn-plugin-lib';
import {NativeModules} from 'react-native';
import {unwrap} from './supersearch/engine';
export type PreviewRow={path:string;page:number;mtime:number;targetWidth?:number};
export type Preview={ink:string;template?:string};
let queue:Promise<unknown>=Promise.resolve();
type CachePaths={ink:string;template:string;hasInk:boolean;hasTemplate:boolean;verify:(suffix:'ink'|'template')=>Promise<boolean>};
function yes(value:unknown):boolean{return unwrap<boolean>(value)===true;}
/** Some firmware exposes the SDK plugin directory in a separate storage
 * context. Keep a private manifest of exact generated names there; do not
 * require listing an SDK-private directory or touch unrelated files. */
async function sdkCache(base:string,key:string):Promise<CachePaths>{
  const n=NativeModules.SuperSearchNative;
  const dir=base.replace(/\/+$/,'')+'/smartynote-page-previews-v4';
  const manifestPath=(await n.dataDir())+'/preview-manifest.json';
  const raw=await n.readText(manifestPath);
  let keys:string[]=[];
  if(raw!==null&&raw!==undefined){
    let parsed:any;
    try{parsed=JSON.parse(raw);}catch{throw Error('Preview manifest invalid');}
    if(!Array.isArray(parsed)||parsed.some(k=>typeof k!=='string'||!/^[a-f0-9]{64}$/.test(k))||parsed.length>26)throw Error('Preview manifest invalid');
    keys=[...new Set<string>(parsed)];
  }
  try{await FileUtils.makeDir(dir);}catch{throw Error('SDK preview directory creation failed');}
  const file=(k:string,suffix:string)=>dir+'/'+k+'_'+suffix+'.png';
  const exists=async(path:string)=>yes(await FileUtils.exists(path));
  const kept=keys.filter(k=>k!==key);
  while(kept.length>=26){
    const old=kept[0];
    for(const suffix of ['ink','template']){
      const target=file(old,suffix);
      if(await exists(target)){
        await FileUtils.deleteFile(target);
        if(await exists(target))throw Error('Preview cache full');
      }
    }
    kept.shift();
  }
  // Record before rendering so failures cannot leave untracked generated files.
  if(await n.writeText(manifestPath,JSON.stringify([...kept,key]))!==true)throw Error('Preview manifest save failed');
  const ink=file(key,'ink'),template=file(key,'template');
  return {ink,template,hasInk:await exists(ink),hasTemplate:await exists(template),verify:suffix=>exists(file(key,suffix))};
}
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
  let p:CachePaths;let sdk=false;
  try{
    const local=await n.prepareSdkPreview(base,key);
    p={...local,verify:suffix=>n.verifySdkPreview(base,key,suffix)};
  }catch{
    sdk=true;p=await sdkCache(base,key);
  }
  if(!alive())return null;
  const page=row.page-1;
  if(!p.hasInk){
    let result:unknown;
    try{result=await PluginFileAPI.generateNotePng({notePath:row.path,page,times:1,pngPath:p.ink,type:0});}catch{throw Error('Ink render failed');}
    if(!unwrap<boolean>(result))throw Error('Ink render refused');
    if(!await p.verify('ink'))throw Error('Rendered ink file missing');
  }
  if(!alive())return null;
  let hasTemplate=p.hasTemplate;
  try{
    if(!hasTemplate&&typeof PluginFileAPI.generateNoteTemplatePng==='function'){
      hasTemplate=!!unwrap<boolean>(await PluginFileAPI.generateNoteTemplatePng(row.path,page,p.template))&&await p.verify('template');
    }
  }catch{}
  let template=hasTemplate?'file://'+p.template:undefined;
  if(template&&alive()&&row.targetWidth&&typeof n.reduceTemplate==='function'){
    try{template=(await n.reduceTemplate(base,key,row.targetWidth,sdk))||template;}catch{}
  }
  return {ink:'file://'+p.ink,...(template?{template}:{})};
}
export function renderPagePreview(row:PreviewRow,alive:()=>boolean):Promise<Preview|null>{
  const next=queue.catch(()=>{}).then(()=>render(row,alive));queue=next;return next;
}
