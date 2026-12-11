'use strict';
// Compatibility entry point: there are no preinstalled symbols or implicit
// built-in recognizers. Every match requires an explicitly supplied definition.
function scan(strokes,library=[]){return {hits:require('./historical-index').detect(strokes,library)};}
module.exports={scan};
