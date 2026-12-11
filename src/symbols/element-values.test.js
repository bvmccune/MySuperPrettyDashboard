const {elementValues}=require('./element-values');
it('resolves the SDK negative-empty sentinel only from an explicit native zero count',async()=>{
 const accessor={size:async()=>-1,getRange:jest.fn()},native={opElementPointData:jest.fn(async()=>0)};
 expect(await elementValues(accessor,{native,uuid:'example',type:4})).toEqual([]);
 expect(native.opElementPointData).toHaveBeenCalledWith('example',4,0,[],[],[]);expect(accessor.getRange).not.toHaveBeenCalled();
});
it('does not mistake native null/failure for an empty optional metadata array',async()=>{
 const accessor={size:async()=>-1,getRange:jest.fn()};
 for(const response of [null,-1,{success:false,error:{message:'Unreadable'}}])await expect(elementValues(accessor,{native:{opElementPointData:async()=>response},uuid:'example',type:0})).rejects.toThrow();
 await expect(elementValues(accessor)).rejects.toThrow();
});
it('reads all points in cancellable chunks rather than truncating at a point-count ceiling',async()=>{
 const data=Array.from({length:21001},(_,x)=>({x,y:x}));const accessor={size:async()=>data.length,getRange:jest.fn(async(start,count)=>data.slice(start,start+count))};
 expect(await elementValues(accessor,{required:true})).toEqual(data);expect(accessor.getRange).toHaveBeenCalledTimes(43);
 let calls=0;await expect(elementValues({...accessor,getRange:async(start,count)=>{calls++;return data.slice(start,start+count);}},{cancel:()=>calls>0})).rejects.toThrow('cancelled');expect(calls).toBe(1);
});
