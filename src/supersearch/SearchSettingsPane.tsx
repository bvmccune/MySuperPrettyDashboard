/** Search preferences embedded in the plugin's Settings pane. */
import React,{useEffect,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {NativeButton,NativeToggle,NATIVE_SMALL,NATIVE_TEXT} from '../PrettyNativeControls';
import {currentFile,DEFAULT_SETTINGS,Index,indexStats,inkCounts,loadIndex,loadSettings,saveSettings,Settings,updateIndex} from './engine';

// A Settings window can sit over a live Search visit. Notify that visit without
// remounting it or replacing its query, scope, view and filters.
const settingsListeners=new Set<(settings:Settings)=>void>();
const indexListeners=new Set<()=>void>();
export function observeSearchSettings(listener:(settings:Settings)=>void):()=>void{
 settingsListeners.add(listener);return()=>{settingsListeners.delete(listener);};
}
export function observeSearchIndex(listener:()=>void):()=>void{
 indexListeners.add(listener);return()=>{indexListeners.delete(listener);};
}
export type SearchSettingsUpdate=Partial<Settings>|((current:Settings)=>Partial<Settings>);
let settingsWrites:Promise<unknown>=Promise.resolve();
/** Read only after earlier UI writes, including saves from a closed pane. */
export async function readSearchSettings():Promise<Settings>{
 await settingsWrites.catch(()=>{});
 return loadSettings();
}
/** Serialize the merge as well as the write; queued callers own only their patch. */
export function persistSearchSettings(update:SearchSettingsUpdate):Promise<Settings>{
 const applyUpdate=typeof update==='function'?update:()=>({...update,...(update.recent?{recent:[...update.recent]}:{})});
 const next=settingsWrites.catch(()=>{}).then(async()=>{
  const current=await loadSettings();
  const settings={...current,...applyUpdate(current),monthFirst:true};
  await saveSettings(settings);
  for(const listener of settingsListeners)listener(settings);
  return settings;
 });
 settingsWrites=next;
 return next;
}

const plural=(n:number,word:string)=>`${n.toLocaleString('en-US')} ${word}${n===1?'':'s'}`;

/** Content only. The parent owns the Settings rail and scroll surface. */
export function SearchSettingsPane(){
 const [settings,setSettings]=useState<Settings>(DEFAULT_SETTINGS);
 const [loaded,setLoaded]=useState(false),[saving,setSaving]=useState(false),[refreshing,setRefreshing]=useState(false);
 const [index,setIndex]=useState<Index|null>(null),[status,setStatus]=useState(''),[progress,setProgress]=useState(''),[loadVisit,setLoadVisit]=useState(0);
 const live=useRef(true),writeLock=useRef(false),refreshLock=useRef(false),cancel=useRef(false);
 const apply=(value:Settings)=>{if(live.current)setSettings(value);};
 useEffect(()=>{
  live.current=true;setLoaded(false);setStatus('');
  let current=true,receivedUpdate=false;
  void readSearchSettings().then(value=>{if(current&&live.current){if(!receivedUpdate)apply(value);setLoaded(true);}}).catch(()=>{if(current&&live.current)setStatus('Search settings could not be read. Retry.');});
  void loadIndex().then(value=>{if(current&&live.current)setIndex(value);}).catch(()=>{});
  const stop=observeSearchSettings(value=>{if(current&&live.current){receivedUpdate=true;apply(value);}});
  return()=>{current=false;live.current=false;cancel.current=true;stop();};
 },[loadVisit]);
 async function change(patch:Partial<Settings>){
  if(!loaded||writeLock.current||refreshLock.current)return;
  writeLock.current=true;setSaving(true);setStatus('');
  try{apply(await persistSearchSettings(patch));}
  catch{if(live.current)setStatus('Search settings could not be saved. Please retry.');}
  finally{writeLock.current=false;if(live.current)setSaving(false);}
 }
 async function refreshIndex(){
  if(!loaded||writeLock.current||refreshLock.current)return;
  refreshLock.current=true;cancel.current=false;setRefreshing(true);setStatus('');setProgress('Checking file access…');
  try{
   const permission='plugin.permission.FILE:READ';
   if(typeof PluginManager.hasPermission==='function'){
    let granted=await PluginManager.hasPermission(permission);
    if(granted!==1&&granted!==2)granted=await PluginManager.requestPermission(permission,'SmartyNote reads saved notebooks and documents to refresh Search.');
    if(granted!==1&&granted!==2)throw Error('File access is required. Allow access and retry.');
   }
   if(!live.current||cancel.current)return;
   const preferences=await readSearchSettings();apply(preferences);
   const before=await loadIndex(),open=await currentFile();
   if(!live.current||cancel.current)return;
   // The one explicit switch supplies consent. An undecided legacy value is
   // off; never start OCR or present a second annotation preference here.
   const next=await updateIndex(before,{...preferences,pdfInk:preferences.pdfInk===true},{
    fresh:true,openFile:open,isCancelled:()=>!live.current||cancel.current,
    onProgress:(what,done,total)=>{if(live.current)setProgress(total?`${what} ${done} / ${total}`:what);},
    onReady:value=>{if(live.current)setIndex(value);},
   });
   if(live.current){setIndex(next);setStatus(cancel.current?'Refresh cancelled. Completed results were retained.':'Search index refreshed.');}
   if(!cancel.current)for(const listener of indexListeners)listener();
  }catch(e:any){if(live.current)setStatus(e?.message==='File access is required. Allow access and retry.'?e.message:'Search index could not be refreshed. Completed results were retained; retry when ready.');}
  finally{refreshLock.current=false;if(live.current){setRefreshing(false);setProgress('');}}
 }
 const blocked=!loaded||saving||refreshing;
 const info=index?indexStats(index):null,counts=index?inkCounts(index):null;
 return <View testID="search-settings-pane">
  {!loaded&&!status&&<Text style={NATIVE_SMALL}>Reading search settings…</Text>}
  {!!status&&<Text accessibilityRole="alert" style={{...NATIVE_SMALL,color:'#000',marginBottom:12}}>{status}</Text>}
  {!loaded&&!!status&&<NativeButton label="Retry search settings" icon="B06" onPress={()=>setLoadVisit(v=>v+1)}/>}
  <NativeToggle label="Recognize handwritten annotations in PDFs and books" value={settings.pdfInk===true} onChange={value=>void change({pdfInk:value})} disabled={blocked}
   description={counts?`${plural(counts.total,'page')} with handwriting; ${counts.left} remaining.`:undefined}
   help="Make handwritten PDF and book annotations searchable. Printed document text is not recognized. Initial recognition can take time; progress and Cancel stay here. Turning this off stops further recognition; unchanged indexed annotations remain searchable. This is one preference, not a separate annotation-consent option."/>
  <NativeToggle label="Close matches" value={settings.fuzzy} onChange={value=>void change({fuzzy:value})} disabled={blocked}/>
  <NativeToggle label="Newest first by default" value={settings.sort==='newest'} onChange={value=>void change({sort:value?'newest':'best'})} disabled={blocked}/>
  <NativeToggle label="Include newly added pages"  value={settings.added} onChange={value=>void change({added:value})} disabled={blocked}
   help="Use newly added-page evidence for a selected date range when no recorded writing date is available. This does not control whether a file is added to the index and is independent of PDF annotation recognition."/>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:14,marginTop:24}}>
   <NativeButton label="Refresh search index" icon="B06" onPress={()=>void refreshIndex()} disabled={blocked}/>
   <NativeButton label="Clear recent searches" icon="B47" onPress={()=>void change({recent:[]})} disabled={blocked}/>
  </View>
  {refreshing&&<View style={{paddingVertical:20}}><Text accessibilityRole="progressbar" accessibilityLabel={progress||'Refreshing search index'} style={NATIVE_TEXT}>{progress||'Refreshing search index…'}</Text><View style={{alignSelf:'flex-start',marginTop:12}}><NativeButton label="Cancel search index refresh" onPress={()=>{cancel.current=true;}}/></View></View>}
  {info&&<Text style={{...NATIVE_SMALL,marginTop:18}}>{plural(info.notebooks,'notebook')} · {plural(info.pages,'page')} · {plural(info.files,'file or folder')}</Text>}
 </View>;
}
