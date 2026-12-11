import React,{forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
import {View,Text,TextInput,ScrollView,Image,Pressable} from 'react-native';
import {PrettyWindow} from '../PrettyWindow';
import {approvedIcon} from '../approvedIcons';
import {NativeButton,NativeChoice,NativeHelp,NativeIconButton,NativePrompt,NativeRule,NativeToggle,NATIVE_TEXT,NATIVE_SMALL} from '../PrettyNativeControls';
import {readNativeTaskLists} from '../prettyCloud';
import {SymbolIcon,SymbolDefinition,SymbolTeacher,InkStroke} from './SymbolTeacher';
const runtime=require('../symbols/runtime');
const {nativeKeyword}=require('../symbols/symbol-keywords');
const templates=require('../symbols/digital-templates');
export type SymbolDestination={kind:'none'}|{kind:'inbox'}|{kind:'list';id:string;name?:string};
export type SymbolSettingsHandle={requestLeave:(proceed:()=>void)=>void;requestBack:()=>void};
type Options={name:string;live:boolean;registerKeyword:boolean;searchable:boolean;convert:boolean;digitalKind:string|null;route:SymbolDestination};
const optionsFor=(s:SymbolDefinition):Options=>({name:s.name??s.keyword,live:s.live!==false,registerKeyword:s.registerKeyword!==false,searchable:s.searchable!==false,convert:s.convert===true,digitalKind:s.digitalKind??null,route:{kind:'none'}});
function destination(value:any):SymbolDestination{
 if(value==null||value.kind==='none')return {kind:'none'};
 if(typeof value==='string'&&value)return {kind:'list',id:value};
 if(value.kind==='inbox')return {kind:'inbox'};
 if(value.kind==='list'&&typeof value.id==='string'&&value.id)return {kind:'list',id:value.id,...(typeof value.name==='string'?{name:value.name}:{})};
 throw Error('Invalid task destination');
}
const equal=(a:any,b:any)=>JSON.stringify(a)===JSON.stringify(b);

/** Right-pane editor owned by Settings. Child windows edit a draft; drawing
 * writes are a separate transaction and survive option cancellation. */
export const SymbolSettings=forwardRef<SymbolSettingsHandle,{symbol:SymbolDefinition;close:()=>void;saved:(symbols:SymbolDefinition[])=>void;onBusyChange?:(busy:boolean)=>void}>(function SymbolSettings({symbol,close,saved,onBusyChange},ref){
 const [currentSymbol,setCurrentSymbol]=useState(symbol),[options,setOptions]=useState<Options>(()=>optionsFor(symbol)),[renaming,setRenaming]=useState(false);
 const baseline=useRef<Options>(optionsFor(symbol));
 const [lists,setLists]=useState<{id:string;name:string}[]>([]),[routeReady,setRouteReady]=useState(false),[listError,setListError]=useState(false),[listVisit,setListVisit]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[retraining,setRetraining]=useState(false),[chooseOutput,setChooseOutput]=useState(false),[choice,setChoice]=useState<SymbolDestination|null>(null);
 const [prompt,setPrompt]=useState<'delete'|'convert'|null>(null),[pending,setPending]=useState<(()=>void)|null>(null);
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{onBusyChange?.(busy);return()=>onBusyChange?.(false);},[busy,onBusyChange]);
 useEffect(()=>{
  let active=true;
  void runtime.routes().then((routes:Record<string,unknown>)=>{if(active){const route=destination(routes[symbol.id]);baseline.current={...baseline.current,route};setOptions(old=>({...old,route}));setRouteReady(true);}})
   .catch(()=>{if(active)setError('Task assignment could not be read. Existing assignment will be preserved.');});
  return()=>{active=false;};
 },[symbol.id]);
 useEffect(()=>{
  let active=true;setListError(false);
  void readNativeTaskLists().then(value=>{if(active)setLists(value);}).catch(()=>{if(active)setListError(true);});
  return()=>{active=false;};
 },[listVisit]);
 const dirty=!equal(options,baseline.current);
 const set=<K extends keyof Options>(key:K,value:Options[K])=>setOptions(old=>({...old,[key]:value}));
 const listName=(route:SymbolDestination)=>route.kind==='none'?'No task creation':route.kind==='inbox'?'Inbox':lists.find(l=>l.id===route.id)?.name??route.name??'Current list (unavailable)';
 const requestLeave=(proceed:()=>void)=>{
  if(lock.current)return;
  // The native drawing window owns Back and its save lock. A parent-level
  // departure must never unmount it during a pen stroke or verified write.
  if(retraining)return;
  if(choice){setChoice(null);return;}
  if(chooseOutput){setChooseOutput(false);return;}
  if(prompt){setPrompt(null);return;}
  if(dirty)setPending(()=>proceed);else proceed();
 };
 useImperativeHandle(ref,()=>({requestLeave,requestBack:()=>requestLeave(close)}));
 async function save(proceed:()=>void=close){
  if(lock.current||retraining)return;
  const name=options.name.trim();
  if(!name||name.length>64){setError('Use a name of 1–64 characters.');return;}
  if(options.convert&&!options.digitalKind){setError('Choose the digital output before enabling conversion.');return;}
  lock.current=true;setBusy(true);setError('');setPending(null);
  const committed={...options,name};
  try{
   const {route,...other}=committed;
   const list:SymbolDefinition[]=await runtime.setOptions(symbol.id,{...other,...(routeReady?{route}:{})});
   if(alive.current){baseline.current=committed;setOptions(committed);saved(list);proceed();}
  }catch(e:any){if(alive.current)setError(e?.message||'Unable to save all options. Your draft is retained; retry when ready.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function remove(){
  if(lock.current)return;lock.current=true;setBusy(true);setPrompt(null);setError('');
  try{const list=await runtime.remove(symbol.id);if(alive.current){saved(list);close();}}
  catch{if(alive.current)setError('Unable to remove symbol. Existing settings were retained.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function redraw(strokes:InkStroke[]){
  const list:SymbolDefinition[]=await runtime.retrain(symbol.id,strokes);
  if(!alive.current)return;
  const updated=list.find(s=>s.id===symbol.id);
  if(updated){
   const previous=baseline.current.digitalKind,next=updated.digitalKind??null;
   baseline.current={...baseline.current,digitalKind:next,convert:updated.convert===true};
   setCurrentSymbol(updated);
   setOptions(old=>({...old,digitalKind:old.digitalKind===previous?next:old.digitalKind,convert:old.convert&&!!(old.digitalKind===previous?next:old.digitalKind)}));
  }
  saved(list);
 }
 const output:number[][][]|null=options.digitalKind?templates.preview(options.digitalKind,currentSymbol.icon):null;
 const outputChoices:{id:string;label:string;icon:number[][][]}[]=templates.choices();
 const outputName=outputChoices.find(c=>c.id===options.digitalKind)?.label??'Choose digital output';
 const disabled=busy||retraining;
 return <View testID="symbol-settings-pane">
  <View style={{flexDirection:'row',alignItems:'center',gap:10,marginBottom:14}}>
   {renaming?<TextInput accessibilityLabel="Symbol name" value={options.name} onChangeText={value=>set('name',value)} editable={!disabled} maxLength={64} autoFocus
    style={{...NATIVE_TEXT,flex:1,borderWidth:1,borderColor:'#000',padding:12}}/>:<Text style={{...NATIVE_TEXT,fontSize:24,flex:1}}>{options.name}</Text>}
   {renaming&&<NativeIconButton icon="B56" label="Clear symbol name" onPress={()=>set('name','')} disabled={disabled}/>}
   <NativeIconButton icon="B08" label="Rename symbol" onPress={()=>setRenaming(v=>!v)} disabled={disabled}/>
   <NativeIconButton icon="B04" label="Edit symbol drawing" onPress={()=>setRetraining(true)} disabled={disabled}/>
   <NativeIconButton icon="B47" label="Delete symbol" onPress={()=>setPrompt('delete')} disabled={disabled}/>
  </View>
  <Text style={NATIVE_SMALL}>Native keyword: {nativeKeyword({...symbol,name:options.name.trim()})}</Text>
  <View style={{flexDirection:'row',gap:24,paddingVertical:24}}>
   <View style={{flex:1,alignItems:'center'}}><Text style={{...NATIVE_SMALL,marginBottom:12}}>Saved sample</Text><SymbolIcon symbol={currentSymbol} paths={currentSymbol.example??currentSymbol.icon} size={112}/></View>
   <View style={{flex:1,alignItems:'center'}}><Text style={{...NATIVE_SMALL,marginBottom:12}}>Digital symbol</Text><SymbolIcon symbol={currentSymbol} paths={output} size={112}/></View>
  </View>
  <View style={{flexDirection:'row',alignItems:'center',gap:10,marginBottom:18}}><View style={{flex:1}}><NativeButton label={outputName} onPress={()=>setChooseOutput(true)} disabled={disabled}/></View><NativeHelp title="Digital output">Choose the standardized shape shown in the Digital symbol preview. This is the actual output template used for conversion. An uncertain shape is left unselected until you choose; your saved handwriting sample stays unchanged.</NativeHelp></View>
  <NativeRule/>
  <NativeToggle label="Recognize new handwriting" value={options.live} onChange={value=>set('live',value)} disabled={disabled} help="Recognize this taught shape in new handwriting. This remains independent of native keywords, search visibility, conversion and task destination."/>
  <NativeToggle label="Register native keyword" value={options.registerKeyword} onChange={value=>set('registerKeyword',value)} disabled={disabled} help="Register a native page keyword for this symbol when recognized. Turning this off does not erase existing page keywords. The readable name retains the symbol's stable identity."/>
  <NativeToggle label="Include in symbol search" value={options.searchable} onChange={value=>set('searchable',value)} disabled={disabled} help="Include recognized occurrences in Symbol search. A task-only symbol can remain hidden from search; keyword registration is independent."/>
  <NativeToggle label="Digital symbol conversion" value={options.convert} onChange={value=>value?setPrompt('convert'):set('convert',false)} disabled={disabled||!options.digitalKind} help="Use the standardized Digital symbol shown above for future verified conversions. Existing pages change only through an explicit historical conversion in Symbol management. Original notebooks are retained for recovery; unrelated handwriting is preserved."/>
  {!options.digitalKind&&<Text style={{...NATIVE_SMALL,marginTop:10}}>Choose a digital output to enable conversion.</Text>}
  <View style={{flexDirection:'row',alignItems:'center',paddingVertical:18,borderBottomWidth:1,borderColor:'#000'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Task destination" disabled={disabled||!routeReady} onPress={()=>setChoice({...options.route})} style={{flex:1,minHeight:60,justifyContent:'center',opacity:!routeReady?.4:1}}>
    <Text style={NATIVE_TEXT}>Task destination</Text><View style={{flexDirection:'row',alignItems:'center',gap:9,marginTop:6}}>{options.route.kind!=='none'&&<Image source={approvedIcon(options.route.kind==='inbox'?'B79':'B80')} style={{width:24,height:24}}/>}<Text style={NATIVE_SMALL}>{routeReady?listName(options.route):'Assignment unavailable'}</Text></View>
   </Pressable><NativeHelp title="Task destination">Highlight the associated handwritten text first, then draw this symbol. Choose No task creation, Inbox or an existing native list. Tasks are due today and linked to the exact notebook page. Enable Automatic task creation in Symbols; choosing a destination here changes only this draft.</NativeHelp>
  </View>
  {!!error&&<Text accessibilityRole="alert" style={{...NATIVE_SMALL,color:'#000',marginTop:16}}>{error}</Text>}
  <View style={{flexDirection:'row',justifyContent:'flex-end',flexWrap:'wrap',gap:12,marginTop:24}}><NativeButton label="Cancel symbol options" disabled={disabled} onPress={close}/><NativeButton label="Save symbol" filled disabled={disabled||!options.name.trim()} onPress={()=>void save()}/></View>
  {choice&&<PrettyWindow title="Task destination" onClose={()=>setChoice(null)} closeLabel="Cancel" rightAction={{label:'Done',onPress:()=>{set('route',choice);setChoice(null);}}} widthFraction={.62} heightFraction={.64} testID="symbol-destination-window">
   <ScrollView contentContainerStyle={{padding:24}}>
    <Text style={{...NATIVE_SMALL,paddingBottom:16}}>Current: {listName(options.route)}</Text><NativeRule/>
    <NativeChoice label="No task creation" selected={choice.kind==='none'} onPress={()=>setChoice({kind:'none'})}/>
    <NativeChoice label="Inbox" icon="B79" selected={choice.kind==='inbox'} onPress={()=>setChoice({kind:'inbox'})}/>
    {lists.map(list=><NativeChoice key={list.id} label={list.name} icon="B80" selected={choice.kind==='list'&&choice.id===list.id} onPress={()=>setChoice({kind:'list',id:list.id,name:list.name})}/>)}
    {options.route.kind==='list'&&!lists.some(l=>l.id===(options.route as {id:string}).id)&&<NativeChoice label={listName(options.route)+' (unavailable)'} icon="B80" selected={equal(choice,options.route)} onPress={()=>setChoice({...options.route})}/>}
    {listError&&<><Text accessibilityRole="alert" style={{...NATIVE_SMALL,marginVertical:14}}>Native lists could not be read. Your current assignment is retained until you explicitly change it.</Text><NativeButton label="Retry native task lists" icon="B06" onPress={()=>setListVisit(v=>v+1)}/></>}
   </ScrollView>
  </PrettyWindow>}
  {chooseOutput&&<PrettyWindow title="Digital output" onClose={()=>setChooseOutput(false)} closeLabel="Cancel" testID="symbol-output-window"><ScrollView contentContainerStyle={{padding:24}}>{outputChoices.map(item=><Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{checked:options.digitalKind===item.id}} onPress={()=>{set('digitalKind',item.id);setChooseOutput(false);}} style={{minHeight:74,flexDirection:'row',alignItems:'center',gap:18,borderBottomWidth:1,paddingVertical:10}}><SymbolIcon symbol={currentSymbol} paths={item.icon} size={48}/><Text style={{...NATIVE_TEXT,flex:1}}>{item.label}</Text>{options.digitalKind===item.id&&<Image source={approvedIcon('B63')} style={{width:27,height:27}}/>}</Pressable>)}</ScrollView></PrettyWindow>}
  {retraining&&<SymbolTeacher title="Edit symbol drawing" initial={currentSymbol.example??currentSymbol.icon} close={()=>setRetraining(false)} save={redraw}/>}
  {pending&&<NativePrompt message={'Save changes to “'+(options.name||'this symbol')+'”?'} onClose={()=>setPending(null)} actions={[
   {label:'Keep editing',onPress:()=>setPending(null)},
   {label:'Discard',onPress:()=>{const next=pending;setOptions({...baseline.current});setPending(null);next();}},
   {label:'Save',onPress:()=>void save(pending),disabled:busy||!options.name.trim()},
  ]}/>}
  {prompt==='delete'&&<NativePrompt message={'Delete “'+options.name+'”? Existing handwriting and native keywords are preserved.'} onClose={()=>setPrompt(null)} actions={[{label:'Cancel',onPress:()=>setPrompt(null)},{label:'Delete',onPress:()=>void remove()}]}/>}
  {prompt==='convert'&&<NativePrompt message="Enable conversion to the selected digital output? Verified isolated matches use this template; original notebooks are retained for recovery." onClose={()=>setPrompt(null)} actions={[{label:'Cancel',onPress:()=>setPrompt(null)},{label:'Enable',onPress:()=>{set('convert',true);setPrompt(null);}}]}/>}
 </View>;
});
