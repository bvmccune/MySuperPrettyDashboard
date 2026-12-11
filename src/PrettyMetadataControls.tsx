/** Identical metadata controls for Recent and Search; native-style radio rows. */
import React,{useState} from 'react';
import {Image,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {approvedIcon} from './approvedIcons';
import {SCREEN_FONT} from './PrettyScreen';
import {PrettyDatePickerWindow} from './PrettyTaskDatePicker';
import {MetadataCriteria,MetadataField,SortField,METADATA_FIELDS,metadataLabel,chooseMetadataField,chooseMetadataFilter,DEFAULT_METADATA} from './prettyMetadataSort';
export function PrettyMetadataControls({value,onChange,fields,search=false,defaultLabel,scale=1}:{value:MetadataCriteria;onChange:(v:MetadataCriteria)=>void;fields:typeof METADATA_FIELDS;search?:boolean;defaultLabel?:string;scale?:number}){
 const [choosing,setChoosing]=useState(false),[dateOpen,setDateOpen]=useState(false);
 const text={fontFamily:SCREEN_FONT,fontSize:18*scale,color:'#000',includeFontPadding:false} as const;
 const radio=(label:string,checked:boolean,press:()=>void,key=label)=><TouchableOpacity key={key} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked}} onPress={press} style={{flexDirection:'row',alignItems:'center',minHeight:44*scale,gap:12*scale,borderBottomWidth:0.6,borderColor:'#bbb'}}><Image source={approvedIcon(checked?'B59':'B58')} style={{width:22*scale,height:22*scale}}/><Text style={text}>{label}</Text></TouchableOpacity>;
 const field=fields.find(f=>f.key===value.filter);
 const button=(label:string,press:()=>void,selected=false)=><TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}} onPress={press} style={{borderWidth:1,borderColor:'#111',padding:10*scale,minHeight:42*scale,backgroundColor:selected?'#111':'#fff',justifyContent:'center'}}><Text style={{...text,color:selected?'#fff':'#000'}}>{label}</Text></TouchableOpacity>;
 const input=(label:string,v:string,onText:(s:string)=>void,numeric=false)=><TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor="#777" value={v} onChangeText={onText} keyboardType={numeric?'decimal-pad':'default'} style={{...text,flex:1,minWidth:0,borderWidth:1,borderColor:'#888',padding:10*scale,minHeight:42*scale}}/>;
 return <View style={{gap:8*scale}}>
  <Text style={{...text,fontWeight:'500',marginTop:8*scale}}>Sort by</Text>
  {radio(defaultLabel??(search?'Best match':'Default order'),value.sort==='default',()=>onChange(chooseMetadataField(value,'default')),'default')}
  {search&&radio('Newest first',value.sort==='activity',()=>onChange(chooseMetadataField(value,'activity')),'activity')}
  {fields.map(f=>radio(f.label,value.sort===f.key,()=>onChange(chooseMetadataField(value,f.key)),f.key))}
  {value.sort!=='default'&&<View style={{flexDirection:'row',gap:10*scale}}>{button('Ascending',()=>onChange({...value,descending:false}),!value.descending)}{button('Descending',()=>onChange({...value,descending:true}),value.descending)}</View>}
  <Text style={{...text,fontWeight:'500',marginTop:12*scale}}>Metadata filter</Text>
  {button('Filter by: '+metadataLabel(value.filter),()=>setChoosing(v=>!v))}
  {choosing&&<View>{radio('None',value.filter==='none',()=>{onChange(chooseMetadataFilter(value,'none'));setChoosing(false);},'none')}{fields.map(f=>radio(f.label,value.filter===f.key,()=>{onChange(chooseMetadataFilter(value,f.key));setChoosing(false);},'filter-'+f.key))}</View>}
  {field?.kind==='text'&&input('Filter value',value.text,v=>onChange({...value,text:v}))}
  {field?.kind==='number'&&<><Text style={text}>{field.key==='size'?'Size in KB (1024 bytes)':'Page count'}</Text><View style={{flexDirection:'row',gap:8*scale}}>{input('Minimum',value.min,v=>onChange({...value,min:v}),true)}{input('Maximum',value.max,v=>onChange({...value,max:v}),true)}</View></>}
  {field?.kind==='date'&&button(value.from?(value.from+(value.to&&value.to!==value.from?' – '+value.to:'')):'Choose date range',()=>setDateOpen(true))}
  {dateOpen&&<PrettyDatePickerWindow value={value.from} initialEnd={value.to} range onCancel={()=>setDateOpen(false)} onSave={(from,to)=>{setDateOpen(false);onChange({...value,from,to:to||from});}}/>}
  {button('Reset sort and metadata filter',()=>{setChoosing(false);onChange({...DEFAULT_METADATA});})}
 </View>;
}
