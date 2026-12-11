// Synthetic test data only. There are no preinstalled application symbols.
const {teach}=require('../src/symbols/symbol-library');
const {preview}=require('../src/symbols/digital-templates');
const sample=preview('boxed-x').map(points=>({points:points.map(p=>({x:20+p[0]*40,y:20+p[1]*40}))}));
const boxed={...teach(sample,4),id:'boxed-x',keyword:'SS0001',digitalKind:'boxed-x',digitalIcon:preview('boxed-x')};
module.exports={sample,boxed};
