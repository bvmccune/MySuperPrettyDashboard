/** Search preferences embedded in the plugin's Settings pane. */
import React,{useEffect,useRef,useState} from 'react';
import {Image,Pressable,Text,View} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {approvedIcon,ApprovedIcon} from '../approvedIcons';
import {DottedRule} from '../PrettyDivider';
import {BUILD_LABEL} from '../prettyBuild';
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
  const settings={...current,...applyUpdate(current)};
  await saveSettings(settings);
  for(const listener of settingsListeners)listener(settings);
  return settings;
 });
 settingsWrites=next;
 return next;
}

const text={fontSize:18,color:'#000',includeFontPadding:false} as const;
const small={fontSize:15,color:'#555',lineHeight:22,includeFontPadding:false} as const;
const plural=(n:number,word:string)=>`${n.toLocaleString()} ${word}${n===1?'':'s'}`;

export function SearchSettingsPane({onManageSymbols}:{onManageSymbols?:()=>void}){
 const [settings,setSettings]=useState<Settings>(DEFAULT_SETTINGS);
 const [loaded,setLoaded]=useState(false),[saving,setSaving]=useState(false),[refreshing,setRefreshing]=useState(false);
 const [index,setIndex]=useState<Index|null>(null),[help,setHelp]=useState(false),[maintenance,setMaintenance]=useState(false);
 const [status,setStatus]=useState(''),[progress,setProgress]=useState(''),[loadVisit,setLoadVisit]=useState(0);
 const [inkAsk,setInkAsk]=useState<{pages:number;per:number}|null>(null);
 const live=useRef(true),writeLock=useRef(false),refreshLock=useRef(false),cancel=useRef(false);
 const inkAnswer=useRef<((answer:boolean)=>void)|null>(null);
 const apply=(value:Settings)=>{if(live.current)setSettings(value);};
 useEffect(()=>{
  live.current=true;setLoaded(false);setStatus('');
  let current=true,receivedUpdate=false;
  void readSearchSettings().then(value=>{if(current&&live.current){if(!receivedUpdate)apply(value);setLoaded(true);}}).catch(()=>{if(current&&live.current)setStatus('Search settings could not be read. Retry.');});
  void loadIndex().then(value=>{if(current&&live.current)setIndex(value);}).catch(()=>{});
  const stop=observeSearchSettings(value=>{if(current&&live.current){receivedUpdate=true;apply(value);}});
  return()=>{current=false;live.current=false;cancel.current=true;inkAnswer.current?.(false);inkAnswer.current=null;stop();};
 },[loadVisit]);

 async function change(patch:Partial<Settings>){
  if(!loaded||writeLock.current||refreshLock.current)return;
  writeLock.current=true;setSaving(true);setStatus('');
  try{
   // The merge waits inside the queue, so a rapid return to Search cannot
   // overwrite this preference with an earlier complete settings snapshot.
   const next=await persistSearchSettings(patch);apply(next);
  }catch{if(live.current)setStatus('Search settings could not be saved. Please retry.');}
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
   const before=await loadIndex();
   const open=await currentFile();
   let chosenInk:boolean|undefined;
   const next=await updateIndex(before,preferences,{
    fresh:true,openFile:open,
    isCancelled:()=>!live.current||cancel.current,
    onProgress:(what,done,total)=>{if(live.current)setProgress(total?`${what} ${done} / ${total}`:what);},
    onReady:value=>{if(live.current)setIndex(value);},
    decideInk:(pages,per)=>new Promise<boolean>(resolve=>{
     if(!live.current||cancel.current){resolve(false);return;}
     inkAnswer.current=answer=>{chosenInk=answer;resolve(answer);};setInkAsk({pages,per});
    }),
   });
   if(!cancel.current&&chosenInk!==undefined){
    const latest=await persistSearchSettings({pdfInk:chosenInk});apply(latest);
   }else if(!cancel.current&&preferences.pdfInk===null&&inkCounts(next).total){
    const latest=await persistSearchSettings({pdfInk:true});apply(latest);
   }
   if(live.current){setIndex(next);setStatus(cancel.current?'Refresh cancelled. Completed results were retained.':'Search index refreshed.');}
   if(!cancel.current)for(const listener of indexListeners)listener();
  }catch(e:any){if(live.current)setStatus(e?.message==='File access is required. Allow access and retry.'?e.message:'Search index could not be refreshed. Completed results were retained; retry when ready.');}
  finally{refreshLock.current=false;inkAnswer.current=null;if(live.current){setRefreshing(false);setProgress('');setInkAsk(null);}}
 }

 const blocked=!loaded||saving||refreshing;
 const info=index?indexStats(index):null,counts=index?inkCounts(index):null;
 const section=(label:string)=><Text style={{...text,marginTop:20,marginBottom:8}}>{label}</Text>;
 const row=(label:string,icon:ApprovedIcon,onPress:()=>void,disabled=blocked)=><View style={{position:'relative'}}><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{flexDirection:'row',alignItems:'center',minHeight:52,gap:12,opacity:disabled?.4:1}}><Image source={approvedIcon(icon)} style={{width:25,height:25}}/><Text style={{...text,flex:1}}>{label}</Text><Image source={approvedIcon('B22')} style={{width:18,height:18}}/></Pressable><DottedRule/></View>;
 const option=(label:string,description:string,on:boolean,onPress:()=>void)=><View style={{position:'relative',paddingVertical:10}}><Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked:on,disabled:blocked}} disabled={blocked} onPress={onPress} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:44,opacity:blocked?.4:1}}><View style={{flex:1}}><Text style={text}>{label}</Text><Text style={small}>{description}</Text></View><Image source={approvedIcon(on?'B61':'B60')} style={{width:25,height:25}}/></Pressable><DottedRule/></View>;
 const answer=(value:boolean)=>{const resolve=inkAnswer.current;inkAnswer.current=null;setInkAsk(null);resolve?.(value);};
 const stopRefresh=()=>{cancel.current=true;answer(false);};
 return <View testID="search-settings-pane">
  {!loaded&&!status&&<Text style={small}>Reading search settings…</Text>}
  {!!status&&<Text accessibilityRole="alert" style={{...small,color:'#000',marginBottom:10}}>{status}</Text>}
  {!loaded&&!!status&&row('Retry search settings','B06',()=>setLoadVisit(v=>v+1),false)}
  {option('Recognize handwriting on PDFs and books',counts?`${plural(counts.total,'page')} with handwriting; ${counts.left} remaining.`:'Read handwritten annotations with native recognition.',settings.pdfInk!==false,()=>void change({pdfInk:settings.pdfInk===false}))}
  {option('Include newly added pages','Include added pages when a selected date range has no recorded writing date.',settings.added,()=>void change({added:!settings.added}))}
  {section('Numeric dates')}
  {[{monthFirst:true,label:'Month first (11/21)'},{monthFirst:false,label:'Day first (21/11)'}].map(value=><View key={value.label} style={{position:'relative'}}><Pressable accessibilityRole="radio" accessibilityLabel={value.label} accessibilityState={{checked:settings.monthFirst===value.monthFirst,disabled:blocked}} disabled={blocked} onPress={()=>void change({monthFirst:value.monthFirst})} style={{flexDirection:'row',alignItems:'center',minHeight:50,gap:12,opacity:blocked?.4:1}}><Image source={approvedIcon(settings.monthFirst===value.monthFirst?'B59':'B58')} style={{width:25,height:25}}/><Text style={text}>{value.label}</Text></Pressable><DottedRule/></View>)}
  {onManageSymbols&&<>{section('Symbols')}{row('Symbol management','A01',onManageSymbols,refreshing)}</>}
  {section('Advanced')}
  {row(maintenance?'Hide index maintenance':'Index maintenance',maintenance?'B28':'B27',()=>setMaintenance(value=>!value),false)}
  {maintenance&&<>
   {row('Refresh search index','B06',()=>void refreshIndex())}
   {row('Clear recent searches','B47',()=>void change({recent:[]}))}
   {info&&<Text style={{...small,marginTop:10}}>{plural(info.notebooks,'notebook')} · {plural(info.pages,'page')} · {plural(info.files,'file or folder')}</Text>}
  </>}
  {refreshing&&<View style={{paddingVertical:12}}><Text style={small}>{progress||'Refreshing search index…'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cancel search index refresh" onPress={stopRefresh} style={{minHeight:44,justifyContent:'center'}}><Text style={text}>Cancel refresh</Text></Pressable></View>}
  {inkAsk&&<View style={{borderWidth:1,borderColor:'#999',padding:12,gap:8}}><Text style={text}>Read handwritten PDF annotations?</Text><Text style={small}>{plural(inkAsk.pages,'page')} · about {Math.max(1,Math.round(inkAsk.pages*inkAsk.per/60000))} minutes. Other indexed results are retained.</Text><View style={{flexDirection:'row',gap:18}}>{[true,false].map(value=><Pressable key={String(value)} accessibilityRole="button" accessibilityLabel={value?'Read annotations':'Not now'} onPress={()=>answer(value)} style={{minHeight:44,justifyContent:'center'}}><Text style={text}>{value?'Read annotations':'Not now'}</Text></Pressable>)}</View></View>}
  {section('About')}
  {row(help?'Hide search help':'Search help',help?'B28':'B27',()=>setHelp(value=>!value),false)}
  {help&&<Text style={{...small,paddingVertical:12}}>Search file names, recognized notebook handwriting, typed text, keywords, headings, stars, symbols and dates. Standard notebooks do not store recognized handwriting or writing timestamps. PDFs and books support annotation search, not their printed text. Dates mentioned in content are distinct from recorded page dates. Search indexes stay on the device.</Text>}
  <Text style={{...small,marginTop:18}}>SmartyNote {BUILD_LABEL} · Based on SuperSearch by weedwhitesandwine · MIT license</Text>
 </View>;
}
