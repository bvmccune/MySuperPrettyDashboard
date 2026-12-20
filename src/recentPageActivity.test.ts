import {pagesOnDay,newPagesOnDay,recentItems,modifiedRecentPages} from './recentPageActivity';
import type {Index} from './supersearch/engine';
const at=(d:number)=>new Date(2026,11,d,14).getTime();
it('matches page activity, including older notes, once per page and not text dates',()=>{
  const index:Index={v:4,files:[],filesSig:0,marks:{},notes:{'/storage/emulated/0/Note/Old.note':{mtime:at(2),size:1,rv:3,kws:[],pages:[{p:1,created:'20261101090000',first:at(2),last:at(2),text:'',boxes:''},{p:2,created:'20261202090000',first:0,last:0,text:'',boxes:''},{p:3,created:'20261101090000',first:0,last:0,text:'Dec 2',boxes:''}]}}};
  expect(pagesOnDay(index,'2026-12-02').map(p=>[p.page,p.reason])).toEqual([[1,'Updated'],[2,'Added']]);
  expect(pagesOnDay(index,'2026-12-03')).toEqual([]);
  expect(newPagesOnDay(index,'2026-12-02').map(p=>p.page)).toEqual([2]);
});

it('uses first-page previews for both file filters while retaining last-viewed navigation',()=>{
 const file={path:'/storage/emulated/0/Note/Fixture.note',mtime:100};
 expect(recentItems('opened',[file],[],[])[0]).toMatchObject({page:1,openPage:0,exact:false,at:100});
 expect(recentItems('notes',[],[{...file,createdAt:50}],[])[0]).toMatchObject({page:1,openPage:0,exact:false,at:50});
 expect(recentItems('pages',[],[],[{...file,page:3,at:75,reason:'Added',starred:false}])[0]).toMatchObject({page:3,openPage:3,exact:true,at:75});
});

it('uses only valid saved recognition modifications from matching file revisions',()=>{
 const path='/storage/emulated/0/Note/Example.note';
 const index:Index={v:4,files:[],filesSig:0,marks:{},notes:{[path]:{mtime:100,size:1,rv:3,kws:[],pages:[
  {p:1,created:'20261101090000',first:2,last:5,text:'',boxes:''},
  {p:2,created:'20261102090000',first:0,last:0,text:'',boxes:''},
 ]}}};
 expect(modifiedRecentPages(index,[{path,mtime:100}])).toEqual([expect.objectContaining({path,page:1,openPage:1,at:5,exact:true})]);
 expect(modifiedRecentPages(index,[{path,mtime:101}])).toEqual([]);
});
