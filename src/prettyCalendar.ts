/**
 * Pretty Calendar read-only integration.
 *
 * Calendar source: a user-configured JSON feed.
 * Never creates/updates/deletes native Supernote events. Replaces its local
 * private snapshot wholesale after validating the full response.
 *
 * Local cache is in Android app-private storage via DashboardNative, not in
 * shared MyStyle. Event titles are not logged or sent to any other URL.
 */
import {AppState, NativeModules} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';

// Feed address is stored encrypted on the Manta, never embedded in public code.
export async function isCalendarSourceConfigured():Promise<boolean> {
  const url:string=await DashboardNative.secureLoadCalendarUrl();
  return Boolean(url);
}
export async function configureCalendarSource(url:string):Promise<void> {
  const source=url.trim();
  if (!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.workers\.dev\/calendar\/?$/i.test(source))
    throw new Error('Enter the HTTPS Pretty Calendar Cloudflare Worker /calendar URL.');
  const result=await DashboardNative.secureSaveCalendarUrl(source);
  if(result!==true)throw new Error('The calendar source could not be saved.');
}
export async function configureCalendarToken(token:string):Promise<void> {
  const value=token.trim();
  if(value && !/^[A-Za-z0-9._~+/-]+=*$/.test(value))throw new Error('Enter the API token only, without Bearer.');
  if(await DashboardNative.secureSaveCalendarToken(value)!==true)throw new Error('Calendar token could not be saved.');
}
export async function isCalendarTokenConfigured():Promise<boolean> {
  return Boolean(await DashboardNative.secureLoadCalendarToken());
}
// Only a user-entered phrase is stored, in device-private preferences.
export async function loadCalendarTitleAlias():Promise<string> {
  const value=await DashboardNative.loadCalendarTitleAlias();
  return typeof value==='string'?value:'';
}
export async function configureCalendarTitleAlias(input:string):Promise<void> {
  const value=input.trim();
  if(value.length>120||/[\r\n]/.test(value))throw new Error('Enter a single phrase (up to 120 characters).');
  if(await DashboardNative.saveCalendarTitleAlias(value)!==true)throw new Error('Could not save title abbreviation.');
}
export function abbreviateCalendarTitle(title:string,phrase:string):string {
  if(!phrase.trim())return title;
  const escaped=phrase.trim().replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&');
  return title.replace(new RegExp('(^|[^\\p{L}\\p{N}_])(?:Project\\s+)?'+escaped+'(?=$|[^\\p{L}\\p{N}_])(?:\\s*[-–—:]\\s*)?','giu'),
    (match,boundary)=>boundary+(/[-–—:]$/.test(match.trim())?'★ ':'★')).trim();
}
export const CALENDAR_REFRESH_MS = 5 * 60 * 1000;

const {DashboardNative} = NativeModules;
const INTERNET = 'plugin.permission.INTERNET';
const MAX_EVENTS = 5000;
const ALL_DAY_THRESHOLD_MS = 9 * 60 * 60 * 1000;

export interface FeedEvent {
  summary: string;
  start: string;
  end: string;
  all_day: boolean;
  calendar: string;
  location?: string;
  description?: string;
  url?: string;
  organizer?: string;
  attendees?: string;
}
export interface PrettyCalendarFeed {
  events: FeedEvent[];
  updated_at: string | number | null;
  polled_at: string | number | null;
  polled_epoch: number | null;
}
export interface CalendarSnapshot {
  schema: 1;
  fetchedAt: number;
  feed: PrettyCalendarFeed;
}
export type CalendarStatus = 'loading' | 'fresh' | 'cached' | 'empty' | 'unavailable';
export interface CalendarResult {
  snapshot: CalendarSnapshot | null;
  status: CalendarStatus;
  error?: string;
  lastAttemptAt?: number;
}
export interface AgendaEvent extends FeedEvent {
  displayAsFree?: boolean;
  startMillis: number;
  endMillis: number;
  startDay: string;
  endDayExclusive: string;
  key: string;
}

const validDate = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(new Date(value + 'T12:00:00Z').getTime()) &&
  new Date(value + 'T12:00:00Z').toISOString().slice(0,10) === value;

export function dateKey(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
export function addCalendarDays(key: string, offset: number): string {
  if (!validDate(key)) throw new Error('Invalid calendar day');
  const d = new Date(key + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0,10);
}
export function dayLabel(key: string): string {
  const d = new Date(key + 'T12:00:00Z');
  return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()] + ' ' +
    String(d.getUTCMonth()+1) + '/' + String(d.getUTCDate());
}
function isCancelled(event: any): boolean {
  // Current feed does not declare a status field. Only the explicit title
  // prefix (or optional future status) is observable and safe to filter.
  return /^cancel(?:ed|led)(?:\s*[:\-–]|\s+)/i.test(String(event.summary ?? '').trim()) ||
    /^(cancelled|canceled)$/i.test(String(event.status ?? ''));
}
function numericDate(s: string): number {
  return new Date(s).getTime();
}
function localDayOf(ms: number): string {
  return dateKey(new Date(ms));
}
function allDayBoundary(value: string): {day:string;midnight:boolean} | null {
  // Read the date and wall-clock time as written in the feed. Converting an
  // offset timestamp into an instant first can move an all-day boundary to a
  // different calendar date. Date-only values retain exclusive-end semantics.
  const match = /^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d+))?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(value);
  if (!match || !validDate(match[1])) return null;
  const [,day,hour='00',minute='00',second='00',fraction=''] = match;
  return {day,midnight:hour==='00' && minute==='00' && second==='00' && !/[1-9]/.test(fraction)};
}
const DETAIL_LIMITS = {location:2048,description:32000,url:4096,organizer:2048,attendees:12000} as const;
function eventDetails(event: FeedEvent): Partial<FeedEvent> {
  const details: Partial<FeedEvent> = {};
  for (const key of Object.keys(DETAIL_LIMITS) as (keyof typeof DETAIL_LIMITS)[]) {
    const value=event[key];
    if(typeof value==='string'&&value.trim())details[key]=value.trim().slice(0,DETAIL_LIMITS[key]);
  }
  return details;
}
function parseAgendaEvent(event: FeedEvent, i: number, titleAlias: string): AgendaEvent | null {
  if (!event || typeof event.summary !== 'string' || typeof event.start !== 'string' ||
      typeof event.end !== 'string' || typeof event.calendar !== 'string' ||
      typeof event.all_day !== 'boolean') return null;
  if (isCancelled(event)) return null;
  // Title rules apply only to the local agenda, never to the cached feed.
  const sourceTitle = event.summary.trim();
  if (!sourceTitle || sourceTitle.includes('📣')) return null;
  const displayAsFree = sourceTitle.startsWith('■');
  const title = abbreviateCalendarTitle(sourceTitle,titleAlias);
  let startMillis: number, endMillis: number, startDay: string, endDayExclusive: string;
  if (event.all_day) {
    // All-day dates are calendar days, never converted via a UTC Date→local
    // Date pipeline (which would shift them backwards in US time zones).
    const start = allDayBoundary(event.start), end = allDayBoundary(event.end);
    if (!start || !end) return null;
    startDay = start.day;
    // iPhone feeds may end at 23:59:59 on the final included day. Any
    // non-midnight end covers that date; midnight/date-only ends exclude it.
    endDayExclusive = end.midnight ? end.day : addCalendarDays(end.day,1);
    if (endDayExclusive <= startDay) endDayExclusive = addCalendarDays(startDay,1);
    startMillis = numericDate(startDay + 'T00:00:00Z');
    endMillis = numericDate(endDayExclusive + 'T00:00:00Z');
  } else {
    startMillis = numericDate(event.start);
    endMillis = numericDate(event.end);
    if (!Number.isFinite(startMillis) || !Number.isFinite(endMillis) || endMillis < startMillis) return null;
    startDay = localDayOf(startMillis);
    // End is exclusive. Exact midnight belongs to the previous day only.
    endDayExclusive = addCalendarDays(localDayOf(endMillis === startMillis ? startMillis : endMillis - 1), 1);
  }
  // Apply the duration rule only to the agenda. Keep source timestamps and cached flags intact.
  const allDay = event.all_day || endMillis - startMillis >= ALL_DAY_THRESHOLD_MS;
  const normalized: FeedEvent = {summary:title, start:event.start, end:event.end,
    all_day:allDay, calendar:event.calendar,...eventDetails(event)};
  return {...normalized,displayAsFree,startMillis,endMillis,startDay,endDayExclusive,
    key:String(i)+':'+event.start+':'+event.end};
}
export function normalizeFeed(input: unknown): PrettyCalendarFeed {
  if (!input || typeof input !== 'object') throw new Error('Calendar returned an invalid JSON object');
  const raw = input as any;
  if (!Array.isArray(raw.events) || raw.events.length > MAX_EVENTS) throw new Error('Calendar events are missing or exceed the supported limit');
  // Schema validation is strict; do not overwrite the last good snapshot with
  // a potentially partial, failed or incompatible worker response.
  for (const e of raw.events) {
    if (!e || typeof e.summary !== 'string' || typeof e.start !== 'string' ||
        typeof e.end !== 'string' || typeof e.all_day !== 'boolean' ||
        typeof e.calendar !== 'string')
      throw new Error('Calendar event schema differs from the documented source');
    if (!e.all_day && (!Number.isFinite(numericDate(e.start)) || !Number.isFinite(numericDate(e.end))))
      throw new Error('Calendar returned an invalid event timestamp');
    if (e.all_day && (!allDayBoundary(e.start) || !allDayBoundary(e.end)))
      throw new Error('Calendar returned an invalid all-day date');
  }
  const polled_epoch = raw.polled_epoch === null || raw.polled_epoch === undefined ? null :
    (typeof raw.polled_epoch === 'number' && Number.isFinite(raw.polled_epoch) ? raw.polled_epoch : null);
  if (raw.polled_epoch != null && polled_epoch === null) throw new Error('Invalid calendar poll timestamp');
  return {
    events:raw.events.map((e:FeedEvent)=>({
      summary:e.summary,start:e.start,end:e.end,all_day:e.all_day,calendar:e.calendar,...eventDetails(e),
    })),
    updated_at: typeof raw.updated_at === 'string' || typeof raw.updated_at === 'number' ? raw.updated_at : null,
    polled_at: typeof raw.polled_at === 'string' || typeof raw.polled_at === 'number' ? raw.polled_at : null,
    polled_epoch,
  };
}
function holidayKey(event: AgendaEvent): string | null {
  if (!event.all_day) return null;
  let name=event.summary.trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if (!/\b(holiday|thanksgiving|christmas|new year|easter|memorial day|labor day|independence day|veterans day|juneteenth)\b/.test(name)) return null;
  name=name.replace(/\s+day$/,'').replace(/^observed\s+/,'').trim();
  return event.startDay+'|'+event.endDayExclusive+'|'+name;
}
export function agendaFromFeed(feed: PrettyCalendarFeed, titleAlias=''): AgendaEvent[] {
  const seenHolidays=new Set<string>();
  const parsed:AgendaEvent[]=[];
  for(let i=0;i<feed.events.length;i++){
    const event=parseAgendaEvent(feed.events[i],i,titleAlias);
    if(!event) continue;
    const duplicate=feed.events[i].all_day ? holidayKey(event) : null;
    if(duplicate){
      if(seenHolidays.has(duplicate))continue;
      seenHolidays.add(duplicate);
    }
    parsed.push(event);
  }
  return parsed.sort((a,b)=>
    Number(b.all_day)-Number(a.all_day) || a.startMillis-b.startMillis ||
    a.summary.localeCompare(b.summary));
}
export function eventsOnDay(feed: PrettyCalendarFeed, key: string, titleAlias=''): AgendaEvent[] {
  if(!validDate(key)) return [];
  return agendaFromFeed(feed,titleAlias).filter(e=>e.startDay<=key && key<e.endDayExclusive)
    .sort((a,b)=>Number(b.all_day)-Number(a.all_day)||a.startMillis-b.startMillis||a.summary.localeCompare(b.summary));
}
export function sevenDayKeys(today:Date=new Date()): string[] {
  const first=dateKey(today);
  return Array.from({length:7},(_,i)=>addCalendarDays(first,i));
}
export function eventTime(event:AgendaEvent):string {
  if(event.all_day)return 'All day';
  return new Date(event.startMillis).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}
/** TRMNL full.liquid time format: unpadded hour, two-digit minutes,
 * uppercase AM/PM, shared period when both endpoints match. */
export function compactEventTime(ms:number,showPeriod=true):string {
  const d=new Date(ms),hours=d.getHours(),minutes=d.getMinutes();
  return String(hours%12||12)+':'+String(minutes).padStart(2,'0')+
    (showPeriod?(hours<12?' AM':' PM'):'');
}
const SHORT_MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export function allDayRange(event:AgendaEvent):string{
  const start=event.startDay,end=addCalendarDays(event.endDayExclusive,-1);
  if(start===end)return 'All day';
  const sm=Number(start.slice(5,7)),em=Number(end.slice(5,7));
  const sd=Number(start.slice(8,10)),ed=Number(end.slice(8,10));
  return sm===em&&start.slice(0,4)===end.slice(0,4)
    ? sd+'–'+ed+' '+SHORT_MONTHS[em-1]
    : sd+' '+SHORT_MONTHS[sm-1]+'–'+ed+' '+SHORT_MONTHS[em-1];
}
export function eventTimeRange(event:AgendaEvent):string {
  if(event.all_day)return allDayRange(event);
  if(event.startMillis===event.endMillis)return compactEventTime(event.startMillis);
  const samePeriod=(new Date(event.startMillis).getHours()<12)===(new Date(event.endMillis).getHours()<12);
  return compactEventTime(event.startMillis,!samePeriod)+'–'+compactEventTime(event.endMillis);
}
export function compactEventRange(event:AgendaEvent):string {
  const time=eventTimeRange(event);
  return event.all_day||event.startMillis===event.endMillis?time:time+' '+eventDuration(event);
}
export function eventDuration(event:AgendaEvent):string {
  if(event.all_day)return 'All day';
  const minutes=Math.max(0,Math.ceil((event.endMillis-event.startMillis)/60000));
  const hours=Math.floor(minutes/60), mins=minutes%60;
  return [hours?hours+'h':'',mins?mins+'m':''].filter(Boolean).join(' ')||'0m';
}

let latest: CalendarResult={snapshot:null,status:'loading'};
let pending:Promise<CalendarResult>|null=null;
let permissionGranted=false;

export function currentCalendar():CalendarResult {return latest;}
export async function loadCalendarCache():Promise<CalendarResult>{
  try{
    const data:string=await DashboardNative.readPrivateCalendarSnapshot();
    if(!data) return latest.snapshot ? latest : (latest={snapshot:null,status:'unavailable'});
    const parsed=JSON.parse(data);
    if(parsed?.schema!==1 || !Number.isFinite(parsed?.fetchedAt))throw new Error('Old cache');
    const snapshot:CalendarSnapshot={schema:1,fetchedAt:parsed.fetchedAt,feed:normalizeFeed(parsed.feed)};
    // The live network request may finish first; never replace newer data
    // with older disk content because of an initialization race.
    if(latest.snapshot && latest.snapshot.fetchedAt>=snapshot.fetchedAt)return latest;
    return latest={snapshot,status:snapshot.feed.events.length===0?'empty':'cached'};
  } catch {return latest.snapshot ? latest : (latest={snapshot:null,status:'unavailable'});}
}
async function internetPermission():Promise<void>{
  if(permissionGranted)return;
  const current=await PluginManager.hasPermission(INTERNET);
  if(current===1||current===2){permissionGranted=true;return;}
  const granted=await PluginManager.requestPermission(INTERNET,
    'Read calendar events from the configured feed without changing them.');
  if(granted!==1&&granted!==2)throw new Error('Calendar network permission was not granted');
  permissionGranted=true;
}
export function refreshCalendar(force=true):Promise<CalendarResult>{
  if(pending)return pending;
  const last=Math.max(latest.lastAttemptAt??0,latest.snapshot?.fetchedAt??0);
  if(!force&&last>0&&Date.now()-last<CALENDAR_REFRESH_MS)return Promise.resolve(latest);
  pending=(async()=>{
    let controller:AbortController|null=null;
    let timeout:ReturnType<typeof setTimeout>|undefined;
    try {
      const [source,token]:[string,string]=await Promise.all([DashboardNative.secureLoadCalendarUrl(),DashboardNative.secureLoadCalendarToken()]);
      if(!source)throw new Error('Configure your Pretty Calendar feed URL once in Settings.');
      await internetPermission();
      controller=new AbortController();
      timeout=setTimeout(()=>controller?.abort(),15000);
      const response=await fetch(source,{
        method:'GET',
        headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{})},
        redirect:'error',
        signal:controller.signal,
      });
      if(response.status===401||response.status===403)throw new Error('Calendar access denied. Check the API token in Settings.');
      if(!response.ok)throw new Error('Calendar feed returned HTTP '+response.status);
      const feed=normalizeFeed(await response.json());
      const snapshot:CalendarSnapshot={schema:1,fetchedAt:Date.now(),feed};
      // A persist failure must not silently destroy the last offline snapshot.
      const saved=await DashboardNative.savePrivateCalendarSnapshot(JSON.stringify(snapshot));
      if(saved!==true)throw new Error('Could not save calendar snapshot');
      return latest={snapshot,status:feed.events.length===0?'empty':'fresh',lastAttemptAt:Date.now()};
    }catch(e:any){
      const error=e?.name==='AbortError'?'Calendar request timed out':
        String(e?.message||'Calendar is unavailable');
      const last=latest.snapshot;
      return latest={snapshot:last,status:last?'cached':'unavailable',error,lastAttemptAt:Date.now()};
    }finally{if(timeout)clearTimeout(timeout);}
  })().finally(()=>{pending=null;});
  return pending;
}

// A snapshot carries events, but no authoritative coverage dates. Keep today
// reachable even when a refresh removes every event in the current window.
export function agendaNavigation(start:string,today:string,events:AgendaEvent[]){
  const after=addCalendarDays(start,7);
  return {
    disablePrevious:today>=start&&!events.some(e=>e.startDay<start),
    disableNext:today<after&&!events.some(e=>e.endDayExclusive>after),
  };
}
