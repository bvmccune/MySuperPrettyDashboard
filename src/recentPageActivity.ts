/** Use saved page metadata, not dates mentioned in the text. */
import type {Index} from './supersearch/engine';
import {keyOf,stampTime} from './supersearch/dates';
export type ActivityPage={path:string;page:number;at:number;reason:'Updated'|'Recognized'|'Added';starred:boolean;mtime:number};
export function pagesOnDay(index:Index|null,day:string):ActivityPage[]{
  if(!index)return [];
  const out:ActivityPage[]=[];
  for(const [path,note] of Object.entries(index.notes)){
    for(const p of note.pages){
      if(!Number.isInteger(p.p)||p.p<1)continue;
      const candidates:{at:number;reason:ActivityPage['reason']}[]=[
        {at:p.last,reason:'Updated'},{at:p.first,reason:'Recognized'},{at:stampTime(p.created)?.getTime()??0,reason:'Added'},
      ];
      const match=candidates.filter(x=>x.at>0&&Number.isFinite(x.at)&&keyOf(new Date(x.at))===day).sort((a,b)=>b.at-a.at)[0];
      if(match)out.push({path,page:p.p,at:match.at,reason:match.reason,starred:!!p.stars,mtime:note.mtime});
    }
  }
  return out.sort((a,b)=>b.at-a.at||a.path.localeCompare(b.path)||a.page-b.page);
}

/** New pages, not older pages with recent changes. */
export function newPagesOnDay(index:Index|null,day:string):ActivityPage[]{
  if(!index)return [];
  const out:ActivityPage[]=[];
  for(const [path,note] of Object.entries(index.notes)){
    for(const p of note.pages){
      const at=stampTime(p.created)?.getTime()??0;
      if(Number.isInteger(p.p)&&p.p>0&&at>0&&keyOf(new Date(at))===day)out.push({path,page:p.p,at,reason:'Added',starred:!!p.stars,mtime:note.mtime});
    }
  }
  return out.sort((a,b)=>b.at-a.at||a.path.localeCompare(b.path)||a.page-b.page);
}

/** A notebook preview shows the first page, but opens at the last-viewed page.
 * A New pages preview shows and opens the exact added page. */
export type RecentCategory='opened'|'notes'|'pages';
export type RecentFile={path:string;mtime:number};
export type RecentCreated=RecentFile&{createdAt:number};
export type RecentItem={path:string;page:number;openPage:number;mtime:number;at:number;exact:boolean;reason?:string};
export function recentItems(category:RecentCategory,opened:RecentFile[],created:RecentCreated[],pages:ActivityPage[]):RecentItem[]{
  if(category==='pages')return pages.map(p=>({path:p.path,page:p.page,openPage:p.page,mtime:p.mtime,at:p.at,exact:true}));
  if(category==='notes')return created.map(n=>({path:n.path,page:1,openPage:0,mtime:n.mtime,at:n.createdAt,exact:false}));
  return opened.map(n=>({path:n.path,page:1,openPage:0,mtime:n.mtime,at:n.mtime,exact:false}));
}
