'use strict';
const {unwrap}=require('./keyword-prototype');
// Prefer the SDK's actual contoursSrc outline in page pixels. Do not apply
// a general thickness conversion: other marker settings do not reliably
// predict the rendered width.
function segmentDistance(point,a,b){const x=b.x-a.x,y=b.y-a.y,length=x*x+y*y;const ratio=length?Math.max(0,Math.min(1,((point.x-a.x)*x+(point.y-a.y)*y)/length)):0;return Math.hypot(point.x-a.x-ratio*x,point.y-a.y-ratio*y);}
function markerGeometry(points,contours,size){
 if(!Array.isArray(points)||points.length<2||!Array.isArray(contours)||!contours.length)throw Error('Marker outline unavailable.');
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,radius=0;
 for(const contour of contours){
  if(!Array.isArray(contour)||contour.length<3)throw Error('Marker outline unavailable.');
  let area=0;
  for(let i=0;i<contour.length;i++){
   const point=contour[i],next=contour[(i+1)%contour.length];
   if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||point.x<0||point.y<0||point.x>size.width||point.y>size.height||!Number.isFinite(next?.x)||!Number.isFinite(next?.y))throw Error('Marker outline unavailable.');
   left=Math.min(left,point.x);right=Math.max(right,point.x);top=Math.min(top,point.y);bottom=Math.max(bottom,point.y);area+=point.x*next.y-next.x*point.y;
   let nearest=Infinity;for(let j=1;j<points.length;j++)nearest=Math.min(nearest,segmentDistance(point,points[j-1],points[j]));
   radius=Math.max(radius,nearest);
  }
  if(Math.abs(area)<.01)throw Error('Marker outline unavailable.');
 }
 if(!Number.isFinite(radius)||radius<=0)throw Error('Marker outline unavailable.');
 return {radius,contours:contours.map(contour=>contour.map(point=>({x:point.x,y:point.y}))),bounds:{l:left,t:top,r:right,b:bottom}};
}
function measuredMarkerGeometry(element,points,size){
 // Narrow fallback for the current Manta marker profile only. Independent
 // inspection of 15 pen 11 / thickness 3800 strokes in the original N5 fixtures
 // measured 37.55–38.79 px contour widths on 1920x2560 pages. The native export
 // confirms the page-pixel scale, and a separate SDK device readout reports
 // pen 11 / thickness 3800. Other thicknesses (notably 1500) are not equivalent.
 // All 6,800 inset-strip vertices for 11 non-white fixture strokes stayed
 // inside their original native contours; no third-party ink is shipped.
 // https://github.com/philips/supernote-typescript/blob/main/plans/vector-format-spec.md
 // https://github.com/Sparkinman/task-hub-supernote-plugin/blob/main/HANDOFF.md
 // Inset the 38 px profile by 1 px per side and use butt-ended strips, so this
 // fallback does not extend selection past the sampled marker endpoints.
 const currentManta=size&&(size.width===1920&&size.height===2560||size.width===2560&&size.height===1920);
 if(!currentManta||element?.type!==0||element.stroke?.penType!==11||element.thickness!==3800||![1,158,202].includes(element.stroke.penColor)||!Array.isArray(points)||points.length<2)throw Error('Marker outline unavailable.');
 const radius=18,contours=[];let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 if(points.some(point=>!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||point.x<radius||point.x>size.width-radius||point.y<radius||point.y>size.height-radius))throw Error('Marker outline unavailable.');
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);if(!length)continue;
  const x=-dy/length*radius,y=dx/length*radius;
  const contour=[{x:a.x+x,y:a.y+y},{x:b.x+x,y:b.y+y},{x:b.x-x,y:b.y-y},{x:a.x-x,y:a.y-y}];
  for(const point of contour){left=Math.min(left,point.x);right=Math.max(right,point.x);top=Math.min(top,point.y);bottom=Math.max(bottom,point.y);}
  contours.push(contour);
 }
 if(!contours.length)throw Error('Marker outline unavailable.');
 return {radius,contours,bounds:{l:left,t:top,r:right,b:bottom}};
}
async function readMarkerGeometry(element,points,size,cancel=()=>false){
 try{
 const accessor=element?.contoursSrc;
 if(!accessor||typeof accessor.size!=='function'||typeof accessor.getRange!=='function')throw Error('Marker outline unavailable.');
 let count=unwrap(await accessor.size());
 if(count===-1){
  // SDK0.2.3's accessor drops a valid native zero. Confirm the empty array
  // with the same read-only operation; a native error is never "no outline".
  const {NativeModules,TurboModuleRegistry}=require('react-native');
  const native=TurboModuleRegistry?.get?.('NativePluginAPI')??NativeModules.NativePluginAPI;
  if(!element.uuid||typeof native?.opElementPointData!=='function')throw Error('Marker outline unavailable.');
  count=unwrap(await native.opElementPointData(element.uuid,1,0,[],[],[]));
 }
 if(cancel())throw Error('Gesture context changed.');
 if(!Number.isSafeInteger(count)||count<0)throw Error('Marker outline unavailable.');
 if(count===0)return measuredMarkerGeometry(element,points,size);
 const contours=[];
 for(let offset=0;offset<count;offset+=64){if(cancel())throw Error('Gesture context changed.');const take=Math.min(64,count-offset),part=unwrap(await accessor.getRange(offset,take));if(!Array.isArray(part)||part.length!==take)throw Error('Marker outline unavailable.');for(const contour of part)contours.push(contour);}
 if(cancel())throw Error('Gesture context changed.');
 return markerGeometry(points,contours,size);
 }catch(error){if(cancel()||error?.message==='Gesture context changed.')throw Error('Gesture context changed.');throw Error('Marker outline unavailable.');}
}
module.exports={markerGeometry,measuredMarkerGeometry,readMarkerGeometry};
