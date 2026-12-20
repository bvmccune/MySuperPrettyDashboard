import {applyMetadata,DEFAULT_METADATA,metadataValue,chooseMetadataField,chooseMetadataFilter,applicableMetadata,relevantMetadata,metadataRequestKey} from './prettyMetadataSort';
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
it('removes a notebook-only filter when results change to documents, keeping compatible choices',()=>{
 const criteria={...DEFAULT_METADATA,sort:'size' as const,filter:'pageCreated' as const,from:'2026-01-01'};
 const next=applicableMetadata(criteria,relevantMetadata([rows[2]],true));
 expect(next.sort).toBe('size');expect(next.filter).toBe('none');expect(next.from).toBe('');
 expect(applyMetadata([rows[2]],next)).toEqual([rows[2]]);
 const compatible={...DEFAULT_METADATA,filter:'type' as const,text:'pdf'};
 expect(applicableMetadata(compatible,relevantMetadata([rows[2]],true))).toBe(compatible);
});
it('invalidates native metadata when a source file or indexed page revision changes',()=>{
 const first=metadataRequestKey(rows,true,true);
 expect(metadataRequestKey(rows.map((r,i)=>i===0?{...r,fileMtime:900}:r),true,true)).not.toBe(first);
 const index:any={v:1,filesSig:1,files:[],notes:{[rows[0].path]:{mtime:3,pages:[{p:1,last:4}]}},marks:{}};
 const before=metadataRequestKey(rows,false,true,index);
 index.notes[rows[0].path].pages[0].last=5;
 expect(metadataRequestKey(rows,false,true,index)).not.toBe(before);
 expect(metadataRequestKey(rows,false,false,index)).toBe('[]');
});

it('rejects outdated indexed pages when native reads fail or size changes at equal mtime',()=>{
 const row=rows[0],path=row.path;
 const index:any={files:[],notes:{[path]:{mtime:100,size:100,pages:[{p:2,last:60}]}}};
 const snapshot={files:{[path]:{path,mtime:100,size:100}},notes:{}};
 expect(metadataValue(row,'handwriting',snapshot,index)).toBe(60);
 snapshot.files[path].size=120;
 expect(metadataValue(row,'handwriting',snapshot,index)).toBeUndefined();
 expect(applyMetadata([row],{...DEFAULT_METADATA,filter:'pageCount',min:'1'},snapshot,index)).toEqual([]);
 snapshot.files[path].size=100;
 snapshot.files[path].mtime=200;
 expect(metadataValue(row,'pageCount',snapshot,index)).toBeUndefined();
});

it('sorts all nine fields both ways and filters by folder without changing exact targets',()=>{
 const left={...rows[0],name:'B'},right={...rows[1],name:'A'};
 const cases=[
  ['name',right],['modified',left],['created',left],['pageCreated',left],
  ['size',right],['pageCount',right],['handwriting',left]
 ] as const;
 for(const [sort,first] of cases){
   const asc=applyMetadata([left,right],{...DEFAULT_METADATA,sort,descending:false},data);
   expect(asc[0]).toBe(first);
   expect(applyMetadata([left,right],{...DEFAULT_METADATA,sort,descending:true},data)).toEqual([...asc].reverse());
 }
 const folder={path:'/storage/Archive/Folder',page:-1};
 for(const sort of ['folder','type'] as const){
   expect(applyMetadata([left,folder],{...DEFAULT_METADATA,sort,descending:false},data)).toEqual([folder,left]);
   expect(applyMetadata([left,folder],{...DEFAULT_METADATA,sort,descending:true},data)).toEqual([left,folder]);
 }
 expect(applyMetadata([left,folder],{...DEFAULT_METADATA,filter:'folder',text:'NOTE'},data)).toEqual([left]);
 expect(metadataValue({...left,exact:false},'pageCreated',data)).toBeUndefined();
});
it('intersects page counts with inclusive KB bounds and ignores missing data',()=>{
 const bounds={size:{min:'1',max:'2'},pageCount:{min:'2',max:'3'}};
 expect(applyMetadata(rows,{...DEFAULT_METADATA,bounds},data)).toEqual([rows[0]]);
 expect(applyMetadata(rows,{...DEFAULT_METADATA,bounds:{...bounds,size:{min:'',max:'1'}}},data)).toEqual([]);
});
