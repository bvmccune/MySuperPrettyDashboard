import React from 'react';
import {View,Text,TouchableOpacity} from 'react-native';
import {SCREEN_FONT} from './PrettyScreen';
export function FolderPath({dir,setDir,busy=false}:{dir:string;setDir:(path:string)=>void;busy?:boolean}){
 const ROOT='/storage/emulated/0';
 const font={fontFamily:SCREEN_FONT,color:'#111'};
 return <View accessibilityLabel="Current folder" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',marginBottom:4}}>
          {['Supernote',...dir.slice(ROOT.length+1).split('/')].map((part,index,parts)=>{
            const path=index===0?ROOT:ROOT+'/'+parts.slice(1,index+1).join('/');
            const current=index===parts.length-1;
            return <View key={path} style={{maxWidth:'100%',flexDirection:'row',alignItems:'center'}}>
              {index>0&&<Text style={{...font,fontSize:18,marginHorizontal:4}}>{'>>'}</Text>}
              {current?<Text style={{...font,fontSize:18,flexShrink:1}}>{part}</Text>:
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Go to folder '+part} disabled={busy}
                  onPress={()=>setDir(path)} style={{minHeight:44,justifyContent:'center',paddingHorizontal:4,flexShrink:1}}>
                  <Text style={{...font,fontSize:18}}>{part}</Text>
                </TouchableOpacity>}
            </View>;
          })}
        </View>;
}

export function FolderRoots({roots,activeRoot,busy=false,setDir}:{roots:string[];activeRoot?:string;busy?:boolean;setDir:(path:string)=>void}){
 const font={fontFamily:SCREEN_FONT};
 return <>{roots.map(root=>{
            const name=root.split('/').pop()!;
            const active=activeRoot===root;
            return <TouchableOpacity key={root} accessibilityRole="radio" accessibilityLabel={'Browse '+name}
              accessibilityState={{checked:active,disabled:busy}} disabled={busy} onPress={()=>setDir(root)}
              style={{minHeight:48,justifyContent:'center',paddingHorizontal:5}}>
              <Text style={{...font,fontSize:18,paddingHorizontal:16,paddingVertical:6,borderRadius:18,overflow:'hidden',backgroundColor:active?'#111':'#fff',color:active?'#fff':'#111'}}>{name}</Text>
            </TouchableOpacity>;
          })}</>;
}
