'use strict';
const {createOwnership}=require('./keyword-ownership');
async function prepareSymbolReset(native,previous){
 const store=createOwnership({read:()=>native.loadSymbolOwnership(),write:v=>native.saveSymbolOwnership(v)});
 const retired=['SS0001','SS0002','SS0003',...(previous?.custom??[]).map(x=>x.keyword)];
 const reset=await store.freezeReset(retired,previous?.next??4);
 // Identity numbers are never reused, even if the old library itself was lost
 // while its ownership journal still contains earlier generated keywords.
 const next=Math.max(previous?.next??4,...reset.retired.map(id=>Number(id.slice(2))+1));
 return {next};
}
async function resetSymbolOccurrenceCache(native){
 const raw=JSON.stringify({version:1,signature:'empty-taught-library-2026-12-11',files:{}});
 if(await native.saveSymbolIndex(raw)!==true||await native.loadSymbolIndex()!==raw)throw Error('Symbol index reset could not be verified');
}
module.exports={prepareSymbolReset,resetSymbolOccurrenceCache};
