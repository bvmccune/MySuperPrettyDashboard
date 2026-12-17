'use strict';
// Native schedule links are Base64 UTF-8 JSON, not an array of link objects.
// Protocol DTO: https://allenporter.github.io/supernote/supernote/models/schedule.html
function encodeUtf8(text){
 const bytes=[];
 for(const part of encodeURIComponent(text).match(/%[0-9A-F]{2}|./g)||[])bytes.push(part[0]==='%'?parseInt(part.slice(1),16):part.charCodeAt(0));
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let result='';
 for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1],c=bytes[i+2],value=(a<<16)|((b||0)<<8)|(c||0);result+=alphabet[(value>>>18)&63]+alphabet[(value>>>12)&63]+(b===undefined?'=':alphabet[(value>>>6)&63])+(c===undefined?'=':alphabet[value&63]);}
 return result;
}
function validListId(id){return id===null||typeof id==='string'&&id.trim().length>0;}
function validIdentity(value){return typeof value==='string'&&value.length>0&&value.length<=256&&!/[\u0000-\u001f<>]/.test(value);}
function payload(d){
 if(typeof d.title!=='string'||!d.title.trim()||d.title.length>500||!validListId(d.listId)||!validIdentity(d.fileId)||!validIdentity(d.pageId)||typeof d.path!=='string'||!/^\/storage\/emulated\/0\/(Note|Document)\/.+\.note$/i.test(d.path)||d.path.split('/').some(s=>s==='..'||s==='.')||!Number.isInteger(d.page)||d.page<0||!/^\d{4}-\d{2}-\d{2}$/.test(d.due))throw Error('Invalid task draft');
 const dueTime=Date.parse(d.due+'T00:00:00');const dt=new Date(dueTime);
 const date=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
 if(date!==d.due)throw Error('Invalid due date');
 const link={appName:'Note',filePath:d.path.slice('/storage/emulated/0'.length),fileId:d.fileId,pageId:d.pageId,page:d.page+1};
 return {title:d.title.trim(),detail:null,dueTime,status:'needsAction',taskListId:d.listId,links:encodeUtf8(JSON.stringify(link))};
}
function verified(row,d,readLink,readDate){
 if(!row||String(row.isDeleted).toUpperCase()==='Y'||row.status!=='needsAction'||row.title!==d.title.trim()||(row.taskListId===''?null:row.taskListId??null)!==d.listId||readDate(row.dueTime)!==d.due)return false;
 const link=readLink(row);
 return !!link&&link.fileId===d.fileId&&link.pageId===d.pageId&&link.path===d.path&&link.page===d.page+1;
}
module.exports={payload,verified,encodeUtf8,validListId};
