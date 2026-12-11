import {NativeModules} from 'react-native';
import {PluginFileAPI,PluginCommAPI,PluginManager,PluginNoteAPI} from 'sn-plugin-lib';
import {noteStableFileId,pageIdAt,readSymbolPageRevs} from '../notepage';
import {discoverSymbolNotes} from '../scanner';
const {keywordId}=require('./symbol-keywords');
const {register,safe,unwrap}=require('./keyword-prototype');
const {reconcile}=require('./keyword-reconcile');
const {createOwnership}=require('./keyword-ownership');
const {readPage}=require('./page-reader');
const {detect}=require('./historical-index');
const {DashboardNative}=NativeModules;
const store=createOwnership({read:()=>DashboardNative.loadSymbolOwnership(),write:(v:string)=>DashboardNative.saveSymbolOwnership(v)});
let tail:Promise<unknown>=Promise.resolve();
function serial<T>(fn:()=>Promise<T>):Promise<T>{const p=tail.then(fn);tail=p.catch(()=>{});return p;}
async function identity(path:string,page:number){const fileId=await noteStableFileId(path),pageId=await pageIdAt(path,page);if(!fileId||!pageId)throw Error('Page identity unavailable');return {fileId,pageId};}
export function registerOwned(options:any){return serial(async()=>{
 let id:{fileId:string;pageId:string}|null=null;
 try{id=await identity(options.path,options.page);}catch{}
 const result=await register(options);
 if(id&&result.added.length){const after=await identity(options.path,options.page).catch(()=>null);
 if(after?.fileId===id.fileId&&after?.pageId===id.pageId)await store.change(id.fileId,id.pageId,result.added);}
 return result;
});}
export function reconcileCurrentPage(library:any[],cancel:()=>boolean,expectedPage?:{path:string;page:number}){return serial(async()=>{
 const path=unwrap(await PluginCommAPI.getCurrentFilePath()),page=unwrap(await PluginCommAPI.getCurrentPageNum());
 if(cancel()||(expectedPage&&(expectedPage.path!==path||expectedPage.page!==page))||!safe(path)||!Number.isInteger(page)||page<0)throw Error('Open a supported note.');
 const permission=await PluginManager.hasPermission('plugin.permission.FILE:WRITE');if(permission!==1&&permission!==2)throw Error('File write permission required.');
 const {fileId,pageId}=await identity(path,page),owned=await store.get(fileId,pageId);
 if(!owned.length||cancel())return [];
 if(unwrap(await PluginCommAPI.getCurrentFilePath())!==path||unwrap(await PluginCommAPI.getCurrentPageNum())!==page||cancel())throw Error('Page changed');
 if(unwrap(await PluginNoteAPI.saveCurrentNote())!==true)throw Error('Notebook save refused');
 const saved=await identity(path,page);if(saved.fileId!==fileId||saved.pageId!==pageId||cancel())throw Error('Page changed');
 const stamp=await DashboardNative.symbolFileStamp(path);if(!stamp)throw Error('Unreadable notebook');
 const strokes=await readPage({PluginFileAPI,PluginCommAPI},path,page);
 const present=detect(strokes,library).map((h:any)=>library.find(s=>s.id===h.id)?.keyword).filter(Boolean);
 // A disabled/deleted definition cannot prove erasure; leave its keywords alone.
 const active=new Set(library.map(s=>s.keyword));
 const eligible=owned.filter((k:string)=>active.has(keywordId(k)));
 // Preserve any recorded older human-readable alias while its symbol remains present.
 const presentLabels=eligible.filter((k:string)=>present.includes(keywordId(k)));
 let expected=stamp;
 const guard=async()=>{if(cancel()||unwrap(await PluginCommAPI.getCurrentFilePath())!==path||unwrap(await PluginCommAPI.getCurrentPageNum())!==page||await DashboardNative.symbolFileStamp(path)!==expected)throw Error('Page changed');const now=await identity(path,page);if(cancel()||now.fileId!==fileId||now.pageId!==pageId)throw Error('Page moved');};
 const deleted=await reconcile({path,page,owned:eligible,present:presentLabels,read:(p:string,ps:number[])=>PluginFileAPI.getKeyWords(p,ps),remove:async(p:string,pg:number,i:number)=>{const result=await PluginFileAPI.deleteKeyWord(p,pg,i);unwrap(result);expected=await DashboardNative.symbolFileStamp(path);if(!expected)throw Error('Page unreadable');return result;},guard});
 if(deleted.length)await store.change(fileId,pageId,[],deleted);
 return deleted;
});}

/** Resume the frozen pre-reset ownership cleanup. Never deletes by keyword prefix. */
export function resumeRetiredKeywordCleanup(cancel:()=>boolean=()=>false,progress:(done:number,total:number)=>void=()=>{}){return serial(async()=>{
 const {createRetiredCleanup}=require('./retired-keyword-cleanup');
 return createRetiredCleanup({
  store,permission:()=>PluginManager.hasPermission('plugin.permission.FILE:WRITE'),
  discover:(stop:()=>boolean)=>discoverSymbolNotes(undefined,stop),
  fileId:noteStableFileId,pageId:pageIdAt,revisions:readSymbolPageRevs,
  isOpen:async(path:string)=>unwrap(await PluginCommAPI.getCurrentFilePath())===path,
  rows:(path:string,pages:number[])=>PluginFileAPI.getKeyWords(path,pages),
  remove:(path:string,page:number,index:number)=>PluginFileAPI.deleteKeyWord(path,page,index),
  stamp:(path:string)=>DashboardNative.symbolFileStamp(path),
  backup:(path:string,stamp:string)=>DashboardNative.backupSymbolNotebook(path,stamp),
  markBackupVerified:(token:string)=>DashboardNative.markSymbolBackupVerified(token),
 }).run(cancel,progress);
});}
export function retiredKeywordCleanupStatus(){return serial(async()=>{
 const state=await store.snapshot(),reset=state.reset;
 if(!reset)return {complete:true,removed:0,pending:0,blocked:0};
 const operations=Object.values(reset.operations) as any[];
 return {complete:reset.status==='complete',removed:reset.removed??0,pending:Object.keys(reset.pages).length-operations.filter(op=>op.status==='complete').length+(reset.audit?.complete===true?0:1),blocked:operations.reduce((n,op)=>n+(op.blocked?.length??0),0),unverified:reset.audit?.unverified??0};
});}
