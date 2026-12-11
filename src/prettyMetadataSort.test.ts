import {applyMetadata,DEFAULT_METADATA,metadataValue,chooseMetadataField,chooseMetadataFilter} from './prettyMetadataSort';
const rows=[{path:'/storage/Note/B.note',page:2,mtime:1},{path:'/storage/Note/A.note',page:1,mtime:2},{path:'/storage/Doc/C.pdf',page:0,mtime:3}];
const data={files:{[rows[0].path]:{path:rows[0].path,mtime:100,size:2048,noteCreatedAt:10},[rows[1].path]:{path:rows[1].path,mtime:200,size:1024,noteCreatedAt:20}},notes:{[rows[0].path]:{pages:[{p:1,created:'20260101000000',last:50},{p:2,created:'20260201000000',last:60}]},[rows[1].path]:{pages:[{p:1,created:'20260301000000',last:70}]}}};
it('sorts native file metadata in either direction, never replacing missing values with zeros',()=>{
 expect(applyMetadata(rows,{...DEFAULT_METADATA,sort:'size',descending:true},data).map(r=>r.path)).toEqual([rows[0].path,rows[1].path,rows[2].path]);
 expect(applyMetadata(rows,{...DEFAULT_METADATA,sort:'size',descending:false},data).map(r=>r.path)).toEqual([rows[1].path,rows[0].path,rows[2].path]);
 expect(metadataValue(rows[0],'modified',data)).toBe(100);
 expect(metadataValue(rows[2],'modified',data)).toBeUndefined();
});
it('uses exact notebook creation, page count and page handwriting metadata; no open date inference',()=>{
 expect(metadataValue(rows[0],'created',data)).toBe(10);expect(metadataValue(rows[0],'pageCount',data)).toBe(2);
 expect(metadataValue(rows[0],'handwriting',data)).toBe(60);
 expect(metadataValue(rows[2],'pageCreated',data)).toBeUndefined();
});
it('filters by file type, numeric range and native dates without altering the source rows',()=>{
 expect(applyMetadata(rows,{...chooseMetadataFilter(DEFAULT_METADATA,'type'),text:'pdf'},data)).toEqual([rows[2]]);
 expect(applyMetadata(rows,{...chooseMetadataFilter(DEFAULT_METADATA,'size'),min:'2'},data)).toEqual([rows[0]]);
 expect(applyMetadata(rows,{...chooseMetadataFilter(DEFAULT_METADATA,'pageCreated'),from:'2026-02-01',to:'2026-02-28'},data)).toEqual([rows[0]]);
 expect(chooseMetadataField(DEFAULT_METADATA,'modified').descending).toBe(true);
 expect(rows).toHaveLength(3);
});
