'use strict';
const {unwrap}=require('./keyword-prototype');
// SDK0.2.3 ElementDataAccessor.size() drops a valid native zero because of a
// truthiness check. Resolve only that sentinel through the same read-only native
// operation. Null/failure/negative results remain errors, never assumed empty.
async function elementValues(accessor,{required=false,cancel=()=>false,native,uuid,type}={}){
 if(cancel())throw Error('Conversion cancelled');
 if(!accessor){if(required)throw Error('Missing stroke data');return [];}
 let count=unwrap(await accessor.size());
 if(count===-1&&typeof uuid==='string'&&uuid&&Number.isInteger(type)&&typeof native?.opElementPointData==='function')count=unwrap(await native.opElementPointData(uuid,type,0,[],[],[]));
 if(!Number.isSafeInteger(count)||count<0)throw Error('Unsupported stroke data');
 const values=[];for(let start=0;start<count;start+=500){if(cancel())throw Error('Conversion cancelled');const size=Math.min(500,count-start),part=unwrap(await accessor.getRange(start,size));if(!Array.isArray(part)||part.length!==size)throw Error('Incomplete stroke data');values.push(...part);}
 return values;
}
module.exports={elementValues};
