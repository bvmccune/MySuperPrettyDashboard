import React,{useState,useRef,useEffect} from 'react';
import {Image,Modal,NativeModules,Pressable,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import {approvedIcon} from '../approvedIcons';
import {DottedRule} from '../PrettyDivider';
import {SCREEN_FONT} from '../PrettyScreen';
export const SEARCH_TYPES=[
 ['all','All','All','B16'],['files','Files and folders','Files','B02'],['keywords','Keywords','Key','B09'],['stars','Stars','Stars','B05'],['handwriting','Handwriting','Ink','B51'],['typed','Typed text','Text','B24'],['headings','Headings','Head','B45'],['dates','Dates','Date','B13']
] as const;
export type SearchMode=typeof SEARCH_TYPES[number][0];
const MENU_TYPES=SEARCH_TYPES;
export function validMode(value:unknown):SearchMode{return SEARCH_TYPES.some(row=>row[0]===value)?value as SearchMode:'all';}
let remembered:SearchMode='all',generation=0,tail:Promise<unknown>=Promise.resolve();
export async function loadSearchMode():Promise<SearchMode>{
 const started=generation;try{const n=NativeModules.SuperSearchNative;if(!n)return remembered;const value=validMode(JSON.parse(await n.readText((await n.dataDir())+'/search-mode.json')||'"all"'));if(generation===started)remembered=value;}catch{}return remembered;
}
export function rememberSearchMode(mode:SearchMode):void{
 remembered=validMode(mode);generation++;const value=remembered;
 tail=tail.catch(()=>{}).then(async()=>{const n=NativeModules.SuperSearchNative;if(n)await n.writeText((await n.dataDir())+'/search-mode.json',JSON.stringify(value));}).catch(()=>{});
}
export function SearchModeSelector({mode,onChange,compact=false,leading=false,scale=1}:{mode:SearchMode;onChange:(m:SearchMode)=>void;compact?:boolean;leading?:boolean;scale?:number}){
 const [anchor,setAnchor]=useState<{x:number;y:number}|null>(null);
 const ref=useRef<View>(null);const {width,height}=useWindowDimensions();
 const active=SEARCH_TYPES.find(row=>row[0]===mode)??SEARCH_TYPES[0];
 const icon=(id:typeof SEARCH_TYPES[number][3]|'B27'|'B28'|'B63',size:number)=><Image source={approvedIcon(id)} resizeMode="contain" style={{width:size,height:size}}/>;
 const itemHeight=Math.min(56,Math.floor((height-30)/MENU_TYPES.length)),menuWidth=Math.min(width-8,Math.max(270,270*scale));
 const open=()=>{setAnchor({x:compact&&!leading?Math.max(0,Math.min(width/2-8,width-menuWidth)):0,y:compact?100:108});try{ref.current?.measureInWindow((x,y,w,h)=>{if(w>0&&h>0)setAnchor(a=>a?{x:Math.max(0,Math.min(x,width-menuWidth)),y:Math.max(0,Math.min(y+h,height-itemHeight*MENU_TYPES.length-12))}:null);});}catch{}};
 return <><View ref={ref} collapsable={false}><TouchableOpacity accessibilityRole="button" accessibilityLabel={'Search type: '+active[1]} accessibilityState={{expanded:!!anchor}} onPress={open} style={{width:compact?61*scale:164*scale,minHeight:compact?43*scale:52*scale,flexDirection:'row',gap:compact?5*scale:8*scale,paddingHorizontal:compact?2*scale:12*scale,alignItems:'center',justifyContent:'center',borderRightWidth:1,borderColor:'#111'}}>
 {icon(active[3],24*scale)}{!compact&&<Text numberOfLines={1} style={{fontFamily:SCREEN_FONT,fontSize:13*scale,color:'#000',flexShrink:1}}>{active[1]}</Text>}{icon(anchor?'B28':'B27',(compact?17:22)*scale)}</TouchableOpacity></View>
 {anchor&&<Modal transparent visible animationType="none" onRequestClose={()=>setAnchor(null)}><View style={{flex:1}}><Pressable accessibilityLabel="Dismiss search type menu" onPress={()=>setAnchor(null)} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/><View style={{position:'absolute',left:anchor.x,top:anchor.y,width:menuWidth,borderWidth:1,backgroundColor:'#fff'}}>{MENU_TYPES.map((row,i)=><View key={row[0]}><TouchableOpacity accessibilityRole="button" accessibilityLabel={row[1]} accessibilityState={{selected:mode===row[0]}} onPress={()=>{rememberSearchMode(row[0]);onChange(row[0]);setAnchor(null);}} style={{height:itemHeight,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:12}}>{icon(row[3],24)}<Text style={{fontFamily:SCREEN_FONT,fontSize:21,color:'#000',flex:1}}>{row[1]}</Text>{mode===row[0]&&icon('B63',20)}</TouchableOpacity>{i<MENU_TYPES.length-1&&<DottedRule/>}</View>)}</View></View></Modal>}</>;
}
