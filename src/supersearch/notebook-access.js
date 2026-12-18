'use strict';
 function unwrap(r){if(r&&typeof r==='object'&&'success' in r){if(!r.success)throw Error(r.error?.message||'SDK failure');return r.result;}return r;}
 function safe(path){return typeof path==='string'&&/^\/storage\/emulated\/0\/(Note|Document)\/(?:[^/]+\/)*[^/]+\.note$/i.test(path)&&!path.split('/').some(p=>p==='..'||p==='.'||p.startsWith('.'));}
module.exports={unwrap,safe};
