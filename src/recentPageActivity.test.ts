import {pagesOnDay,newPagesOnDay} from './recentPageActivity';
import type {Index} from './supersearch/engine';
const at=(d:number)=>new Date(2026,11,d,14).getTime();
it('matches page activity, including older notes, once per page and not text dates',()=>{
  const index:Index={v:4,files:[],filesSig:0,marks:{},notes:{'/storage/emulated/0/Note/Old.note':{mtime:at(2),size:1,rv:3,kws:[],pages:[{p:1,created:'20261101090000',first:at(2),last:at(2),text:'',boxes:''},{p:2,created:'20261202090000',first:0,last:0,text:'',boxes:''},{p:3,created:'20261101090000',first:0,last:0,text:'Dec 2',boxes:''}]}}};
  expect(pagesOnDay(index,'2026-12-02').map(p=>[p.page,p.reason])).toEqual([[1,'Updated'],[2,'Added']]);
  expect(pagesOnDay(index,'2026-12-03')).toEqual([]);
  expect(newPagesOnDay(index,'2026-12-02').map(p=>p.page)).toEqual([2]);
});
