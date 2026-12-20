import React,{useRef,useState} from 'react';
import {Image,Modal,Pressable,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {SCREEN_FONT} from './PrettyScreen';
import {approvedIcon} from './approvedIcons';
import {MetadataCriteria,chooseMetadataField,MetadataField} from './prettyMetadataSort';

type Props={
 value:MetadataCriteria; change:(c:MetadataCriteria)=>void; scale:number;
 open:boolean; onOpen:()=>void; close:()=>void; reset:()=>void;
 date:string; folder:string|null; pickDate:()=>void; pickFolder:()=>void;
 search?:boolean; fields:readonly {key:MetadataField}[]; pageCreated?:boolean;
};
export function PrettyResultMenu({value,change,scale:s,open,onOpen,close,reset,date,folder,pickDate,pickFolder,search,fields,pageCreated}:Props){
 const {height,width}=useWindowDimensions();
 const button=useRef<View>(null);
 const [top,setTop]=useState(140*s);
 const [edit,setEdit]=useState<'size'|'pageCount'|null>(null);
 const show=()=>{setEdit(null);onOpen();button.current?.measureInWindow?.((_x,y,_w,h)=>{if(h>0)setTop(y+h);});};
 const rowHeight=Math.min(41*s,(height-16)/13);
 const font={fontFamily:SCREEN_FONT,fontSize:13*s,color:'#111'};
 const row={height:rowHeight,flexDirection:'row' as const,alignItems:'center' as const,paddingHorizontal:10*s,borderBottomWidth:.6,borderColor:'#bbb'};
 const heading=(label:string)=><View style={[row,{justifyContent:'center',borderColor:'#222'}]}><Text style={{...font,fontWeight:'600'}}>{label}</Text></View>;
 const sorts:[MetadataCriteria['sort'],string,string][]=[
  ...((search?[['default','Best match','Best match']]:[]) as [MetadataCriteria['sort'],string,string][]),
  ['name','Name','Name'],['size','Size','File size'],['modified','Modified','Last modified'],
  [pageCreated?'pageCreated':'created','Created',pageCreated?'Page created':'Notebook created'],['pageCount','Pages','Number of pages']
 ];
 const enabled=(key:string)=>fields.some(f=>f.key===key);
 const sortRows=sorts.filter(([key])=>key==='default'||enabled(key)).map(([key,label,access])=>{
  const selected=value.sort===key;
  const desc=value.descending;
  const direction=key==='name'?(desc?'Z–A':'A–Z'):key==='size'||key==='pageCount'?(desc?'9–1':'1–9'):(desc?'Newest':'Oldest');
  return <Pressable key={key} accessibilityRole="radio" accessibilityLabel={access} accessibilityState={{checked:selected}}
    onPress={()=>{setEdit(null);change(selected&&key!=='default'?{...value,descending:!desc}:chooseMetadataField(value,key));}} style={row}>
    <Text style={{...font,flex:1}}>{label}</Text>
    {selected&&key!=='default'&&<Text style={font}>{direction}</Text>}
    {selected&&<Image source={approvedIcon(key==='default'?'B63':'B52')} style={{width:17*s,height:17*s,marginLeft:5*s,transform:[{rotate:key==='default'?'0deg':desc?'-90deg':'90deg'}]}}/>}
  </Pressable>;
 });
 const option=(label:string,detail:string,press:()=>void,access=label)=><Pressable accessibilityRole="button" accessibilityLabel={access} onPress={press} style={row}>
  <Text style={font}>{label}</Text><Text numberOfLines={1} ellipsizeMode="middle" style={{...font,flex:1,textAlign:'right',marginLeft:5}}>{detail}</Text>
  <Image source={approvedIcon('B22')} style={{width:14*s,height:14*s,marginLeft:4}}/>
 </Pressable>;
 const range=(key:'size'|'pageCount',label:string)=>{
  const bounds=value.bounds?.[key]??{min:'',max:''};
  const {min,max}=bounds;
  const invalid=!!min&&!!max&&Number(min)>Number(max);
  const summary=min&&max?min+' – '+max:min?'≥ '+min:max?'≤ '+max:'Any';
  if(edit!==key)return option(label,summary,()=>setEdit(key),'Filter '+label);
  return <View style={row}>
    <Pressable style={{flex:1,justifyContent:'center',height:'100%'}} onPress={()=>setEdit(null)}><Text style={font}>{invalid?'Min > Max':label}</Text></Pressable>
    {(['min','max'] as const).map(k=><TextInput key={k} accessibilityLabel={label+' '+k} placeholder={k==='min'?'Min':'Max'} placeholderTextColor="#666" value={bounds[k]} keyboardType="number-pad" maxLength={9}
      style={{...font,width:'29%',padding:0,marginLeft:5,borderBottomWidth:1,height:rowHeight-6}}
      onChangeText={raw=>change({...value,bounds:{...value.bounds,[key]:{...bounds,[k]:raw.replace(/[^0-9]/g,'')}}})}/>)}
  </View>;
 };
 return <><View ref={button} collapsable={false}>
  <Pressable accessibilityRole="button" accessibilityLabel="Filter / Sort" onPress={show} style={{width:54*s,height:46*s,alignItems:'center',justifyContent:'center'}}>
    <Image source={approvedIcon('B35')} style={{width:22*s,height:22*s}}/>
  </Pressable></View>
  {open&&<Modal transparent visible animationType="none" onRequestClose={close}>
   <View style={{flex:1}}>
    <Pressable accessibilityLabel="Close menu" onPress={close} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
    <View testID={search?'search-filter-window':'recent-filter-window'} style={{position:'absolute',right:15*s,top:Math.min(top,height-rowHeight*(sortRows.length+7)-8),width:Math.min(width-30*s,Math.max(width*.232,196*s)),backgroundColor:'#fff',borderWidth:1,borderRadius:3}}>
     {heading('Sort by')}{sortRows}{heading('Filter by')}
     {option('Date',date,pickDate,'Choose dates…')}
     {option('Folder',folder?.split('/').pop()||'All folders',pickFolder,'Choose folder scope')}
     {enabled('pageCount')&&range('pageCount','Pages')}{range('size','Size (KB)')}
     <View style={{flexDirection:'row'}}>{['Reset','Done'].map((label,i)=><Pressable key={label} accessibilityLabel={label} accessibilityRole="button" style={{flex:1,height:rowHeight,alignItems:'center',justifyContent:'center'}} onPress={i?close:()=>{setEdit(null);reset();}}><Text style={font}>{label}</Text></Pressable>)}</View>
    </View>
   </View>
  </Modal>}
 </>;
}
