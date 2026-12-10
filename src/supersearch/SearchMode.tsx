import React,{useState,useRef,useEffect} from 'react';
import {Image,Modal,NativeModules,Pressable,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {approvedIcon} from '../approvedIcons';
import {DottedRule} from '../PrettyDivider';
import {SymbolIcon,SymbolDefinition} from './SymbolTeacher';
import {dashboardFont} from '../prettyDesign';
export const SEARCH_TYPES=[
 ['all','All','All','B16'],['files','Files and folders','Files','B02'],['keywords','Keywords','Key','B09'],['stars','Stars','Stars','B05'],['handwriting','Handwriting','Ink','B51'],['typed','Typed text','Text','B24'],['headings','Headings','Head','B45'],['symbols','Symbols','Sym','A01'],['dates','Dates','Date','B13']
] as const;
export type SearchMode=typeof SEARCH_TYPES[number][0];
const MENU_TYPES=SEARCH_TYPES.filter(row=>row[0]!=='symbols');
export function validMode(value:unknown):SearchMode{return SEARCH_TYPES.some(row=>row[0]===value)?value as SearchMode:'all';}
let remembered:SearchMode='all',generation=0,tail:Promise<unknown>=Promise.resolve();
export async function loadSearchMode():Promise<SearchMode>{
 const started=generation;try{const n=NativeModules.SuperSearchNative;if(!n)return remembered;const value=validMode(JSON.parse(await n.readText((await n.dataDir())+'/search-mode.json')||'"all"'));if(generation===started)remembered=value==='symbols'?'all':value;}catch{}return remembered;
}
export function rememberSearchMode(mode:SearchMode):void{
 if(mode==='symbols')return;
 remembered=validMode(mode);generation++;const value=remembered;
 tail=tail.catch(()=>{}).then(async()=>{const n=NativeModules.SuperSearchNative;if(n)await n.writeText((await n.dataDir())+'/search-mode.json',JSON.stringify(value));}).catch(()=>{});
}
export function SearchModeSelector({mode,onChange,compact=false,scale=1}:{mode:SearchMode;onChange:(m:SearchMode)=>void;compact?:boolean;scale?:number}){
 const [anchor,setAnchor]=useState<{x:number;y:number}|null>(null);
 const ref=useRef<View>(null);const {width,height}=useWindowDimensions();
 const active=SEARCH_TYPES.find(row=>row[0]===mode)??SEARCH_TYPES[0];
 const icon=(id:typeof SEARCH_TYPES[number][3]|'B27'|'B28'|'B63',size:number)=><Image source={approvedIcon(id)} resizeMode="contain" style={{width:size,height:size}}/>;
 const itemHeight=Math.min(56,Math.floor((height-30)/MENU_TYPES.length)),menuWidth=Math.min(width-8,Math.max(270,270*scale));
 const open=()=>{setAnchor({x:compact?Math.max(0,Math.min(width/2-8,width-menuWidth)):0,y:compact?100:108});try{ref.current?.measureInWindow((x,y,w,h)=>{if(w>0&&h>0)setAnchor(a=>a?{x:Math.max(0,Math.min(x,width-menuWidth)),y:Math.max(0,Math.min(y+h,height-itemHeight*MENU_TYPES.length-12))}:null);});}catch{}};
 return <><View ref={ref} collapsable={false}><TouchableOpacity accessibilityRole="button" accessibilityLabel={'Search type: '+active[1]} accessibilityState={{expanded:!!anchor}} onPress={open} style={{width:compact?90*scale:230*scale,minHeight:compact?43*scale:52*scale,flexDirection:'row',gap:compact?5*scale:8*scale,paddingHorizontal:compact?2*scale:12*scale,alignItems:'center',justifyContent:'center',borderRightWidth:1,borderColor:'#111'}}>
 {!compact&&icon(active[3],24*scale)}<Text numberOfLines={1} style={{fontFamily:dashboardFont(500),fontSize:(compact?17:21)*scale,color:'#000',flexShrink:1}}>{compact?active[2]:active[1]}</Text>{icon(anchor?'B28':'B27',(compact?17:22)*scale)}</TouchableOpacity></View>
 {anchor&&<Modal transparent visible animationType="none" onRequestClose={()=>setAnchor(null)}><View style={{flex:1}}><Pressable accessibilityLabel="Dismiss search type menu" onPress={()=>setAnchor(null)} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/><View style={{position:'absolute',left:anchor.x,top:anchor.y,width:menuWidth,borderWidth:1,backgroundColor:'#fff'}}>{MENU_TYPES.map((row,i)=><View key={row[0]}><TouchableOpacity accessibilityRole="button" accessibilityLabel={row[1]} accessibilityState={{selected:mode===row[0]}} onPress={()=>{rememberSearchMode(row[0]);onChange(row[0]);setAnchor(null);}} style={{height:itemHeight,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:12}}>{icon(row[3],24)}<Text style={{fontFamily:dashboardFont(500),fontSize:21,color:'#000',flex:1}}>{row[1]}</Text>{mode===row[0]&&icon('B63',20)}</TouchableOpacity>{i<MENU_TYPES.length-1&&<DottedRule/>}</View>)}</View></View></Modal>}</>;
}

/** Same selectable symbol control for Home and Search. The library stays local. */
export function SymbolSelector({value,onChange,compact=false,definitions,onManage}:{value:string;onChange:(id:string)=>void;compact?:boolean;definitions?:SymbolDefinition[];onManage?:()=>void}){
 const [defs,setDefs]=useState<SymbolDefinition[]>([]),[open,setOpen]=useState(false),[failed,setFailed]=useState(false);
 const {width,height}=useWindowDimensions();
 const anchor=useRef<View>(null);
 const [position,setPosition]=useState<{left:number;top:number}>({left:16,top:108});
 const menuWidth=Math.min(width-32,340);
 const show=()=>{setOpen(true);try{anchor.current?.measureInWindow((x,y,w,h)=>{if(w>0&&h>0)setPosition({left:Math.max(8,Math.min(x,width-menuWidth-8)),top:Math.max(8,Math.min(y+h,height-Math.min(height*.7,Math.max(100,(definitions??defs).length*64+(onManage?64:0)))-8))});});}catch{}};
 useEffect(()=>{if(definitions!==undefined)return;let live=true;setFailed(false);Promise.resolve().then(()=>require('../symbols/runtime').list()).then((list:SymbolDefinition[])=>{if(live)setDefs(list.filter(s=>s.searchable!==false));}).catch(()=>{if(live)setFailed(true);});return()=>{live=false;};},[open,definitions]);
 const available=definitions??defs;
 const chosen=available.find(s=>s.id===value);
 return <View ref={anchor} collapsable={false} style={{flex:1,minWidth:0}}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose symbol" accessibilityState={{expanded:open}} onPress={show} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:compact?40:50,paddingHorizontal:6}}>{chosen&&<SymbolIcon symbol={chosen} size={compact?26:40}/>}<Text numberOfLines={1} style={{fontFamily:dashboardFont(500),fontSize:compact?15:21,flex:1,color:'#000'}}>{chosen?.name??'Select symbol'}</Text><Image source={approvedIcon(open?'B28':'B27')} style={{width:16,height:16}} resizeMode="contain"/></TouchableOpacity>{open&&<Modal visible transparent animationType="none" onRequestClose={()=>setOpen(false)}><View style={{flex:1}}><Pressable accessibilityLabel="Dismiss symbol menu" onPress={()=>setOpen(false)} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/><View style={{position:'absolute',top:position.top,left:position.left,width:menuWidth,maxHeight:height*.7,borderWidth:1,backgroundColor:'#fff'}}><ScrollView>{available.map(s=><View key={s.id}><TouchableOpacity accessibilityRole="button" accessibilityLabel={s.name??s.keyword} delayLongPress={200} onLongPress={onManage?()=>{setOpen(false);onManage();}:undefined} onPress={()=>{onChange(s.id);setOpen(false);}} style={{flexDirection:'row',alignItems:'center',padding:8,gap:8}}><SymbolIcon symbol={s}/><Text style={{fontFamily:dashboardFont(500),fontSize:19,flex:1,color:'#000'}}>{s.name??s.keyword}</Text>{s.id===value&&<Image source={approvedIcon('B63')} style={{width:24,height:24}}/>}</TouchableOpacity><DottedRule/></View>)}{!available.length&&<Text style={{padding:12,color:'#000',fontFamily:dashboardFont(500),fontSize:18}}>{failed?'Symbol library unavailable. Open Settings.':'No searchable symbols.'}</Text>}{onManage&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Manage symbols" onPress={()=>{setOpen(false);onManage();}} style={{minHeight:52,padding:12,flexDirection:'row',alignItems:'center',gap:10}}><Image source={approvedIcon('B17')} style={{width:24,height:24}}/><Text style={{flex:1,fontFamily:dashboardFont(500),fontSize:19,color:'#000'}}>Manage symbols</Text></TouchableOpacity>}</ScrollView></View></View></Modal>}</View>;
}
