import React,{useRef,useState} from 'react';
import {Image,Modal,Pressable,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {SCREEN_FONT} from './PrettyScreen';
import {approvedIcon} from './approvedIcons';
import {MetadataCriteria,chooseMetadataField,chooseMetadataFilter,metadataLabel,METADATA_FIELDS,MetadataField} from './prettyMetadataSort';

import {PrettyDatePickerWindow} from './PrettyTaskDatePicker';
type Props={
 value:MetadataCriteria; change:(c:MetadataCriteria)=>void; scale:number;
 open:boolean; onOpen:()=>void; close:()=>void; reset:()=>void;
 date:string; folder:string|null; pickDate:()=>void; pickFolder:()=>void;
 search?:boolean; extras?:{content:{label:string;selected:boolean;press:()=>void}[];starred?:{selected:boolean;press:()=>void};fuzzy?:{selected:boolean;press:()=>void};dates?:{label:string;selected:boolean;press:()=>void}[]}; fields:readonly {key:MetadataField}[]; pageCreated?:boolean;
};
export function PrettyResultMenu({value,change,scale:s,open,onOpen,close,reset,date,folder,pickDate,pickFolder,search,extras,fields,pageCreated}:Props){
 const {height,width}=useWindowDimensions();
 const button=useRef<View>(null);
 const [top,setTop]=useState(140*s);
 const [edit,setEdit]=useState<'size'|'pageCount'|null>(null);
 const [detail,setDetail]=useState<'sort'|'metadata'|'content'|'date'|null>(null);
 const [metadataDate,setMetadataDate]=useState(false);
 const show=()=>{setEdit(null);setDetail(null);onOpen();button.current?.measureInWindow?.((_x,y,_w,h)=>{if(h>0)setTop(y+h);});};
 const rowHeight=Math.min(35*s,(height-16)/15);
 const font={fontFamily:SCREEN_FONT,fontSize:13*s,color:'#111'};
 const row={height:rowHeight,flexDirection:'row' as const,alignItems:'center' as const,paddingHorizontal:10*s,borderBottomWidth:.6,borderColor:'#bbb'};
 const heading=(label:string)=><View style={[row,{justifyContent:'center',borderColor:'#222',height:rowHeight*.65}]}><Text style={{...font,fontWeight:'600'}}>{label}</Text></View>;
 const sorts:[MetadataCriteria['sort'],string,string][]=[
  ...((search?[['default','Best match','Best match']]:[]) as [MetadataCriteria['sort'],string,string][]),
  ['name','Name','Name'],['size','Size','File size'],['modified','Modified','Last modified'],
  [pageCreated?'pageCreated':'created','Created',pageCreated?'Page created':'Notebook created'],['pageCount','Pages','Number of pages']
 ];
 const enabled=(key:string)=>fields.some(f=>f.key===key);
 const moreSorts:[MetadataCriteria['sort'],string,string][]=[['default',search?'Best match':'Default order',search?'Best match':'Default order'],...(search?[['activity','Newest first','Newest first'] as [MetadataCriteria['sort'],string,string]]:[]),...METADATA_FIELDS.map(f=>[f.key,f.label,f.label] as [MetadataCriteria['sort'],string,string])];
 const sortRows=(detail==='sort'?moreSorts:sorts).filter(([key])=>key==='default'||key==='activity'||enabled(key)).map(([key,label,access])=>{
  const selected=value.sort===key;
  const desc=value.descending;
  const direction=METADATA_FIELDS.find(f=>f.key===key)?.kind==='text'?(desc?'Z–A':'A–Z'):key==='size'||key==='pageCount'?(desc?'9–1':'1–9'):(desc?'Newest':'Oldest');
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
 const pick=(label:string,selected:boolean,press:()=>void,check=false)=><Pressable key={label} accessibilityRole={check?'checkbox':'radio'} accessibilityLabel={label} accessibilityState={{checked:selected}} style={row} onPress={press}><Text style={{...font,flex:1}}>{label}</Text>{(selected||check)&&<Image source={approvedIcon(check?(selected?'B61':'B60'):'B63')} style={{width:17*s,height:17*s}}/>}</Pressable>;
 const back=<Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={()=>setDetail(null)} style={row}><Image source={approvedIcon('B21')} style={{width:14*s,height:14*s,marginRight:6*s}}/><Text style={font}>Back</Text></Pressable>;
 const field=METADATA_FIELDS.find(f=>f.key===value.filter);
 const metaInput=field?.kind==='text'?<View style={row}><TextInput accessibilityLabel="Filter value" placeholder="Filter value" placeholderTextColor="#666" value={value.text} onChangeText={text=>change({...value,text})} style={{...font,flex:1,borderBottomWidth:1,padding:0}}/></View>:field?.kind==='date'?option('Range',value.from?(value.from+' – '+value.to):'Any',()=>setMetadataDate(true)):field?.kind==='number'?<View style={row}>{(['min','max'] as const).map(k=><TextInput key={k} accessibilityLabel={'Metadata '+k} placeholder={k==='min'?'Min':'Max'} value={value[k]} keyboardType="number-pad" onChangeText={raw=>change({...value,[k]:raw.replace(/[^0-9]/g,'')})} style={{...font,flex:1,borderBottomWidth:1,marginHorizontal:3,padding:0}}/>)}</View>:null;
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
  {open&&metadataDate&&<PrettyDatePickerWindow value={value.from} initialEnd={value.to} range onCancel={()=>setMetadataDate(false)} onSave={(from,to)=>{change({...value,from,to:to||from});setMetadataDate(false);}}/>}{open&&!metadataDate&&<Modal transparent visible animationType="none" onRequestClose={()=>detail?setDetail(null):close()}>
   <View style={{flex:1}}>
    <Pressable accessibilityLabel="Close menu" onPress={close} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
    <View testID={search?'search-filter-window':'recent-filter-window'} style={{position:'absolute',right:15*s,top:Math.max(0,Math.min(top,height-rowHeight*(detail==='sort'?sortRows.length+2:detail==='metadata'?fields.length+4:detail==='content'?((extras?.content.length??0)+4):detail==='date'?((extras?.dates?.length??0)+3):sortRows.length+9)-8)),width:Math.min(width-30*s,Math.max(width*.232,196*s)),backgroundColor:'#fff',borderWidth:1,borderRadius:3}}>
     {detail==='sort'?<>{heading('Sort by')}{sortRows}{back}</>:detail==='metadata'?<>{heading('Metadata filter')}{pick('None',value.filter==='none',()=>change(chooseMetadataFilter(value,'none')))}{METADATA_FIELDS.filter(f=>enabled(f.key)).map(f=>pick(f.label,value.filter===f.key,()=>change(chooseMetadataFilter(value,f.key))))}{metaInput}{back}</>:detail==='content'?<>{heading('Content')}{extras?.content.map(c=>pick(c.label,c.selected,c.press))}{extras?.starred&&pick('Starred pages',extras.starred.selected,extras.starred.press,true)}{extras?.fuzzy&&pick('Close matches',extras.fuzzy.selected,extras.fuzzy.press,true)}{back}</>:detail==='date'?<>{heading('Date')}{extras?.dates?.map(c=>pick(c.label,c.selected,()=>{c.press();setDetail(null);}))}{option('Choose dates…','',()=>{setDetail(null);pickDate();})}{back}</>:<>
     {heading('Sort by')}{sortRows}{option('More sort',moreSorts.find(([k])=>k===value.sort)?.[1]??'',()=>setDetail('sort'))}{heading('Filter by')}
     {option('Date',date,extras?.dates?()=>setDetail('date'):pickDate,'Choose dates…')}
     {option('Folder',folder?.split('/').pop()||'All folders',pickFolder,'Choose folder scope')}
     {enabled('pageCount')&&range('pageCount','Pages')}{range('size','Size (KB)')}{option('Metadata',metadataLabel(value.filter),()=>setDetail('metadata'))}{extras&&(extras.content.length>0||extras.starred||extras.fuzzy)&&option('Content','',()=>setDetail('content'))}
     <View style={{flexDirection:'row'}}>{['Reset','Done'].map((label,i)=><Pressable key={label} accessibilityLabel={label} accessibilityRole="button" style={{flex:1,height:rowHeight,alignItems:'center',justifyContent:'center'}} onPress={i?close:()=>{setEdit(null);reset();}}><Text style={font}>{label}</Text></Pressable>)}</View></>}
    </View>
   </View>
  </Modal>}
 </>;
}
