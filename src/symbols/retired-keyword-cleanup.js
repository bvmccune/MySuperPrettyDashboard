'use strict';
// A resumable journal for the one-time, explicitly requested cleanup. Only the
// exact frozen ownership records authorize deletion; a keyword-looking name
// never does. The full original notebook is backed up before native mutation.
const {safe,unwrap}=require('./keyword-prototype');
const {keywordId}=require('./symbol-keywords');
const clone=x=>JSON.parse(JSON.stringify(x));
const sorted=rows=>rows.map(r=>JSON.stringify([r.page,r.keyword])).sort();
const sameRows=(a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
function validRows(rows,pages){return Array.isArray(rows)&&rows.every(r=>Number.isInteger(r.page)&&pages.includes(r.page)&&typeof r.keyword==='string'&&Number.isInteger(r.index)&&r.index>=0)&&new Set(rows.map(r=>JSON.stringify([r.page,r.index]))).size===rows.length;}
function createRetiredCleanup(io){
 async function run(cancel=()=>false,progress=()=>{}){
  const state=await io.store.snapshot();if(!state.reset)return {complete:true,removed:0,pending:0,blocked:0};
  const initial=state.reset,entries=Object.entries(initial.pages);let removed=initial.removed??0,done=0,blocked=0,pending=0,unverified=0;
  const saveOp=(key,op)=>io.store.updateReset(r=>({...r,status:'running',operations:{...r.operations,[key]:clone(op)}}));
  const finish=(key,op)=>io.store.updateReset(r=>({...r,removed:Object.values({...r.operations,[key]:op}).reduce((sum,x)=>sum+(x.removed??0),0),operations:{...r.operations,[key]:clone(op)}}));
  const unfinished=entries.some(([key])=>initial.operations[key]?.status!=='complete')||initial.audit?.complete!==true||initial.audit?.unverified>0;
  let files=[];
  if(unfinished&&!cancel()){
   const permission=await io.permission();if(permission!==1&&permission!==2)return {complete:false,removed,pending:entries.length,blocked:0,message:'File write permission is required to finish old symbol keyword cleanup.'};
   const discovery=await io.discover(cancel);files=discovery.files.filter(f=>safe(f.path));
   if(discovery.truncated)pending++;
  }
  const byId=new Map();
  for(const file of files){if(cancel())break;try{const id=await io.fileId(file.path);if(!id)continue;const matches=byId.get(id)??[];matches.push(file.path);byId.set(id,matches);}catch{}}
  for(const [key,owned] of entries){
   if(cancel()){pending+=entries.length-done;break;}
   let op=initial.operations[key];
   if(op?.status==='complete'){blocked+=op.blocked?.length??0;done++;progress(done,entries.length);continue;}
   const [fileId,pageId]=JSON.parse(key),paths=byId.get(fileId)??[];
   if(paths.length!==1){pending++;done++;progress(done,entries.length);continue;}
   const path=paths[0];
   try{
    if(await io.isOpen(path))throw Error('Close the notebook before cleanup');
    const revisions=await io.revisions(path);if(!Array.isArray(revisions)||!revisions.length)throw Error('Notebook revisions unavailable');
    const pages=revisions.map(p=>p.page),ids=await Promise.all(pages.map(p=>io.pageId(path,p)));
    if(ids.filter(x=>x===pageId).length!==1)throw Error('Page identity unavailable');const page=pages[ids.indexOf(pageId)];
    const read=async()=>{const rows=unwrap(await io.rows(path,pages));if(!validRows(rows,pages))throw Error('Unverified keyword metadata');return rows;};
    const verifyIdentity=async()=>{
     if(cancel()||await io.isOpen(path)||await io.fileId(path)!==fileId||await io.pageId(path,page)!==pageId||JSON.stringify(await io.revisions(path))!==JSON.stringify(op.revisions))throw Error('Notebook changed');
    };
    if(!op){
     const before=await read(),targets=[],ambiguous=[];
     for(const label of new Set(owned)){const matches=before.filter(r=>r.page===page&&r.keyword===label);if(matches.length===1)targets.push(label);else if(matches.length>1)ambiguous.push(label);}
     const stamp=await io.stamp(path);if(!stamp)throw Error('Notebook unavailable');
     // Absent labels are completed now so a later manually recreated label can
     // never be mistaken for the retired generated keyword on a future launch.
     op={path,fileId,pageId,page,revisions,before,targets,blocked:ambiguous,removed:0,status:'prepared',backup:null};
     if(targets.length){op.backup=await io.backup(path,stamp);if(typeof op.backup!=='string'||!op.backup)throw Error('Original backup unavailable');}
     await saveOp(key,op);await verifyIdentity();
     if(await io.stamp(path)!==stamp||!sameRows(before,await read()))throw Error('Notebook changed');
    }else{
     if(op.fileId!==fileId||op.pageId!==pageId||op.page!==page||JSON.stringify(op.revisions)!==JSON.stringify(revisions))throw Error('Cleanup identity changed');
     op={...op,path};await verifyIdentity();
    }
    const expectedAt=n=>op.before.filter(r=>!(r.page===page&&op.targets.slice(0,n).includes(r.keyword)));
    let rows=await read();
    if(op.status==='dispatching'||op.status==='uncertain'){
     // A lost response is resolved only by proving the exact expected deletion.
     // Unchanged/unknown metadata is not authority to dispatch the call again.
     if(sameRows(rows,expectedAt(op.removed+1))){op.removed++;op.status='prepared';await saveOp(key,op);}
     else throw Error('Keyword write needs recovery verification');
    }
    if(!sameRows(rows,expectedAt(op.removed)))throw Error('Keyword metadata changed');
    for(let index=op.removed;index<op.targets.length;index++){
     await verifyIdentity();const stamp=await io.stamp(path),before=await read();
     if(!stamp||!sameRows(before,expectedAt(index)))throw Error('Keyword metadata changed');
     const target=before.filter(r=>r.page===page&&r.keyword===op.targets[index]);if(target.length!==1)throw Error('Ambiguous owned keyword');
     op.status='dispatching';await saveOp(key,op);await verifyIdentity();
     if(await io.stamp(path)!==stamp||!sameRows(before,await read()))throw Error('Keyword metadata changed');
     try{
      const result=unwrap(await io.remove(path,page,target[0].index));if(result===false)throw Error('Keyword removal refused');
      rows=await read();await verifyIdentity();if(!sameRows(rows,expectedAt(index+1)))throw Error('Deletion not verified');
      op.removed=index+1;op.status='prepared';await saveOp(key,op);
     }catch(error){op.status='uncertain';await saveOp(key,op);throw error;}
    }
    await verifyIdentity();if(!sameRows(await read(),expectedAt(op.targets.length)))throw Error('Cleanup could not be verified');
    if(op.backup&&await io.markBackupVerified(op.backup)!==true)throw Error('Recovery state unavailable');
    // Remove only completed ownership; ambiguous identical labels remain owned
    // and visibly blocked. The frozen reset snapshot remains for traceability.
    await io.store.change(fileId,pageId,[],owned.filter(label=>!op.blocked.includes(label)));
    op.status='complete';await finish(key,op);blocked+=op.blocked.length;
   }catch{pending++;}
   done++;progress(done,entries.length);
  }
  const latest=(await io.store.snapshot()).reset;removed=Object.values(latest.operations).reduce((sum,op)=>sum+(op.removed??0),0);
  // Ownership was introduced after the earliest generated keywords. Audit
  // matching legacy identities that lack journal evidence without deleting them.
  // This prevents an empty ownership table from becoming a false success claim.
  let auditFailed=0;
  if(unfinished&&!cancel())for(const file of files){
   if(cancel()){auditFailed++;break;}
   try{
    if(await io.isOpen(file.path))throw Error('Notebook is open');
    const stamp=await io.stamp(file.path),fileId=await io.fileId(file.path),revs=await io.revisions(file.path);
    if(!stamp||!fileId||!Array.isArray(revs)||!revs.length)throw Error('Notebook metadata unavailable');
    const pages=revs.map(p=>p.page),ids=await Promise.all(pages.map(page=>io.pageId(file.path,page)));
    const rows=unwrap(await io.rows(file.path,pages));if(!validRows(rows,pages)||ids.some(id=>!id)||await io.stamp(file.path)!==stamp)throw Error('Keyword audit was not verified');
    for(const row of rows){
     const identity=keywordId(row.keyword);if(!identity||Number(identity.slice(2))>=(latest.audit?.next??4)&&!latest.retired.includes(identity))continue;
     const pageId=ids[pages.indexOf(row.page)],owned=latest.pages[JSON.stringify([fileId,pageId])]??[];
     if(!owned.includes(row.keyword))unverified++;
    }
   }catch{auditFailed++;}
  }
  if(!unfinished){unverified=latest.audit?.unverified??0;}
  pending+=auditFailed;
  const complete=!pending&&!blocked&&!unverified&&!cancel();
  await io.store.updateReset(r=>({...r,status:complete?'complete':blocked||unverified?'blocked':'pending',removed,audit:{...r.audit,complete:!pending&&!cancel(),unverified}}));
  return {complete,removed,pending,blocked,unverified,message:complete?'Verified old SmartyNote symbol keywords removed.':unverified?'Matching legacy keywords without ownership evidence were preserved. Cleanup cannot be fully verified.':blocked?'Some identical keywords could not be distinguished safely; they were preserved.':'Old symbol keyword cleanup is pending. Close affected notebooks and retry.'};
 }
 return {run};
}
module.exports={createRetiredCleanup,sameRows,validRows};
