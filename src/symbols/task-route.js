'use strict';
// Inbox is a real destination. Missing/legacy-null is disabled, never Inbox.
function normalizeRoute(value) {
 if(typeof value==='string'&&value.trim())return {kind:'list',id:value.trim()};
 if(value?.kind==='inbox')return {kind:'inbox'};
 if(value?.kind==='list'&&typeof value.id==='string'&&value.id.trim())return {kind:'list',id:value.id.trim(),...(typeof value.name==='string'&&value.name.trim()?{name:value.name.trim()}:{})};
 return {kind:'none'};
}
function isAssigned(value){return normalizeRoute(value).kind!=='none';}
function routeListId(value){const route=normalizeRoute(value);return route.kind==='inbox'?null:route.kind==='list'?route.id:undefined;}
function sameRoute(a,b){const x=normalizeRoute(a),y=normalizeRoute(b);return x.kind===y.kind&&(x.kind!=='list'||x.id===y.id);}
function routeMatchesDraft(value,draft){return isAssigned(value)&&routeListId(value)===draft.listId;}
module.exports={normalizeRoute,isAssigned,routeListId,sameRoute,routeMatchesDraft};
