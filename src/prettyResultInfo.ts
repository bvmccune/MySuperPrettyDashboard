import {useEffect,useState} from 'react';
import {NativeModules} from 'react-native';
import type {Index} from './supersearch/engine';

export function fileDate(ms:number){
  if(!ms||!Number.isFinite(ms))return '';
  const d=new Date(ms);
  return d.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})+'  '+
    d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}
export function filename(path:string){return path.slice(path.lastIndexOf('/')+1);}
export function useRecognition(path:string,mtime:number,index?:Index|null){
  const key=JSON.stringify([path,mtime]);
  const [result,setResult]=useState<{key:string;ocr:boolean}|null>(null);
  useEffect(()=>{
    if(!/\.note$/i.test(path))return;
    let live=true;
    const bridge=NativeModules.SuperSearchNative;
    if(typeof bridge?.recognitionNotebook==='function'){
      Promise.resolve().then(()=>bridge.recognitionNotebook(path)).then(value=>{
        if(live&&typeof value==='boolean')setResult({key,ocr:value});
      }).catch(()=>{});
    }
    return()=>{live=false;};
  },[key]);
  if(result?.key===key)return result.ocr;
  return !!index?.notes[path]?.pages.some(p=>p.first>0||p.last>0||!!p.text);
}
