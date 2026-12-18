const test=require('node:test'),assert=require('node:assert/strict');
test('journal reloads after a write that persisted but threw',async()=>{
 const {createJournal}=require('../src/task-journal');let disk=null;
 const key='["f","p","r","s"]';
 const journal=createJournal({read:async()=>disk,write:async v=>{disk=v;throw Error('Interrupted');}});
 await assert.rejects(journal.put(key,{status:'pending'}),/not verified/);
 assert.deepEqual(await journal.get(key),{status:'pending'});
});
test('search content filters do not offer page-only options in file-name mode',()=>{
 const {contentFilters}=require('../src/supersearch/search-presentation');
 assert.deepEqual(contentFilters('files'),['all','folders','notes','docs','pictures']);
 assert.ok(contentFilters('all').includes('pages'));assert.deepEqual(contentFilters('symbols'),[]);
});
test('search previews collapse duplicate exact destinations but retain folder and notebook targets',()=>{
 const {galleryRows,resultOrder}=require('../src/supersearch/search-presentation');
 const rows=[{key:'a',path:'Example.note',page:1,mtime:1},{key:'b',path:'Example.note',page:1,mtime:1},{key:'c',path:'Example.note',page:0,mtime:2},{key:'d',path:'Example',page:-1,mtime:3},{key:'e',path:'Example.note',page:2,mtime:5}];
 assert.deepEqual(galleryRows(rows).map(r=>r.key),['a','c','d','e']);
 assert.deepEqual(resultOrder(rows,'newest').map(r=>r.key),['e','d','c','a','b']);
 assert.deepEqual(resultOrder(rows,'best'),rows);assert.equal(rows[0].key,'a');
});

test('dashboard has no custom symbol engine, onboarding or notebook mutation hooks',()=>{
 const fs=require('node:fs');
 for(const path of ['src/symbols','src/supersearch/SymbolPanel.tsx','src/PrettyInkPad.tsx'])assert.equal(fs.existsSync(path),false);
 const source=['index.js','src/PrettySettings.tsx','src/PrettyHome.tsx','src/supersearch/SearchScreen.tsx','src/supersearch/SearchMode.tsx','src/prettyCloud.ts'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
 assert.doesNotMatch(source,/registerMotionListener|event_pen_up|createLinkedSymbolTask|SymbolSelector|Symbol search|['"]symbols['"]|insertKeyWord|deleteKeyWord/);
 assert.match(source,/createNativeTodo/);
});
