jest.mock('react-native',()=>({NativeModules:{}}));
jest.mock('sn-plugin-lib',()=>({PluginCommAPI:{},PluginFileAPI:{}}));
import {search,DEFAULT_SETTINGS,Index} from './engine';
import {findAllDates} from './dates';
const day='2026-01-20';
const scope='/storage/emulated/0/Note/Project';
const path=scope+'/Meeting.note';
const time=new Date(2026,0,20,9).getTime();
const earlier=new Date(2026,0,10,9).getTime();
const index:Index={v:1,filesSig:0,files:[{path,dir:false,mtime:time},{path:'/storage/emulated/0/Note/Elsewhere.note',dir:false,mtime:time}],notes:{[path]:{mtime:time,size:100,rv:1,kws:[],pages:[{p:1,created:'20260110090000',first:earlier,last:earlier,text:'Opening notes\nDiscussion\nActions\nFollow up on 2026-01-20',boxes:''},{p:2,created:'20260120090000',first:time,last:time,text:'Written notes',boxes:''}]}},marks:{}};
const options={settings:DEFAULT_SETTINGS,when:{kind:'all'} as const,mode:'all' as const};
it('browses scoped names even without a search term',()=>{const r=search(index,'',{...options,scope});expect(r.files.map(h=>h.path)).toEqual([path]);expect(r.pages).toEqual([])});
it('distinguishes written page dates and dates mentioned in body text',()=>{const r=search(index,day,{...options,scope});expect(r.pages.flatMap(h=>h.pages).find(p=>p.p===2)?.chips.some(c=>c.t.startsWith('Written'))).toBe(true);expect([...r.mentions,...r.pages].flatMap(h=>h.pages).find(p=>p.p===1)?.chips.some(c=>c.t.includes('Date mentioned')||c.t.includes('on the page'))).toBe(true)});
it('always interprets numeric dates as US MM/DD',()=>{
 expect(findAllDates('03/04/2026',new Date(2026,0,20))).toContain('2026-03-04');
 expect(findAllDates('03/04/2026',new Date(2026,0,20))).not.toContain('2026-04-03');
 expect(findAllDates('21/11/2026',new Date(2026,0,20))).not.toContain('2026-11-21');
});
it('finds native keyword labels by name, hashtag or blank keyword browsing',()=>{
 const saved={...index,notes:{[path]:{...index.notes[path],kws:[{p:1,kw:'Hashtag [SS0031]'},{p:2,kw:'Other'}]}}};
 const keywords={...options,mode:'keywords' as const};
 for(const q of ['#','Hashtag','SS0031'])expect(search(saved,q,keywords).keywords.map(hit=>hit.p)).toEqual([1]);
 expect(search(saved,'',keywords).keywords.map(hit=>hit.p)).toEqual([1,2]);
 expect(search(saved,'',options).keywords).toEqual([]);
});
