import {FolderPath,FolderRoots} from '../FolderPath';
import {PrettyWindow} from '../PrettyWindow';
import React,{useEffect,useState} from 'react';
import {NativeModules,ScrollView,Image,Text,TouchableOpacity,View} from 'react-native';
import {ROOTS} from './engine';
import {SCREEN_FONT} from '../PrettyScreen';
import {approvedIcon} from '../approvedIcons';
import {DottedRule} from '../PrettyDivider';
type Entry={path:string;name:string;isDir:boolean};
const label=(p:string)=>p.split('/').pop()??p;
/** Folder selection for result lists. */
export function SearchFolderScope({initial,notebooksOnly,onCancel,onSelect}:{initial:string|null;notebooksOnly:boolean;onCancel:()=>void;onSelect:(path:string|null)=>void}){
 const roots=notebooksOnly?ROOTS.filter(p=>/\/(Note|Document)$/.test(p)):ROOTS;
 const [dir,setDir]=useState<string|null>(()=>initial&&roots.some(r=>initial===r||initial.startsWith(r+'/'))?initial:null);
 const [entries,setEntries]=useState<Entry[]>([]),[loaded,setLoaded]=useState<string|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
   let live=true;setEntries([]);setLoaded(null);setError(false);
   if(dir)Promise.resolve().then(()=>NativeModules.DashboardNative.listDir(dir)).then((rows:Entry[])=>{
     if(!live)return;
     setEntries(rows.filter(e=>e.isDir&&e.path===dir+'/'+e.name&&e.name!=='.'&&e.name!=='..'&&!e.name.startsWith('.')&&!e.name.includes('/')&&!(dir.endsWith('/MyStyle')&&e.name==='Plugins')).sort((a,b)=>a.name.localeCompare(b.name)));
     setLoaded(dir);
   }).catch(()=>{if(live)setError(true)});
   return()=>{live=false};
 },[dir,retry]);
 const row=(name:string,press:()=>void,arrow=false)=><View key={name}><TouchableOpacity accessibilityRole="button" accessibilityLabel={name} onPress={press} style={{minHeight:58,flexDirection:'row',alignItems:'center',paddingHorizontal:18}}><Image source={approvedIcon('B02')} style={{width:24,height:24,marginRight:12}}/><Text style={{flex:1,fontFamily:SCREEN_FONT,fontSize:20,color:'#000'}}>{name.replace(/^Open folder /,'')}</Text>{arrow&&<Image source={approvedIcon('B22')} style={{width:22,height:22}}/>}</TouchableOpacity><DottedRule/></View>;
 return <View style={{flex:1,padding:16}}>
   <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center'}}>
    <FolderRoots roots={roots.slice(0,3)} activeRoot={roots.find(r=>dir===r||dir?.startsWith(r+'/'))} setDir={setDir}/>
    <View style={{flexGrow:1}}/><TouchableOpacity accessibilityRole="button" accessibilityLabel="Use folder" disabled={!dir||loaded!==dir} onPress={()=>{if(dir&&loaded===dir)onSelect(dir);}} style={{padding:12,opacity:!dir||loaded!==dir ? .4:1}}><Text style={{fontFamily:SCREEN_FONT,fontSize:19,color:'#000'}}>Use folder</Text></TouchableOpacity>
   </View>
   {dir&&<FolderPath dir={dir} setDir={path=>setDir(path==='/storage/emulated/0'?null:path)}/>}
   {row('All folders',()=>onSelect(null))}
   <ScrollView style={{flex:1}}>
    {!dir?roots.map(r=>row('Open folder '+label(r),()=>setDir(r),true)):error?row('Retry folder read',()=>setRetry(n=>n+1)):loaded!==dir?<Text style={{padding:18,color:'#000'}}>Reading folders…</Text>:entries.map(e=>row('Open folder '+e.name,()=>setDir(e.path),true))}
   </ScrollView>
<View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel folder selection" onPress={onCancel} style={{padding:12}}><Text style={{fontFamily:SCREEN_FONT,fontSize:19,color:'#000'}}>Cancel</Text></TouchableOpacity></View></View>;
}

export function FolderWindow({initial,onCancel,onSelect}:{initial:string|null;onCancel:()=>void;onSelect:(path:string|null)=>void}){
 return <PrettyWindow title="Choose folder" widthFraction={.76} heightFraction={.76} onClose={onCancel}><SearchFolderScope initial={initial} notebooksOnly={false} onCancel={onCancel} onSelect={onSelect}/></PrettyWindow>;
}
