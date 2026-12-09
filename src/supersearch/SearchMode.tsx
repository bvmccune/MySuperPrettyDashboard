import React,{useState} from 'react';
import {Modal,NativeModules,Text,TouchableOpacity,View} from 'react-native';
import {PrettyScreenHeader} from '../PrettyScreen';
import {dashboardFont} from '../prettyDesign';
export const SEARCH_TYPES=[
 ['all','All','All'],['files','Files and folders','Files'],['handwriting','Handwriting','Ink'],['typed','Typed text','Text'],['keywords','Keywords','Key'],['symbols','Symbols','Sym'],['headings','Headings','Head'],['stars','Stars','Stars'],['dates','Dates','Date']
] as const;
export type SearchMode=typeof SEARCH_TYPES[number][0];
export function validMode(value:unknown):SearchMode{return SEARCH_TYPES.some(row=>row[0]===value)?value as SearchMode:'all';}
let remembered:SearchMode='all',generation=0,tail:Promise<unknown>=Promise.resolve();
export async function loadSearchMode():Promise<SearchMode>{
 const started=generation;try{const n=NativeModules.SuperSearchNative;if(!n)return remembered;const value=validMode(JSON.parse(await n.readText((await n.dataDir())+'/search-mode.json')||'"all"'));if(generation===started)remembered=value;}catch{}return remembered;
}
export function rememberSearchMode(mode:SearchMode):void{
 remembered=validMode(mode);generation++;const value=remembered;
 tail=tail.catch(()=>{}).then(async()=>{const n=NativeModules.SuperSearchNative;if(n)await n.writeText((await n.dataDir())+'/search-mode.json',JSON.stringify(value));}).catch(()=>{});
}
export function SearchModeSelector({mode,onChange,compact=false,scale=1}:{mode:SearchMode;onChange:(m:SearchMode)=>void;compact?:boolean;scale?:number}){
 const [open,setOpen]=useState(false);const active=SEARCH_TYPES.find(row=>row[0]===mode)??SEARCH_TYPES[0];
 return <><TouchableOpacity accessibilityRole="button" accessibilityLabel={'Search type: '+active[1]} onPress={()=>setOpen(true)} style={{width:compact?42*scale:undefined,minHeight:compact?43*scale:40,paddingHorizontal:compact?2*scale:12,alignItems:'center',justifyContent:'center',borderRightWidth:compact?1:0,borderColor:'#aaa'}}>
 <Text numberOfLines={1} style={{fontFamily:dashboardFont(500),fontSize:(compact?11:18)*scale,color:'#000'}}>{compact?active[2]:active[1]}</Text><Text style={{fontFamily:dashboardFont(500),fontSize:(compact?10:12)*scale,color:'#000'}}>B27</Text></TouchableOpacity>
 {open&&<Modal visible animationType="none" onRequestClose={()=>setOpen(false)}><View style={{flex:1,backgroundColor:'#fff'}}><PrettyScreenHeader title="Search type" left={{label:'Cancel',onPress:()=>setOpen(false)}}/>{SEARCH_TYPES.map(row=><TouchableOpacity key={row[0]} accessibilityRole="button" accessibilityLabel={row[1]} accessibilityState={{selected:mode===row[0]}} onPress={()=>{rememberSearchMode(row[0]);onChange(row[0]);setOpen(false);}} style={{padding:20,borderBottomWidth:1,borderColor:'#aaa',backgroundColor:mode===row[0]?'#111':'#fff'}}><Text style={{fontFamily:dashboardFont(500),fontSize:21,color:mode===row[0]?'#fff':'#000'}}>{row[1]}</Text></TouchableOpacity>)}</View></Modal>}</>;
}
