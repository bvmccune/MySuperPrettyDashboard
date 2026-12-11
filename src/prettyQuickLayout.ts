/** null = add tile, undefined = unused cell. Add never displaces a real pin. */
export type QuickRow<T>=[T|null|undefined,T|null|undefined];
export const MAX_QUICK_PINS=30;
export function quickRows<T>(pins:readonly T[],includeAddTile=true):QuickRow<T>[]{
  const cells:(T|null|undefined)[]=pins.slice(0,MAX_QUICK_PINS);
  if(includeAddTile&&cells.length<MAX_QUICK_PINS)cells.push(null);
  const rows:QuickRow<T>[]=[];
  for(let i=0;i<cells.length;i+=2)rows.push([cells[i],cells[i+1]]);
  return rows;
}
export function hiddenQuickPins<T>(rows:QuickRow<T>[],hiddenRows:number):number{
  const visible=Math.max(0,rows.length-hiddenRows);
  return rows.slice(visible).flat().filter(pin=>pin!=null).length;
}

/** A direction swaps adjacent occupied cells of the two-column grid; no wrapping. */
export function quickMoveTarget(index:number,direction:'up'|'left'|'right'|'down',count:number):number|null{
 if(!Number.isInteger(index)||index<0||index>=count)return null;
 if(direction==='left'&&index%2===0||direction==='right'&&index%2!==0)return null;
 const target=index+({up:-2,down:2,left:-1,right:1})[direction];
 return target<0||target>=count?null:target;
}
export function swapQuickPins<T>(pins:readonly T[],from:number,to:number):T[]{
 const next=[...pins];if(from>=0&&from<next.length&&to>=0&&to<next.length)[next[from],next[to]]=[next[to],next[from]];return next;
}
