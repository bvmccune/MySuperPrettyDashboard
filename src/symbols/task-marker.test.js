jest.mock('react-native',()=>({NativeModules:{NativePluginAPI:{opElementPointData:jest.fn(async()=>0)}}}));
const {markerGeometry,measuredMarkerGeometry,readMarkerGeometry}=require('./task-marker');
const {selectHighlighted}=require('./highlight-region');
const size={width:1404,height:1872};
const points=[{x:40,y:100},{x:140,y:100}];
const rectangle=(left,right,top=93,bottom=107)=>[{x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom}];

test('prefers native pixel outlines even when the measured fallback profile is available',async()=>{
 const contours=[rectangle(40,140)];
 const element={...measured,contoursSrc:{size:async()=>({success:true,result:1}),getRange:async()=>({success:true,result:contours})}};
 const geometry=await readMarkerGeometry(element,points,manta);
 expect(geometry).toEqual({radius:7,contours,bounds:{l:40,t:93,r:140,b:107}});
});

const manta={width:1920,height:2560};
const measured={uuid:'synthetic-marker',type:0,thickness:3800,stroke:{penType:11,penColor:202}};
test('uses the measured current marker profile only when the native outline is confirmed empty',async()=>{
 const native=require('react-native').NativeModules.NativePluginAPI;native.opElementPointData.mockResolvedValue(0);
 const getRange=jest.fn();
 const geometry=await readMarkerGeometry({...measured,contoursSrc:{size:async()=>-1,getRange}},points,manta);
 expect(native.opElementPointData).toHaveBeenCalledWith('synthetic-marker',1,0,[],[],[]);expect(getRange).not.toHaveBeenCalled();
 expect(geometry.radius).toBe(18);expect(geometry.bounds).toEqual({l:40,t:82,r:140,b:118});
 const strokes=[{points:[{x:70,y:110}]},{points:[{x:70,y:124}]},{points:[{x:25,y:100}]},{points:[{x:155,y:100}]},{points:[{x:10,y:100}]}];
 expect(selectHighlighted(strokes,[{points,...geometry}],[4]).textIndices).toEqual([0]);
});

test.each([
 {...measured,thickness:1500},
 {...measured,thickness:2200},
 {...measured,thickness:38},
 {...measured,stroke:{penType:5,penColor:202}},
 {...measured,stroke:{penType:11,penColor:254}},
 {...measured,stroke:{penType:11,penColor:0}},
])('does not generalize the measured profile to unsupported widths, pens or palettes',element=>{
 expect(()=>measuredMarkerGeometry(element,points,manta)).toThrow('Marker outline unavailable.');
});

test('does not infer the same scale for another page profile',()=>{
 expect(()=>measuredMarkerGeometry(measured,points,size)).toThrow('Marker outline unavailable.');
});

test('malformed contours and native read failures cannot fall through to the measured profile',async()=>{
 const native=require('react-native').NativeModules.NativePluginAPI;
 await expect(readMarkerGeometry({...measured,contoursSrc:{size:async()=>1,getRange:async()=>[[]]}},points,manta)).rejects.toThrow('Marker outline unavailable.');
 native.opElementPointData.mockResolvedValue(null);
 await expect(readMarkerGeometry({...measured,contoursSrc:{size:async()=>-1,getRange:jest.fn()}},points,manta)).rejects.toThrow('Marker outline unavailable.');
 native.opElementPointData.mockResolvedValue(0);
});

test('OCR selection follows the actual outline, including gaps between native polygons',()=>{
 const geometry=markerGeometry(points,[rectangle(40,70),rectangle(110,140)],size);
 const strokes=[{points:[{x:55,y:100}]},{points:[{x:90,y:100}]},{points:[{x:125,y:100}]},{points:[{x:10,y:100}]}];
 expect(selectHighlighted(strokes,[{points,...geometry}],[3]).textIndices).toEqual([0,2]);
});

test.each([undefined,[],[[]],[[{x:40,y:100},{x:60,y:100},{x:140,y:100}]],[rectangle(-1,140)]])('refuses missing, empty, degenerate or out-of-page outlines',contours=>{
 expect(()=>markerGeometry(points,contours,size)).toThrow('Marker outline unavailable.');
});

test('refuses an empty SDK accessor, including its zero-size-to-minus-one bug',async()=>{
 for(const count of [0,-1])await expect(readMarkerGeometry({contoursSrc:{size:async()=>count,getRange:jest.fn()}},points,size)).rejects.toThrow('Marker outline unavailable.');
});

test('cancellation prevents any native outline chunk read',async()=>{
 const getRange=jest.fn();
 await expect(readMarkerGeometry({contoursSrc:{size:async()=>1,getRange}},points,size,()=>true)).rejects.toThrow('Gesture context changed.');
 expect(getRange).not.toHaveBeenCalled();
});

test('native outline failure has a precise visible reason without leaking native error contents',async()=>{
 await expect(readMarkerGeometry({contoursSrc:{size:async()=>({success:false,error:'Synthetic native failure'}),getRange:jest.fn()}},points,size)).rejects.toThrow('Marker outline unavailable.');
});
