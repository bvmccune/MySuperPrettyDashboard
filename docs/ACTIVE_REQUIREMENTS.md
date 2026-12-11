# SmartyNote — active requirements and status

Baseline audit: 2026-12-10 (America/New_York), application source [`9c993fc36201a774aa023af289d229721a61b6fa`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/9c993fc36201a774aa023af289d229721a61b6fa), branch `development/symbol-task-integration`. Typography/settings follow-up source: [`8a9f9b6b1c4c90cb9cc41ae1194006655fe279ef`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/8a9f9b6b1c4c90cb9cc41ae1194006655fe279ef). Source and automated verification changes are separate from physical acceptance.

## Authority and scope

This is the reconciled current requirements register. Later explicit maintainer instructions replace the corresponding row here. The older design documents and device reports retain useful specifications and history, but conflicting older paragraphs are not additional active requirements. Update this register when a request changes; do not merely append another contradictory rule elsewhere. Exploratory questions authorize research, not an unrequested feature or replacement tracking system.

Reviewed sources: the available development conversation record and latest corrections; every design/review/checklist document under `docs/`; current implementation and relevant tests; recent source history; live GitHub Actions and release records. Repository issue and pull-request searches returned no additional items. Private reference images remain outside the public repository.

### Latest corrections — typography, Settings and screen inventory

- Google Sans Flex applies to **dashboard text only**. All Supernote-modeled secondary screens and windows must use Supernote's default fonts and the corresponding native text sizes. This replaces previous Google Sans Flex instructions for S01/S02 and other secondary UI; approved geometry and interactions remain in force.
- Remove the plugin text-size setting and stop applying older saved size multipliers. Preserve all unrelated saved shortcuts and preferences.
- The [reachable screen and window inventory](SCREEN_INVENTORY.md) records current entry paths, including the distinction between whole-library Symbol management and an individual symbol's settings. Full-screen states, floating windows, inline controls and external native applications are identified separately.
- Exact native font families and role-specific sizes have not been established from available native resources. The existing explicit Google Sans Flex styles on secondary screens are **not compliant yet**. Platform fallbacks or estimated sizes must not be described as a verified Supernote match.

### Status meanings

- **Verified**: the stated artifact, source fact or process change was checked. This is not a new physical device approval.
- **In code**: implementation exists in the audited source. Release and physical verification are separate; this label does not imply either has passed.
- **Partial**: some implementation exists, with a specific unfinished portion.
- **Blocked**: a confirmed build or integration defect prevents completion.
- **Device open**: implementation and some synthetic checks exist, but a reported physical failure or native behavior still requires verification.
- **Open**: requested work or acceptance evidence is not complete.

### Release evidence and global limitation

- [Build 271](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48705850383) and [validation 140](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48705850199) failed TypeScript at the audited application commit. The package/build steps were skipped. **There is no usable 01.15.271 package.**
- The failed build reported an unsupported `pointerEvents` prop on `TouchableOpacity` in `PrettyHome.tsx`, and metadata result typing errors in `PrettyRecentPages.tsx` because `useNativeResultMetadata` discarded the concrete row subtype. The follow-up removes the unsupported prop while disabling the hidden selected tile, and preserves the generic row subtype through the metadata hook. Local whole-project TypeScript now passes.
- [01.15.270](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.270) was the most recent published package at the baseline audit. Its [build](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48704518945) and [validation](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48704519225) passed. It predates the fixed-size single-row Quick Access and native-metadata additions in the audited commit.
- The existing local Node symbol integration suite passed 39/39 tests at the audited source. This does not establish native pen input, actual task delivery, persistent conversion, visual fidelity or a passing whole-project build.
- The baseline audit was documentation-only. This follow-up removes the text-size control and legacy override, stops Settings from rewriting unrelated shortcut preferences, and repairs the two confirmed compiler defects. Local TypeScript and all 62 tests across preferences, metadata sorting, Quick Access editing and Home/Settings navigation pass. Approved asset generation verified all 90 SVG hashes.
- [Independent validation 141](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48709449493) passes at the follow-up source: TypeScript, 199 tests in 26 Jest suites, 39 Node symbol integration tests, native Calendar/session checks and 83 Worker tests. The 62 local tests are included in the broader Jest coverage, not additional distinct CI tests.
- [Native build 272](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48709449486) passes on the same-source rerun, including native compilation, package/icon/license checks and publication. Its first attempt was blocked before compilation by Maven Central HTTP429 downloading Gson 2.9.1 despite the existing limited backoff retries. No application, dependency-version or repository-source changes were needed for recovery.
- Published development package: [01.15.272](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.272), asset `SmartyNote-01.15.272.snplg`, 9,590,680 bytes, source commit `8a9f9b6b1c4c90cb9cc41ae1194006655fe279ef`. The text-size removal and two compiler repairs are packaged. Native secondary typography, other runtime gaps and physical acceptance remain open; passing CI does not mean the entire active requirement set is complete.

## G — design and development process

Sources: [Design standards](DESIGN_STANDARDS.md), [native UI review](NATIVE_UI_REVIEW.md), [release checklist](search-symbol-release-checklist.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| G01 | Keep one current request/status register; apply latest directions and remove superseded alternatives from the active list. | **Verified:** this register consolidates the active set and is linked from the design entry points. Maintain it with every change. |
| G02 | Native Supernote controls, windows, screens and interactions govern secondary UI; preserve TRMNL-derived Home presentation. Use readable text and controls, with scrolling on secondary screens where appropriate. | **Partial:** shared components and native-style task windows exist; several secondary screens retain mixed layouts. |
| G03 | Independently inspect each screen/dialog/state against official native references and existing private observations. Present one consolidated visual review package, preserving S01/S02 and explicit later instructions. | **Open:** individual reference work exists; the complete coherent visual package and remaining state review are unfinished. No sequence of individual approval gates. |
| G04 | Use Google Sans Flex for **dashboard text only**, retaining dashboard scale tokens: clock weight 500, brand 16, headings 21/650, body 18/500 and action 13. All Supernote-modeled screens and windows use **Supernote's default fonts and native role-specific sizes**. Preserve approved geometry, monochrome selection, dotted dividers and navigation semantics. | **Partial / native typography open:** dashboard tokens exist; secondary screens, shared components and Home-hosted windows still explicitly use Google Sans Flex and estimated sizes. Establish verified native typography, separate it from dashboard helpers, then apply and visually check every listed surface. |
| G05 | Use actual approved SVG sources and functional assignments; native-derived B84 is the specific additional directional asset. No generic replacements or new functionality inferred from an approved icon. | **Partial:** 90 manifest assets and hash validation exist; complete semantic/visual coverage remains open. See I01–I05. |
| G06 | Treat implementation, automated tests, packaged release and physical acceptance as separate evidence; complete the requested batch rather than repeatedly asking for small confirmations. | **Open release gate:** the audit records those distinctions; the complete working candidate and consolidated review are still outstanding. |

## H — Home and New Note

Sources: [Dashboard design](DASHBOARD_DESIGN.md), [Home](../src/PrettyHome.tsx), [design tokens](../src/prettyDesign.ts), [New Note](../src/PrettyNoteCreate.tsx), [Settings](../src/PrettySettings.tsx).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| H01 | Four fixed quadrants: Events, To-do, Quick Access, Recent Notes; preserve proportions, divider/heading heights and Coffee/Plant/Crystal/Lizard artwork. Home must not scroll. | **In code:** four-quadrant structure retained; actual final fit needs Manta verification. |
| H02 | Retain the approved 255 quadrant-header treatment: Events B49, To-do B82 All with B50 New Task, Recent B39. Quick Access follows its newer Insert-only exception. | **In code:** current assignments match the latest header direction. |
| H03 | Preserve clock, SmartyNote label, date strip and status order: Refresh, Settings, Wi-Fi, percent, battery, charging lightning only while charging. Show note-created dots on applicable dates. | **In code:** tokens and conditional status/date indicators are present. |
| H04 | Starry Night v4 is the plugin launcher; no Starry Night Home shortcut. Jellyfish A01 launches Symbol search. Home gear opens SmartyNote Settings. Remove the unwanted visible personal/name label while retaining required project attribution. | **In code:** current Home routing and labels follow this assignment; no `Amol` label found in the current source search. |
| H05 | Keep ordinary Search in the narrower 146-style slot. Match Jellyfish/New Note visible height and optical gaps; shift Jellyfish right and extend Search slightly without moving New Note's established center. | **In code:** 43.5-unit slots, 14-unit gaps, 11.75 right inset, A01 45 and B12 43.5; final optical/touch fit remains unverified. |
| H06 | Keep calendar, recent notes and tasks visible during navigation; refresh by source policy or explicit Refresh, not unconditional recursive scans on every return. | **Partial:** warm snapshots, coalescing and source-specific intervals exist; actual return latency/battery and the metadata-cache defect still require closure. |
| H07 | Remove obsolete native Calendar-navigation research controls and task-link diagnostics from Settings; keep useful connection status, Symbols and attribution. | **In code:** obsolete user-facing controls are absent; current Settings remains part of visual review. Text-size removal is tracked in H09. |
| H08 | Preserve the approved New Note experience and preview: name, recognition/type choice, orientation/templates, B56 clear, B58/B59 radios, Cancel/Create, safe non-overwriting creation. | **In code:** current chooser and schematic preview retained; unfamiliar templates explicitly say preview unavailable. Native creation/input behavior still needs acceptance. |
| H09 | Remove text size from plugin Settings. Ignore retired saved size values without losing shortcuts or other preferences; no hidden continuation of the old size multiplier. | **Implemented, tested and packaged in 01.15.272:** Display/Standard/Large/Extra large controls and the preference field are removed, old values are ignored, and Home no longer applies that multiplier. Close/Done no longer rewrite unrelated shortcut preferences; connection actions retain their own save behavior. Device installation/visual acceptance is separate. |

## Q — Quick Access

Sources: latest maintainer correction; [Dashboard design](DASHBOARD_DESIGN.md); [Home](../src/PrettyHome.tsx); [editor](../src/PrettyQuickEditor.tsx); [preferences](../src/prettyPrefs.ts); [grid helpers](../src/prettyQuickLayout.ts).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| Q01 | **At most one Stars shortcut and one native Calendar shortcut**, regardless of name/artwork. Apply the rule to creation, link changes and saved state. Notebook/document/page/folder shortcuts remain independently supported. | **Partial:** ordinary creation rejects duplicate target keys; direct app-link changes reject an existing path. Menus still offer already-used choices; preference load/save does not enforce a singleton invariant or reconcile inherited duplicates. Keep the current shortcut editable and preserve unrelated pins. |
| Q02 | Permanent header action is B23 Insert only; it opens a create window. No add tile, permanent Edit/View All controls, blank-space reorder gesture or separate management page. | **In code:** current Home route uses Insert and windowed editing; inactive legacy editor code is not the active navigation. |
| Q03 | Hold a tile for 200 ms to select contextual editing. Tap its label to deselect; another tile transfers selection. | **In code:** shared hold threshold and selection transitions exist. |
| Q04 | Selected tile keeps original width, height, position and neighbor column. Ellipsize only displayed name; preserve saved text. Suppress decorative shortcut icon only during selection. | **In code / device open:** unsupported touchable prop removed; the hidden original tile is disabled and contextual overlay retains measurement/position. Whole-project TypeScript passes. Actual stable geometry/tap targets remain unverified. |
| Q05 | One horizontal action row **inside the selected tile**: Rename → Link type → Up → Down → Left → Right → Delete, using B08/B31/B84/B47. | **In code / packaged:** latest ordering and regression assertion are included in passing 01.15.272; actual physical fit remains open. |
| Q06 | Use native outline B84 rotated for the four directions; gray invalid directions, swap only occupied adjacent cells, never wrap across columns, retain selection and all pins. | **In code:** boundary/swap helpers and rotated source exist. B84 is a native-derived replica, not an extracted native asset; pen/touch and appearance need device QA. |
| Q07 | Preserve Notebook, Document, Folder, Calendar and Stars destinations; retain notebook/document last-viewed or exact-page choices and folder browsing. | **In code:** all five choices remain; exact-page behavior is firmware-dependent and must not silently open a wrong page. |
| Q08 | Native Favorites is unavailable: no new Favorites destination and no generic folder substitution. Existing saved Favorites pins remain editable/removable. | **In code:** new choice removed, old pins marked unavailable; failed native opening reports the limitation. |
| Q09 | Name/icon edit is a compact native Edit Task-like window with current-icon trigger, name/B56 clear, Cancel/OK. Preserve destination and exact page. | **In code:** rename-only window preserves the underlying pin; physical keyboard and compact geometry review remain. |
| Q10 | Link-type window shows current link read-only above a divider. Preserve name/artwork; file/folder choices continue inside a window, direct app choices save after verification. | **Partial:** structure and persistence exist; singleton-choice availability in Q01 remains to finish. |
| Q11 | Plugin-rendered icon keyboard includes all B01–B84 functional choices, with no visible names/search/filter; retain accessibility names. Chosen artwork does not alter the action. | **In code:** 84 choices in the active windowed keyboard; old labeled catalog is not the active Home editor. |
| Q12 | Reject duplicate destinations while allowing distinct explicit notebook/document pages; validate page numbers and preserve full names. | **In code:** target key and page checks exist; global app singleton hardening is separately tracked in Q01. |
| Q13 | Remove only the shortcut after a compact confirmation; never remove its notebook/document/folder. | **In code:** removal updates preferences only. Device persistence remains to verify. |
| Q14 | Preserve up to 30 saved pins, offer next/previous groups within the quadrant, and verify preference writes by reading back before reporting success. | **In code:** overflow and strict read-back exist. Long-label/overflow/selection behavior needs final physical QA. |

## T — native To-do and task windows

Sources: [Home](../src/PrettyHome.tsx), [native task integration](../src/prettyCloud.ts), [shared date picker](../src/PrettyTaskDatePicker.tsx), [task link resolution](../src/prettyTaskLink.ts), [native UI review](NATIVE_UI_REVIEW.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| T01 | Use the existing native task account and lists; retain snapshots while refreshing. No independent task database, task manual reordering or list-management UI. | **In code:** native integration and cache retained; the private duplicate-prevention journal is not another task list. |
| T02 | Show incomplete tasks in due-date order with overdue treatment; native View All remains available. | **In code:** sorting, OVERDUE indicator and native list launch remain. |
| T03 | Tap task name to select the row, then B08 Rename, B75 Move, B13 Date, B47 Delete. Completion circle, due column and linked-note actions remain independent. | **In code:** latest row interactions implemented; no task long-press requirement remains. |
| T04 | Completing a task updates that native task and verifies completion; preserve stale/error safety. | **Device open:** update/read-back implemented; final real native/cloud synchronization remains unverified. |
| T05 | **S01:** centered 54% usable width, .70 width/height, thin square outline, Supernote default typography per G04, stable six-row Monday-first calendar, no outside-month dates, filled selected circle and B28/B27 month/year controls. | **Partial:** approved geometry implemented; native typography conversion and actual Manta size/month/year interaction remain open. Latest font correction replaces the former Google Sans Flex clause only. |
| T06 | SE01 has Today/No due date in reserved space and equal outlined Cancel/OK. Dismiss handwriting keyboard; Cancel preserves original task/draft; OK alone applies the date. | **In code:** draft/cancel/direct-save paths exist; native keyboard restoration and all month lengths remain acceptance checks. |
| T07 | **S02:** Add Task uses 70% width/content height, native title/rules/input/buttons, B56 clear and B13 date, handwriting autofocus and a friendly US month/day date label. ISO stays internal. | **In code:** approved design implemented; actual input and visual acceptance remain. |
| T08 | Ordinary Add Task automatically uses native Inbox, including accounts with no custom lists; no destination selector. | **Device open:** source passes the Inbox/null destination and bypasses custom-list requirements; verify on the actual account/device. |
| T09 | Disable empty/inflight/uncertain Add; durable duplicate prevention, read-back and successful Home refresh. Preserve draft through S01 and discard unsaved draft on Cancel. | **Device open:** guards and synthetic tests exist; uncertain-response/native sync workflow is not physically certified. |
| T10 | Rename uses a compact native-style prefilled field/B56/Cancel/OK; preserve due date, list and notebook link. | **Partial:** current implementation exists; remaining S03 visual refinement belongs in the consolidated review. |
| T11 | Move to shows current list read-only above a divider, valid alternative Inbox/custom lists B79/B80, immediate move and disabled unavailable destinations. Native-reference target approximately 44% width/.69 ratio. | **Device open:** window and verified destination logic exist; actual move/link preservation and visual fit remain unverified. |
| T12 | Delete uses B81, left-aligned Prompt, no outer header/footer divider, right-aligned buttons and approximately 73% width; verify real deletion. | **Device open:** native DELETE/read-back and layout exist; actual synchronization and prompt fit remain unverified. |
| T13 | Linked notebook button opens the verified exact notebook/page and clears selected task after successful navigation. Refuse unverified targets. | **Device open:** identity/page resolution and selection clearing are implemented; physical navigation and return behavior remain to pass. |

## C — calendar and events

Sources: [calendar client](../src/prettyCalendar.ts), [agenda](../src/PrettyAgenda.tsx), [Home](../src/PrettyHome.tsx), [authenticated Worker](../cloudflare/calendar/README.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| C01 | Keep the selected iPhone Shortcuts → authenticated Worker → read-only SmartyNote feed, with five-minute refresh and explicit Refresh. Native Calendar shortcut launches the app only. | **In code:** existing architecture retained. No new calendar synchronization project is active. |
| C02 | Preserve established date/event inclusion: Monday-based week, earlier current-week days, today and supplied future dates; do not hide today's finished events. Keep duplicate/provider-birthday filtering upstream. | **In code / external check open:** client displays supplied dates and does not remove ended-today events; actual iPhone feed configuration was not newly verified. |
| C03 | Match TRMNL event naming/time/duration syntax: unpadded hour, two-digit minutes, AM/PM sharing and consistent durations. Keep substitutions upstream, without a second plugin configuration. | **In code:** shared formatting helpers and feed names retained. |
| C04 | Preserve overlap behavior and the approved two-circle geometry; default schedule 8–6, extend for actual intervals, show accurate overflow counts and complete visible rows. | **In code:** geometry and interval/fit logic exist. B64's registry explicitly permits the existing dynamic rendering with the approved proportions; physical appearance remains to verify. |
| C05 | Seven-day agenda has equal-size arrows, appropriate content heights/alignment and read-only event details. | **In code:** shared arrows/day layout exist; final native visual review remains. |
| C06 | Events Today belongs at top right, resets agenda/date position and shares S01 date-window conventions. Non-task pickers omit No due date. | **In code:** shared picker and Today behavior wired. |
| C07 | Show supplied location/notes/URL/organizer/attendee details without inventing absent fields; preserve the existing basic feed. | **Partial:** client and Worker fields exist; rich details require the configured iPhone fields and distinct reader credentials. Current live delivery was not verified by this audit. |
| C08 | Protect the feed with header authorization, encrypted device URL/token storage and safe offline snapshots/errors; keep real credentials and events out of public code. | **Partial acceptance:** source protections and tests exist; live production endpoint/client authorization has not been reverified in this audit. |

## R — Recent notes

Sources: [Recent screen](../src/PrettyRecentPages.tsx), [Recent source](../src/recent.ts), [page activity](../src/recentPageActivity.ts), [gallery](../src/PrettyPageGallery.tsx), [01.12 requirements](01.12-device-test.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| R01 | Every opening starts in the first category and List; use Modified on tested firmware. Only label Opened when actual native history is available; ignore inherited saved category/gallery defaults. | **In code:** default category/list and honest fallback exist. Genuine native history remains conditional on firmware access. |
| R02 | Keep Modified/true Opened across all dates, New notes on selected day and New pages by actual page-added metadata, not edit time. | **Partial:** categories exist; New pages' metadata-index write is blocked by the native filename allowlist. New-note discovery can still fall back to filesystem birth metadata, unlike the stricter original-creation sort. |
| R03 | Today is top-right; date arrows/S01 apply to new notes/pages and reset pagination. | **In code:** date/Today wiring retained. |
| R04 | All categories offer the shared List and Page previews controls. Notebook-level preview omits “First Page”; exact page results retain their page number. | **In code:** shared gallery and exact-page labeling exist; actual preview/device acceptance remains. |
| R05 | Notebook-level rows/previews open last-viewed; page-level rows open the exact page and never silently substitute another page. | **In code:** distinct openPage behavior implemented; firmware navigation remains to verify. |
| R06 | Use nine-position 3×3 previews with first/previous/jump/next/last navigation, lazy visible-page rendering and bounded modification-aware cache. | **In code:** shared gallery and queue/cache exist. Non-notebook documents currently use labeled/type-icon fallbacks, not actual PDF page previews. |
| R07 | Retain usable Recent snapshots on return/failure and avoid unnecessary scans or handwriting indexing. | **Partial:** 30-second path/60-second creation caching exists; metadata cache integration and actual device timings remain open. |
| R08 | No local open-date/open-count tracker, no synthetic opens from modification times and no Most Opened substitute. | **In code:** inherited open-history reads/writes removed; native read or real Modified fallback only. |
| R09 | Delete exactly the retired `opened.json` from both plugin private and legacy cache locations, without touching native history or unrelated files. | **In code:** cleanup and retry-on-failure exist; actual permission/deletion/read-back on the device remains unverified. |
| R10 | Failures provide a usable retry while retaining Today in the header. | **Partial:** New pages can say “Refresh to retry,” but its passed refresh callback and visit setter have no active UI caller. A real retry action remains to wire. |

## SE — Search

Sources: [Search design](SEARCH_DESIGN.md), [Search screen](../src/supersearch/SearchScreen.tsx), [selector](../src/supersearch/SearchMode.tsx), [engine](../src/supersearch/engine.ts), [native bridge](../android/app/src/main/java/com/supersearch/SuperSearchModule.java).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| SE01 | Keep SuperSearch as the underlying integrated engine. Preserve All, files/folders, keywords, stars, handwriting, typed text, headings, dates/date mentions and annotation search. Symbols has its own Jellyfish entry. | **In code / integration partial:** categories exist; metadata-backed categories are affected by SE05. |
| SE02 | Home and results share the ordinary selector; compact Home displays the active icon, menu retains icon/text. Persist last ordinary mode independently of Symbol search. | **Partial:** shared UI/in-memory retention works; `search-mode.json` is rejected by the native cache filename allowlist, so restart persistence is broken. |
| SE03 | First submission runs immediately; Home input clears on departure/submission; retain native Search on a 200 ms hold. | **In code:** Home initialSubmit/query clearing and native entry are wired. |
| SE04 | Preserve useful query across compatible modes and rerun without a second submit. Empty Stars and taught-symbol selection run appropriate lookup; Dates/Symbols do not inherit unrelated text. | **In code:** mode-change/selection logic exists; metadata-backed Stars still inherits SE05's failure. |
| SE05 | Read/index only relevant sources, reuse compatible caches and avoid unrelated OCR/historical scans for names, keywords and symbols. | **Blocked:** type-aware paths exist, but Java rejects `metadata-index.json`, used by the engine's metadata-only load/final write. Keywords, Headings, empty-query Stars and Recent New pages cannot complete/cache normally. |
| SE06 | Preserve meaningful content/document/image/page filters, folder scope, date range, close matching, recent queries and PDF/book handwritten annotations. | **In code / acceptance open:** controls and engine paths exist; accuracy/native file handling still require device acceptance. |
| SE07 | Distinguish writing dates from dates mentioned in content; show actual match reasons and activity dots in date-specific contexts. | **Partial:** extraction/reason/dot paths exist; metadata-index integration and actual recognition accuracy remain open. |
| SE08 | Ordinary landing has no calendar. Dates/Filter use the shared S01 range picker, writing dots and Today; no task-only No due date. | **In code:** conditional date surface and shared wrapper exist; data-dependent dots inherit SE05. |
| SE09 | B35 opens relevant Filter/Sort options; applied chips have one-tap removal and Reset; irrelevant controls do not silently constrain a new mode. | **Partial:** prior filters/chips/reset work in source; new metadata criteria survive incompatible mode changes and can hide all results while their field is no longer offered. |
| SE10 | Search and Recent share List B36/Previews B38, gallery/pagination and equivalent terminology, typography, rows and filter/sort behavior; retain Search match excerpts/reasons. | **Partial:** shared controls/gallery/date component exist; list rows/typography/labels and the complete native Search redesign remain unfinished. |
| SE11 | Use readable scrolling lists and paginated preview grids; preserve first/previous/jump/next/last navigation. | **In code:** scrolling lists and nine-preview pagination replace the older fixed eight-result list. |
| SE12 | One tap opens exact matched notebook page; notebook/file-level results open their intended last view; folders open directly. | **In code:** exact notebook paths/pages and refusal to substitute are present; actual native navigation remains unverified. |
| SE13 | Page-based results show real saved notebook page previews, lazily and with modification-aware invalidation. Report document preview limitations honestly. | **Partial:** `.note` previews use the actual renderer; PDF/book/image results currently use type icons, not real document page thumbnails. |
| SE14 | Settings gear behaves consistently; symbol management is accessible from Search and plugin Settings. Keep teaching/routing/conversion/index administration out of primary results controls. | **In code:** dedicated settings/management paths exist; advanced maintenance is separate. |
| SE15 | Back/Close preserves origin and query context; picker/settings close before results. Preserve partial results and show usable permission/consent/error/retry states. | **In code / physical QA open:** handlers and feedback exist; full native interaction/state review remains. |

## M — shared native metadata sorting/filtering

Sources: latest explicit metadata approval in [Search design](SEARCH_DESIGN.md); [metadata helper](../src/prettyMetadataSort.ts); [controls](../src/PrettyMetadataControls.tsx); [native directory metadata](../android/app/src/main/java/com/dashboard/DashboardNativeModule.java).

All nine fields below are approved for applicable Search/Recent views. Their code paths exist and the concrete row-type compilation defect is repaired. Integration is still affected by the cache/freshness/applicability and saved-default defects. Do not label these as a finished or physically verified feature.

| ID | Current requirement | Status and remaining work |
|---|---|---|
| M01 | Name sorting/filtering. | **In code / integration open:** text comparison/filter path present. |
| M02 | Last modified from actual file metadata. | **In code / integration open:** native mtime path present; must refresh after actual source changes. |
| M03 | Notebook created from validated original FILE_ID only; unknown filesystem birth is not an original-creation substitute. | **In code / integration open:** native noteCreatedAt and strict helper path present. |
| M04 | Page created from actual page metadata, only for applicable exact notebook-page results. | **In code / integration open:** exact-page guard and recorded page date path present. |
| M05 | File size using actual bytes, with numeric bounds entered in KB. | **In code / integration open:** file sizes are retained and KB conversion exists. |
| M06 | Number of pages for notebooks. | **In code / integration open:** page metadata count path present. |
| M07 | Handwriting last updated from recorded recognition/writing metadata, not fabricated file activity. | **In code / integration open:** exact-page/notebook maximum recorded timestamp path present; absent metadata stays unknown. |
| M08 | File type sorting/filtering, including folder identity where applicable. | **In code / integration open:** type/extension path present. |
| M09 | Folder/path sorting/filtering. | **In code / integration open:** parent-path text path present. |
| M10 | Ascending/descending; one additional metadata filter with appropriate text/numeric/date input; retain Search Best match/Newest first and existing scope/content/date filters. | **Partial:** controls and algorithm exist; mode applicability and “Newest first” labeling with reversed direction need reconciliation. |
| M11 | Missing data stays unknown, sorts last in both directions and never satisfies an active value filter. | **In code / automated checks pass:** representative pure test cases pass locally and in independent validation 141. Native metadata delivery and integration defects remain separate. |
| M12 | Preserve default ordering/exact page navigation; sort before preview pagination; Recent stays within its existing source/category; new metadata choices are local to the visit. | **Partial:** generic hook now preserves Recent's concrete row type and whole-project TypeScript passes. Selecting another metadata sort still persists Search's older sort as Best match, potentially overwriting a saved Newest first preference; that behavior is not repaired by the type fix. |
| M13 | Use bounded on-demand native reads and existing index as read-only seed; no new persistent tracking store. Invalidate loaded metadata when source files/index change. | **Partial:** bounded reads/no added store exist; hook key omits source mtimes/index revisions, allowing stale metadata during a visit. |

## Y — symbols, handwritten tasks and digital conversion

Sources: [symbol management](../src/supersearch/SymbolPanel.tsx), [teaching](../src/supersearch/SymbolTeacher.tsx), [settings](../src/supersearch/SymbolSettings.tsx), [symbol runtime](../src/symbols/runtime.js), [task pipeline](../src/symbols/task-preview.ts), [conversion](../src/symbols/digital-convert.ts), [release checklist](search-symbol-release-checklist.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| Y01 | Integrate SymbolSearch into SmartyNote; A01 search entry and management from plugin/Search Settings, no separate visible product. | **In code:** runtime and UI are integrated. |
| Y02 | Initial symbols: boxed X, boxed check including two-stroke box, crossed circle. Do not add the withdrawn arrows. | **Device open:** recognizer and synthetic coverage exist; actual handwritten accuracy remains unverified after the failed physical test. |
| Y03 | Teach/name/edit/retrain/remove symbols; display the actual taught shape and provide readable dedicated drawing/editing surfaces with 200 ms edit access. | **Device open:** UI/storage exists, with 2–5 stroke and 64-custom-symbol limits; reported physical pen/drawing/settings failures are not cleared by source tests. |
| Y04 | Independent per-symbol recognition, search inclusion, native keyword registration, conversion and task route. Preserve settings by verified private writes and recover safely from storage/listener failures. | **Device open:** options/read-back/retry exist; reported tracking/persistence failures need physical closure. |
| Y05 | Human-readable native keywords with stable identity through rename, legacy compatibility and conservative removal of plugin-owned metadata only. | **In code / device open:** ownership/migration logic and synthetic tests exist; native visibility/write behavior remains unverified. |
| Y06 | Searchable private-index symbols need not create native keywords; task-only symbols may be excluded from search; independent options must not erase one another. | **In code:** private index and independent settings exist; physical behavior remains to verify. |
| Y07 | Opt-in systemwide recognition with bounded event handling, safe lifecycle, context change/reset and listener retry. | **Device open:** runtime guards exist; actual Manta event delivery/tracking is a prior unresolved failure. |
| Y08 | Historical discovery uses explicit notebook/folder/all scope, incremental page/file cache, progress/cancel and honest incomplete/failure reporting that preserves verified partial results. | **Device open:** implementation and synthetic tests exist; actual library accuracy, refresh and performance are unverified. |
| Y09 | Ordinary symbol search reads verified existing occurrences with page context/exact navigation; it must not launch an unrelated full scan. | **Device open:** cached lookup exists; reported physical search failure remains unresolved. |
| Y10 | Historical registration and current-page refresh stay explicit advanced maintenance; reconcile only owned metadata and never generate historical tasks. | **In code:** separate maintenance and no-task historical paths exist; native registration acceptance remains. |
| Y11 | Highlight associated text, including multiple lines, then draw the assigned symbol last; create task due today in its mapped native list with exact notebook/page link. Native lasso is not required. | **Device open:** full simulated pipeline exists; actual highlight → pen → OCR → native task → link workflow previously failed and remains unverified. |
| Y12 | Different symbols can route to different existing native lists; automatic-task master/per-symbol controls remain independent. | **Device open:** custom-list routing and controls exist; actual routing remains unverified. Symbol Inbox routing is not offered; this audit records that limit without adding it to implementation scope. |
| Y13 | Durable duplicate prevention across restart, redrawn symbols and uncertain network outcomes; no blind resubmission or success without read-back. | **In code / device open:** journal/transaction guards and regression coverage exist; actual native/uncertain-response behavior remains to verify. |
| Y14 | GitHub's checklist retains manually drawn enclosure as an optional alternative to the primary highlight gesture. | **Partial — optional claim:** enclosure parsing exists, but `task-gesture.offer/peek` has no active caller; runtime uses highlight matching only. This is not an additional mandatory blocker for the requested highlight workflow. |
| Y15 | Optional persistent standardized digital conversion for new handwriting, independent of search/task metadata, with correct replacement after reopening. | **Partial:** guarded native stroke replacement exists only for supported 1920×2560 main-layer ink-only pages; actual persisted rendering and firmware behavior are not accepted. |
| Y16 | Explicit historical conversion of supported marks with closed-notebook staging, verified original backup, unchanged unrelated content and safe recovery. | **Partial:** staging/verification/reindexing paths and synthetic tests exist; real saved-file mutation/reopen acceptance remains. |
| Y17 | Stop ambiguous/unsafe conversion, preserve unrelated/one-point ink and ordering, prevent repeated conversion, and verify original backup/recovery before treating conversion as supported. | **Partial:** guards and backup/export exist; actual recovery drill is pending. Native Undo/automatic rollback is not claimed or newly required by this audit. |
| Y18 | Keep recognition/indexing local, incremental and bounded; measure real latency, battery and storage use. | **Open physical evidence:** architecture is bounded/local, but no completed Manta measurements establish acceptable performance. |

## I — artwork and privacy

Sources: [manifest](../assets/icons/manifest.json), [icon registry](ICON_REGISTRY.md), [approved mapping](../src/approvedIcons.ts), [asset generator](../scripts/generate_pretty_assets.py), [design standards](DESIGN_STANDARDS.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| I01 | Keep A01–A06 plus B01–B84: 90 SVGs/84 functional icon choices, exact existing artwork and manifest hashes. Qualify B84 as native-reference-derived. | **Verified inventory:** manifest count and IDs checked. Older 89/83 wording is historical and corrected at the registry entry point. Final device appearance is not verified. |
| I02 | Preserve B07 Planned versus B83 Recent; B82 All versus reserved B37; B79 Inbox/B80 custom lists/B81 information/B74 Completed. | **In code:** current registry/mappings contain the corrected assignments; complete screen usage review remains. |
| I03 | Preserve B05 Stars search/shortcut, B69 starred-page/Favorites artwork, B68 not-favorited state; icon approval does not authorize a native Favorites feature. | **In code:** mappings and destination distinction retained. |
| I04 | Keep B13 native date/task/calendar/search distinct from B49 external events; B64 is the overlap exception and may retain its approved dynamic rendering. Preserve B56 clear/B57 close, radio/checkbox states, List/Previews and navigation meanings. | **Partial semantic audit:** main assignments are present; event-row B10 usage still needs reconciliation against the external-event assignment. Full screen/state coverage remains open. |
| I05 | Keep exact SVGs and licenses in package generation; no generic third view or unapproved artwork. Visually inspect the actual directional art, then verify physical size/touch behavior. | **Partial:** source and provided SVG render inspected; 01.15.272 asset generation and package/license checks pass. Precise native/physical comparison is still pending. |
| I06 | No personal photos, handwriting, notebook/task/calendar content, mappings, account IDs, private URLs/tokens or configuration in public source, docs, releases or logs. Use synthetic examples; private runtime data stays in its intended integration/storage. | **Automated package checks pass / review open:** policy and private-storage architecture retained; 01.15.272 passes the workflow's package assertions. This is not a complete historical public-content audit; history must not be rewritten without authorization. |

## V — versions, packaging and acceptance

Sources: [version script](../scripts/versioning.py), [01.14 ledger](01.14-device-test.md), [01.15 review](01.15-device-test.md), [build workflow](../.github/workflows/build-supernote.yml), [published releases](https://github.com/bvmccune/MySuperPrettyDashboard/releases).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| V01 | Preserve production rollback 00.11.137. Stay in 01.15.BBB until another physical review; BBB is the real immutable CI build number. | **Verified source rule:** follow-up uses actual CI build 272 and stays in cycle 01.15; production baseline remains the required rollback. No new physical review or cycle increment. |
| V02 | Embed actual version in plugin manifest/dashboard/package and `.snplg` filename; correct 257/258/259/260/262 to 01.14.BBB using original sources. Failed 261 has no package. Preserve original source/tag history. | **Verified release records:** corrected five release assets exist with the expected names; reconstruction workflow/ledger exists. No binary reinspection was performed in this audit. |
| V03 | Pass TypeScript, meaningful regression suites, independent validation, native build and package/icon/license/privacy checks before supplying a complete device-test candidate. | **Automated gates pass at 01.15.272:** both compiler failures are repaired; independent validation 141 and native build/package 272 pass. The development package is published. Completing the active feature/UI requirements and physical acceptance remain separate open work. |
| V04 | Close real Manta checks for native navigation, previews, handwriting/recognition, task routing, persistent conversion, visual fit and performance before claiming accepted production functionality. | **Open:** previous physical symbol failures and latest UI/native checks remain. No new device test has been completed. |

## Accepted boundaries — not a renewed implementation backlog

These are current scope decisions, not replaced requests to revive:

- Native Favorites is unsupported; do not substitute the Files folder. Existing pins can be edited/removed.
- Native Calendar-to-Today is a no-go on the tested path; the shortcut launches Calendar normally. Obsolete research controls stay out of Settings.
- Genuine native Recent history may be used if available; do not invent a replacement opens/counts database. Modified remains the honest fallback.
- Native Quick Access import is not wanted. Native Keywords-screen navigation and native Search prepopulation are not renewed work; integrated keyword search remains active.
- The current authenticated iPhone calendar pipeline stays. Two-way/native calendar synchronization, extra gesture research and landscape redesign remain deferred considerations, not approved implementation.
- Real PDF/book page previews are an explicit unresolved capability limit, not already completed notebook-preview functionality.

## Prioritized closure from this audit

1. Fix the still-open native cache filename mismatches; preserve the now-passing compiler and regression gates.
2. Complete Q01 singleton handling across choices, mutations and inherited saved pins.
3. Fix metadata freshness/applicability and Recent's missing retry; preserve shared defaults and exact navigation.
4. Establish and apply native Supernote typography across the screen/window inventory; complete the full native Search/shared-row review and consolidated visual package.
5. Resolve or qualify the optional enclosure claim and document preview/symbol-route/conversion capability limits without adding unrequested scope.
6. Package the remaining approved fixes under the same versioning rules, then close the outstanding native/device acceptance and measurements.

The authoritative statuses are the rows above, not older assistant completion claims or historical unchecked checklists.
