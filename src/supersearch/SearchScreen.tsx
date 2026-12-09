/**
 * SuperSearch's screen: one search box for words, a file name or a day; When (a time to search in),
 * Best match / Newest first and Close matches; then results in this order: folders, files by name,
 * pages with the words inside them (or, for a day, the pages from that day), writing on PDFs, pages
 * that mention the day, keywords and headings. With nothing typed: recent searches and a month
 * calendar with a dot on each day that has writing.
 *
 * Shared with SuperHubOne (copied by its tools/sync-supersearch.sh): change it here.
 */
import {SearchMode,SearchModeSelector,rememberSearchMode} from './SearchMode';
import {approvedIcon,ApprovedIcon} from '../approvedIcons';
import {renderPagePreview,Preview} from '../prettyPagePreview';
import {SymbolIcon,SymbolDefinition} from './SymbolTeacher';
import {cachedSymbolHits} from '../symbols/historical-search';
import {scanKeywords,KeywordHit} from '../scanner';
import {refreshHeadings,cachedHeadings} from './headings';
import {SymbolPanel} from './SymbolPanel';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, Modal} from 'react-native';
import {PluginManager, PluginNoteAPI} from 'sn-plugin-lib';
import {PrettyScreenHeader,PrettyNavArrow} from '../PrettyScreen';
import {dashboardFont} from '../prettyDesign';
import {DottedRule,HeavyRule} from '../PrettyDivider';

import {addDays, DayKey, firstOfMonth, keyOf, longDay, MONTH_NAMES, shortDay, splitQuery} from './dates';
import {
  busyDays,
  countOf,
  currentFile,
  DEFAULT_SETTINGS,
  FileHit,
  Filter,
  Index,
  indexStats,
  inkCounts,
  isNote,
  KIND_FILTER,
  ListHit,
  loadIndex,
  loadSettings,
  NameHit,
  openHow,
  ordered,
  parentOf,
  Results,
  saveSettings,
  search,
  Seg,
  Settings,
  snippet,
  updateIndex,
  When,
} from './engine';

const INK = '#000000';
const GREY = '#555555';
const LINE = '#bbbbbb';
const SHOW = 20;
const PAGES_SHOWN = 5;

export interface SearchScreenProps {
  /** Leave the plugin. */
  onClose: () => void;
  initialQuery?: string;
  initialMode?: SearchMode;
  onModeChange?: (mode:SearchMode)=>void;
  onNativeSearch?: () => void;
  /** Back to the page that opened it (SuperHubOne's home screen). */
  onBack?: () => void;
  /** Open a notebook or document at a page (1-based; 0 = where it was left). */
  openFile: (path: string, page: number) => void;
  /** Open a file the plugin API can't (TXT) in the document viewer. */
  openDocument: (path: string) => void;
  openFolder: (path: string) => void;
  /** Headings already read by the host plugin, to search too. */
  headings?: () => Promise<ListHit[]>;
  /** Save the open notebook before reading it, so writing not saved yet is found. SuperHubOne
   *  leaves this off: a save brings the notebook's editor forward under it. */
  saveOpenNote?: boolean;
  version: string;
  /** "MIT licence · github…" line in the settings. */
  credit: string;
}

async function grant(): Promise<boolean> {
  const p = 'plugin.permission.FILE:READ';
  try {
    const existing=await PluginManager.hasPermission(p);
    if (existing===1||existing===2) return true;
    const r = await PluginManager.requestPermission(p, 'SmartyNote Search reads your notebooks, documents and file names to search them. It never changes them.');
    return r === 1 || r === 2;
  } catch {
    return true; // older firmware has no permission API
  }
}

const whenLabel = (w: When) => (w.kind === 'all' ? 'All time' : w.kind === 'week' ? 'Last week' : w.kind === 'month' ? 'Last month' : `${shortDay(w.from)} – ${shortDay(w.to)}`);
const pl = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
const minutes = (ms: number) => (ms < 90000 ? `about ${Math.max(1, Math.round(ms / 1000))} seconds` : `about ${Math.round(ms / 60000)} minutes`);

// ------------------------------------------------------------------ small parts
function Btn({label, onPress, filled, small}: {label: string; onPress: () => void; filled?: boolean; small?: boolean}) {
  return (
    <Pressable onPress={onPress} style={[st.btn, small && st.btnSmall, filled && {backgroundColor: INK}]}>
      <Text style={[st.btnText, small && {fontFamily: 'GoogleSansFlex', fontSize: 19}, filled && {color: '#ffffff'}]}>{label}</Text>
    </Pressable>
  );
}

function YesNo({value, onChange, yes = 'Yes', no = 'No'}: {value: boolean; onChange: (v: boolean) => void; yes?: string; no?: string}) {
  return (
    <View style={st.rowWrap}>
      <Btn label={yes} filled={value} onPress={() => onChange(true)} />
      <Btn label={no} filled={!value} onPress={() => onChange(false)} />
    </View>
  );
}

function Tick({on, label, onPress}: {on: boolean; label: string; onPress: () => void}) {
  return (
    <Pressable onPress={onPress} style={st.tick}>
      <View style={[st.box, on && {backgroundColor: INK}]}>{on ? <Text style={{color: '#ffffff', fontFamily: 'GoogleSansFlex', fontSize: 20, fontWeight: '700'}}>✓</Text> : null}</View>
      <Text style={st.tickText}>{label}</Text>
    </Pressable>
  );
}

function Chip({label, on, onPress}: {label: string; on?: boolean; onPress: () => void}) {
  return (
    <Pressable onPress={onPress} style={[st.chip, on && {backgroundColor: INK, borderColor: INK}]}>
      <Text style={[st.chipText, on && {color: '#ffffff', fontWeight: '600'}]}>{label}</Text>
    </Pressable>
  );
}

function Header({title, right}: {title: string; right: React.ReactNode}) {
  return (
    <View style={st.header}>
      <Text style={st.title} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

function Label({left, right}: {left: string; right?: string}) {
  return (
    <View style={st.lbl}>
      <Text style={st.lblText}>{left}</Text>
      {right ? <Text style={st.lblText}>{right}</Text> : null}
    </View>
  );
}

function Snip({segs}: {segs: Seg[]}) {
  if (!segs.length) return null;
  return (
    <Text style={st.snip} numberOfLines={2}>
      {segs.map((s, i) =>
        s.hit ? (
          <Text key={i} style={st.hit}>
            {s.t}
          </Text>
        ) : (
          s.t
        ),
      )}
    </Text>
  );
}

/** A month to tap a day in (or, choosing dates, a span). A dot marks each day that has writing. */
function MonthCalendar({month, setMonth, from, to, busy, onPick}: {month: Date; setMonth: (d: Date) => void; from?: DayKey | null; to?: DayKey | null; busy: Set<DayKey>; onPick: (k: DayKey) => void}) {
  const y = month.getFullYear(), m = month.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({length: days}, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const today = keyOf(new Date());
  const span = from ? ordered(from, to ?? from) : null;
  return (
    <View style={st.cal}>
      <View style={st.calHead}>
        <PrettyNavArrow label="Previous month" onPress={() => setMonth(new Date(y, m - 1, 1))}/>
        <Text style={st.calTitle}>
          {MONTH_NAMES[m]} {y}
        </Text>
        <PrettyNavArrow label="Next month" forward onPress={() => setMonth(new Date(y, m + 1, 1))}/>
      </View>
      <View style={st.calRow}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => (
          <Text key={i} style={st.calDow}>
            {l}
          </Text>
        ))}
      </View>
      {Array.from({length: cells.length / 7}, (_, w) => (
        <View key={w} style={st.calRow}>
          {cells.slice(w * 7, w * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={st.calCell} />;
            const k = keyOf(new Date(y, m, d));
            const on = !!span && k >= span.from && k <= span.to;
            return (
              <Pressable key={i} onPress={() => onPick(k)} style={[st.calCell, on && {backgroundColor: INK}, k === today && !on && {borderWidth: 2, borderColor: INK}]}>
                <Text style={[st.calNum, on && {color: '#ffffff'}]}>{d}</Text>
                <View style={[st.dot, {backgroundColor: busy.has(k) ? (on ? '#ffffff' : INK) : 'transparent'}]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const GLYPH: Record<string, string> = {folder: '▭', note: '▤', doc: '▦', picture: '▧', other: '◇'};

function NameRow({h, onPress, onScope}: {h: NameHit; onPress: () => void; onScope?: () => void}) {
  return (
    <View style={st.row}>
      <Pressable onPress={onPress} style={{flex: 1, flexDirection: 'row', alignItems: 'center'}}>
        {h.kind === 'picture' ? (
          <Image source={{uri: 'file://' + h.path}} style={st.thumb} resizeMode="cover" resizeMethod="resize" fadeDuration={0} />
        ) : (
          <Image source={h.kind==='folder'?require('../../assets/pretty/files.png'):h.kind==='note'?require('../../assets/pretty/notebook.png'):require('../../assets/pretty/page.png')} resizeMode="contain" style={{width:26,height:26,marginRight:10}}/>
        )}
        <View style={{flex: 1}}>
          <Text style={[st.rowName, h.rank === 0 && {fontWeight: '700'}]} numberOfLines={1}>
            {h.name}
          </Text>
          <Text style={st.rowPath} numberOfLines={1}>
            {h.folder}
            {h.why ? ` · ${h.why}` : ''}
          </Text>
        </View>
      </Pressable>
      {onScope ? <Btn small label="Search in here" onPress={onScope} /> : null}
    </View>
  );
}

function FileCard({h, res, onOpen}: {h: FileHit; res: Results; onOpen: (p: number) => void}) {
  const [all, setAll] = useState(false);
  const pages = all ? h.pages : h.pages.slice(0, PAGES_SHOWN);
  return (
    <View style={st.card}>
      <HeavyRule/>
      <Pressable onPress={() => onOpen(0)} style={{flexDirection:'row',alignItems:'center',paddingVertical:8}}>
        <Image source={require('../../assets/pretty/notebook.png')} resizeMode="contain" style={{width:26,height:26,marginRight:10}}/>
        <View style={{flex:1,minWidth:0}}><Text style={st.noteName}>{h.name}</Text>
        <Text style={st.folder}>{h.folder}{h.note ? ` · ${h.note}` : ''}</Text></View>
      </Pressable>
      {pages.map(pg => (
        <Pressable key={pg.p} onPress={() => onOpen(pg.p)} style={st.pageRow}>
          <DottedRule/>
          <View style={{flexDirection:'row',alignItems:'flex-start'}}>
            <Image source={require('../../assets/pretty/page.png')} resizeMode="contain" style={{width:20,height:20,marginRight:8}}/>
            <Text style={st.pageNo}>Page {pg.p}</Text>
            <View style={{flex:1,alignItems:'flex-end'}}>{pg.chips.map((c,i)=><Text key={i} style={[st.why,c.strong?st.whyStrong:null]}>{c.t}</Text>)}{pg.close&&<Text style={st.why}>Close match</Text>}</View>
          </View>
          <Snip segs={snippet(pg.body, res.match, res.dayWords)} />
        </Pressable>
      ))}
      {h.pages.length > PAGES_SHOWN && !all ? (
        <Pressable onPress={() => setAll(true)} style={st.pageRow}>
          <Text style={st.more}>{pl(h.pages.length - PAGES_SHOWN, 'more page')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A list that shows its first 20 and a "Show all" button. */
function More<T>({items, render}: {items: T[]; render: (t: T, i: number) => React.ReactNode}) {
  const [all, setAll] = useState(false);
  return (
    <View>
      {(all ? items : items.slice(0, SHOW)).map(render)}
      {items.length > SHOW && !all ? (
        <Pressable onPress={() => setAll(true)} style={{paddingVertical: 12}}>
          <Text style={st.more}>Show all {items.length.toLocaleString()}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Section<T>({title, right, items, render}: {title: string; right: string; items: T[]; render: (t: T, i: number) => React.ReactNode}) {
  if (!items.length) return null;
  return (
    <>
      <Label left={title} right={right} />
      <More items={items} render={render} />
    </>
  );
}

// ------------------------------------------------------------------ results
function ResultList({res, filter, open, onScope}: {res: Results; filter: Filter; open: (path: string, page: number) => void; onScope: (path: string) => void}) {
  const show = (f: Filter) => filter === 'all' || filter === f;
  const files = res.files.filter(f => show(KIND_FILTER[f.kind]));
  const oneDay = !!res.range && res.range.from === res.range.to;
  const openName = (h: NameHit) => (h.kind === 'folder' ? open(h.path, -1) : open(h.path, 0));
  const pagesOf = (l: FileHit[]) => l.reduce((a, h) => a + h.pages.length, 0);
  const card = (h: FileHit, i: number) => <FileCard key={h.path + i} h={h} res={res} onOpen={p => open(h.open, p)} />;
  const named = res.words ? '' : oneDay ? ' named for this day' : ' named for a day then';
  return (
    <View>
      {show('folders') && (
        <Section title={`Folders${named}`} right={String(res.folders.length)} items={res.folders} render={(h, i) => <NameRow key={i} h={h} onPress={() => openName(h)} onScope={() => onScope(h.path)} />} />
      )}
      <Section title={res.words ? 'Files by name' : `Files${named}`} right={String(files.length)} items={files} render={(h, i) => <NameRow key={i} h={h} onPress={() => openName(h)} />} />
      {show('pages') && <Section title={res.words ? 'Written inside your files' : oneDay ? 'Pages from that day' : 'Pages from that time'} right={pl(pagesOf(res.pages), 'page')} items={res.pages} render={card} />}
      {show('docs') && <Section title={res.words ? 'Your writing on PDFs and books' : oneDay ? 'PDFs and books written on that day' : 'PDFs and books written on then'} right={String(res.pdf.length)} items={res.pdf} render={card} />}
      {show('pages') && <Section title={oneDay ? `Mentions ${shortDay(res.range!.from)}` : 'Mentions a day in that time'} right={pl(pagesOf(res.mentions), 'page')} items={res.mentions} render={card} />}
      {show('pages') && (
        <Section
          title="Keywords and headings"
          right={String(res.keywords.length + res.headings.length)}
          items={[...res.keywords.map(k => ({...k, g: '#'})), ...res.headings.map(k => ({...k, g: '≣'}))]}
          render={(k, i) => (
            <Pressable key={i} onPress={() => open(k.path, k.p)} style={st.row}>
              <Text style={st.ic}>{k.g}</Text>
              <View style={{flex: 1}}>
                <Text style={st.rowName} numberOfLines={1}>
                  {k.t}
                </Text>
                <Text style={st.rowPath} numberOfLines={1}>
                  {k.name} · page {k.p}
                  {k.g === '≣' ? ' · heading' : ''}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

// ------------------------------------------------------------------ settings
function SettingsPage({settings, setSettings, onBack, onReread, index, version, credit}: {settings: Settings; setSettings: (s: Settings) => void; onBack: () => void; onReread: () => void; index: Index | null; version: string; credit: string}) {
  const s = index ? indexStats(index) : null;
  const ink = index?.ink;
  const counts = index ? inkCounts(index) : null;
  return (
    <View style={st.screen}>
      <Header title="Search settings" right={<Btn filled label="Done" onPress={onBack} />} />
      <ScrollView contentContainerStyle={{padding: 22, paddingBottom: 60}}>
        <Text style={st.h2}>What it searches</Text>
        <Text style={st.bullet}>• Names of every folder and file in Note, Document, MyStyle, EXPORT, INBOX and SCREENSHOT, and on an SD card, pictures included.</Text>
        <Text style={st.bullet}>• Inside notebooks: your handwriting (in real-time recognition notebooks), typed text boxes and keywords. Text boxes and keywords are found in every notebook, recognition or not.</Text>
        <Text style={st.bullet}>• On PDFs and books: your typed text boxes and keywords, and your handwriting, read by the Supernote’s own handwriting recognition (see below).</Text>
        <Text style={st.bullet}>• Stars: tick “⛤ Starred pages” to see only pages with a star (pentagram) you drew, on its own or with words or a day.</Text>
        <Text style={st.bullet}>• Days: type a day (“nov 21”, “21/11”, “2026-11-21”, “11月21日”, “yesterday”, “monday”) or tap one on the calendar. Words and a day together (“banana nov 21”) find pages from that day with those words.</Text>
        <Text style={st.p}>
          Results come in this order: folders, files by name, then pages with the words inside them. Words match from their start, so “bana” finds banana; capitals and accents don’t matter. Put words in quotes to find them side by side (“ice cream”). Tap “Search in here” on a folder to search only inside it.
        </Text>

        <Text style={st.h2}>How days are found</Text>
        <Text style={st.bullet}>• Named for the day: a file or folder whose name is a date, such as nov 21, nov_21, 2026-11-21 or the Supernote’s own 20261121_142036.</Text>
        <Text style={st.bullet}>• Dated on the page: a date written or typed in the first two lines of a page.</Text>
        <Text style={st.bullet}>• Written: when you first wrote on a page and when you last changed it. Real-time recognition notebooks record both.</Text>
        <Text style={st.bullet}>• Page added: when the page was added to the notebook, or when you started writing on a PDF page. Blank pages are never listed.</Text>
        <Text style={st.bullet}>• Mentions: a page that has the date written anywhere on it.</Text>

        <Text style={st.h2}>What it can’t know</Text>
        <Text style={st.bullet}>• Standard notebooks (not real-time recognition) keep no handwriting text and no record of when you wrote, only when each page was added.</Text>
        <Text style={st.bullet}>• Each page keeps only when it was first written and when it last changed, not a time for each line. A later change replaces the earlier one.</Text>
        <Text style={st.bullet}>• What is printed inside PDFs, books and pictures is not searched, only their names and your own writing on them.</Text>
        <Text style={st.bullet}>• Handwriting is found only as well as the recognition read it. Close matches helps with small misreadings; you can also correct a word in the notebook’s Recognition Results.</Text>

        <Text style={st.h2}>Options</Text>
        <Text style={st.label}>Read my handwriting on PDFs and books</Text>
        <Text style={st.small}>
          Each page you wrote on is read once by the handwriting recognition, and again only when you change it.
          {counts ? ` ${pl(counts.total, 'page')} with writing${counts.left ? `, ${counts.left.toLocaleString()} not read yet` : ', all read'}.` : ''}
          {ink && ink.pages ? ` Last time: ${pl(ink.pages, 'page')} in ${minutes(ink.ms)} (${(ink.ms / 1000 / ink.pages).toFixed(1)} s a page)${ink.failed ? `, ${ink.failed} couldn’t be read` : ''}.` : ''}
        </Text>
        <YesNo value={settings.pdfInk !== false} onChange={v => setSettings({...settings, pdfInk: v})} />

        <Text style={st.label}>Dates written with numbers</Text>
        <Text style={st.small}>How to read 11/12: 11 December (day first, as in the UK, Europe and much of the world) or 12 November (month first, as in the US).</Text>
        <YesNo value={!settings.monthFirst} onChange={v => setSettings({...settings, monthFirst: !v})} yes="Day first (21/11)" no="Month first (11/21)" />

        <Text style={st.label}>List pages that were only added in the time searched</Text>
        <Text style={st.small}>A page added but not written on in the time searched still shows, marked “Page added”. Turn this off to see only pages with writing from then.</Text>
        <YesNo value={settings.added} onChange={v => setSettings({...settings, added: v})} />

        <Text style={st.label}>Read everything again</Text>
        <Text style={st.small}>
          SuperSearch remembers what it has read and only reads what has changed.{s ? ` Read so far: ${pl(s.notebooks, 'notebook')} (${pl(s.pages, 'page')}), ${pl(s.pdfs, 'PDF or book')} with notes, ${pl(s.files, 'name')}.` : ''} Reading it all again is only needed if something looks wrong.
        </Text>
        <View style={st.rowWrap}>
          <Btn label="Read all again" onPress={onReread} />
          <Btn label="Clear recent searches" onPress={() => setSettings({...settings, recent: []})} />
        </View>

        <Text style={st.h2}>Privacy</Text>
        <Text style={st.p}>SuperSearch only reads your files; it never changes them. What it remembers stays on this Supernote, outside the folders that sync, and nothing is sent anywhere. It has no internet access.</Text>
        <Text style={[st.small, {marginTop: 20}]}>
          SuperSearch {version} · {credit}
        </Text>
      </ScrollView>
    </View>
  );
}

/** Choose a span of days: tap the first, then the last. */
function DatesPage({busy, onDone, onCancel}: {busy: Set<DayKey>; onDone: (from: DayKey, to: DayKey) => void; onCancel: () => void}) {
  const [a, setA] = useState<DayKey | null>(null);
  const [b, setB] = useState<DayKey | null>(null);
  const [month, setMonth] = useState(() => firstOfMonth());
  const span = a ? ordered(a, b ?? a) : null;
  return (
    <View style={st.screen}>
      <Header
        title="Choose dates"
        right={
          <>
            <Btn label="Cancel" onPress={onCancel} />
            <Btn filled label="Done" onPress={() => span && onDone(span.from, span.to)} />
          </>
        }
      />
      <ScrollView contentContainerStyle={{padding: 22}}>
        <Text style={st.lede}>{!a ? 'Tap the first day.' : !b ? `From ${shortDay(a)}. Now tap the last day.` : `From ${shortDay(span!.from)} to ${shortDay(span!.to)}.`}</Text>
        <MonthCalendar month={month} setMonth={setMonth} from={a} to={b} busy={busy} onPick={k => (!a || b ? (setA(k), setB(null)) : setB(k))} />
        <Text style={st.small}>Tap a day again to start over. For one day, tap it twice.</Text>
      </ScrollView>
    </View>
  );
}

/** Asked once, when reading the handwriting on PDFs would take more than a minute. */
function InkAsk({pages, per, onChoose}: {pages: number; per: number; onChoose: (yes: boolean) => void}) {
  return (
    <View style={st.screen}>
      <Header title="Handwriting on PDFs" right={null} />
      <ScrollView contentContainerStyle={{padding: 22}}>
        <Text style={st.lede}>You have handwriting on {pl(pages, 'page')} of PDFs and books.</Text>
        <Text style={st.p}>
          SuperSearch can read it with the Supernote’s handwriting recognition, so your notes on PDFs can be searched too. On this Supernote that takes {minutes(per * pages)} ({(per / 1000).toFixed(1)} seconds a page), once. After that only pages you change are read again.
        </Text>
        <Text style={st.p}>You can search everything else straight away while it reads, and it carries on where it stopped each time you open SuperSearch. You can change this in Settings at any time.</Text>
        <View style={st.rowWrap}>
          <Btn filled label="Read them" onPress={() => onChoose(true)} />
          <Btn label="Not now" onPress={() => onChoose(false)} />
        </View>
      </ScrollView>
    </View>
  );
}

// ------------------------------------------------------------------ the screen
interface Active {
  q: string;
  when: When;
  scope: string | null;
  starred: boolean;
}

type UnifiedResult={key:string;path:string;page:number;name:string;body:string;icon:ApprovedIcon;mtime:number;nameHit?:NameHit;pageHit?:FileHit['pages'][number]};
function unifiedResults(res:Results|null,filter:Filter,index:Index|null):UnifiedResult[]{
 if(!res)return [];
 const rows:UnifiedResult[]=[];
 const show=(f:Filter)=>filter==='all'||filter===f;
 for(const h of [...res.folders,...res.files])if(show(KIND_FILTER[h.kind]))rows.push({key:'name:'+h.path,path:h.path,page:h.kind==='folder'?-1:0,name:h.name,body:h.folder,icon:h.kind==='folder'?'B02':h.kind==='note'?'B15':h.kind==='picture'?'B72':'B70',mtime:h.mtime,nameHit:h});
 for(const [list,kind] of [[res.pages,'pages'],[res.pdf,'docs'],[res.mentions,'pages']] as const)if(show(kind))for(const h of list){for(const pg of h.pages)rows.push({key:'page:'+h.open+':'+pg.p,path:h.open,page:pg.p,name:h.name,body:pg.body,icon:kind==='docs'?'B70':'B26',mtime:index?.notes[h.open]?.mtime??0,pageHit:pg});if(!h.pages.length)rows.push({key:'doc:'+h.open,path:h.open,page:0,name:h.name,body:h.note??h.folder,icon:'B70',mtime:0});}
 if(show('pages'))for(const [list,icon] of [[res.keywords,'B09'],[res.headings,'B45']] as const)for(const h of list)rows.push({key:icon+':'+h.path+':'+h.p+':'+h.t,path:h.path,page:h.p,name:h.name,body:h.t,icon,mtime:index?.notes[h.path]?.mtime??0});
 return [...new Map(rows.map(row=>[row.key,row])).values()];
}
function SearchPreview({row,width,onOpen}:{row:UnifiedResult;width:number;onOpen:()=>void}){
 const [preview,setPreview]=useState<Preview|null>(null);
 const [message,setMessage]=useState('');
 useEffect(()=>{let live=true;setPreview(null);setMessage('');if(/\.note$/i.test(row.path)&&row.page>=0){setMessage('Loading…');void renderPagePreview({path:row.path,page:Math.max(1,row.page),mtime:row.mtime},()=>live).then(p=>{if(live){setPreview(p);setMessage(p?'':'Preview unavailable');}}).catch(()=>{if(live)setMessage('Preview unavailable');});}return()=>{live=false;};},[row.path,row.page,row.mtime]);
 return <Pressable accessibilityRole="button" accessibilityLabel={'Open '+row.name} onPress={onOpen} style={{width,padding:8,alignItems:'center'}}><View style={{width:'100%',aspectRatio:3/4,borderWidth:1,borderColor:'#aaa',justifyContent:'center',alignItems:'center'}}>{preview?<>{preview.template&&<Image source={{uri:preview.template}} resizeMode="contain" style={{position:'absolute',width:'100%',height:'100%'}}/>}<Image source={{uri:preview.ink}} resizeMode="contain" style={{position:'absolute',width:'100%',height:'100%'}} onError={()=>{setPreview(null);setMessage('Preview unavailable');}}/></>:<><Image source={approvedIcon(row.icon)} style={{width:36,height:36}} resizeMode="contain"/>{!!message&&<Text style={st.small}>{message}</Text>}</>}</View><Text style={st.rowName} numberOfLines={2}>{row.name}</Text>{row.page>0&&<Text style={st.rowPath}>Page {row.page}</Text>}</Pressable>;
}
export function SearchScreen(props: SearchScreenProps): React.JSX.Element {
  const [page, setPage] = useState<'search' | 'settings' | 'dates' | 'filters' | 'symbols'>('search');
  const [mode,setMode]=useState<SearchMode>(props.initialMode??'all');
  const modeRef=useRef(mode);
  const activeRef=useRef<Active|null>(null);
  const generation=useRef(0);
  const [granted,setGranted]=useState(false);
  const [resultPage,setResultPage]=useState(0);
  const [symbolDefs,setSymbolDefs]=useState<SymbolDefinition[]>([]),[symbolId,setSymbolId]=useState(''),[symbolMenu,setSymbolMenu]=useState(false),[symbolHits,setSymbolHits]=useState<KeywordHit[]>([]),[symbolSearched,setSymbolSearched]=useState(false),[symbolBusy,setSymbolBusy]=useState(false);
  const symbolGeneration=useRef(0);
  const symbolRuntime=require('../symbols/runtime');
  const [viewMode,setViewMode]=useState<'list'|'grid'>('list');
  const [jump,setJump]=useState(false),[jumpText,setJumpText]=useState('');
  const {width}=useWindowDimensions();
  const [index, setIndexState] = useState<Index | null>(null);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<{what: string; done: number; total: number} | null>(null);
  const [query, setQuery] = useState(props.initialQuery?.trim() ?? '');
  const [active, setActive] = useState<Active | null>(()=>props.initialQuery?.trim()?{q:props.initialQuery.trim(),when:{kind:'all'},scope:null,starred:false}:null);
  activeRef.current=active;
  const [when, setWhen] = useState<When>({kind: 'all'});
  const [scope, setScope] = useState<string | null>(null);
  const [starred, setStarred] = useState(false);
  const [menu, setMenu] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [month, setMonth] = useState(() => firstOfMonth());
  const [error, setError] = useState('');
  const [allowed, setAllowed] = useState(true);
  const [heads, setHeads] = useState<ListHit[]>([]);
  const [inkAsk, setInkAsk] = useState<{pages: number; per: number} | null>(null);
  const inkAnswer = useRef<((yes: boolean) => void) | null>(null);
  const indexRef = useRef<Index | null>(null);
  const settingsRef = useRef(settings);
  const running = useRef(false);
  const again = useRef<boolean | null>(null);
  const firstRun = useRef(true);
  const alive = useRef(true);

  const setIndex = (i: Index) => {
    if(!alive.current)return;
    indexRef.current = i;
    setIndexState(i);
  };
  const setSettings = (s: Settings) => {
    if(!alive.current)return;
    const startInk = s.pdfInk === true && settingsRef.current.pdfInk !== true;
    settingsRef.current = s;
    setSettingsState(s);
    saveSettings(s).catch(() => {});
    if (startInk) refresh();
  };

  /** Bring the index up to date. One at a time: a request while one runs is done after it. */
  const refresh = async (fresh = false): Promise<void> => {
    const currentMode=modeRef.current,gen=generation.current;
    if(currentMode==='symbols')return;
    if (!alive.current) return;
    if (running.current) {
      again.current = (again.current ?? false) || fresh;
      return;
    }
    running.current = true;
    try {
      const base = indexRef.current ?? (await loadIndex());
      if (!indexRef.current) setIndex(base);
      const open = await currentFile();
      if (currentMode!=='files' && firstRun.current && props.saveOpenNote && open && isNote(open)) await Promise.resolve(PluginNoteAPI.saveCurrentNote()).catch(() => {});
      if(currentMode!=='files')firstRun.current = false;
      const next = await updateIndex(base, currentMode==='all'||currentMode==='handwriting'?settingsRef.current:{...settingsRef.current,pdfInk:false}, {
        namesOnly:currentMode==='files',
        metadataOnly:currentMode==='keywords'||currentMode==='headings'||(currentMode==='stars'&&!activeRef.current?.q.trim()),
        fresh,
        isCancelled:()=>!alive.current||gen!==generation.current,
        openFile: open,
        onProgress: (what, done, total) => {if(alive.current&&gen===generation.current)setProgress(total ? {what, done, total} : null);},
        onReady: i=>{if(gen===generation.current)setIndex(i);},
        decideInk: (pages, per) =>
          new Promise<boolean>(resolve => {
            if(!alive.current){resolve(false);return;}
            inkAnswer.current = resolve;
            setInkAsk({pages, per});
          }),
      });
      if(gen===generation.current){setIndex(next);
       if(currentMode==='headings'){const result=await refreshHeadings(next,()=>!alive.current||gen!==generation.current,(done,total)=>{if(alive.current&&gen===generation.current)setProgress({what:'Reading native headings',done,total});},fresh);if(alive.current&&gen===generation.current){setHeads(result.rows);if(result.failed)setError(result.failed+' headings could not be read; other results are available.');}}
       else if(currentMode==='all'){const cached=await cachedHeadings(next);if(alive.current&&gen===generation.current)setHeads(cached);}
      }
      // a short first read of PDF handwriting needs no question: it is simply on from now
      if (gen===generation.current&&(currentMode==='all'||currentMode==='handwriting')&&alive.current && settingsRef.current.pdfInk === null && inkCounts(next).total) setSettings({...settingsRef.current, pdfInk: true});
    } catch (e: any) {
      if(alive.current&&gen===generation.current)setError(e?.message==='Search engine unavailable in this build.'?e.message:'Could not index files. Try Refresh in Settings.');
    } finally {
      if(alive.current)setProgress(null);
      running.current = false;
    }
    if (alive.current && again.current !== null) {
      const f = again.current;
      again.current = null;
      await refresh(f);
    }
  };

  useEffect(() => {
    alive.current=true;
    (async () => {
      const s = await loadSettings();
      if(!alive.current)return;
      const initial=props.initialQuery?.trim();
      if(initial){s.recent=[initial,...s.recent.filter(x=>x.toLowerCase()!==initial.toLowerCase())].slice(0,8);saveSettings(s).catch(()=>{});}
      settingsRef.current = s;
      setSettingsState(s);
      props.headings?.().then(setHeads).catch(() => {});
      if (!(await grant())) {
        setAllowed(false);
        return;
      }
      if(alive.current){const cached=await loadIndex();setIndex(cached);setGranted(true);}
    })();
    return ()=>{alive.current=false;inkAnswer.current?.(false);inkAnswer.current=null;};
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{if(granted&&active&&mode!=='symbols')void refresh();},[granted,active,mode]);
  useEffect(()=>{let live=true;if(mode==='symbols'&&page==='search'){void symbolRuntime.list().then((defs:SymbolDefinition[])=>{if(live)setSymbolDefs(defs.filter(d=>d.searchable!==false));}).catch(()=>{if(live)setError('Private symbol library unavailable.');});}return()=>{live=false;};},[mode,page]);
  const chooseSymbol=(id:string)=>{symbolGeneration.current++;setSymbolId(id);setSymbolMenu(false);setSymbolHits([]);setSymbolSearched(false);setSymbolBusy(false);setResultPage(0);};
  async function runSymbolSearch(){const def=symbolDefs.find(d=>d.id===symbolId);if(!def||symbolBusy)return;const gen=++symbolGeneration.current;setSymbolBusy(true);setSymbolSearched(true);setError('');setSymbolHits([]);setResultPage(0);try{const cached=await cachedSymbolHits();let hits=cached;if(def.registerKeyword!==false){const native=await scanKeywords(['/storage/emulated/0/Note','/storage/emulated/0/Document'],false);hits=[...hits,...native.hits];}if(alive.current&&gen===symbolGeneration.current){const unique=new Map<string,KeywordHit>();for(const hit of hits)if(hit.keyword===def.keyword)unique.set(JSON.stringify([hit.file,hit.page]),hit);setSymbolHits([...unique.values()].sort((a,b)=>b.mtime-a.mtime||a.file.localeCompare(b.file)||a.page-b.page));}}catch{if(alive.current&&gen===symbolGeneration.current)setError('Symbol search could not be completed.');}finally{if(alive.current&&gen===symbolGeneration.current)setSymbolBusy(false);}}
  const changeMode=(m:SearchMode)=>{symbolGeneration.current++;setSymbolBusy(false);setSymbolSearched(false);setSymbolHits([]);generation.current++;modeRef.current=m;setMode(m);rememberSearchMode(m);props.onModeChange?.(m);setActive(null);setQuery('');setError('');setResultPage(0);setHeads([]);if(m==='dates')setPage('dates');};
  // The results follow the index (it grows while reading) and the options, without losing the chosen chip.
  const res = useMemo(
    () => (index && active && mode!=='symbols' ? search(index, active.q, {mode,when: active.when, settings, headings: heads, scope: active.scope, starred: active.starred}) : null),
    [index, active, mode, settings.fuzzy, settings.added, settings.sort, settings.monthFirst, heads], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const busy = useMemo(() => (page==='dates'&&index ? busyDays(index) : new Set<DayKey>()), [page,index, settings.monthFirst]); // eslint-disable-line react-hooks/exhaustive-deps
  const stats = useMemo(() => (index ? {...indexStats(index), ink: inkCounts(index)} : null), [index]);

  const go = (q: string, w: When = when, sc: string | null = scope, star: boolean = starred) => {
    setQuery(q);
    setMenu(false);
    setResultPage(0);
    const t = q.trim();
    if (t) setSettings({...settingsRef.current, recent: [t, ...settingsRef.current.recent.filter(x => x.toLowerCase() !== t.toLowerCase())].slice(0, 8)});
    if (!t && w.kind === 'all' && !sc && !star && mode!=='stars') {
      setActive(null);
      setError('');
      return;
    }
    setActive({q, when: w, scope: sc, starred: star});
    setError('');
  };
  useEffect(() => {
    if (res && active && active.q.trim() && !res.words && !res.range) setError(`“${active.q}” can’t be searched. Type a word, a file name or a day.`);
  }, [res, active]);

  const pickWhen = (w: When) => {
    setWhen(w);
    go(query, w);
  };
  const stepDay = (n: number) => {
    if (!res?.day) return;
    const {rest} = splitQuery(res.query);
    go(`${rest ? rest + ' ' : ''}${shortDay(addDays(res.day, n), 'always')}`);
  };
  const searchIn = (path: string | null) => {
    setScope(path);
    go(query, when, path);
  };
  const open = (path: string, page: number) => {
    if (page < 0) return props.openFolder(path);
    const how = openHow(path);
    if (how === 'api') props.openFile(path, page);
    else if (how === 'viewer') props.openDocument(path);
    else props.openFolder(parentOf(path));
  };

  const selectedSymbol=symbolDefs.find(d=>d.id===symbolId);
  const rows=useMemo(()=>mode==='symbols'?symbolHits.filter(h=>!scope||h.file===scope||h.file.startsWith(scope+'/')).map(h=>({key:'symbol:'+h.file+':'+h.page,path:h.file,page:h.page,name:h.file.split('/').pop()??h.file,body:selectedSymbol?.name??selectedSymbol?.keyword??'',icon:'A01' as ApprovedIcon,mtime:h.mtime} as UnifiedResult)):unifiedResults(res,filter,index),[res,filter,index,mode,symbolHits,scope,selectedSymbol]);
  const showingResults=mode==='symbols'?symbolSearched:!!res;
  const perPage=viewMode==='grid'?6:8,totalPages=Math.max(1,Math.ceil(rows.length/perPage)),shown=Math.min(resultPage,totalPages-1);
  const visible=rows.slice(shown*perPage,(shown+1)*perPage);
  if (inkAsk)
    return (
      <InkAsk
        pages={inkAsk.pages}
        per={inkAsk.per}
        onChoose={yes => {
          setInkAsk(null);
          setSettings({...settingsRef.current, pdfInk: yes});
          inkAnswer.current?.(yes);
          inkAnswer.current = null;
        }}
      />
    );
  if (page === 'settings')
    return (
      <SettingsPage
        settings={settings}
        setSettings={setSettings}
        onBack={() => setPage('search')}
        index={index}
        version={props.version}
        credit={props.credit}
        onReread={() => {
          setPage('search');
          refresh(true);
        }}
      />
    );
  if (page === 'dates')
    return (
      <DatesPage
        busy={busy}
        onCancel={() => setPage('search')}
        onDone={(from, to) => {
          setPage('search');
          pickWhen({kind: 'custom', from, to});
        }}
      />
    );

  const counts = res ? countOf(res) : null;
  const action=(id:ApprovedIcon,label:string,onPress:()=>void,filled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{minWidth:48,minHeight:48,justifyContent:'center',alignItems:'center',backgroundColor:filled?'#111':'#fff'}}><Image source={approvedIcon(id)} resizeMode="contain" style={{width:25,height:25,tintColor:filled?'#fff':undefined}}/></Pressable>;
  if(page==='symbols')return <View style={st.screen}><PrettyScreenHeader title="Symbol management" left={{label:'Close',icon:'B57',onPress:()=>setPage('search')}}/><ScrollView contentContainerStyle={{padding:22}}><SymbolPanel management openFile={props.openFile}/></ScrollView></View>;
  const inkLeft = settings.pdfInk !== false && stats && stats.ink.left > 0 ? stats.ink : null;
  const chips: [Filter, string][] = [
    ['folders', 'Folders'],
    ['notes', 'Notes'],
    ['docs', 'PDFs and books'],
    ['pictures', 'Pictures and other'],
    ['pages', 'Pages'],
  ];
  if(page==='filters')return <View style={st.screen}><PrettyScreenHeader title="Filter / Sort" left={{label:'Close',icon:'B57',onPress:()=>setPage('search')}} right={{label:'Done',onPress:()=>setPage('search')}}/><ScrollView contentContainerStyle={{padding:22}}><Label left="When"/>{([{kind:'all'},{kind:'week'},{kind:'month'}] as When[]).map(w=><Pressable key={w.kind} onPress={()=>pickWhen(w)} style={st.row}><Image source={approvedIcon(when.kind===w.kind?'B59':'B58')} style={{width:25,height:25,marginRight:14}}/><Text style={st.rowName}>{whenLabel(w)}</Text></Pressable>)}<Btn label="Choose dates…" onPress={()=>setPage('dates')}/><Label left="Sort"/>{(['best','newest'] as const).map(sort=><Pressable key={sort} onPress={()=>setSettings({...settings,sort})} style={st.row}><Image source={approvedIcon(settings.sort===sort?'B59':'B58')} style={{width:25,height:25,marginRight:14}}/><Text style={st.rowName}>{sort==='best'?'Best match':'Newest first'}</Text></Pressable>)}<Tick on={settings.fuzzy} label="Close matches" onPress={()=>setSettings({...settings,fuzzy:!settings.fuzzy})}/><Tick on={starred} label="Starred pages" onPress={()=>{setStarred(!starred);go(query,when,scope,!starred);}}/><Label left="Content"/>{([['all','Everything'],...chips] as [Filter,string][]).map(([f,l])=><Pressable key={f} style={st.row} onPress={()=>{setFilter(f);setResultPage(0);}}><Image source={approvedIcon(filter===f?'B59':'B58')} style={{width:25,height:25,marginRight:14}}/><Text style={st.rowName}>{l}</Text></Pressable>)}{scope&&<Btn label="Clear folder scope" onPress={()=>searchIn(null)}/>}</ScrollView></View>;
  return <View style={st.screen}>
    <PrettyScreenHeader title="Search" left={{label:'Close',icon:'B57',onPress:props.onBack??props.onClose}} right={{label:'Settings',icon:'B17',onPress:()=>setPage(mode==='symbols'?'symbols':'settings')}}/>
    <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:INK,minHeight:52}}>
      <SearchModeSelector mode={mode} onChange={changeMode}/>
      {mode==='symbols'?<Pressable accessibilityLabel="Choose symbol" onPress={()=>setSymbolMenu(true)} style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,paddingLeft:8}}>{selectedSymbol&&<SymbolIcon symbol={selectedSymbol}/>}<Text style={[st.rowName,{flex:1}]}>{selectedSymbol?.name??'Select symbol'}</Text><Image source={approvedIcon('B27')} style={{width:20,height:20}}/></Pressable>:<TextInput value={query} onChangeText={setQuery} onSubmitEditing={()=>go(query)} placeholder={mode==='dates'?'Choose a date':'Search'} placeholderTextColor="#777" returnKeyType="search" autoCorrect={false} autoCapitalize="none" style={{flex:1,minWidth:0,fontFamily:dashboardFont(500),fontSize:21,color:INK,paddingHorizontal:12}}/>}
      {!!query&&action('B56','Clear search',()=>go(''))}
      {action('B16','Search',()=>mode==='symbols'?void runSymbolSearch():mode==='dates'&&!query?setPage('dates'):go(query),true)}
      {symbolMenu&&<Modal transparent visible animationType="none" onRequestClose={()=>setSymbolMenu(false)}><View style={{flex:1}}><Pressable style={{position:'absolute',top:0,bottom:0,left:0,right:0}} onPress={()=>setSymbolMenu(false)}/><View style={{position:'absolute',top:108,left:210,right:48,maxHeight:'70%',backgroundColor:'#fff',borderWidth:1}}><ScrollView>{symbolDefs.map(d=><View key={d.id}><Pressable onPress={()=>chooseSymbol(d.id)} delayLongPress={200} onLongPress={()=>{setSymbolMenu(false);setPage('symbols');}} style={{flexDirection:'row',alignItems:'center',padding:8,gap:8}}><SymbolIcon symbol={d}/><Text style={[st.rowName,{flex:1}]}>{d.name??d.keyword}</Text>{d.id===symbolId&&<Image source={approvedIcon('B63')} style={{width:24,height:24}}/>}</Pressable><DottedRule/></View>)}{!symbolDefs.length&&<Text style={{padding:12,color:INK}}>No searchable symbols.</Text>}</ScrollView></View></View></Modal>}
    </View>
    <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:LINE,paddingLeft:14,minHeight:48}}>
      <Text style={[st.rowPath,{flex:1}]}>{showingResults?pl(rows.length,'result'):[whenLabel(when),settings.sort==='best'?'Best match':'Newest first',scope?'Folder selected':''].filter(Boolean).join(' · ')}</Text>
      {<>{mode==='symbols'?action('B17','Manage symbols',()=>setPage('symbols')):action('B35','Filter / Sort',()=>setPage('filters'))}{action('B36','List view',()=>{setViewMode('list');setResultPage(0);},viewMode==='list')}{action('B38','Page previews',()=>{setViewMode('grid');setResultPage(0);},viewMode==='grid')}</>}
    </View>
    <ScrollView contentContainerStyle={{padding:18,paddingBottom:30}} keyboardShouldPersistTaps="handled">
      {<>
      {!!error&&<Text style={st.p}>{error}</Text>}
      {!allowed&&<Text style={st.p}>File read permission required.</Text>}
      {progress&&<Text style={st.small}>{progress.what}… {progress.done} / {progress.total}</Text>}
      {symbolBusy&&<Text style={st.small}>Reading symbol index…</Text>}
      {showingResults?<>{res?.range&&<Text style={st.h2}>{shortDay(res.range.from)} – {shortDay(res.range.to)}</Text>}{!rows.length&&!progress&&!symbolBusy&&<Text style={st.p}>No matching results.</Text>}{viewMode==='grid'?<View style={{flexDirection:'row',flexWrap:'wrap'}}>{visible.map(row=><SearchPreview key={row.key} row={row} width={Math.floor((width-36)/3)} onOpen={()=>open(row.path,row.page)}/>)}</View>:visible.map(row=><View key={row.key}><Pressable onPress={()=>open(row.path,row.page)} style={{minHeight:68,paddingVertical:9,flexDirection:'row',alignItems:'center'}}>{mode==='symbols'&&selectedSymbol?<SymbolIcon symbol={selectedSymbol}/>:<Image source={approvedIcon(row.icon)} style={{width:26,height:26,marginRight:12}} resizeMode="contain"/>}<View style={{flex:1,minWidth:0}}><Text style={st.noteName} numberOfLines={1}>{row.name}</Text>{row.pageHit&&res?<Snip segs={snippet(row.body,res.match,res.dayWords)}/>:<Text style={st.rowPath} numberOfLines={2}>{row.body}</Text>}</View>{row.page>0&&<Text style={st.pageNo}>Page {row.page}</Text>}</Pressable>{row.page===-1&&<Pressable onPress={()=>searchIn(row.path)}><Text style={st.small}>Search in folder</Text></Pressable>}<DottedRule/></View>)}</>:mode!=='symbols'&&settings.recent.length>0&&<><Label left="Recent searches"/>{settings.recent.map(q=><Pressable key={q} onPress={()=>go(q)} style={st.row}><Image source={approvedIcon('B07')} style={{width:22,height:22,marginRight:12}}/><Text style={st.rowName}>{q}</Text></Pressable>)}</>}
      </>}
    </ScrollView>
    {showingResults&&rows.length>0&&<View style={{borderTopWidth:1,borderColor:INK,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:14,paddingVertical:8}}><PrettyNavArrow label="First page" edge disabled={shown===0} onPress={()=>setResultPage(0)}/><PrettyNavArrow label="Previous page" disabled={shown===0} onPress={()=>setResultPage(shown-1)}/>{jump?<><TextInput value={jumpText} onChangeText={setJumpText} keyboardType="number-pad" style={{borderWidth:1,minWidth:60,color:INK}}/><Pressable onPress={()=>{const n=Number(jumpText);if(Number.isInteger(n)&&n>=1&&n<=totalPages)setResultPage(n-1);setJump(false);}}><Text style={st.rowName}>Go</Text></Pressable></>:<Pressable accessibilityLabel="Go to results page" onPress={()=>{setJumpText(String(shown+1));setJump(true);}}><Text style={[st.rowName,{textDecorationLine:'underline'}]}>{shown+1} / {totalPages}</Text></Pressable>}<PrettyNavArrow label="Next page" forward disabled={shown+1>=totalPages} onPress={()=>setResultPage(shown+1)}/><PrettyNavArrow label="Last page" edge forward disabled={shown+1>=totalPages} onPress={()=>setResultPage(totalPages-1)}/></View>}
  </View>;
}

const st = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#ffffff'},
  header: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1.5, borderColor: '#c8c8c8', minHeight: 86},
  title: {flex: 1, fontFamily: 'GoogleSansFlex', fontSize: 30, fontWeight: '700', color: INK},
  lede: {fontFamily: 'GoogleSansFlex', fontSize: 24, fontWeight: '600', color: INK, marginBottom: 10},
  h2: {fontFamily: 'GoogleSansFlex', fontSize: 26, fontWeight: '700', color: INK, marginTop: 22, marginBottom: 8},
  dayTitle: {flex: 1, textAlign: 'center', fontFamily: 'GoogleSansFlex', fontSize: 26, fontWeight: '700', color: INK, marginRight: 10},
  p: {fontFamily: 'GoogleSansFlex', fontSize: 19, color: GREY, lineHeight: 28, marginBottom: 10, marginTop: 4},
  bullet: {fontFamily: 'GoogleSansFlex', fontSize: 19, color: INK, lineHeight: 28, marginBottom: 8, paddingLeft: 6},
  label: {fontFamily: 'GoogleSansFlex', fontSize: 21, fontWeight: '600', color: INK, marginTop: 14, marginBottom: 4},
  small: {fontFamily: 'GoogleSansFlex', fontSize: 17, color: GREY, lineHeight: 25, marginBottom: 8},
  more: {fontFamily: 'GoogleSansFlex', fontSize: 19, color: INK, fontWeight: '600', textDecorationLine: 'underline'},
  rowWrap: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 8},
  btn: {minHeight: 44, minWidth: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: INK, borderRadius: 4, backgroundColor: '#ffffff', marginRight: 10, marginBottom: 10},
  btnSmall: {minHeight: 48, minWidth: 48, paddingHorizontal: 14, marginBottom: 0},
  btnText: {fontFamily: 'GoogleSansFlex', fontSize: 21, fontWeight: '600', color: INK},
  input: {flex: 1, minHeight: 48, fontFamily: dashboardFont(500), fontSize: 21, borderWidth: 2, borderColor: INK, borderRadius: 4, paddingHorizontal: 16, color: INK, marginRight: 10, marginBottom: 10},
  chip: {borderWidth: 1.5, borderColor: '#888888', borderRadius: 4, paddingHorizontal: 16, paddingVertical: 8, marginRight: 10, marginBottom: 10, backgroundColor: '#ffffff'},
  chipText: {fontFamily: 'GoogleSansFlex', fontSize: 18, color: INK},
  dd: {minHeight: 44, borderWidth: 2, borderColor: INK, borderRadius: 4, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginRight: 14, marginBottom: 10},
  ddLabel: {fontFamily: 'GoogleSansFlex', fontSize: 19, color: GREY, marginRight: 12},
  ddValue: {fontFamily: 'GoogleSansFlex', fontSize: 20, fontWeight: '700', color: INK},
  tick: {flexDirection: 'row', alignItems: 'center', minHeight: 54, marginBottom: 10, marginRight: 22},
  box: {width: 32, height: 32, borderWidth: 2, borderColor: INK, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginRight: 10},
  tickText: {fontFamily: 'GoogleSansFlex', fontSize: 20, color: INK},
  menu: {borderWidth: 2, borderColor: INK, borderRadius: 4, marginBottom: 12, maxWidth: 460},
  menuRow: {paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderColor: '#cccccc'},
  menuText: {fontFamily: 'GoogleSansFlex', fontSize: 21, color: INK},
  lbl: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, marginBottom: 6},
  lblText: {fontFamily: 'GoogleSansFlex', fontSize: 16, letterSpacing: 0, color: GREY, fontWeight: '600'},
  cal: {borderWidth: 2, borderColor: INK, borderRadius: 4, padding: 14, marginTop: 6, marginBottom: 10},
  calHead: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8},
  calTitle: {fontFamily: 'GoogleSansFlex', fontSize: 24, fontWeight: '700', color: INK},
  calRow: {flexDirection: 'row'},
  calDow: {flex: 1, textAlign: 'center', fontFamily: 'GoogleSansFlex', fontSize: 16, fontWeight: '600', color: GREY, marginBottom: 4},
  calCell: {flex: 1, height: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 10, margin: 2},
  calNum: {fontFamily: 'GoogleSansFlex', fontSize: 21, color: INK},
  dot: {width: 7, height: 7, borderRadius: 4, marginTop: 3},
  row: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#dddddd'},
  ic: {width: 44, textAlign: 'center', fontFamily: 'GoogleSansFlex', fontSize: 24, color: INK, marginRight: 10},
  thumb: {width: 44, height: 58, borderWidth: 1, borderColor: LINE, marginRight: 10},
  rowName: {fontFamily: dashboardFont(500), fontSize: 21, fontWeight: 'normal', color: INK},
  rowPath: {fontFamily: 'GoogleSansFlex', fontSize: 16, color: GREY, marginTop: 2},
  card: {marginBottom: 12},
  noteName: {fontFamily: dashboardFont(600), fontSize: 22, fontWeight: 'normal', color: INK},
  folder: {fontFamily: 'GoogleSansFlex', fontSize: 16, color: GREY, marginBottom: 6},
  pageRow: {position:'relative',paddingVertical:8,paddingLeft:36},
  pageNo: {fontFamily: 'GoogleSansFlex', fontSize: 20, fontWeight: '700', color: INK, marginRight: 12},
  why: {fontFamily:dashboardFont(500),fontSize:16,color:INK,textAlign:'right'},
  whyStrong: {borderColor: INK, fontWeight: '700'},
  snip: {fontFamily: 'GoogleSansFlex', fontSize: 18, color: GREY, lineHeight: 26, marginTop: 6},
  hit: {color: INK, fontWeight: '700', textDecorationLine: 'underline'},
});
