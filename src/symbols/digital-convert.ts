import {NativeModules,TurboModuleRegistry} from 'react-native';
import {PluginCommAPI,PluginFileAPI,PluginNoteAPI,PluginManager,ElementPointDataType} from 'sn-plugin-lib';
import {noteStableFileId,pageIdAt,readSymbolPageRevs} from '../notepage';
const {safe,unwrap}=require('./keyword-prototype');
const {detect}=require('./historical-index');
const {planDigitalSymbol}=require('./digital-symbol-plan');
const {samePath,matchingPaths,exactUnchanged,strokeSignature}=require('./conversion-guard');
const {DashboardNative}=NativeModules;
const {elementValues}=require('./element-values');
const nativePointData=()=>TurboModuleRegistry?.get?.('NativePluginAPI')??NativeModules.NativePluginAPI;
type Point={x:number;y:number};
type Definition={id:string;icon:number[][][];example?:number[][][];digitalKind?:string|null;digitalIcon?:number[][][]|null;convert?:boolean;live?:boolean};
type Hint={id:string;strokes:{num:number;points:Point[]}[]};
type Stroke={element:any;elementIndex:number;layer:number;points:Point[];raw:Point[];penType:number;color:number;thickness:number;pressure:any[];flags:any[];angles:any[];contours:any[];recogn:any[];erase:any[];markerDirection:any[];userData:string};
type Location={path:string;page:number};
type Outcome={status:'converted'|'skipped'|'recovery';count:number;backup?:string;reason?:string};
let locked=false;
type Geometry={width:number;height:number};
const px=(p:Point):Point=>({x:p.x,y:p.y});
async function context():Promise<Location>{return {path:unwrap(await PluginCommAPI.getCurrentFilePath()),page:unwrap(await PluginCommAPI.getCurrentPageNum())};}
const same=(a:Location,b:Location)=>a.path===b.path&&a.page===b.page;
async function release(elements:any[]){for(const e of elements){try{if(typeof e.recycle==='function')await e.recycle();else if(e.uuid)await PluginCommAPI.recycleElement(e.uuid);}catch{}}}
async function snapshot(loc:Location,cancel:()=>boolean=()=>false){
 const size=unwrap(await PluginFileAPI.getPageSize(loc.path,loc.page));if(!Number.isFinite(size?.width)||!Number.isFinite(size?.height)||size.width<=0||size.height<=0)throw Error('Unsupported geometry');
 const elements=unwrap(await PluginFileAPI.getElements(loc.page,loc.path));if(!Array.isArray(elements))throw Error('Unreadable page');
 try{
  // Initial supported scope is ink-only main-layer pages. Never risk replacing a native link, title, image or custom layer.
  if(elements.some(e=>e.type!==0||e.layerNum!==0||!e.stroke||!Number.isInteger(e.numInPage)||e.numInPage<1))throw Error('Unsupported mixed-element page');
  if(new Set(elements.map(e=>e.numInPage)).size!==elements.length)throw Error('Unstable stroke identity');
  const strokes:Stroke[]=[];
  for(const e of elements){
   if(cancel())throw Error('Conversion cancelled');
   const read=(accessor:any,type:number,required=false)=>elementValues(accessor,{required,cancel,native:nativePointData(),uuid:e.uuid,type});
   const raw=await read(e.stroke.points,ElementPointDataType?.STROKE_SAMPLE_POINT??2,true) as Point[];
   if(raw.length<1||raw.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>size.width||p.y<0||p.y>size.height))throw Error('Unsupported stroke coordinates');
   strokes.push({element:e,elementIndex:e.numInPage,layer:0,points:raw.map(px),raw,penType:e.stroke.penType,color:e.stroke.penColor,thickness:e.thickness,pressure:await read(e.stroke.pressures,ElementPointDataType?.STROKE_PRESSURE_POINT??3),flags:await read(e.stroke.flagDraw,ElementPointDataType?.WRITE_FLAG??5),angles:await read(e.angles,ElementPointDataType?.ANGLE_POINT??0),contours:await read(e.contoursSrc,ElementPointDataType?.CONTOUR_POINT??1),recogn:await read(e.stroke.recognPoints,ElementPointDataType?.RECOGNITION_DATA_POINT??7),erase:await read(e.stroke.eraseLineTrailNums,ElementPointDataType?.ERASE_LINE_DATA??4),markerDirection:await read(e.stroke.markPenDirection,ElementPointDataType?.MARK_PEN_DIRECTION??6),userData:e.userData??''});
  }
  return {elements,strokes,size};
 }catch(e){await release(elements);throw e;}
}
async function makeStroke(points:Point[],page:number,thickness:number,handles:any[]){
 const e:any=unwrap(await PluginCommAPI.createElement(0));if(!e?.stroke||!e.uuid)throw Error('Stroke creation unavailable');handles.push(e);
 e.pageNum=page;e.layerNum=0;e.thickness=thickness;e.stroke.penType=10;e.stroke.penColor=0;
 for(let i=0;i<points.length;i++){const p=points[i],q={x:Math.round(p.x),y:Math.round(p.y)};if(!await e.stroke.points.add(i,q)||!await e.stroke.pressures.add(i,2000)||!await e.stroke.flagDraw.add(i,true))throw Error('Stroke construction failed');}
 return e;
}
function candidates(strokes:Stroke[],library:Definition[],size:Geometry,hint?:Hint|Hint[]){
 // One-point ink is eligible only when a deliberately taught definition matches.
 const hints=hint?(Array.isArray(hint)?hint:[hint]):null;
 const eligible=strokes.filter(s=>s.penType!==11&&s.points.length>=1),hits=detect(eligible,library);
 const result:{sourceIndices:number[];paths:Point[][];thickness:number}[]=[];
 for(const hit of hits){
  if(hit.ambiguous)continue; // Search-only heuristic: never delete uncertain source ink.
  const definition=library.find(d=>d.id===hit.id&&d.convert===true);if(!definition)continue;
  const selected=hit.strokeIds.map((i:number)=>eligible[i]);if(selected.some((s:Stroke)=>!s||s.penType===11||s.color!==0||s.erase.length||s.userData))continue;
  if(hints&&!hints.some(candidate=>candidate.id===hit.id&&candidate.strokes.length===selected.length&&
    new Set(candidate.strokes.map(h=>h.num)).size===selected.length&&
    candidate.strokes.every(h=>selected.some((s:Stroke)=>s.elementIndex===h.num&&samePath(s.points,h.points,1.5)))))continue;
  const remapped={...hit,strokeIds:selected.map((s:Stroke)=>strokes.indexOf(s))};
  const plan=planDigitalSymbol({hit:remapped,definition,strokes,pageWidth:size.width,pageHeight:size.height});
  if(!plan||matchingPaths(selected.map((s:Stroke)=>s.points),plan.paths,2.5))continue;
  // Preserve native thickness units. The SDK does not document a 100–1200
  // conversion range, so an invented range must not reject valid native pens.
  const thickness=selected[0].thickness;
  if(!Number.isFinite(thickness)||thickness<=0)continue;
  // Never overlap another proposed replacement.
  if(result.some(p=>p.sourceIndices.some(i=>plan.sourceIndices.includes(i))))continue;
  result.push({...plan,thickness});
 }
 return result;
}
export async function convertSymbolPage(loc:Location,library:Definition[],cancel:()=>boolean,hint?:Hint|Hint[]):Promise<Outcome>{
 if(locked||cancel()||!safe(loc.path)||!Number.isInteger(loc.page)||loc.page<0||!library.some(d=>d.convert))return {status:'skipped',count:0};
 locked=true;let backup:string|undefined;let attempted=false;let before:Awaited<ReturnType<typeof snapshot>>|undefined;let after:Awaited<ReturnType<typeof snapshot>>|undefined;const created:any[]=[];
 try{
  const active=same(await context(),loc);
  // File-level replacement is only attempted for a closed notebook, not a different page in the open note.
  if(!active&&(await context()).path===loc.path)return {status:'skipped',count:0};
  // Historical maintenance uses the verified closed-file staging path only.
  // An open editor may be saved concurrently; live mutations require an exact
  // pen-event hint and the caller's observed motion/cancellation guard.
  if((hint&&!active)||(!hint&&active))return {status:'skipped',count:0};
  if(active&&unwrap(await PluginNoteAPI.saveCurrentNote())!==true)throw Error('Save refused');
  if(cancel())return {status:'skipped',count:0};
  const size=unwrap(await PluginFileAPI.getPageSize(loc.path,loc.page));if(!Number.isFinite(size?.width)||!Number.isFinite(size?.height)||size.width<=0||size.height<=0)return {status:'skipped',count:0};
  const permission=await PluginManager.hasPermission('plugin.permission.FILE:WRITE');if(permission!==1&&permission!==2)return {status:'skipped',count:0,reason:'Notebook write permission unavailable.'};
  const stamp=await DashboardNative.symbolFileStamp(loc.path),fileId=await noteStableFileId(loc.path),pageId=await pageIdAt(loc.path,loc.page);
  if(!stamp||!fileId||!pageId)return {status:'skipped',count:0,reason:'Notebook or page identity unavailable.'};
  before=await snapshot(loc,cancel);const plans=candidates(before.strokes,library,before.size,hint);if(!plans.length||cancel())return {status:'skipped',count:0,reason:'No isolated, changed symbol could be verified on the saved page.'};
  // Closed-file writes use an isolated staging copy. The SDK is never allowed to mutate the original closed note directly.
  const removed=plans.flatMap(p=>p.sourceIndices),paths=plans.flatMap(p=>p.paths);
  if(!active){
   const stage=await DashboardNative.prepareSymbolStage(loc.path,stamp);if(!stage?.token||!stage?.path)return {status:'skipped',count:0};
   backup=stage.token;
   const staged={path:stage.path,page:loc.page};
   let copy:Awaited<ReturnType<typeof snapshot>>|undefined;
   let checked:Awaited<ReturnType<typeof snapshot>>|undefined;
   try{
    copy=await snapshot(staged,cancel);if(copy.strokes.length!==before.strokes.length||copy.strokes.some((s,i)=>s.elementIndex!==before!.strokes[i].elementIndex||strokeSignature(s)!==strokeSignature(before!.strokes[i])))throw Error('Staging copy differs');
    const revs=await readSymbolPageRevs(loc.path);if(!revs||cancel())throw Error('Notebook revisions unavailable');
    for(const p of plans)for(const path of p.paths)await makeStroke(path,loc.page,p.thickness,created);
    if(cancel()||(await context()).path===loc.path||await DashboardNative.symbolFileStamp(loc.path)!==stamp)throw Error('Notebook changed');
    // Insert first, then remove the verified original indices on the disposable copy.
    if(unwrap(await PluginFileAPI.insertElements(stage.path,loc.page,created))!==true)throw Error('Staging insert refused');
    const mid=await snapshot(staged);
    try{if(!exactUnchanged(copy.strokes,mid.strokes,[],paths)||removed.some(i=>!mid.strokes.some(s=>s.elementIndex===i&&strokeSignature(s)===strokeSignature(copy!.strokes.find(s=>s.elementIndex===i)!))))throw Error('Staging insert not verified');}
    finally{await release(mid.elements);}
    if(cancel()||(await context()).path===loc.path)throw Error('Conversion cancelled');
    if(unwrap(await PluginFileAPI.deleteElements(stage.path,loc.page,removed))!==true)throw Error('Staging delete refused');
    checked=await snapshot(staged);if(!exactUnchanged(copy.strokes,checked.strokes,removed,paths))throw Error('Staging replacement not verified');
    const other=await DashboardNative.verifySymbolStagePages(stage.token,loc.page);if(other!==true)throw Error('Unrelated notebook pages could not be verified');
    if(cancel()||(await context()).path===loc.path||await DashboardNative.symbolFileStamp(loc.path)!==stamp||await noteStableFileId(loc.path)!==fileId||await pageIdAt(loc.path,loc.page)!==pageId)throw Error('Notebook changed');
    attempted=true;
    if(await DashboardNative.commitSymbolStage(stage.token,stamp)!==true)throw Error('Staging commit not confirmed');
    return {status:'converted',count:plans.length,backup};
   }finally{if(copy)await release(copy.elements);if(checked)await release(checked.elements);if(!attempted)await DashboardNative.discardSymbolStage(stage.token).catch(()=>{});}
  }
  // Open-file atomic batch. Retain a private full-file recovery copy before a single mutation.
  for(const p of plans)for(const path of p.paths)await makeStroke(path,loc.page,p.thickness,created);
  if(cancel()||!same(await context(),loc)||await DashboardNative.symbolFileStamp(loc.path)!==stamp)return {status:'skipped',count:0};
  backup=await DashboardNative.backupSymbolNotebook(loc.path,stamp);if(typeof backup!=='string'||!backup)return {status:'skipped',count:0,reason:'Notebook backup could not be verified.'};
  if(cancel()||!same(await context(),loc)||await DashboardNative.symbolFileStamp(loc.path)!==stamp||await pageIdAt(loc.path,loc.page)!==pageId)return {status:'skipped',count:0,backup};
  attempted=true;
  if(unwrap(await PluginCommAPI.batchUpdatePageElements(removed,created,loc.page,0))!==true)throw Error('Batch replacement refused');
  // In-memory replacement must be saved before a file-level read can verify it.
  if(cancel()||!same(await context(),loc))throw Error('Page changed during replacement');
  if(unwrap(await PluginNoteAPI.saveCurrentNote())!==true)throw Error('Replacement save refused');
  if(cancel()||!same(await context(),loc))throw Error('Page changed while saving replacement');
  after=await snapshot(loc);if(!exactUnchanged(before.strokes,after.strokes,removed,paths)||await noteStableFileId(loc.path)!==fileId||await pageIdAt(loc.path,loc.page)!==pageId)throw Error('Replacement could not be verified');
  if(cancel()||!same(await context(),loc))throw Error('Page changed during replacement');
  if(await DashboardNative.verifySymbolBackupPages(backup,loc.page)!==true)throw Error('Unrelated notebook metadata changed');
  if(await DashboardNative.markSymbolBackupVerified(backup)!==true)throw Error('Recovery state unavailable');
  return {status:'converted',count:plans.length,backup};
 }catch(error){
  // Never surface raw firmware messages (may contain notebook paths).
  const known=['Unsupported stroke data','Incomplete stroke data','Missing stroke data','Unsupported mixed-element page','Save refused','Unreadable page','Unsupported geometry','Unstable stroke identity','Unsupported stroke coordinates','Stroke creation unavailable','Stroke construction failed','Batch replacement refused','Replacement save refused','Replacement could not be verified','Unrelated notebook metadata changed','Conversion cancelled'];
  const reason=error instanceof Error&&known.includes(error.message)?error.message:'Notebook operation could not be verified';
  return {status:attempted?'recovery':'skipped',count:0,backup,reason};
 }
 finally{if(backup&&!attempted)await DashboardNative.discardSymbolStage(backup).catch(()=>{});if(before)await release(before.elements);if(after)await release(after.elements);await release(created);locked=false;}
}
