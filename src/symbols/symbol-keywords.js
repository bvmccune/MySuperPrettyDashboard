'use strict';
// Private stable IDs remain the identity; native keywords are readable labels with that ID as a suffix.
// Never infer ownership from a suffix. Only the explicit ownership journal authorizes removal.
const stable=/^SS[0-9]{4,6}$/;
function keywordId(value){
 if(typeof value!=='string')return null;
 if(stable.test(value))return value;
 const m=/^([^\x00-\x1f\x7f\[\]]{1,52}) \[(SS[0-9]{4,6})\]$/.exec(value);
 return m&&m[1].trim()===m[1]?m[2]:null;
}
function nativeKeyword(symbol){
 if(!symbol||!stable.test(symbol.keyword))return undefined;
 let name=String(symbol.name??'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\[/g,'(').replace(/\]/g,')').trim();
 name=name.slice(0,52).replace(/[\uD800-\uDBFF]$/,'').trim();
 return name?name+' ['+symbol.keyword+']':symbol.keyword;
}
function sameKeyword(a,b){const id=keywordId(a);return !!id&&id===keywordId(b);}
module.exports={keywordId,nativeKeyword,sameKeyword};
