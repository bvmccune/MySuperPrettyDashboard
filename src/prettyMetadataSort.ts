/** Read-only result metadata. No open history, write path or usage counter. */
import {useEffect,useMemo,useState} from 'react';
import {NativeModules} from 'react-native';
import type {Index} from './supersearch/engine';
import {stampTime,keyOf} from './supersearch/dates';

export type MetadataField='name'|'modified'|'created'|'pageCreated'|'size'|'pageCount'|'handwriting'|'type'|'folder';
export type SortField='default'|'activity'|MetadataField;
export type Bounds=Partial<Record<'size'|'pageCount',{min:string;max:string}>>;
export const boundFields=(c:MetadataCriteria)=>(['size','pageCount'] as const).filter(k=>c.bounds?.[k]?.min||c.bounds?.[k]?.max);
export type MetadataCriteria={bounds?:Bounds;sort:SortField;descending:boolean;filter:MetadataField|'none';text:string;min:string;max:string;from:string;to:string};
export const DEFAULT_METADATA:MetadataCriteria={sort:'default',descending:false,filter:'none',text:'',min:'',max:'',from:'',to:''};
export const METADATA_FIELDS:{key:MetadataField;label:string;kind:'text'|'number'|'date'}[]=[
 {key:'name',label:'Name',kind:'text'},
 {key:'modified',label:'Last modified',kind:'date'},
 {key:'created',label:'Notebook created',kind:'date'},
 {key:'pageCreated',label:'Page created',kind:'date'},
 {key:'size',label:'File size',kind:'number'},
 {key:'pageCount',label:'Number of pages',kind:'number'},
 {key:'handwriting',label:'Handwriting last updated',kind:'date'},
 {key:'type',label:'File type',kind:'text'},
 {key:'folder',label:'Folder',kind:'text'}
];
export const metadataLabel=(key:SortField|'none')=>key==='default'?'Default order':key==='activity'?'Activity date':key==='none'?'None':METADATA_FIELDS.find(f=>f.key===key)?.label??key;
export type MetadataRow={path:string;page:number;name?:string;exact?:boolean;mtime?:number;at?:number;fileMtime?:number;nameHit?:{kind?:string}};
type NativePage={p:number;created?:string;first?:number;last?:number};
type FileMeta={path:string;isDir?:boolean;mtime?:number;size?:number;noteCreatedAt?:number};
type NoteMeta={pages:NativePage[];mtime?:number};
export type MetadataSnapshot={files:Record<string,FileMeta>;notes:Record<string,NoteMeta>};
const empty:MetadataSnapshot={files:{},notes:{}};
const positive=(n:unknown):number|undefined=>typeof n==='number'&&Number.isFinite(n)&&n>0?n:undefined;
const nonnegative=(n:unknown):number|undefined=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:undefined;
const leaf=(p:string)=>p.slice(p.lastIndexOf('/')+1);
const parent=(p:string)=>p.slice(0,p.lastIndexOf('/'));
const isNote=(p:string)=>/\.note$/i.test(p);
const exactPage=(r:MetadataRow)=>r.exact===false?0:r.page>0?r.page:0;
const pageStamp=(p:NativePage|undefined)=>p?.created?stampTime(p.created)?.getTime():undefined;
export function matchingSeed(file:FileMeta|undefined,note:{mtime?:number;size?:number}|undefined){
 return !!file?.mtime&&file.mtime===note?.mtime&&(file.size===undefined||note.size===file.size);
}
const actualFile=(r:MetadataRow,data:MetadataSnapshot,index:Index|null|undefined)=>data.files[r.path]??index?.files.find(f=>f.path===r.path);
export function metadataValue(r:MetadataRow,field:SortField,data:MetadataSnapshot=empty,index?:Index|null):string|number|undefined{
 const file=actualFile(r,data,index);
 const seed=index?.notes[r.path];
 const note=data.notes[r.path]??(matchingSeed(file,seed)?seed:undefined);
 const p=exactPage(r),page=p?note?.pages.find(pg=>pg.p===p):undefined;
 switch(field){
 case 'name':return r.name||leaf(r.path);
 case 'folder':return parent(r.path);
 case 'type':return r.page<0||r.nameHit?.kind==='folder'||data.files[r.path]?.isDir?'Folder':leaf(r.path).includes('.')?leaf(r.path).split('.').pop()!.toUpperCase():undefined;
 case 'modified':return positive(file?.mtime)??positive(note?.mtime)??positive(r.fileMtime);
 case 'created':return isNote(r.path)?positive(data.files[r.path]?.noteCreatedAt):undefined;
 case 'pageCreated':return isNote(r.path)&&p?positive(pageStamp(page)):undefined;
 case 'size':return r.page<0?undefined:nonnegative(file?.size)??(matchingSeed(file,seed)?nonnegative(seed?.size):undefined);
 case 'pageCount':return isNote(r.path)&&note&&note.pages.length?note.pages.length:undefined;
 case 'handwriting':return isNote(r.path)?(p?positive(page?.last):note?positive(note.pages.reduce((n,pg)=>Math.max(n,positive(pg.last)??0),0)):undefined):undefined;
 case 'activity':return positive(r.at)??positive(r.mtime);
 default:return undefined;
 }
}
export function metadataFilterActive(c:MetadataCriteria){
 if(c.filter==='none')return false;
 const kind=METADATA_FIELDS.find(f=>f.key===c.filter)?.kind;
 return kind==='date'?!!(c.from||c.to):kind==='number'?!!(c.min.trim()||c.max.trim()):!!c.text.trim();
}
export function applyMetadata<T extends MetadataRow>(rows:readonly T[],c:MetadataCriteria,data:MetadataSnapshot=empty,index?:Index|null):T[]{
 let out=[...rows];
 for(const key of boundFields(c)){
  const {min,max}=c.bounds![key]!;
  const unit=key==='size'?1024:1;
  out=out.filter(r=>{
   const v=metadataValue(r,key,data,index);
   return typeof v==='number'&&(!min||v>=Number(min)*unit)&&(!max||v<=Number(max)*unit);
  });
 }
 if(metadataFilterActive(c)&&c.filter!=='none'){
  const field=c.filter,kind=METADATA_FIELDS.find(f=>f.key===field)?.kind;
  out=out.filter(r=>{
   const v=metadataValue(r,field,data,index);if(v===undefined)return false;
   if(kind==='text')return String(v).toLocaleLowerCase().includes(c.text.trim().toLocaleLowerCase());
   if(kind==='date'){const d=keyOf(new Date(Number(v)));return (!c.from||d>=c.from)&&(!c.to||d<=c.to);}
   const factor=field==='size'?1024:1;
   const min=c.min.trim()?Number(c.min)*factor:undefined,max=c.max.trim()?Number(c.max)*factor:undefined;
   return (min===undefined||Number.isFinite(min)&&Number(v)>=min)&&(max===undefined||Number.isFinite(max)&&Number(v)<=max);
  });
 }
 if(c.sort==='default')return out;
 return out.map((row,i)=>({row,i,value:metadataValue(row,c.sort,data,index)})).sort((a,b)=>{
  // Unknown metadata always comes last, regardless of direction.
  if(a.value===undefined||b.value===undefined)return a.value===b.value?a.i-b.i:a.value===undefined?1:-1;
  const cmp=typeof a.value==='number'&&typeof b.value==='number'?a.value-b.value:String(a.value).localeCompare(String(b.value),undefined,{numeric:true,sensitivity:'base'});
  return (c.descending?-cmp:cmp)||a.i-b.i;
 }).map(x=>x.row);
}
export function relevantMetadata(rows:readonly MetadataRow[],allowPage:boolean){
 const note=rows.length===0||rows.some(r=>isNote(r.path));
 const page=allowPage&&(rows.length===0||rows.some(r=>isNote(r.path)&&exactPage(r)>0));
 return METADATA_FIELDS.filter(f=>f.key==='pageCreated'?page:['created','pageCount','handwriting'].includes(f.key)?note:true);
}
export function chooseMetadataField(c:MetadataCriteria,field:SortField):MetadataCriteria{
 const kind=METADATA_FIELDS.find(f=>f.key===field)?.kind;
 return {...c,sort:field,descending:field==='activity'||kind==='date'||kind==='number'};
}
export function chooseMetadataFilter(c:MetadataCriteria,filter:MetadataCriteria['filter']):MetadataCriteria{
 return {...c,filter,text:'',min:'',max:'',from:'',to:''};
}
/** A hidden, inapplicable filter must never silently exclude every result. */
export function applicableMetadata(c:MetadataCriteria,fields:readonly {key:MetadataField}[]):MetadataCriteria{
 const allowed=new Set<string>(fields.map(f=>f.key));
 const sort=c.sort==='default'||c.sort==='activity'||allowed.has(c.sort)?c.sort:'default';
 const filter=c.filter==='none'||allowed.has(c.filter)?c.filter:'none';
 if(c.bounds?.pageCount&&!allowed.has('pageCount'))return applicableMetadata({...c,bounds:{size:c.bounds.size}},fields);
 if(sort===c.sort&&filter===c.filter)return c;
 return {...c,sort,...(sort===c.sort?{}:{descending:false}),filter,
  ...(filter===c.filter?{}:{text:'',min:'',max:'',from:'',to:''})};
}
/** Includes source revisions, so a refresh of the same paths invalidates reads. */
export function metadataRequestKey(rows:readonly MetadataRow[],needFile:boolean,needNote:boolean,index?:Index|null):string{
 if(!needFile&&!needNote)return '[]';
 const byPath=new Map<string,number>();
 for(const row of rows)if(row.path.startsWith('/storage/')&&!row.path.split('/').includes('..')){
  byPath.set(row.path,Math.max(byPath.get(row.path)??0,row.fileMtime??0,row.mtime??0));
 }
 const files=new Map(index?.files.map(f=>[f.path,f]));
 return JSON.stringify([needFile,needNote,index?.v,index?.filesSig,[...byPath].sort(([a],[b])=>a.localeCompare(b)).map(([path,mtime])=>{
  const file=files.get(path),note=index?.notes[path];
  return [path,mtime,file?.mtime,file?.size,note?.mtime,note?.size,needNote?note?.pages.map(p=>[p.p,p.created,p.first,p.last]):null];
 })]);
}
export function useNativeResultMetadata<T extends MetadataRow>(rows:readonly T[],criteria:MetadataCriteria,index?:Index|null){
 const fields=[...boundFields(criteria),criteria.sort,metadataFilterActive(criteria)?criteria.filter:'none'];
 const needFile=fields.some(f=>f==='modified'||f==='created'||f==='size');
 const needNote=fields.some(f=>f==='pageCreated'||f==='pageCount'||f==='handwriting');
 const pathKey=(needFile||needNote)?JSON.stringify([...new Set(rows.map(r=>r.path).filter(p=>p.startsWith('/storage/')&&!p.split('/').includes('..')))].sort()):'[]';
 const requestKey=metadataRequestKey(rows,needFile,needNote,index);
 const [loaded,setLoaded]=useState<{key:string;data:MetadataSnapshot}>({key:'',data:empty});
 useEffect(()=>{
  const paths:string[]=JSON.parse(pathKey);
  if(!paths.length)return;
  let live=true;
  (async()=>{
   const files:Record<string,FileMeta>={},notes:Record<string,NoteMeta>={};
   // Page metadata also needs fresh file mtimes to reject a stale index seed.
   const dirs=[...new Set(paths.map(parent))];
   // Bounded concurrency; read each parent once, never create another on-disk index.
   for(let i=0;i<dirs.length&&live;i+=8){
    await Promise.all(dirs.slice(i,i+8).map(async dir=>{
     try{const values:FileMeta[]=await NativeModules.DashboardNative.listDir(dir);if(Array.isArray(values))for(const f of values)if(f.path)files[f.path]=f;}catch{}
    }));
   }
   const wanted=needNote?paths.filter(isNote):[];
   for(let i=0;i<wanted.length&&live;i+=4){
    await Promise.all(wanted.slice(i,i+4).map(async path=>{
     const existing=index?.notes[path];if(existing?.pages.length&&matchingSeed(files[path],existing)){notes[path]=existing;return;}
     try{const value=await NativeModules.SuperSearchNative.scanNoteMetadata(path);if(Array.isArray(value?.pages)&&value.pages.length)notes[path]={pages:value.pages,mtime:files[path]?.mtime};}catch{}
    }));
   }
   if(live)setLoaded({key:requestKey,data:{files,notes}});
  })();
  return()=>{live=false;};
 },[requestKey]); // current index is a seed; native read-only results are scoped to the request.
 const loading=pathKey!=='[]'&&loaded.key!==requestKey;
 const data=loaded.key===requestKey?loaded.data:empty;
 const result=useMemo(()=>loading?[...rows]:applyMetadata(rows,criteria,data),[rows,criteria,data,index,loading]);
 const checkedField=metadataFilterActive(criteria)?criteria.filter:criteria.sort;
 const unknown=loading||checkedField==='none'||checkedField==='default'?0:rows.filter(r=>metadataValue(r,checkedField,data)===undefined).length;
 return {rows:result,loading,unknown};
}
