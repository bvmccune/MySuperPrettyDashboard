/**
 * Settings for SmartyNote, not the inherited widget-grid wizard.
 * Native Supernote To-do remains authoritative; this screen only connects it.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';
import {
  disconnectSupernote, hasSupernoteLogin, readNativeSupernoteTasks,
  startSupernoteLogin, verifySupernoteLogin, LoginProgress,
} from './prettyCloud';
import {setRoute} from './route';
import {CalendarResult, currentCalendar, loadCalendarCache, refreshCalendar, configureCalendarSource, isCalendarSourceConfigured, configureCalendarToken, isCalendarTokenConfigured} from './prettyCalendar';
import {PrettyScreenHeader, SCREEN_BODY} from './PrettyScreen';
import {DottedRule} from './PrettyDivider';
import {PrettyWindow} from './PrettyWindow';
import {SearchSettingsPane} from './supersearch/SearchSettingsPane';
import {SymbolPreferencesPane} from './supersearch/SymbolPanel';
function SettingsSymbols({close}:{close:()=>void}){const {SymbolPanel}=require('./supersearch/SymbolPanel');const {SymbolBoundary}=require('./supersearch/SymbolBoundary');return <SymbolBoundary onClose={close}><SymbolPanel/></SymbolBoundary>;}

export type SettingsSection='calendar'|'todo'|'search'|'symbols'|'about';
const SECTIONS:ReadonlyArray<{id:SettingsSection;label:string}>=[
  {id:'calendar',label:'Calendar'},
  {id:'todo',label:'To-do'},
  {id:'search',label:'Search'},
  {id:'symbols',label:'Symbols'},
  {id:'about',label:'About'},
];

function TextLine({children, big=false, faint=false, bold=false}: {children:React.ReactNode;big?:boolean;faint?:boolean;bold?:boolean}) {
  return <Text style={{fontSize:big?26:SCREEN_BODY,color:faint?'#555':'#111',fontWeight:bold?'600':'400',lineHeight:big?35:29}}>{children}</Text>;
}
function Action({children,onPress,filled=false,small=false,disabled=false}: {children:React.ReactNode;onPress:()=>void;filled?:boolean;small?:boolean;disabled?:boolean}) {
  return <TouchableOpacity onPress={onPress} disabled={disabled}
    style={{paddingVertical:small?7:11,paddingHorizontal:small?10:15,borderRadius:0,borderWidth:1,borderColor:'#777',backgroundColor:filled?'#000':'#fff',opacity:disabled ? 0.5 : 1,alignSelf:'flex-start',marginRight:8,marginVertical:3}}>
    <Text style={{color:filled?'#fff':'#000',fontSize:small?18:20}}>{children}</Text>
  </TouchableOpacity>;
}
function Divider() {return <View style={{height:1,backgroundColor:'#bbb',marginVertical:13}}/>;}
function Group({title,children}: {title:string;children:React.ReactNode}) {
  return <View style={{marginVertical:7}}>
    <TextLine big bold>{title}</TextLine>
    <View style={{marginTop:8}}>{children}</View>
    <Divider/>
  </View>;
}

export function PrettySettings({initialSection='calendar',onClose,onBackHandler,onTaskConnectionChanged}:{initialSection?:SettingsSection;onClose?:()=>void;onBackHandler?:(handler:(()=>void)|null)=>void;onTaskConnectionChanged?:()=>void}={}): React.JSX.Element {
  const [section,setSection]=useState<SettingsSection>(initialSection);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  const [connected,setConnected] = useState(false);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [code,setCode] = useState('');
  const [progress,setProgress] = useState<LoginProgress|null>(null);
  const [manageSymbols,setManageSymbols]=useState(false);
  const [symbolRevision,setSymbolRevision]=useState(0);
  const [calendarState,setCalendarState] = useState<CalendarResult>(()=>currentCalendar());
  const [calendarConfigured,setCalendarConfigured] = useState(false);
  const [calendarTokenInput,setCalendarTokenInput]=useState('');
  const [calendarTokenConfigured,setCalendarTokenConfigured]=useState(false);
  const [calendarSourceInput,setCalendarSourceInput] = useState('');
  useEffect(()=>{setSection(initialSection);setStatus('');},[initialSection]);
  useEffect(() => {
    let live=true;
    (async()=>{
      const ok=await hasSupernoteLogin().catch(()=>false);
      if(live)setConnected(ok);
      const cached=currentCalendar().snapshot?currentCalendar():await loadCalendarCache();
      if(live)setCalendarState(cached);
      const configured=await isCalendarSourceConfigured().catch(()=>false);
      if(live)setCalendarConfigured(configured);
      const tokenConfigured=await isCalendarTokenConfigured().catch(()=>false);
      if(live)setCalendarTokenConfigured(tokenConfigured);
    })().catch(e=>{if(live)setStatus(String(e?.message??e));});
    return()=>{live=false;};
  },[]);
  // Connection actions persist independently; leaving Settings must not
  // rewrite unrelated shortcut preferences from an older screen snapshot.
  const close = useCallback(() => {if(!busy){if(onClose)onClose();else setRoute('dashboard');}},[busy,onClose]);
  useEffect(()=>{onBackHandler?.(close);return()=>onBackHandler?.(null);},[close,onBackHandler]);
  const closeSymbols = () => {setManageSymbols(false);setSymbolRevision(v=>v+1);};
  const attempt = async(fn:()=>Promise<void>)=>{
    if(busy)return;setBusy(true);setStatus('');
    try {await fn();}
    catch(e:any){setStatus(String(e?.message??e));}
    finally {setBusy(false);}
  };
  const signIn = ()=>attempt(async()=>{
    const r=await startSupernoteLogin(email,password);
    setPassword('');
    if(r.kind==='verify'){setProgress(r);setStatus('Supernote emailed a verification code. Enter it below.');}
    else {onTaskConnectionChanged?.();setProgress(null);setConnected(true);setStatus('Connected. The dashboard will read your existing Supernote To-do tasks.');}
  });
  const verify = ()=>attempt(async()=>{
    if(!progress||progress.kind!=='verify')return;
    await verifySupernoteLogin(email,code,progress.key,progress.timestamp);
    onTaskConnectionChanged?.();
    setCode('');setProgress(null);setConnected(true);
    setStatus('Connected. The dashboard will read your existing Supernote To-do tasks.');
  });
  const saveCalendarSource = ()=>attempt(async()=>{
    await configureCalendarSource(calendarSourceInput);
    setCalendarConfigured(true);setCalendarSourceInput('');
    const result=await refreshCalendar();
    setCalendarState(result);
    setStatus(result.error
      ? 'Feed URL saved locally. Calendar request: '+result.error
      : 'Calendar feed saved and retrieved.');
  });
  const saveCalendarToken = (clear=false)=>attempt(async()=>{
    await configureCalendarToken(clear?'':calendarTokenInput);
    setCalendarTokenConfigured(!clear);setCalendarTokenInput('');
    const result=await refreshCalendar();setCalendarState(result);
    setStatus(result.error?'Calendar credential saved. '+result.error:clear?'Calendar API token removed.':'Calendar API token saved privately.');
  });
  const syncCalendar = ()=>attempt(async()=>{
    const result=await refreshCalendar();
    setCalendarState(result);
    setStatus(result.error
      ? 'Calendar refresh failed. '+result.error+(result.snapshot?' Last saved copy kept.':'')
      : 'Calendar feed retrieved. '+result.snapshot?.feed.events.length+' event records.');
  });
  const testSync = ()=>attempt(async()=>{
    const tasks=await readNativeSupernoteTasks();
    setStatus('Supernote Cloud returned '+tasks.tasks.length+' incomplete task'+(tasks.tasks.length===1?'':'s')+(tasks.truncated?' (list truncated)':'')+'.');
  });
  const disconnect = ()=>attempt(async()=>{
    await disconnectSupernote();onTaskConnectionChanged?.();setConnected(false);setProgress(null);
    setStatus('Disconnected. No To-do task copy is stored in this dashboard.');
  });

  return (
    <View style={styles.screen}>
      <PrettyScreenHeader title="Settings"
        left={{label:'Close',onPress:close,disabled:busy}}
        right={{label:'Done',onPress:close,disabled:busy,accessibilityLabel:onClose?'Done · Return':'Done · Return to dashboard'}}/>
      <View style={styles.root}>
      <ScrollView testID="settings-category-rail" style={styles.rail} contentContainerStyle={{paddingTop:10}} showsVerticalScrollIndicator={false}>
        {SECTIONS.map(item=><TouchableOpacity key={item.id} accessibilityRole="tab" accessibilityLabel={item.label+' settings'} accessibilityState={{selected:section===item.id,disabled:busy}} disabled={busy} onPress={()=>{setSection(item.id);setStatus('');}} style={[styles.category,section===item.id&&styles.selectedCategory]}>
          <DottedRule/>
          <Text style={[styles.categoryText,section===item.id&&styles.selectedCategoryText]}>{item.label}</Text>
        </TouchableOpacity>)}
      </ScrollView>
      <View testID="settings-content-pane" style={styles.pane}>
      <ScrollView key={section} style={{flex:1}} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {section==='calendar'&&<Group title="Calendar">
          <TextLine faint>Uses a configured read-only calendar feed. No native Calendar records are created.</TextLine>
          <TextLine faint>Enter the HTTPS calendar feed URL. It is stored in encrypted device preferences.</TextLine>
          {calendarConfigured&&<TextLine>Calendar feed address saved privately</TextLine>}
          <TextInput style={styles.input} placeholder={calendarConfigured?'Replace feed URL (optional)':'https://your-worker.workers.dev/calendar'}
            autoCapitalize="none" autoCorrect={false} keyboardType="url"
            value={calendarSourceInput} onChangeText={setCalendarSourceInput}/>
          <Action disabled={busy||!calendarSourceInput.trim()} onPress={saveCalendarSource}>
            {calendarConfigured?'Update source URL':'Connect existing Pretty Calendar feed'}
          </Action>
          <TextLine faint>Dashboard keeps the current snapshot on navigation, refreshes on request, and checks every five minutes while active. Failed or offline requests retain the last successful snapshot in the plugin's private app storage.</TextLine>
          <TextLine>Calendar API Token</TextLine>
          <TextLine faint>Required for the protected calendar feed. Your saved token is retained when SmartyNote is updated.</TextLine>
          <TextInput style={styles.input} placeholder={calendarTokenConfigured?'Token saved — enter to replace':'Enter API token'}
            secureTextEntry autoCapitalize="none" autoCorrect={false}
            value={calendarTokenInput} onChangeText={setCalendarTokenInput}/>
          <Action disabled={busy||!calendarTokenInput.trim()} onPress={()=>saveCalendarToken()}>Save API token</Action>
          {calendarTokenConfigured&&<Action disabled={busy} onPress={()=>saveCalendarToken(true)}>Remove API token</Action>}
          <TextLine>Status: {calendarState.status==='fresh'?'Current':calendarState.status==='empty'?'Source has no events':calendarState.status==='cached'?'Saved offline snapshot':calendarState.status==='loading'?'Loading':'Unavailable'}</TextLine>
          {calendarState.snapshot&&<>
            <TextLine faint>Last retrieved: {new Date(calendarState.snapshot.fetchedAt).toLocaleString('en-US')}</TextLine>
            {calendarState.snapshot.feed.updated_at!=null&&
              <TextLine faint>Source updated: {String(calendarState.snapshot.feed.updated_at)}</TextLine>}
            {calendarState.snapshot.feed.polled_at!=null&&
              <TextLine faint>Source polled: {String(calendarState.snapshot.feed.polled_at)}</TextLine>}
          </>}
          {calendarState.error&&<TextLine faint>Last request: {calendarState.error}</TextLine>}
          <Action filled disabled={busy} onPress={syncCalendar}>Refresh Pretty Calendar now</Action>
          <TextLine faint>The token is sent in the request header and is stored in encrypted device preferences.</TextLine>
        </Group>}
        {section==='todo'&&<Group title="To-do">
          <TextLine faint>This reads and updates your actual Supernote To-do items through Supernote Cloud. It does not create a second list. Ensure To-do cloud sync is enabled on the device. Task changes are experimental and require cloud confirmation.</TextLine>
          <TextLine faint>The connection uses Supernote's unofficial cloud API. The account password and verification code are never saved; the session is encrypted on this device. Supernote sessions expire after approximately 30 days.</TextLine>
          {connected?(
            <View style={{marginTop:9}}>
              <TextLine>Connected to Supernote To-do</TextLine>
              <View style={{flexDirection:'row',flexWrap:'wrap'}}>
                <Action filled disabled={busy} onPress={testSync}>Test sync</Action>
                <Action disabled={busy} onPress={disconnect}>Disconnect</Action>
              </View>
            </View>
          ):(
            <>
              <TextInput style={styles.input} placeholder="Supernote account email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
              {!progress&&<TextInput style={styles.input} placeholder="Supernote account password" secureTextEntry value={password} onChangeText={setPassword}/>}
              {progress?.kind==='verify'?(
                <View>
                  <TextInput style={styles.input} placeholder="Verification code from Supernote email" autoCapitalize="characters" value={code} onChangeText={setCode}/>
                  <Action filled disabled={busy} onPress={verify}>Verify and connect</Action>
                  <Action disabled={busy} onPress={()=>setProgress(null)}>Start again</Action>
                </View>
              ):<Action filled disabled={busy} onPress={signIn}>Connect Supernote To-do</Action>}
            </>
          )}
        </Group>}
        {section==='search'&&<Group title="Search"><SearchSettingsPane onManageSymbols={()=>setManageSymbols(true)}/></Group>}
        {section==='symbols'&&<Group title="Symbols"><SymbolPreferencesPane onManageLibrary={()=>setManageSymbols(true)} refreshKey={symbolRevision}/></Group>}
        {section==='about'&&<>
          <Group title="About SmartyNote"><TextLine>SmartyNote · Supernote plugin</TextLine><TextLine faint>Calendar events use the separate read-only Pretty Calendar feed. Your original SuperDashboard settings remain separate.</TextLine></Group>
          <Group title="Dashboard navigation"><TextLine faint>Tap SmartyNote to return to your notebook. Hold a shortcut to edit it. Hold Search to open native Search.</TextLine></Group>
          <Group title="Attribution"><TextLine faint>SmartyNote is based on SuperDashboard. Dashboard text uses Google Sans Flex (SIL Open Font License); the original project and font licenses are included with the plugin.</TextLine><TextLine faint>Integrated search is based on SuperSearch by weedwhitesandwine, licensed under MIT.</TextLine></Group>
        </>}
      </ScrollView>
      {!!status&&<View style={styles.status}><ScrollView style={{flex:1,maxHeight:320}}><TextLine>{status}</TextLine></ScrollView><Action small onPress={()=>setStatus('')}>Dismiss</Action></View>}
      </View>
      </View>
      {manageSymbols&&<PrettyWindow title="Symbol management" onClose={closeSymbols} widthFraction={.88} heightFraction={.84} testID="settings-symbol-library-window"><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:22}}><SettingsSymbols close={closeSymbols}/></ScrollView></PrettyWindow>}
    </View>
  );
}
const styles=StyleSheet.create({
  root:{flex:1,backgroundColor:'#fff',flexDirection:'row'},
  screen:{flex:1,backgroundColor:'#fff'},
  rail:{width:'26%',minWidth:150,maxWidth:245,flexGrow:0,flexShrink:0,borderRightWidth:1,borderColor:'#111'},
  category:{position:'relative',minHeight:84,paddingHorizontal:18,paddingVertical:20,justifyContent:'center',borderLeftWidth:3,borderLeftColor:'transparent'},
  categoryText:{fontSize:21,color:'#111',fontWeight:'400'},
  selectedCategory:{backgroundColor:'#f1f1f1',borderLeftColor:'#111'},
  selectedCategoryText:{fontWeight:'600'},
  pane:{flex:1,minWidth:0},
  content:{paddingHorizontal:25,paddingTop:18,paddingBottom:28},
  input:{borderWidth:1,borderColor:'#999',borderRadius:0,backgroundColor:'#fff',fontSize:21,color:'#000',paddingHorizontal:12,paddingVertical:11,marginVertical:7,minWidth:0,width:'100%'},
  status:{flexDirection:'row',alignItems:'center',borderTopWidth:1,borderColor:'#888',padding:12,justifyContent:'space-between'},
});
