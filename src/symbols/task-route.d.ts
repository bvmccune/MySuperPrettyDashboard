export type TaskRoute={kind:'none'}|{kind:'inbox'}|{kind:'list';id:string;name?:string};
export type TaskRoutes=Record<string,TaskRoute|string|undefined>;
export function normalizeRoute(value:unknown):TaskRoute;
export function isAssigned(value:unknown):boolean;
export function routeListId(value:unknown):string|null|undefined;
export function sameRoute(a:unknown,b:unknown):boolean;
export function routeMatchesDraft(value:unknown,draft:{listId:string|null}):boolean;
