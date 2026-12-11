import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Image,Keyboard,NativeModules,ScrollView,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {PrettyPrefs,savePrettyPrefs,loadPrettyPrefsStrict,normalPretty,QuickPin,QuickIcon,quickIcon} from './prettyPrefs';
import {approvedIcon,FUNCTIONAL_ICONS,ApprovedIcon} from './approvedIcons';
import {PrettyScreenHeader} from './PrettyScreen';
import {MAX_QUICK_PINS} from './prettyQuickLayout';

type Pin=QuickPin;
type Entry={path:string;name:string;isDir:boolean};
type BrowseKind='note'|'document'|'folder';
const ROOT='/storage/emulated/0';
const ROOTS=[ROOT+'/Note',ROOT+'/Document',ROOT+'/MyStyle'];
const DOCUMENT=/\.(pdf|epub|cbz|xps|fb2)$/i;
const ICONS=FUNCTIONAL_ICONS.map(i=>({key:i.id,label:i.id==='B69'?'Filled star / Favorites':i.label,image:approvedIcon(i.id)}));
const font={fontFamily:'GoogleSansFlex',fontSize:20,color:'#000'};
const secondary={...font,fontSize:16};
const section={marginTop:20};
const input={...font,borderWidth:1,borderColor:'#777',paddingHorizontal:12,paddingVertical:10,minHeight:50};

function iconImage(key:QuickIcon){return approvedIcon(quickIcon({kind:'note-last',path:'/storage/emulated/0/Note/Example.note',label:'',icon:key}));}
function defaultIcon(pin:Pin):QuickIcon{return quickIcon({...pin,icon:undefined});}
function friendlyPath(path:string){
  return (path.startsWith(ROOT+'/')?path.slice(ROOT.length+1):path).split('/').filter(Boolean).join(' › ');
}
function fileLabel(path:string){return path.split('/').pop()?.replace(/\.(note|pdf|epub|cbz|xps|fb2)$/i,'')||'Shortcut';}
function destinationType(pin:Pin){
  return pin.path==='app:calendar'?'Calendar':pin.path==='app:stars'?'Stars':pin.path==='app:favorites'?'Favorites':pin.kind==='folder'?'Folder':/\.note$/i.test(pin.path)?'Notebook':'Document';
}
function targetKey(pin:Pin){return JSON.stringify([pin.path,pin.kind,pin.kind==='note-page'?pin.page:null]);}
function moved(pins:Pin[],from:number,to:number){
  if(from<0||to<0||from>=pins.length||to>=pins.length||from===to)return pins;
  const next=[...pins];const [pin]=next.splice(from,1);next.splice(to,0,pin);return next;
}
function Button({title,onPress,disabled=false,label,selected=false,icon}:{title:string;onPress:()=>void;disabled?:boolean;label?:string;selected?:boolean;icon?:ApprovedIcon}){
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label||title} accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress}
    style={{minHeight:48,paddingHorizontal:14,paddingVertical:11,borderWidth:1,borderColor:disabled?'#aaa':'#555',backgroundColor:selected?'#000':'#fff',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8}}>
    {icon&&<Image source={approvedIcon(icon)} resizeMode="contain" style={{width:24,height:24,tintColor:selected?'#fff':undefined,opacity:disabled?0.4:1}}/>}
    <Text style={{...font,fontSize:18,color:disabled?'#888':selected?'#fff':'#000'}}>{title}</Text>
  </TouchableOpacity>;
}
function ShortcutPreview({pin}:{pin:Pin}){
  return <View style={{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#555',borderRadius:8,paddingHorizontal:10,paddingVertical:9,minHeight:48}}>
    <Image source={iconImage(quickIcon(pin))} style={{width:26,height:26,marginRight:8}} resizeMode="contain"/>
    <Text style={{...font,flex:1}} numberOfLines={2}>{pin.label.trim()||'Shortcut name'}</Text>
  </View>;
}

export function PrettyQuickEditor({prefs,initialIndex=null,onSaved,onClose,onBackHandler,windowed=false,windowAction='create',initialBrowseKind}:{windowed?:boolean;windowAction?:'create'|'rename'|'link';initialBrowseKind?:BrowseKind;prefs:PrettyPrefs|null;initialIndex?:number|null;onSaved:(next:PrettyPrefs)=>void;onClose:()=>void;onBackHandler?:(handler:(()=>void)|null)=>void}){
  const [pins,setPins]=useState<Pin[]>(()=>prefs?.quick??[]);
  const [editIndex,setEditIndex]=useState<number|null>(initialIndex);
  const [draft,setDraft]=useState<Pin|null>(()=>initialIndex!==null&&initialIndex>=0?prefs?.quick[initialIndex]??null:null);
  const [pageText,setPageText]=useState(()=>draft?.kind==='note-page'?String(draft.page):'');
  const renameOnly=windowed&&windowAction==='rename';
  const linkOnly=windowed&&windowAction==='link';
  const [selecting,setSelecting]=useState(initialIndex===-1||linkOnly);
  const [browseKind,setBrowseKind]=useState<BrowseKind>(initialBrowseKind??'note');
  const [dir,setDir]=useState<string|null>(linkOnly&&initialBrowseKind?(initialBrowseKind==='document'?ROOTS[1]:ROOTS[0]):null);
  const [entries,setEntries]=useState<Entry[]>([]);
  const [loading,setLoading]=useState(false);
  const [folderFailed,setFolderFailed]=useState(false);
  const [reload,setReload]=useState(0);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const saving=useRef(false);
  const [removing,setRemoving]=useState(false);
  const [removeIndex,setRemoveIndex]=useState<number|null>(null);
  const [allIcons,setAllIcons]=useState(false),[iconQuery,setIconQuery]=useState('');
  const [selectedIndex,setSelectedIndex]=useState<number|null>(null);
  const scroll=useRef<ScrollView>(null);
  const reorder=editIndex===null;
  const adding=editIndex===-1;
  const fromReorder=initialIndex===null&&!reorder;
  const isFile=!!draft&&draft.kind!=='folder'&&!draft.path.startsWith('app:');
  const activeRoot=dir?ROOTS.find(root=>dir===root||dir.startsWith(root+'/')):undefined;

  useEffect(()=>{
    if(!dir)return;
    let active=true;
    setEntries([]);setLoading(true);setFolderFailed(false);
    // Only direct children of the chosen root are navigable; a returned path
    // outside that folder must not create a route out of the chooser.
    Promise.resolve().then(()=>NativeModules.DashboardNative.listDir(dir)).then((rows:Entry[])=>{
      if(!active)return;
      setEntries(rows.filter(e=>e.path.startsWith(dir+'/')&&!e.path.slice(dir.length+1).includes('/')&&!e.path.split('/').includes('..')&&
        (e.isDir||browseKind==='note'&&/\.note$/i.test(e.name)||browseKind==='document'&&DOCUMENT.test(e.name)))
        .sort((a,b)=>Number(b.isDir)-Number(a.isDir)||a.name.localeCompare(b.name)));
    }).catch(()=>{if(active)setFolderFailed(true);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[dir,browseKind,reload]);
  useEffect(()=>{scroll.current?.scrollTo?.({y:0,animated:false});},[dir,selecting]);

  const showError=(message:string)=>{setStatus(message);scroll.current?.scrollTo?.({y:0,animated:false});};
  const changeDraft=(next:Pin)=>{setDraft(next);setStatus('');};
  const beginBrowse=(kind:BrowseKind)=>{
    setBrowseKind(kind);setStatus('');setDir(kind==='document'?ROOTS[1]:ROOTS[0]);
  };
  const choose=(pin:Pin)=>{
    setDraft(old=>old?{...pin,label:old.label,icon:linkOnly?quickIcon(old):quickIcon(old)===defaultIcon(old)?defaultIcon(pin):quickIcon(old)}:pin);
    setPageText(pin.kind==='note-page'?String(pin.page):'');
    setDir(null);setSelecting(false);setStatus('');
  };
  const chooseFile=(path:string,isDir:boolean)=>{
    if(draft?.path===path&&draft.kind!=='folder'&&!isDir){setDir(null);setSelecting(false);setStatus('');return;}
    const pin:Pin={kind:isDir?'folder':'note-last',path,label:fileLabel(path)};
    choose({...pin,icon:defaultIcon(pin)});
  };
  const moveTo=(to:number)=>{
    if(selectedIndex===null||busy)return;
    setPins(old=>moved(old,selectedIndex,to));setSelectedIndex(to);setStatus('');
  };
  const save=async(nextPins:Pin[])=>{
    if(!prefs||saving.current)return;
    if(nextPins.some(pin=>!pin.label.trim())){showError('Enter a name for every shortcut.');return;}
    if(nextPins.length>MAX_QUICK_PINS){showError('You can save up to 30 shortcuts. Remove one before adding another.');return;}
    saving.current=true;setBusy(true);setStatus('');
    try{
      const next=normalPretty({...prefs,quick:nextPins.map(pin=>({...pin,label:pin.label.trim()}))});
      if(!await savePrettyPrefs(next))throw Error('Could not save shortcuts. Your changes are still here. Please try Save again.');
      let verified:PrettyPrefs;
      try{verified=await loadPrettyPrefsStrict();}catch{throw Error('Could not verify the saved shortcuts. Your changes are still here. Please try Save again.');}
      if(JSON.stringify(verified)!==JSON.stringify(next))throw Error('Could not verify the saved shortcuts. Your changes are still here. Please try Save again.');
      onSaved(verified);
    }catch(error:unknown){showError(error instanceof Error?error.message:'Could not save shortcuts. Your changes are still here. Please try again.');}
    finally{saving.current=false;setBusy(false);}
  };
  const saveDraft=()=>{
    if(!draft)return;
    let next=draft;
    if(!draft.label.trim()){showError('Enter a shortcut name.');return;}
    if(isFile&&draft.kind==='note-page'){
      const page=Number(pageText.trim());
      if(!/^\d+$/.test(pageText.trim())||!Number.isSafeInteger(page)||page<1||page>2147483647){showError('Enter a whole page number of 1 or higher.');return;}
      next={...draft,page};
    }
    const old=editIndex!==null&&editIndex>=0?pins[editIndex]:null;
    if((!old||targetKey(old)!==targetKey(next))&&pins.some((pin,index)=>index!==editIndex&&targetKey(pin)===targetKey(next))){
      showError('That destination already has a shortcut. Choose another destination or page.');return;
    }
    save(adding?[...pins,next]:pins.map((pin,index)=>index===editIndex?next:pin));
  };
  const back=useCallback(()=>{
    if(saving.current)return;
    setStatus('');
    if(removing){setRemoving(false);return;}
    if(removeIndex!==null){setRemoveIndex(null);return;}
    if(allIcons){setAllIcons(false);setIconQuery('');return;}
    if(dir){setDir(null);return;}
    if(selecting&&draft){setSelecting(false);return;}
    if(fromReorder){setEditIndex(null);setDraft(null);return;}
    onClose();
  },[dir,selecting,draft,removing,removeIndex,allIcons,fromReorder,onClose]);
  useEffect(()=>{onBackHandler?.(back);return()=>onBackHandler?.(null);},[onBackHandler,back]);
  const title=reorder?'Manage quick access':adding?'Add shortcut':linkOnly?'Change link':'Edit shortcut';
  const canSave=!dir&&!selecting&&!removing&&removeIndex===null&&(reorder||!!draft);
  const leftLabel=dir||selecting&&draft||fromReorder?'Back':'Cancel';
  const editSelected=()=>{
    if(selectedIndex===null)return;
    const pin=pins[selectedIndex];setDraft({...pin});setPageText(pin.kind==='note-page'?String(pin.page):'');
    setEditIndex(selectedIndex);setSelecting(false);setStatus('');
    scroll.current?.scrollTo?.({y:0,animated:false});
  };
  const confirmRemove=(index:number)=>{
    const next=pins.filter((_,i)=>i!==index);
    void save(next);
  };
  const removal=(index:number,inline=false)=><View accessibilityLiveRegion="polite" style={{borderWidth:1,borderColor:'#111',padding:14,marginVertical:12,gap:10}}><Text style={font}>Remove {pins[index]?.label}?</Text><Text style={secondary}>This removes the shortcut only. The original notebook, document or folder is kept.</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}><Button title="Keep shortcut" onPress={()=>inline?setRemoveIndex(null):setRemoving(false)} disabled={busy}/><Button title={busy?'Removing…':'Remove shortcut'} label="Confirm remove shortcut" onPress={()=>confirmRemove(index)} disabled={busy}/></View></View>;
  const fileMode=(specific:boolean)=>{
    if(!draft)return;
    const base={path:draft.path,label:draft.label};
    const next:Pin=specific?{...base,kind:'note-page',page:Number(pageText)||1}:{...base,kind:'note-last'};
    changeDraft({...next,icon:quickIcon(draft)===defaultIcon(draft)?defaultIcon(next):quickIcon(draft)});
    if(specific&&!pageText)setPageText('1');
  };

  const iconKeyboard=()=>draft?<View testID="quick-icon-keyboard" style={{height:220,maxHeight:220,borderTopWidth:1,borderColor:'#111',backgroundColor:'#fff'}}><View style={{flexDirection:'row',justifyContent:'flex-end',padding:4}}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Close icon keyboard" onPress={()=>setAllIcons(false)} style={{width:44,height:36,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B57')} style={{width:22,height:22}}/></TouchableOpacity></View><ScrollView keyboardShouldPersistTaps="always" style={{flex:1}} contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',padding:6}}>{ICONS.map(icon=><TouchableOpacity key={icon.key} accessibilityRole="radio" accessibilityLabel={icon.label} accessibilityState={{checked:quickIcon(draft)===icon.key}} disabled={busy} onPress={()=>{changeDraft({...draft,icon:icon.key});setAllIcons(false);}} style={{width:'12.5%',minHeight:43,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:quickIcon(draft)===icon.key?'#000':'#ddd',backgroundColor:quickIcon(draft)===icon.key?'#e5e5e5':'#fff'}}><Image source={icon.image} resizeMode="contain" style={{width:29,height:29}}/></TouchableOpacity>)}</ScrollView></View>:null;
  if(renameOnly&&draft)return <View style={{backgroundColor:'#fff'}}>
    <View style={{paddingVertical:15,paddingHorizontal:20,borderBottomWidth:1,borderColor:'#777',alignItems:'center'}}><Text style={{...font,fontSize:18}}>Edit shortcut</Text></View>
    <View style={{padding:18,gap:8}}><View style={{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#111',minHeight:48}}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose shortcut icon" disabled={busy} onPress={()=>{Keyboard?.dismiss?.();setAllIcons(v=>!v);}} style={{width:50,minHeight:48,borderRightWidth:1,borderColor:'#777',alignItems:'center',justifyContent:'center'}}><Image source={iconImage(quickIcon(draft))} resizeMode="contain" style={{width:27,height:27}}/></TouchableOpacity>
      <TextInput accessibilityLabel="Shortcut name" autoFocus={!allIcons} editable={!busy} value={draft.label} onChangeText={label=>changeDraft({...draft,label})} style={{...input,fontSize:17,flex:1,minWidth:0,borderWidth:0}}/>
      {!!draft.label&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear shortcut name" disabled={busy} onPress={()=>changeDraft({...draft,label:''})} style={{width:42,height:44,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B56')} style={{width:23,height:23}}/></TouchableOpacity>}
    </View>{!!status&&<Text style={secondary}>{status}</Text>}</View>
    {allIcons&&iconKeyboard()}
    <View style={{flexDirection:'row',justifyContent:'flex-end',gap:12,padding:15,borderTopWidth:1,borderColor:'#777'}}><Button title="Cancel" onPress={back} disabled={busy}/><Button title="OK" onPress={saveDraft} selected disabled={busy||!draft.label.trim()}/></View>
  </View>;
  return <View style={{flex:1,backgroundColor:'#fff'}}>
    {windowed?<View style={{padding:13,borderBottomWidth:1,borderColor:'#777',alignItems:'center'}}><Text style={{...font,fontSize:19}}>{title}</Text></View>:<PrettyScreenHeader title={title} left={{label:leftLabel,onPress:back,disabled:busy}} right={canSave?{label:busy?'Saving…':adding?'Add':'Save',onPress:reorder?()=>save(pins):saveDraft,disabled:busy||!prefs}:undefined}/>}
    <ScrollView ref={scroll} style={{flex:1}} contentContainerStyle={{paddingHorizontal:22,paddingTop:18,paddingBottom:28}} keyboardShouldPersistTaps="handled">
      {!!status&&<View accessibilityLiveRegion="polite" style={{padding:12,borderWidth:2,borderColor:'#000',marginBottom:16}}><Text style={{...font,fontSize:18}}>{status}</Text></View>}

      {dir?<>
        <View style={{flexDirection:'row',gap:8,marginBottom:14}}>{ROOTS.map(root=><Button key={root} title={root.split('/').pop()!} label={'Browse '+root.split('/').pop()} selected={activeRoot===root} onPress={()=>setDir(root)} disabled={busy}/>)}</View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12,marginBottom:12}}>
          <Button title="Up" label="Up one folder" disabled={dir===activeRoot||!activeRoot||busy} onPress={()=>setDir(dir.slice(0,dir.lastIndexOf('/')))}/>
          <View accessibilityLabel="Current folder" style={{flex:1,flexDirection:'row',flexWrap:'wrap',alignItems:'center'}}>
            {(activeRoot?[activeRoot.split('/').pop()!,...dir.slice(activeRoot.length).split('/').filter(Boolean)]:[]).map((part,index,parts)=>{
              const path=activeRoot+(index?'/'+parts.slice(1,index+1).join('/'):'');
              return <View key={path} style={{flexDirection:'row',alignItems:'center'}}>{index>0&&<Text style={{...secondary,marginHorizontal:4}}>›</Text>}<TouchableOpacity accessibilityRole="button" accessibilityLabel={'Go to folder '+part} onPress={()=>setDir(path)} style={{minHeight:44,justifyContent:'center',paddingHorizontal:4}}><Text style={{...font,fontSize:18,fontWeight:index===parts.length-1?'600':'400'}}>{part}</Text></TouchableOpacity></View>;
            })}
          </View>
        </View>
        {browseKind==='folder'&&<View style={{marginBottom:12}}><Button title={'Use '+(dir.split('/').pop()||'this folder')} label="Use this folder" onPress={()=>chooseFile(dir,true)} disabled={loading||folderFailed||busy}/></View>}
        {loading?<Text style={{...secondary,paddingVertical:14}}>Loading folder…</Text>:folderFailed?<View><Text style={{...font,marginBottom:12}}>Could not read this folder.</Text><Button title="Retry" onPress={()=>setReload(value=>value+1)}/></View>:<>
          {!entries.length&&<Text style={{...secondary,paddingVertical:16}}>{browseKind==='folder'?'No subfolders. You can use this folder or choose another location.':'No '+(browseKind==='note'?'notebooks':'documents')+' in this folder. Choose another location.'}</Text>}
          {entries.map(entry=><TouchableOpacity key={entry.path} accessibilityRole="button" accessibilityLabel={(entry.isDir?'Open folder ':'Choose ')+entry.name} onPress={()=>entry.isDir?setDir(entry.path):chooseFile(entry.path,false)} style={{minHeight:58,flexDirection:'row',alignItems:'center',paddingVertical:10,borderBottomWidth:1,borderColor:'#ccc'}}>
            <Image source={iconImage(entry.isDir?'files':browseKind==='note'?'notebook':'B70')} style={{width:26,height:26,marginRight:12}} resizeMode="contain"/>
            <Text style={{...font,flex:1}}>{entry.name}</Text>{entry.isDir&&<Image source={approvedIcon('B22')} resizeMode="contain" style={{width:22,height:22,marginHorizontal:10}}/>}
          </TouchableOpacity>)}
        </>}
      </>:reorder?<>
        <Text style={{...font,marginBottom:7}}>Same order as your dashboard</Text>
        <Text style={{...secondary,marginBottom:16}}>Tap Edit or Delete directly. To move a shortcut, tap it, then tap its new position.</Text>
        {removeIndex!==null&&removal(removeIndex,true)}
        {!!pins.length&&<View style={{flexDirection:'row',flexWrap:'wrap',marginHorizontal:-4}}>{pins.map((pin,index)=>{
          const selected=selectedIndex===index;
          const label=selected?'Deselect '+pin.label:selectedIndex===null?'Select shortcut '+(index+1)+': '+pin.label:'Move '+pins[selectedIndex].label+' to position '+(index+1);
          return <View key={index} style={{width:'50%',padding:4}}><TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected,disabled:busy}} disabled={busy||removeIndex!==null} onPress={()=>{if(selected)setSelectedIndex(null);else if(selectedIndex===null)setSelectedIndex(index);else moveTo(index);}} style={{minHeight:76,borderWidth:selected?2:1,borderColor:selected?'#000':'#888',backgroundColor:selected?'#e5e5e5':'#fff',borderRadius:8,paddingHorizontal:11,paddingVertical:10}}>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{...secondary,marginBottom:5}}>{index+1}{selected?' · Selected':selectedIndex!==null?' · Move here':''}</Text><View style={{flexDirection:'row',alignItems:'center',gap:4}}><TouchableOpacity accessibilityRole="button" accessibilityLabel={'Edit '+pin.label} disabled={busy||removeIndex!==null} onPress={event=>{event?.stopPropagation?.();setSelectedIndex(index);setDraft({...pin});setPageText(pin.kind==='note-page'?String(pin.page):'');setEditIndex(index);setSelecting(false);setStatus('');}} style={{minWidth:40,minHeight:40,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B04')} style={{width:25,height:25}}/></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel={'Remove '+pin.label} disabled={busy||removeIndex!==null} onPress={event=>{event?.stopPropagation?.();setRemoveIndex(index);setStatus('');scroll.current?.scrollTo?.({y:0,animated:false});}} style={{minWidth:40,minHeight:40,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B47')} style={{width:25,height:25}}/></TouchableOpacity></View></View>
            <View style={{flexDirection:'row',alignItems:'center'}}><Image source={iconImage(quickIcon(pin))} style={{width:25,height:25,marginRight:8}} resizeMode="contain"/><Text style={{...font,flex:1}} numberOfLines={2}>{pin.label}</Text></View>
          </TouchableOpacity></View>;
        })}</View>}
        {selectedIndex!==null&&removeIndex===null&&<View style={{marginTop:18}}><Text style={{...secondary,marginBottom:10}}>{pins[selectedIndex].label} — position {selectedIndex+1} of {pins.length}</Text><View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}><Button title="Move earlier" icon="B43" label="Move earlier" disabled={selectedIndex===0||busy} onPress={()=>moveTo(selectedIndex-1)}/><Button title="Move later" icon="B43" label="Move later" disabled={selectedIndex===pins.length-1||busy} onPress={()=>moveTo(selectedIndex+1)}/><Button title="Edit selected shortcut" icon="B04" label="Edit selected shortcut" disabled={busy} onPress={editSelected}/><Button title="Deselect" disabled={busy} onPress={()=>setSelectedIndex(null)}/></View></View>}
        {!pins.length&&<Text style={font}>No shortcuts yet. Tap Add on the Quick access list or the Insert tile on the dashboard to add one.</Text>}
      </>:selecting||!draft?<>
        {!windowed&&<Text style={{...font,marginBottom:14}}>What should this shortcut open?</Text>}
        {([
          {title:'Notebook',detail:'Open the last viewed page or a specific page',icon:'notebook',action:()=>beginBrowse('note')},
          {title:'Document',detail:'Choose a document and its opening page',icon:'B70',action:()=>beginBrowse('document')},
          {title:'Folder',detail:'Open a folder in your files',icon:'files',action:()=>beginBrowse('folder')},
          {title:'Calendar',detail:'Open the native calendar',icon:'calendar',action:()=>choose({kind:'note-last',path:'app:calendar',label:'Calendar',icon:'calendar'})},
          {title:'Stars',detail:'Open your starred pages',icon:'stars',action:()=>choose({kind:'note-last',path:'app:stars',label:'Stars',icon:'stars'})},
        ] as {title:string;detail:string;icon:QuickIcon;action:()=>void}[]).map(item=><TouchableOpacity key={item.title} accessibilityRole="button" accessibilityLabel={'Choose '+item.title} disabled={busy} onPress={item.action} style={{flexDirection:'row',alignItems:'center',paddingVertical:windowed?10:15,minHeight:windowed?48:78,borderBottomWidth:windowed?0:1,borderColor:'#bbb'}}>
          <Image source={iconImage(item.icon)} style={{width:30,height:30,marginRight:16}} resizeMode="contain"/><View style={{flex:1}}><Text style={font}>{item.title}</Text>{!windowed&&<Text style={{...secondary,marginTop:4}}>{item.detail}</Text>}</View><Image source={approvedIcon('B22')} resizeMode="contain" style={{width:20,height:20,marginLeft:12}}/>
        </TouchableOpacity>)}
      </>:<>
        {fromReorder&&<Text style={{...secondary,marginBottom:14}}>Save keeps this shortcut and the current order.</Text>}
        {!linkOnly&&<><Text style={{...font,marginBottom:7}}>Name</Text><View style={{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#777'}}><TextInput accessibilityLabel="Shortcut name" editable={!busy} value={draft.label} onChangeText={label=>changeDraft({...draft,label})} style={{...input,flex:1,minWidth:0,borderWidth:0}}/>{!!draft.label&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear shortcut name" disabled={busy} onPress={()=>changeDraft({...draft,label:''})} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B56')} style={{width:24,height:24}}/></TouchableOpacity>}</View></>}
        <View style={section}>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:5}}><Text style={font}>Destination</Text><Button title="Change" label="Change destination" disabled={busy} onPress={()=>{setSelecting(true);setStatus('');}}/></View>
          <Text style={{...secondary,fontWeight:'600',marginBottom:4}}>{destinationType(draft)}</Text>
          <Text style={{...font,fontSize:18}}>{draft.path==='app:calendar'?'Native Calendar':draft.path==='app:stars'?'Starred pages':draft.path==='app:favorites'?'Native Favorites':friendlyPath(draft.path)}</Text>
        </View>
        {isFile&&<View style={section}>
          <Text style={{...font,marginBottom:9}}>Open to</Text><View style={{flexDirection:'row',gap:10}}><Button title="Last viewed page" disabled={busy} selected={draft.kind==='note-last'} onPress={()=>fileMode(false)}/><Button title="Specific page" disabled={busy} selected={draft.kind==='note-page'} onPress={()=>fileMode(true)}/></View>
          {draft.kind==='note-page'&&<View style={{marginTop:12,flexDirection:'row',alignItems:'center',gap:12}}><Text style={{...font,fontSize:18}}>Page</Text><TextInput accessibilityLabel="Page number" editable={!busy} keyboardType="number-pad" value={pageText} onChangeText={value=>{setPageText(value);setStatus('');}} style={{...input,width:100}}/><Text style={{...secondary,flex:1}}>First page is 1.</Text></View>}
        </View>}
        {!linkOnly&&(windowed?<View style={section}><Text style={{...font,marginBottom:8}}>Icon</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose shortcut icon" disabled={busy} onPress={()=>{Keyboard?.dismiss?.();setAllIcons(v=>!v);}} style={{alignSelf:'flex-start',width:64,height:52,borderWidth:1,borderColor:'#111',alignItems:'center',justifyContent:'center'}}><Image source={iconImage(quickIcon(draft))} resizeMode="contain" style={{width:32,height:32}}/></TouchableOpacity></View>:<View style={section}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8}}><Text style={font}>Icon</Text><Button title={allIcons?'Suggested icons':'All icons'} onPress={()=>{setAllIcons(!allIcons);setIconQuery('');}}/></View>{allIcons&&<View style={{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#777',marginBottom:8}}><TextInput accessibilityLabel="Filter icons" value={iconQuery} onChangeText={setIconQuery} placeholder="Find icon" style={{...input,flex:1,minWidth:0,borderWidth:0}}/>{!!iconQuery&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear icon filter" onPress={()=>setIconQuery('')} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Image source={approvedIcon('B56')} style={{width:24,height:24}}/></TouchableOpacity>}</View>}{allIcons&&!ICONS.some(i=>!iconQuery.trim()||(i.label+' '+i.key).toLowerCase().includes(iconQuery.trim().toLowerCase()))&&<Text style={font}>No matching icons.</Text>}<View style={{flexDirection:'row',flexWrap:'wrap',marginHorizontal:-4}}>{(allIcons?ICONS.filter(i=>!iconQuery.trim()||(i.label+' '+i.key).toLowerCase().includes(iconQuery.trim().toLowerCase())):ICONS.filter(i=>['B02','B05','B83','B12','B13','B15','B18','B26','B69','B70','B72','B73',quickIcon(draft)].includes(i.key))).map(icon=>{
          const selected=quickIcon(draft)===icon.key;
          return <View key={icon.key} style={{width:'25%',padding:4}}><TouchableOpacity accessibilityRole="radio" accessibilityLabel={icon.label} accessibilityState={{checked:selected,disabled:busy}} disabled={busy} onPress={()=>changeDraft({...draft,icon:icon.key})} style={{minHeight:76,alignItems:'center',justifyContent:'center',paddingHorizontal:4,paddingVertical:9,borderWidth:selected?2:1,borderColor:'#000',backgroundColor:selected?'#e5e5e5':'#fff',borderRadius:4}}><Image source={icon.image} style={{width:34,height:34,marginBottom:5}} resizeMode="contain"/><Text numberOfLines={2} style={{...secondary,fontSize:15,textAlign:'center',color:'#000'}}>{icon.label}</Text></TouchableOpacity></View>;
        })}</View></View>)}
        {!linkOnly&&<View style={section}><Text style={{...secondary,marginBottom:8}}>Preview</Text><View style={{width:'50%',minWidth:240}}><ShortcutPreview pin={draft}/></View></View>}
        {!windowed&&!adding&&<View style={{...section,marginTop:25,paddingTop:18,borderTopWidth:1,borderColor:'#bbb',alignItems:'flex-start'}}>{removing&&editIndex!==null?removal(editIndex):<Button title="Remove shortcut" icon="B47" label="Remove shortcut" disabled={busy} onPress={()=>{setRemoving(true);setStatus('');}}/>}</View>}
      </>}
    </ScrollView>
    {windowed&&allIcons&&draft&&!linkOnly&&iconKeyboard()}
    {windowed&&<View style={{flexDirection:'row',justifyContent:'flex-end',gap:12,padding:12,borderTopWidth:1,borderColor:'#777'}}><Button title={leftLabel} onPress={back} disabled={busy}/>{canSave&&<Button title={busy?'Saving…':adding?'Add':'Save'} selected disabled={busy||!prefs||!draft?.label.trim()} onPress={saveDraft}/>}</View>}
  </View>;
}
