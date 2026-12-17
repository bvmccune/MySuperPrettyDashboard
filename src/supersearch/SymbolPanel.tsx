import React,{useEffect,useRef,useState} from 'react';
import {View,Text,Pressable,Alert,Image,NativeModules} from 'react-native';
import {PluginCommAPI} from 'sn-plugin-lib';
import {approvedIcon} from '../approvedIcons';
import {NativeButton,NativeChoice,NativeHelp,NativeRule,NativeToggle,NATIVE_TEXT,NATIVE_SMALL} from '../PrettyNativeControls';
import {LONG_PRESS_MS} from '../prettyDesign';
import {SymbolTasks} from './SymbolTasks';
import {reconcileCurrentPage} from '../symbols/owned-keywords';
import {registerHistoricalHits} from '../symbols/historical-register';
import {convertHistoricalSymbols} from '../symbols/historical-convert';
import {historicalSearch} from '../symbols/historical-search';
import {KeywordHit} from '../scanner';
import {SymbolIcon,SymbolTeacher,SymbolDefinition,InkStroke} from './SymbolTeacher';
const runtime=require('../symbols/runtime');

/** Main Symbols pane: global options and the actual saved library together. */
export function SymbolPreferencesPane({onManageLibrary,onSelectSymbol,refreshKey=0}:{onManageLibrary:()=>void;onSelectSymbol:(symbol:SymbolDefinition)=>void;refreshKey?:number}){
 const [enabled,setEnabled]=useState<boolean>(()=>runtime.snapshot().enabled),[symbols,setSymbols]=useState<SymbolDefinition[]>([]);
 const [available,setAvailable]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[visit,setVisit]=useState(0),[teaching,setTeaching]=useState(false);
 const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;const stop=typeof runtime.subscribe==='function'?runtime.subscribe((snapshot:any)=>{if(alive.current)setEnabled(snapshot.enabled);}):undefined;return()=>{alive.current=false;stop?.();};},[]);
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
 async function teach(strokes:InkStroke[]){
  const before=new Set(symbols.map(symbol=>symbol.id));
  const list:SymbolDefinition[]=await runtime.add(strokes);
  if(alive.current){setSymbols(list);setTeaching(false);const added=list.find(symbol=>!before.has(symbol.id));if(added)onSelectSymbol(added);}
 }
 return <View testID="symbol-preferences-pane">
  <NativeToggle label="Automatic recognition" value={enabled} onChange={value=>void updateRecognition(value)} disabled={!available||busy}
   help="Recognize taught symbols in notebook handwriting. Each symbol separately controls native keywords, search, standardized digital conversion and task routing. Recognition stays on the device. Turning this off preserves existing handwriting and keywords."/>
  {available&&<SymbolTasks symbols={symbols} recognitionEnabled={enabled} disabled={busy}/>}
  {loading&&<Text style={{...NATIVE_SMALL,marginVertical:14}}>Loading symbols…</Text>}
  {!available&&!loading&&<NativeButton label="Reload symbol preferences" icon="B06" onPress={()=>setVisit(v=>v+1)}/>}
  {!!status&&<Text accessibilityRole="alert" style={{...NATIVE_SMALL,color:'#000',marginVertical:12}}>{status}</Text>}
  {available&&symbols.length===0&&<Text style={{...NATIVE_TEXT,marginVertical:24}}>No symbols yet. Teach your first symbol to begin.</Text>}
  {symbols.map(symbol=><Pressable key={symbol.id} accessibilityRole="button" accessibilityLabel={symbol.name??symbol.keyword} disabled={busy} delayLongPress={LONG_PRESS_MS}
   onPress={()=>onSelectSymbol(symbol)} onLongPress={()=>onSelectSymbol(symbol)} style={{minHeight:92,flexDirection:'row',alignItems:'center',gap:16,paddingVertical:14,borderBottomWidth:1,borderColor:'#000'}}>
   <SymbolIcon symbol={symbol} size={58}/><Text style={{...NATIVE_TEXT,flex:1}}>{symbol.name??symbol.keyword}</Text><Image source={approvedIcon('B22')} style={{width:24,height:24}}/>
  </Pressable>)}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:14,marginTop:24}}><NativeButton label="Teach a new symbol" icon="B23" disabled={!available||busy} onPress={()=>setTeaching(true)}/><NativeButton label="Symbol management" disabled={busy} onPress={onManageLibrary}/></View>
  {teaching&&<SymbolTeacher close={()=>setTeaching(false)} save={teach}/>}
 </View>;
}

/** One maintenance window body. The saved library/editor lives in Settings. */
export function SymbolPanel({onScan}:{onScan?:(keys:string[])=>void}={}){
 const [symbols,setSymbols]=useState<SymbolDefinition[]>([]);
 const [available,setAvailable]=useState(false),[loading,setLoading]=useState(true),[libraryVisit,setLibraryVisit]=useState(0);
 const [hits,setHits]=useState<KeywordHit[]>([]),[busy,setBusy]=useState(false),[exporting,setExporting]=useState(false),[status,setStatus]=useState(''),[historical,setHistorical]=useState(false);
 const [scanScope,setScanScope]=useState<'all'|'notebook'|'folder'>('all');
 const [recovery,setRecovery]=useState<{token:string;name:string;verified:boolean;exported:boolean}[]>([]),[recoveryError,setRecoveryError]=useState('');
 const [snapshot,setSnapshot]=useState(()=>runtime.snapshot());
 const alive=useRef(true),lock=useRef(false),cancel=useRef(false);
 useEffect(()=>{alive.current=true;void loadRecovery();const stop=typeof runtime.subscribe==='function'?runtime.subscribe((value:any)=>{if(alive.current)setSnapshot(value);}):undefined;return()=>{alive.current=false;cancel.current=true;stop?.();};},[]);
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
    if(result.complete&&!cancel.current)onScan?.([...new Set(result.hits.map(h=>h.keyword))]);
    setStatus(cancel.current?'Scan cancelled. Completed results remain available.':result.complete?'Scan complete. Matching symbol and page pairs found — '+result.hits.length+'.':'Partial scan; '+result.failed+' unreadable files or pages.');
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
    .then(result=>{if(alive.current){setStatus(result.recovery?'Conversion stopped. Export the original notebook from Recovery copies.':result.converted+' symbols converted; '+result.skipped+' pages skipped'+(result.indexFailures?'; '+result.indexFailures+' search index refreshes needed':'')+(result.complete?'':'; incomplete'));setHistorical(false);void loadRecovery();}})
    .catch(()=>{if(alive.current)setStatus('Conversion could not be confirmed. Check recovery copies.');})
    .finally(()=>{lock.current=false;if(alive.current)setBusy(false);});
  }}]);
 }
 async function loadRecovery(){
  try{
   const rows=JSON.parse(await NativeModules.DashboardNative.listSymbolBackups());
   if(alive.current){setRecovery(Array.isArray(rows)?rows:[]);setRecoveryError('');}
  }catch{if(alive.current)setRecoveryError('Recovery storage could not be read.');}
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
 async function retryCleanup(){
  if(lock.current||runtime.snapshot().cleanup?.busy)return;
  lock.current=true;setBusy(true);setExporting(true);
  try{await runtime.retryRetiredKeywordCleanup();if(alive.current)setSnapshot(runtime.snapshot());}
  catch{if(alive.current){setSnapshot(runtime.snapshot());setStatus('Retired symbol keyword cleanup could not be completed. Existing manual keywords are preserved; retry when ready.');}}
  finally{lock.current=false;if(alive.current){setBusy(false);setExporting(false);}}
 }
 return <View testID="symbol-management-content">
  {loading&&<Text style={NATIVE_SMALL}>Loading symbol library…</Text>}
  {!available&&!loading&&<NativeButton label="Retry symbol library" icon="B06" onPress={()=>setLibraryVisit(v=>v+1)}/>}
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={NATIVE_TEXT}>Scan scope</Text><NativeHelp title="Symbol management">Scan existing handwriting in the selected scope. Scanning does not create historical tasks. Registration and digital conversion are separate explicit actions; conversion applies only to symbols with conversion enabled. Recovery copies remain available below.</NativeHelp></View>
  {(['all','notebook','folder'] as const).map(scope=><NativeChoice key={scope} label={scope==='all'?'All notebooks':scope==='notebook'?'Current notebook':'Current folder'} selected={scanScope===scope} disabled={busy} onPress={()=>{setScanScope(scope);setHistorical(false);setHits([]);}}/>)}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,marginTop:20}}>
   <NativeButton label="Scan existing handwriting" filled disabled={busy||!available||symbols.length===0} onPress={()=>void history()}/>
   {busy&&!exporting&&<NativeButton label="Cancel symbol operation" onPress={()=>{cancel.current=true;}}/>}
  </View>
  {available&&symbols.length===0&&<Text style={{...NATIVE_SMALL,marginTop:12}}>Teach a symbol in Settings before scanning for it.</Text>}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,marginVertical:24}}>
   <NativeButton label="Refresh current page keywords" icon="B09" disabled={!available||busy} onPress={cleanPage}/>
   <NativeButton label="Register scanned symbols as keywords" disabled={busy||!historical||hits.length===0} onPress={registerHistory}/>
   <NativeButton label="Convert scanned symbols" disabled={busy||!historical||hits.length===0||!symbols.some(symbol=>symbol.convert===true)} onPress={convertHistory}/>
  </View>
  <Text style={NATIVE_SMALL}>Pen events {snapshot.events??0} · Matches {snapshot.matches??0} · Keywords added {snapshot.writes??0} · Dropped {snapshot.dropped??0} · Errors {snapshot.errors??0}</Text>
  <Text style={NATIVE_SMALL}>Ink strokes {snapshot.ink??0} · Highlights {snapshot.markers??0} · Groups compared {snapshot.windows??0} · Rejected {snapshot.rejected??0}</Text>
  <Text style={NATIVE_SMALL}>Live pen tracking — {snapshot.motionSeen?(snapshot.penDown?'pen down':'pen lifted'):'no motion received'}</Text>
  {!!snapshot.lastReject&&<Text style={NATIVE_SMALL}>Last rejection — {snapshot.lastReject}</Text>}
  {!!snapshot.message&&<Text style={NATIVE_SMALL}>{snapshot.message}</Text>}
  {!!snapshot.keywordStatus&&<Text style={NATIVE_SMALL}>{snapshot.keywordStatus}</Text>}
  {!!snapshot.conversionStatus&&<Text style={NATIVE_SMALL}>{snapshot.conversionStatus}</Text>}
  {!!status&&<Text accessibilityRole="alert" style={{...NATIVE_SMALL,color:'#000',marginBottom:20}}>{status}</Text>}
  {!!snapshot.cleanupStatus&&<Text accessibilityLiveRegion="polite" style={{...NATIVE_SMALL,marginBottom:10}}>{snapshot.cleanupStatus}</Text>}
  {snapshot.cleanup&&<Text style={{...NATIVE_SMALL,marginBottom:10}}>{snapshot.cleanup.removed} generated keywords removed · {snapshot.cleanup.pending} pending · {snapshot.cleanup.blocked} blocked{typeof snapshot.cleanup.unverified==='number'?' · '+snapshot.cleanup.unverified+' unverified (preserved)':''}</Text>}
  {!snapshot.cleanup?.complete&&<View style={{alignSelf:'flex-start',marginBottom:20}}><NativeButton label="Retry symbol keyword cleanup" disabled={busy||snapshot.cleanup?.busy||typeof runtime.retryRetiredKeywordCleanup!=='function'} onPress={()=>void retryCleanup()}/></View>}
  <NativeRule/>
  <Text style={{...NATIVE_TEXT,marginTop:20,marginBottom:12}}>Original notebook recovery</Text>
  {!!recoveryError&&<Text accessibilityRole="alert" style={NATIVE_SMALL}>{recoveryError}</Text>}
  {!recoveryError&&recovery.length===0&&<Text style={NATIVE_SMALL}>No recovery copies.</Text>}
  {recovery.map(copy=><View key={copy.token} style={{borderBottomWidth:1,borderColor:'#aaa',paddingVertical:14,gap:12}}>
   <Text style={NATIVE_TEXT}>{copy.name}</Text><Text style={NATIVE_SMALL}>{copy.verified?'Verified original':'Verification required'}</Text>
   <NativeButton label={copy.exported?'Verify exported original':'Export original'} icon="B32" disabled={busy} onPress={()=>void exportRecovery(copy.token)}/>
  </View>)}
  <View style={{alignSelf:'flex-start',marginTop:14}}><NativeButton label="Refresh recovery copies" icon="B06" disabled={busy} onPress={()=>void loadRecovery()}/></View>
 </View>;
}
