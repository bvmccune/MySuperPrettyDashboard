import React,{useEffect,useState} from 'react';
import {NativeModules,Image,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {ROOTS} from './engine';
import {PrettyScreenHeader} from '../PrettyScreen';
import {approvedIcon} from '../approvedIcons';
import {dashboardFont} from '../prettyDesign';
import {DottedRule} from '../PrettyDivider';
type Entry={path:string;name:string;isDir:boolean};
const label=(p:string)=>p.split('/').pop()??p;
export function SearchFolderScope({initial,notebooksOnly,onCancel,onSelect,inline=false}:{initial:string|null;notebooksOnly:boolean;onCancel:()=>void;onSelect:(path:string|null)=>void;inline?:boolean}){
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
 const row=(name:string,press:()=>void,arrow=false)=><View key={name}><TouchableOpacity accessibilityRole="button" accessibilityLabel={name} onPress={press} style={{minHeight:58,flexDirection:'row',alignItems:'center',paddingHorizontal:18}}><Image source={approvedIcon('B02')} style={{width:24,height:24,marginRight:12}}/><Text style={{flex:1,fontFamily:dashboardFont(500),fontSize:20,color:'#000'}}>{name}</Text>{arrow&&<Image source={approvedIcon('B22')} style={{width:22,height:22}}/>}</TouchableOpacity><DottedRule/></View>;
 const content=<>{row('All folders',()=>onSelect(null))}
 {dir&&row('Up one folder',()=>setDir(roots.includes(dir)?null:dir.slice(0,dir.lastIndexOf('/'))))}
 {dir&&<Text style={{fontFamily:dashboardFont(500),fontSize:18,color:'#000',padding:18}}>{dir.replace(/^\/storage\/emulated\/0\//,'')}</Text>}
 {!dir?roots.map(r=>row('Open folder '+label(r),()=>setDir(r),true)):error?row('Retry folder read',()=>setRetry(n=>n+1)):loaded!==dir?<Text style={{padding:18,color:'#000'}}>Reading folders…</Text>:entries.map(e=>row('Open folder '+e.name,()=>setDir(e.path),true))}
 </>;
 const use=()=>{if(dir&&loaded===dir)onSelect(dir);};
 return inline?<View style={{borderWidth:1,borderColor:'#111',marginVertical:10,padding:10}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel folder selection" onPress={onCancel} style={{padding:12}}><Text style={{fontFamily:dashboardFont(500),fontSize:19,color:'#000'}}>Cancel</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel="Use folder" disabled={!dir||loaded!==dir} onPress={use} style={{padding:12,opacity:!dir||loaded!==dir ? .4:1}}><Text style={{fontFamily:dashboardFont(500),fontSize:19,color:'#000'}}>Use folder</Text></TouchableOpacity></View>{content}</View>:<View style={{flex:1,backgroundColor:'#fff'}}><PrettyScreenHeader title="Folder scope" left={{label:'Cancel',icon:'B57',onPress:onCancel}} right={{label:'Use folder',disabled:!dir||loaded!==dir,onPress:use}}/><ScrollView>{content}</ScrollView></View>;
}
