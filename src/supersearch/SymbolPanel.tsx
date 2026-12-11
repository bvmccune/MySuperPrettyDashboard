import React,{useEffect,useRef,useState} from 'react';
import {View,Text,Pressable,Alert,Image,NativeModules} from 'react-native';
import {PluginCommAPI} from 'sn-plugin-lib';
import {approvedIcon} from '../approvedIcons';
import {DottedRule} from '../PrettyDivider';
import {LONG_PRESS_MS} from '../prettyDesign';
import {SymbolSettings} from './SymbolSettings';
import {SymbolTasks} from './SymbolTasks';
import {reconcileCurrentPage} from '../symbols/owned-keywords';
import {registerHistoricalHits} from '../symbols/historical-register';
import {convertHistoricalSymbols} from '../symbols/historical-convert';
import {historicalSearch} from '../symbols/historical-search';
import {KeywordHit} from '../scanner';
import {SymbolIcon,SymbolTeacher,SymbolDefinition,InkStroke} from './SymbolTeacher';
const runtime=require('../symbols/runtime');
const textStyle={fontSize:20,color:'#000'};

/** Content for Plugin Settings → Symbols; the Settings screen supplies its header and scrolling. */
export function SymbolPreferencesPane({onManageLibrary,refreshKey=0}:{onManageLibrary:()=>void;refreshKey?:number}){
 const [enabled,setEnabled]=useState<boolean>(()=>runtime.snapshot().enabled),[symbols,setSymbols]=useState<SymbolDefinition[]>([]);
 const [available,setAvailable]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[visit,setVisit]=useState(0);
 const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let active=true;setLoading(true);setAvailable(false);setStatus('');
  void runtime.list().then((list:SymbolDefinition[])=>{if(active){setSymbols(list);setEnabled(runtime.snapshot().enabled);setAvailable(true);}})
   .catch(()=>{if(active){setSymbols([]);setStatus('Private symbol library unavailable. Reload to try again.');}})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[refreshKey,visit]);
 async function updateRecognition(value:boolean){
  if(lock.current||!available||!alive.current)return;
  lock.current=true;setBusy(true);setStatus('');
  try{await runtime.setEnabled(value);if(alive.current)setEnabled(runtime.snapshot().enabled);}
  catch{if(alive.current){setEnabled(runtime.snapshot().enabled);setStatus('Unable to save recognition preference.');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function toggleRecognition(){
  if(enabled){void updateRecognition(false);return;}
  Alert.alert('Enable symbol recognition?','Recognized symbols can register native keywords in internal notebooks according to each symbol’s settings. No handwriting is uploaded by this feature.',[{text:'Cancel'},{text:'Enable',onPress:()=>void updateRecognition(true)}]);
 }
 return <View testID="symbol-preferences-pane">
  <Pressable disabled={!available||busy} accessibilityRole="checkbox" accessibilityLabel="Automatic recognition" accessibilityState={{checked:enabled,disabled:!available||busy}}
   onPress={toggleRecognition} style={{minHeight:52,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:12,opacity:!available||busy ? .4:1}}>
   <Image source={approvedIcon(enabled?'B61':'B60')} style={{width:26,height:26}}/>
   <Text style={{...textStyle,flex:1}}>Automatic recognition: {enabled?'On':'Off'}</Text>
  </Pressable>
  <Text style={{fontSize:17,color:'#555',lineHeight:24}}>Choose recognition, native keyword registration, search visibility, conversion, and task destinations for each symbol in Manage symbols.</Text>
  <View style={{height:1,marginVertical:8}}><DottedRule/></View>
  {available&&<SymbolTasks symbols={symbols} recognitionEnabled={enabled} disabled={busy}/>}
  {loading&&<Text style={{...textStyle,marginVertical:12}}>Loading symbol preferences…</Text>}
  {!available&&!loading&&<Pressable accessibilityRole="button" accessibilityLabel="Reload symbol preferences" onPress={()=>setVisit(v=>v+1)} style={{paddingVertical:12}}><Text style={textStyle}>Reload symbol preferences</Text></Pressable>}
  {!!status&&<Text accessibilityRole="alert" style={{...textStyle,marginVertical:12}}>{status}</Text>}
  <View style={{height:1,marginVertical:8}}><DottedRule/></View>
  <Pressable accessibilityRole="button" accessibilityLabel="Manage symbols" disabled={busy} onPress={onManageLibrary}
   style={{minHeight:52,paddingVertical:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,opacity:busy ? .4:1}}>
   <Text style={textStyle}>Manage symbols</Text><Image source={approvedIcon('B04')} style={{width:24,height:24}}/>
  </Pressable>
  <Text style={{fontSize:17,color:'#555',lineHeight:24}}>Add or retrain symbols, edit their behavior, and scan existing notebooks.</Text>
 </View>;
}

/** Library content only. Callers embed it in a floating PrettyWindow and provide scrolling. */
export function SymbolPanel(){
 const [symbols,setSymbols]=useState<SymbolDefinition[]>([]),[teaching,setTeaching]=useState(false),[editing,setEditing]=useState<SymbolDefinition|null>(null);
 const [available,setAvailable]=useState(false),[loading,setLoading]=useState(true),[libraryVisit,setLibraryVisit]=useState(0);
 const [hits,setHits]=useState<KeywordHit[]>([]),[busy,setBusy]=useState(false),[exporting,setExporting]=useState(false),[status,setStatus]=useState(''),[historical,setHistorical]=useState(false);
 const [scanScope,setScanScope]=useState<'all'|'notebook'|'folder'>('all');
 const [recovery,setRecovery]=useState<{token:string;name:string;verified:boolean;exported:boolean}[]>([]),[showRecovery,setShowRecovery]=useState(false),[advanced,setAdvanced]=useState(false);
 const alive=useRef(true),lock=useRef(false),cancel=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;cancel.current=true;};},[]);
 useEffect(()=>{
  let active=true;setStatus('');setAvailable(false);setLoading(true);
  void runtime.list().then((list:SymbolDefinition[])=>{if(active){setSymbols(list);setAvailable(true);}})
   .catch(()=>{if(active){setSymbols([]);setStatus('Private symbol library unavailable.');}})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[libraryVisit]);
 async function history(){
  if(lock.current)return;
  lock.current=true;cancel.current=false;setBusy(true);setHits([]);setHistorical(false);setStatus('Discovering notebooks…');
  try{
   let scope:string|undefined;
   if(scanScope!=='all'){
    const p=require('../symbols/keyword-prototype').unwrap(await PluginCommAPI.getCurrentFilePath());
    if(!require('../symbols/keyword-prototype').safe(p))throw Error('Open a notebook first');
    scope=scanScope==='notebook'?p:p.slice(0,p.lastIndexOf('/'));
   }
   const result=await historicalSearch(()=>cancel.current||!alive.current,(done,total)=>{if(alive.current)setStatus('Scanning '+done+' / '+total+' notebooks');},scope);
   if(alive.current){
    setHits(result.hits);setHistorical(true);
    setStatus(cancel.current?'Scan cancelled. Completed results remain available.':result.complete?'Historical search complete.':'Partial scan; '+result.failed+' unreadable files or pages.');
   }
  }catch{if(alive.current)setStatus('Historical search failed. Open a notebook before scanning the current notebook or folder.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function registerHistory(){
  Alert.alert('Register native keywords?','Add verified symbols to native notebook keywords. Existing keywords are preserved.',[{text:'Cancel'},{text:'Register',onPress:()=>{
   if(lock.current||!alive.current)return;
   lock.current=true;cancel.current=false;setBusy(true);
   void registerHistoricalHits(hits,()=>cancel.current||!alive.current,(done,total)=>{if(alive.current)setStatus('Registering '+done+' / '+total+' pages');})
    .then(result=>{if(alive.current)setStatus(result.added+' keywords added; '+result.failed+' pages failed'+(result.complete?'':'; incomplete'));})
    .catch(()=>{if(alive.current)setStatus('Registration failed.');})
    .finally(()=>{lock.current=false;if(alive.current)setBusy(false);});
  }}]);
 }
 function cleanPage(){
  Alert.alert('Refresh current page keywords?','Remove only keywords added by SmartyNote for symbols no longer recognized on the current page. Other keywords are preserved.',[{text:'Cancel'},{text:'Refresh',onPress:()=>{
   if(lock.current||!alive.current)return;
   lock.current=true;cancel.current=false;setBusy(true);
   void reconcileCurrentPage(symbols,()=>cancel.current||!alive.current)
    .then(result=>{if(alive.current)setStatus(result.length+' outdated keywords removed.');})
    .catch(()=>{if(alive.current)setStatus('Keyword refresh could not be verified.');})
    .finally(()=>{lock.current=false;if(alive.current)setBusy(false);});
  }}]);
 }
 function convertHistory(){
  Alert.alert('Convert scanned symbols?','Only symbols with digital conversion enabled will be replaced. Original notebook recovery copies are retained. Close the notebook being converted before starting; open notebooks, unsupported or ambiguous pages will be skipped; uncertain writes stop processing. Test on disposable notebooks before using important notes.',[{text:'Cancel'},{text:'Convert',onPress:()=>{
   if(lock.current||!alive.current)return;
   lock.current=true;cancel.current=false;setBusy(true);
   void convertHistoricalSymbols(hits,()=>cancel.current||!alive.current,(done,total)=>{if(alive.current)setStatus('Converting '+done+' / '+total+' pages');})
    .then(result=>{if(alive.current){setStatus(result.recovery?'Conversion stopped. Export the original notebook from Recovery copies.':result.converted+' symbols converted; '+result.skipped+' pages skipped'+(result.indexFailures?'; '+result.indexFailures+' search index refreshes needed':'')+(result.complete?'':'; incomplete'));setHistorical(false);}})
    .catch(()=>{if(alive.current)setStatus('Conversion could not be confirmed. Check recovery copies.');})
    .finally(()=>{lock.current=false;if(alive.current)setBusy(false);});
  }}]);
 }
 async function loadRecovery(){
  try{
   const rows=JSON.parse(await NativeModules.DashboardNative.listSymbolBackups());
   if(alive.current){setRecovery(Array.isArray(rows)?rows:[]);setShowRecovery(true);}
  }catch{if(alive.current)setStatus('Recovery storage could not be read.');}
 }
 async function exportRecovery(token:string){
  if(lock.current)return;
  lock.current=true;setBusy(true);setExporting(true);
  try{
   await NativeModules.DashboardNative.exportSymbolBackup(token);
   if(alive.current){setStatus('Original notebook exported to EXPORT / SmartyNote Recovery.');await loadRecovery();}
  }catch{if(alive.current)setStatus('Recovery export could not be verified.');}
  finally{lock.current=false;if(alive.current){setBusy(false);setExporting(false);}}
 }
 function librarySaved(list:SymbolDefinition[]){setSymbols(list);setHits([]);setHistorical(false);}
 async function save(strokes:InkStroke[]){
  const list:SymbolDefinition[]=await runtime.add(strokes);
  if(alive.current){librarySaved(list);setTeaching(false);setEditing(list[list.length-1]??null);}
 }
 const snapshot=runtime.snapshot();
 return <View testID="symbol-management-content" style={{marginVertical:6}}>
  {loading&&<Text style={{...textStyle,marginBottom:12}}>Loading symbol library…</Text>}
  {!available&&!loading&&<Pressable accessibilityRole="button" accessibilityLabel="Retry symbol library" onPress={()=>setLibraryVisit(v=>v+1)} style={{paddingVertical:12}}><Text style={textStyle}>Reload symbol library</Text></Pressable>}
  {available&&symbols.length===0&&<Text style={{...textStyle,marginBottom:12}}>No symbols yet. Add a symbol to begin.</Text>}
  <View>{symbols.map(symbol=><Pressable accessibilityRole="button" accessibilityLabel={symbol.name??symbol.keyword} key={symbol.id} delayLongPress={LONG_PRESS_MS}
   disabled={busy} onLongPress={()=>setEditing(symbol)} onPress={()=>setEditing(symbol)}
   style={{minHeight:76,padding:8,borderBottomWidth:1,borderColor:'#bbb',flexDirection:'row',alignItems:'center',gap:12,opacity:busy ? .4:1}}>
   <SymbolIcon symbol={symbol}/><Text numberOfLines={2} style={{...textStyle,flex:1}}>{symbol.name??symbol.keyword}</Text><Image source={approvedIcon('B04')} style={{width:24,height:24}}/>
  </Pressable>)}</View>
  <Pressable accessibilityRole="button" accessibilityLabel="Add symbol" disabled={!available||busy} onPress={()=>setTeaching(true)}
   style={{minHeight:52,flexDirection:'row',gap:12,padding:10,alignItems:'center',opacity:!available||busy ? .4:1}}>
   <Image source={approvedIcon('B23')} style={{width:26,height:26}} resizeMode="contain"/><Text style={textStyle}>Add symbol</Text>
  </Pressable>
  <View style={{paddingVertical:12}}>
   <Text style={{...textStyle,fontWeight:'600'}}>Scan scope</Text>
   {(['all','notebook','folder'] as const).map(scope=><Pressable key={scope} disabled={busy} accessibilityRole="radio" accessibilityState={{checked:scanScope===scope,disabled:busy}}
    onPress={()=>{setScanScope(scope);setHistorical(false);}} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:8}}>
    <Image source={approvedIcon(scanScope===scope?'B59':'B58')} style={{width:24,height:24}}/>
    <Text style={textStyle}>{scope==='all'?'All notebooks':scope==='notebook'?'Current notebook':'Current folder'}</Text>
   </Pressable>)}
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,marginTop:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Scan existing handwriting" disabled={busy||!available} onPress={()=>void history()}
    style={{minHeight:48,paddingHorizontal:14,justifyContent:'center',borderWidth:1,backgroundColor:'#000',opacity:busy||!available ? .4:1}}>
    <Text style={{fontSize:18,color:'#fff'}}>Scan existing handwriting</Text>
   </Pressable>
   {busy&&!exporting&&<Pressable accessibilityRole="button" accessibilityLabel="Cancel symbol scan" onPress={()=>{cancel.current=true;}} style={{minHeight:48,paddingHorizontal:14,justifyContent:'center',borderWidth:1}}><Text style={{fontSize:18,color:'#000'}}>Cancel</Text></Pressable>}
  </View>
  <Pressable accessibilityRole="button" accessibilityLabel="Advanced maintenance" accessibilityState={{expanded:advanced}} onPress={()=>setAdvanced(value=>!value)}
   style={{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:12}}>
   <Text style={{...textStyle,fontWeight:'600'}}>Advanced maintenance</Text><Image source={approvedIcon(advanced?'B28':'B27')} style={{width:20,height:20}}/>
  </Pressable>
  {advanced&&available&&!busy&&<Pressable accessibilityRole="button" onPress={cleanPage} style={{padding:10,borderWidth:1,marginTop:8}}><Text style={textStyle}>Refresh current page keywords</Text></Pressable>}
  {advanced&&historical&&!busy&&hits.length>0&&<Pressable accessibilityRole="button" onPress={registerHistory} style={{padding:10,borderWidth:1,marginTop:8}}><Text style={textStyle}>Register scanned symbols as keywords</Text></Pressable>}
  {advanced&&historical&&!busy&&hits.length>0&&symbols.some(symbol=>symbol.convert===true)&&<Pressable accessibilityRole="button" onPress={convertHistory} style={{padding:12,borderWidth:1,marginTop:8}}><Text style={textStyle}>Convert scanned symbols</Text></Pressable>}
  {advanced&&<Pressable accessibilityRole="button" onPress={()=>void loadRecovery()} disabled={busy} style={{padding:12,marginTop:8}}><Text style={textStyle}>Recovery copies</Text></Pressable>}
  {advanced&&showRecovery&&<View>
   {recovery.length===0&&<Text style={{color:'#555'}}>No recovery copies.</Text>}
   {recovery.map(copy=><View key={copy.token} style={{borderBottomWidth:1,paddingVertical:10}}>
    <Text style={textStyle}>{copy.name} · {copy.verified?'Verified backup':'Review required'}</Text>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void exportRecovery(copy.token)} style={{paddingVertical:8}}><Text style={{...textStyle,textDecorationLine:'underline'}}>{copy.exported?'Verify exported copy':'Export original notebook'}</Text></Pressable>
   </View>)}
   <Pressable accessibilityRole="button" onPress={()=>setShowRecovery(false)} style={{padding:10}}><Text style={textStyle}>Close recovery copies</Text></Pressable>
  </View>}
  {!!snapshot.keywordStatus&&<Text style={textStyle}>{snapshot.keywordStatus}</Text>}
  {!!snapshot.conversionStatus&&<Text style={textStyle}>{snapshot.conversionStatus}</Text>}
  {!!status&&<Text accessibilityRole="alert" style={{...textStyle,marginTop:12}}>{status}</Text>}
  {editing&&<SymbolSettings symbol={editing} close={()=>setEditing(null)} saved={librarySaved}/>}
  {teaching&&<SymbolTeacher close={()=>setTeaching(false)} save={save}/>}
 </View>;
}
