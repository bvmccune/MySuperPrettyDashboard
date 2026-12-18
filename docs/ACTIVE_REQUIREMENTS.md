# SmartyNote — active requirements and status

**Dashboard-only development copy.** The installed baseline is 01.17.277. This copy retains the later native keyword reader. No installation package has been issued for this change.

## Authority and scope

This is the reconciled current requirements register. Later explicit maintainer instructions replace the corresponding row here. The older design documents and device reports retain useful specifications and history, but conflicting older paragraphs are not additional active requirements. Update this register when a request changes; do not merely append another contradictory rule elsewhere. Exploratory questions authorize research, not an unrequested feature or replacement tracking system.

Reviewed sources: the available development conversation record and latest corrections; every design/review/checklist document under `docs/`; current implementation and relevant tests; recent source history; live GitHub Actions and release records. Repository issue and pull-request searches returned no additional items. Private reference images remain outside the public repository.

### Current scope

Custom Symbol Search, taught shapes, gesture monitoring, recognition, ink replacement, keyword generation and automatic task creation are out of scope. N06, N07 and the Y group are retired here. Previous notebooks, keywords, task history and private settings must remain untouched. No startup migration or background cleanup. Native Stars, search of existing keywords, handwriting text search, recognition notebook creation, annotation indexing and manual To-do are retained.

Open items and priorities are in [Dashboard review](DASHBOARD_REVIEW.md). Older symbol designs and release checklists are historical. No symbol test is a dashboard release requirement.

- Task-link failure uses the supplied native Prompt family with information icon and OK. Error-only presentation is used; no artificial Searching phase or automatic link deletion is added.
- Quick Access retains its existing destinations, with **at most one Stars and one Calendar**. No new search shortcuts are added. Home plus the five agreed secondary page groups remains the normal navigation structure.
- Google Sans Flex is dashboard-only. Secondary UI inherits the platform font; exact native-app font metrics and physical fit remain a device acceptance item.

See [screen inventory](SCREEN_INVENTORY.md), [Settings implementation and wireframe history](SETTINGS_WIREFRAME_REVIEW.md), [icon registry](ICON_REGISTRY.md), and the source-linked rows below. Private reference photographs and handwriting remain outside the public repository.

### Status meanings

- **Implemented** / **In code**: the requested source behavior exists; applicable automated checks are included in the release gates. These labels do not claim a successful physical device test.
- **Verified**: the stated artifact, source fact or process was checked, within the described scope.
- **Device open**: the source implementation exists; native interaction, real data, persistence or visual/performance acceptance still requires the Manta test.
- **External check open**: production feed/account configuration is outside the local source verification.
- **Accepted boundary**: an explicitly deferred or unsupported capability, not an unimplemented approved feature to revive.

[Previous release verification](RELEASE_VERIFICATION.md) covers build 275 only. The current development source requires independent validation.

## G — design and development process

Sources: [Design standards](DESIGN_STANDARDS.md), [native UI review](NATIVE_UI_REVIEW.md), [acceptance checklist](DEVICE_TEST_NEXT.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| G01 | Keep one current request/status register; apply latest directions and remove superseded alternatives from the active list. | **Verified:** this register consolidates the active set and is linked from the design entry points. Maintain it with every change. |
| G02 | Native Supernote controls, windows, screens and interactions govern secondary UI; preserve TRMNL-derived Home presentation. Use readable text and controls, with scrolling on secondary pages/window content where appropriate and reliable pen capture in drawing areas. Follow the simplified Settings, ON/OFF controls, contextual help and native prompt direction in N01–N10. | **Implemented / device open:** simplified Settings, native switches/help/prompts, shared Search/Recent rows and native drawing capture are implemented. Physical typography, pen and window fit remain to verify. |
| G03 | Independently inspect each screen/dialog/state against official native references and existing private observations. Present one consolidated visual review package, preserving S01/S02 and explicit later instructions. The current PDF must show one simpler Settings design, unique pages in logical order and continuous numbering. | **Review delivered / latest corrections implemented:** Revision 2 retained 14 uniquely ordered pages, continuous numbering, linked index and bookmarks. Its older rough-output illustration is explicitly superseded by the clean digital-shape implementation. The current screen inventory covers reachable states; exact physical comparison remains open. |
| G04 | Use Google Sans Flex for **dashboard text only**, retaining dashboard scale tokens: clock weight 500, brand 16, headings 21/650, body 18/500 and action 13. All Supernote-modeled screens and windows use **Supernote's default fonts and native role-specific sizes**. Preserve approved geometry, monochrome selection, dotted dividers and navigation semantics. | **Implemented font separation / device metrics open:** Google Sans Flex is confined to dashboard text; secondary pages, shared rows/controls and Home-hosted windows inherit the platform family. Role sizes preserve the native reference proportions; exact Supernote font/size/line-spacing parity cannot be certified without physical comparison. |
| G05 | Use actual approved SVG sources and functional assignments; native-derived B84 is the specific additional directional asset. No generic replacements or new functionality inferred from an approved icon. | **Implemented / visual acceptance open:** the 90 approved sources retain manifest hashes and semantic assignments; B49 now also identifies external event rows. Physical asset size and touch fit remain to verify. |
| G06 | Treat implementation, automated tests, packaged release and physical acceptance as separate evidence; complete the requested batch rather than repeatedly asking for small confirmations. | **Implemented process:** the current register, source tests, final package evidence and device plan are separate. The complete authorized implementation batch is the release candidate; physical acceptance is not inferred from CI. |


## N — pages, windows and Settings navigation

Sources: latest explicit navigation direction and private native Settings reference; [App/router](../App.tsx), [Home](../src/PrettyHome.tsx), [shared window](../src/PrettyWindow.tsx), [Settings](../src/PrettySettings.tsx), [Search](../src/supersearch/SearchScreen.tsx). The [screen inventory](SCREEN_INVENTORY.md) records entry paths. The inventory describes the current implementation; final packaging and device checks are recorded separately.

| ID | Current requirement | Status and remaining work |
|---|---|---|
| N01 | Keep exactly the five secondary page groups: seven-day events, Recent, Search, plugin Settings and New Note/Templates. Stars is a mode within Search; Home remains the dashboard. Local details and edits use the windows below. | **In code:** Home retains these functional surfaces; ordinary and Stars results share `SearchScreen`. Root routes remain dashboard/config. Native app launches are external destinations, not additional plugin pages. |
| N02 | Event details open in a floating window; closing returns to the originating Home/agenda context. | **In code:** `PrettyWindow` hosts read-only event details and leaves the parent mounted. Exact native sizing, Back and device stacking are unverified. |
| N03 | Filter / Sort opens as a floating window over Search results. Keep scope/date selection and error/progress feedback within the relevant flow; preserve query/results on close. PDF/book annotations has one explicit Settings toggle, not a duplicate consent option. | **In code:** Search uses a window, with nested date window and local folder chooser. Search and Recent both use the shared `PrettyWindow` at .76 width/.8 height with Close/Done. Usability and native interaction review remain open. |
| N04 | Plugin Settings uses the native reference's persistent Calendar/To Do Sync/Search/About rail, dotted separators, selected indication, vertical divider and right pane. Keep native Back/forward navigation and origin-aware return. Use ON/OFF switches for binary preferences and question-mark help windows, avoiding unnecessary nesting. | **Implemented / device open:** native black header, persistent rail, right-edge selection marker, right content pane, native switches, contextual help and guarded origin-aware navigation. The cloud section is named To Do Sync. Actual native metrics and keyboard/Back behavior remain acceptance checks. |
| N05 | Keep Search preferences and index maintenance in Settings → Search; the Search gear opens that pane and returns to the same Search context. Remove the numeric-date preference and use fixed en-US MM/DD; help follows N04's contextual window. | **Implemented / tested:** Search owns one annotation preference and inline cancellable maintenance. Duplicate Symbols navigation, date-order controls and consent duplication are removed. Reads/writes and date parsing force en-US month/day; Search stays mounted on return. |
| N08 | Stars uses the existing Search screen in Stars mode, instead of a duplicate starred-pages screen. | **In code:** the Stars Quick Access destination enters Search with Stars mode and an empty query. The known metadata-cache filename blocker is repaired; actual native result delivery needs verification. |
| N09 | Remove obsolete full-screen management/settings/editor paths and dead navigation branches safely. Preserve active functionality and the existing New Note preview. | **Implemented:** retired standalone Settings/library/editor branches, old JS responder drawing, duplicated annotation consent/date preference, inactive bounded built-in recognition, unused spatial helper and previous inactive navigation helpers are removed. Active management, recovery and New Note remain. |
| N10 | Derived safeguards: failed operations remain recoverable, task-link navigation refuses unverified targets, and the exceptional root Dashboard fallback offers Settings when Home cannot render. The newer explicit presentation direction uses the supplied native failure-prompt style for task links, with Searching/Cancel only when lookup needs progress feedback, not another normal page group. | **Implemented / device open:** task-link failure now uses the native Prompt style with B81 and OK, retaining exact-target refusal. Root Settings fallback and local retry/draft recovery remain. An unverified target is not claimed deleted. |

## H — Home and New Note

Sources: [Dashboard design](DASHBOARD_DESIGN.md), [Home](../src/PrettyHome.tsx), [design tokens](../src/prettyDesign.ts), [New Note](../src/PrettyNoteCreate.tsx), [Settings](../src/PrettySettings.tsx).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| H01 | Four fixed quadrants: Events, To-do, Quick Access, Recent Notes; preserve proportions, divider/heading heights and Coffee/Plant/Crystal/Lizard artwork. Home must not scroll. | **In code:** four-quadrant structure retained; actual final fit needs Manta verification. |
| H02 | Retain the approved 255 quadrant-header treatment: Events B49, To-do B82 All with B50 New Task, Recent B39. Quick Access follows its newer Insert-only exception. | **In code:** current assignments match the latest header direction. |
| H03 | Preserve clock, SmartyNote label, date strip and status order: Refresh, Settings, Wi-Fi, percent, battery, charging lightning only while charging. Show note-created dots on applicable dates. | **In code:** tokens and conditional status/date indicators are present. |
| H04 | Starry Night v4 is the plugin launcher; no Starry Night Home shortcut. Home gear opens SmartyNote Settings. Remove the unwanted visible personal/name label while retaining required project attribution. | **In code:** current Home routing and labels follow this assignment; the withdrawn personal/name label is absent from the audited source. |
| H05 | Ordinary Search uses the freed width. Keep New Note in place. | In code. Manta fit remains open. |
| H06 | Keep calendar, recent notes and tasks visible during navigation; refresh by source policy or explicit Refresh, not unconditional recursive scans on every return. | **Implemented / device performance open:** warm snapshots, coalescing and source-specific refresh intervals remain; native cache names are accepted and metadata refresh keys include source revisions. Actual navigation latency, battery and cache delivery need Manta verification. |
| H07 | Remove obsolete native Calendar-navigation research controls and task-link diagnostics from Settings; keep useful connection status and attribution. | **In code:** obsolete controls remain absent; the relevant settings are organized in the four-category rail under N04–N05. Existing Calendar and native To-do persistence remains intact. Text-size removal is tracked in H09. |
| H08 | Preserve the approved New Note experience and preview: name, recognition/type choice, orientation/templates, B56 clear, B58/B59 radios, Cancel/Create, safe non-overwriting creation. | **In code:** current chooser and schematic preview retained; unfamiliar templates explicitly say preview unavailable. Native creation/input behavior still needs acceptance. |
| H09 | Remove text size from plugin Settings. Ignore retired saved size values without losing shortcuts or other preferences; no hidden continuation of the old size multiplier. | **Implemented, tested and packaged in 01.15.272:** Display/Standard/Large/Extra large controls and the preference field are removed, old values are ignored, and Home no longer applies that multiplier. Close/Done no longer rewrite unrelated shortcut preferences; connection actions retain their own save behavior. Device installation/visual acceptance is separate. |

## Q — Quick Access

Sources: latest maintainer correction; [Dashboard design](DASHBOARD_DESIGN.md); [Home](../src/PrettyHome.tsx); [editor](../src/PrettyQuickEditor.tsx); [preferences](../src/prettyPrefs.ts); [grid helpers](../src/prettyQuickLayout.ts).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| Q01 | **At most one Stars shortcut and one native Calendar shortcut**, regardless of name/artwork. Apply the rule to creation, link changes and saved state. Notebook/document/page/folder shortcuts remain independently supported. | **Implemented, regression-tested and packaged in 01.15.274:** used destinations are disabled in creation and link choices, excluding the current pin; mutations reject duplicates. Preference normalization retains the first valid Stars/Calendar pin and removes only later duplicate app destinations, preserving unrelated pins and favorites. Actual native persistence/restart acceptance remains open. |
| Q02 | Permanent header action is B23 Insert only; it opens a create window. No add tile, permanent Edit/View All controls, blank-space reorder gesture or separate management page. | **In code:** Home uses Insert and windowed editing. The inactive full-screen management/reorder/delete paths and nullable management entry were removed from the editor. |
| Q03 | Hold a tile for 200 ms to select contextual editing. Tap its label to deselect; another tile transfers selection. | **In code:** shared hold threshold and selection transitions exist. |
| Q04 | Selected tile keeps original width, height, position and neighbor column. Ellipsize only displayed name; preserve saved text. Suppress decorative shortcut icon only during selection. | **In code / device open:** the unsupported touchable prop was removed in the 01.15.272 source; the hidden original tile is disabled and the contextual overlay retains its measurement/position. Actual stable geometry and tap targets remain unverified. |
| Q05 | One horizontal action row **inside the selected tile**: Rename → Link type → Up → Down → Left → Right → Delete, using B08/B31/B84/B47. | **In code / packaged:** latest ordering and regression assertion are included in passing 01.15.272; actual physical fit remains open. |
| Q06 | Use native outline B84 rotated for the four directions; gray invalid directions, swap only occupied adjacent cells, never wrap across columns, retain selection and all pins. | **In code:** boundary/swap helpers and rotated source exist. B84 is a native-derived replica, not an extracted native asset; pen/touch and appearance need device QA. |
| Q07 | Preserve Notebook, Document, Folder, Calendar and Stars destinations, notebook/document last-viewed or exact-page choices and folder browsing. Do not expand Quick Access search beyond the existing Stars destination: no general Search, category, saved-query or specific-symbol shortcut additions. | **In code / boundary confirmed:** all five choices remain; generalized Search shortcuts are absent. The earlier feasibility exploration is closed by the latest instruction. Exact-page behavior is firmware-dependent and must not silently open a wrong page; Q01's one-Stars/one-Calendar rule remains active. |
| Q08 | Native Favorites is unavailable: no new Favorites destination and no generic folder substitution. Existing saved Favorites pins remain editable/removable. | **In code:** new choice removed, old pins marked unavailable; failed native opening reports the limitation. |
| Q09 | Name/icon edit is a compact native Edit Task-like window with current-icon trigger, name/B56 clear, Cancel/OK. Preserve destination and exact page. | **In code:** rename-only window preserves the underlying pin; physical keyboard and compact geometry review remain. |
| Q10 | Link-type window shows current link read-only above a divider. Preserve name/artwork; file/folder choices continue inside a window, direct app choices save after verification. | **In code:** structure, strict persistence and singleton choice availability are implemented. Link/page-mode changes preserve both the name and chosen artwork, including the previously displayed default icon. Physical chooser/keyboard behavior remains to verify. |
| Q11 | Plugin-rendered icon keyboard includes all B01–B84 functional choices, with no visible names/search/filter; retain accessibility names. Chosen artwork does not alter the action. | **In code:** all 84 functional choices use the icon-only keyboard. The inactive labeled/searchable catalog was removed. |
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
| T05 | **S01:** centered 54% usable width, .70 width/height, thin square outline, Supernote default typography per G04, stable six-row Monday-first calendar, no outside-month dates, filled selected circle and B28/B27 month/year controls. | **Implemented / device metrics open:** approved geometry is implemented and the explicit dashboard-font override is removed. Exact native typography and actual Manta size/month/year interaction remain open; the typography correction does not alter ratified geometry. |
| T06 | S01 has Today/No due date in reserved space and equal outlined Cancel/OK. Dismiss handwriting keyboard; Cancel preserves original task/draft; OK alone applies the date. | **In code:** draft/cancel/direct-save paths exist; native keyboard restoration and all month lengths remain acceptance checks. |
| T07 | **S02:** Add Task uses 70% width/content height, native title/rules/input/buttons, B56 clear and B13 date, handwriting autofocus and a friendly US month/day date label. ISO stays internal. | **In code:** approved design implemented; actual input and visual acceptance remain. |
| T08 | Ordinary Add Task automatically uses native Inbox, including accounts with no custom lists; no destination selector. | **Device open:** source passes the Inbox/null destination and bypasses custom-list requirements; verify on the actual account/device. |
| T09 | Disable empty/inflight/uncertain Add; durable duplicate prevention, read-back and successful Home refresh. Preserve draft through S01 and discard unsaved draft on Cancel. | **Device open:** guards and synthetic tests exist; uncertain-response/native sync workflow is not physically certified. |
| T10 | Rename uses a compact native-style prefilled field/B56/Cancel/OK; preserve due date, list and notebook link. | **Implemented / device open:** compact prefilled native-style Edit Task window, clear, Cancel/OK, blank/inflight guards and verified rename preserve due/list/link. Exact physical padding, height and keyboard fit remain the S03 visual check. |
| T11 | Move to shows current list read-only above a divider, valid alternative Inbox/custom lists B79/B80, immediate move and disabled unavailable destinations. Native-reference target approximately 44% width/.69 ratio. | **Device open:** window and verified destination logic exist; actual move/link preservation and visual fit remain unverified. |
| T12 | Delete uses B81, left-aligned Prompt, no outer header/footer divider, right-aligned buttons and approximately 73% width; verify real deletion. | **Device open:** native DELETE/read-back and layout exist; actual synchronization and prompt fit remain unverified. |
| T13 | Linked notebook button opens the verified exact notebook/page and clears selected task after successful navigation. Refuse unverified targets. Use the supplied native failure-prompt style, with optional Searching/Cancel for a lookup that needs progress feedback, independently of task editing and retired diagnostics. | **Implemented / device open:** exact file/page verification and selection clearing remain. Failed navigation now uses the native information Prompt/OK. Actual page opening and device synchronization remain to verify. |

## C — calendar and events

Sources: [calendar client](../src/prettyCalendar.ts), [agenda](../src/PrettyAgenda.tsx), [Home](../src/PrettyHome.tsx), [authenticated Worker](../cloudflare/calendar/README.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| C01 | Keep the selected iPhone Shortcuts → authenticated Worker → read-only SmartyNote feed, with five-minute refresh and explicit Refresh. Native Calendar shortcut launches the app only. | **In code:** existing architecture retained. No new calendar synchronization project is active. |
| C02 | Preserve established date/event inclusion: Monday-based week, earlier current-week days, today and supplied future dates; do not hide today's finished events. Keep duplicate/provider-birthday filtering upstream. | **In code / external check open:** client displays supplied dates and does not remove ended-today events; actual iPhone feed configuration was not newly verified. |
| C03 | Match TRMNL event naming/time/duration syntax: unpadded hour, two-digit minutes, AM/PM sharing and consistent durations. Keep substitutions upstream, without a second plugin configuration. | **In code:** shared formatting helpers and feed names retained. |
| C04 | Preserve overlap behavior and the approved two-circle geometry; default schedule 8–6, extend for actual intervals, show accurate overflow counts and complete visible rows. | **In code:** geometry and interval/fit logic exist. B64's registry explicitly permits the existing dynamic rendering with the approved proportions; physical appearance remains to verify. |
| C05 | Keep the seven-day agenda as a full page, with equal-size arrows and appropriate content heights/alignment. Event details are read-only floating windows from Home or the agenda, returning to the originating view. | **In code / device open:** the agenda remains mounted beneath its Event details window; closing details retains agenda/date context. Native visual fit and physical stacking/Back behavior require verification. |
| C06 | Events Today belongs at top right, resets agenda/date position and shares S01 date-window conventions. Non-task pickers omit No due date. | **In code:** shared picker and Today behavior wired. |
| C07 | Show supplied location/notes/URL/organizer/attendee details without inventing absent fields; preserve the existing basic feed. | **Implemented / external check open:** client and Worker rich fields are supported and tested; actual delivery requires the configured iPhone fields and distinct reader credentials. Current live delivery was not newly verified. |
| C08 | Protect the feed with header authorization, encrypted device URL/token storage and safe offline snapshots/errors; keep real credentials and events out of public code. | **Implemented / external check open:** source protections and 83 Worker/authentication/runtime tests pass; live production endpoint/client authorization has not been newly verified. |

## R — Recent notes

Sources: [Recent screen](../src/PrettyRecentPages.tsx), [Recent source](../src/recent.ts), [page activity](../src/recentPageActivity.ts), [gallery](../src/PrettyPageGallery.tsx), [01.12 requirements](01.12-device-test.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| R01 | Every opening starts in the first category and List; use Modified on tested firmware. Only label Opened when actual native history is available; ignore inherited saved category/gallery defaults. | **In code:** default category/list and honest fallback exist. Genuine native history remains conditional on firmware access. |
| R02 | Keep Modified/true Opened across all dates, New notes on selected day and New pages by actual page-added metadata, not edit time. | **Implemented / device open:** Modified/native Opened remains honest; New notes uses validated noteCreatedAt from original FILE_ID, with no filesystem-birth fallback. New pages uses actual added-page metadata and the repaired native cache filename. |
| R03 | Today is top-right; date arrows/S01 apply to new notes/pages and reset pagination. | **In code:** date/Today wiring retained. |
| R04 | All categories offer the shared List and Page previews controls. Notebook-level preview omits “First Page”; exact page results retain their page number. | **In code:** shared gallery and exact-page labeling exist; actual preview/device acceptance remains. |
| R05 | Notebook-level rows/previews open last-viewed; page-level rows open the exact page and never silently substitute another page. | **In code:** distinct openPage behavior implemented; firmware navigation remains to verify. |
| R06 | Use nine-position 3×3 previews with first/previous/jump/next/last navigation, lazy visible-page rendering and bounded modification-aware cache. | **In code:** shared gallery and queue/cache exist. Non-notebook documents currently use labeled/type-icon fallbacks, not actual PDF page previews. |
| R07 | Retain usable Recent snapshots on return/failure and avoid unnecessary scans or handwriting indexing. | **Implemented / device performance open:** source caches retain usable results, metadata reads respond to source revisions, and New pages Retry remains local metadata-only work. Real cache latency, invalidation and recovery require device confirmation. |
| R08 | No local open-date/open-count tracker, no synthetic opens from modification times and no Most Opened substitute. | **In code:** inherited open-history reads/writes removed; native read or real Modified fallback only. |
| R09 | Delete exactly the retired `opened.json` from both plugin private and legacy cache locations, without touching native history or unrelated files. | **In code:** cleanup and retry-on-failure exist; actual permission/deletion/read-back on the device remains unverified. |
| R10 | Failures provide a usable retry while retaining Today in the header. | **In code / focused regression tested:** New pages now offers Retry, invalidates only the local metadata-read timer and reruns metadata-only indexing with PDF handwriting disabled. It preserves category, selected date, List/Previews and metadata criteria, without refreshing Home/network sources. Native runtime and physical recovery acceptance remain open. |

## SE — Search

Sources: [Search design](SEARCH_DESIGN.md), [Search screen](../src/supersearch/SearchScreen.tsx), [selector](../src/supersearch/SearchMode.tsx), [engine](../src/supersearch/engine.ts), [native bridge](../android/app/src/main/java/com/supersearch/SuperSearchModule.java).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| SE01 | Keep SuperSearch as the underlying integrated engine. Preserve All, files/folders, keywords, stars, handwriting, typed text, headings, dates/date mentions and annotation search. | **In code / native integration open:** categories remain in the shared Search screen; Stars shortcuts enter its Stars mode. The known native filename blocker is repaired under SE05; real source delivery and recognition still need acceptance. |
| SE02 | Home and results share the ordinary selector; compact Home displays the active icon, menu retains icon/text. Persist last ordinary mode. | **In code / native verification open:** shared selection and independent ordinary-mode retention remain. The Java allowlist accepts `search-mode.json` and native compilation passes in 01.15.274; actual save/restart persistence requires device verification. |
| SE03 | First submission runs immediately; Home input clears on departure/submission; retain native Search on a 200 ms hold. | **In code:** Home initialSubmit/query clearing and native entry are wired. |
| SE04 | Preserve useful query across compatible modes and rerun without a second submit. Empty Stars opens all starred pages. Dates does not inherit unrelated text. | **In code:** mode-change/selection logic remains; a Stars shortcut starts the same Search screen in Stars mode with an empty query. The metadata cache blocker is repaired, with native lookup acceptance still open. |
| SE05 | Read/index only relevant sources, reuse compatible caches and avoid unrelated OCR/historical scans for names and keywords. | **In code / native verification open:** type-aware paths remain and Java accepts `metadata-index.json` for metadata-only load/write. This repairs the known source blocker for Keywords, Headings, empty-query Stars and Recent New pages. Native compilation passes in 01.15.274; real cache round-trips and device behavior still require verification. |
| SE06 | Preserve meaningful content/document/image/page filters, folder scope, date range, close matching, recent queries and PDF/book handwritten annotations. | **In code / acceptance open:** controls and engine paths exist; accuracy/native file handling still require device acceptance. |
| SE07 | Distinguish writing dates from dates mentioned in content; show actual match reasons and activity dots in date-specific contexts. Numeric dates use fixed en-US MM/DD interpretation/display, with no user-facing date-order preference. | **Implemented / tested:** numeric parsing, Settings persistence and display use fixed en-US month/day; the date-order option is removed. Writing versus mentioned dates, reasons and activity dots remain separate. Real OCR/metadata delivery remains device open. |
| SE08 | Ordinary landing has no calendar. Dates/Filter use the shared S01 range picker, writing dots and Today; no task-only No due date. | **In code:** conditional date surface and shared window remain, including nested date selection from Filter / Sort. Data-dependent dots require native integration verification after SE05's repair. |
| SE09 | B35 opens relevant Filter/Sort options; applied chips have one-tap removal and Reset; irrelevant controls do not silently constrain a new mode. | **Implemented / tested:** metadata choices are reconciled against the current mode; hidden inapplicable criteria are cleared. Existing chips, one-tap removal and Reset remain. |
| SE10 | Search and Recent share List B36/Previews B38, gallery/pagination and equivalent terminology, typography, rows and filter/sort behavior; retain Search match excerpts/reasons. | **Implemented / tested; physical metrics open:** Search and Recent now share PrettyResultRow, platform font roles, List/Previews, gallery, metadata controls and Filter/Sort window. Search-specific excerpts/reasons and exact page targets are retained. |
| SE11 | Use readable scrolling lists and paginated preview grids; preserve first/previous/jump/next/last navigation. | **In code:** scrolling lists and nine-preview pagination replace the older fixed eight-result list. |
| SE12 | One tap opens exact matched notebook page; notebook/file-level results open their intended last view; folders open directly. | **In code:** exact notebook paths/pages and refusal to substitute are present; actual native navigation remains unverified. |
| SE13 | Page-based results show real saved notebook page previews, lazily and with modification-aware invalidation. Report document preview limitations honestly. | **Implemented within accepted capability boundary:** .note previews use the real renderer with lazy modification-aware caching. PDF/book/image results retain explicit type-icon fallbacks; actual document page thumbnails are not represented as implemented. |
| SE14 | Search gear opens the Search pane and returns to the same results. | Covered by navigation tests. Verify physical Back. |
| SE15 | Back/Close preserves origin and query context; picker/settings close before results. Preserve partial results and show usable permission/consent/error/retry states. | **In code / physical QA open:** Search remains mounted while shared Settings is open; Filter / Sort and library windows return to results, with nested folder/date controls handled first. Permission/consent/index feedback remains usable. Native Back/keyboard/stacking and saved preference propagation require acceptance. |

## M — shared native metadata sorting/filtering

Sources: latest explicit metadata approval in [Search design](SEARCH_DESIGN.md); [metadata helper](../src/prettyMetadataSort.ts); [controls](../src/PrettyMetadataControls.tsx); [native directory metadata](../android/app/src/main/java/com/dashboard/DashboardNativeModule.java).

All nine fields below are approved for applicable Search/Recent views. The current implementation repairs mode applicability, stale metadata request keys, original-creation fallback and persisted Search default-sort handling. Native data delivery and physical behavior remain acceptance checks.

| ID | Current requirement | Status and remaining work |
|---|---|---|
| M01 | Name sorting/filtering. | **Implemented / automated checks pass; device delivery open:** text comparison and matching are shared across applicable modes. |
| M02 | Last modified from actual file metadata. | **Implemented / automated checks pass; device delivery open:** actual file mtime is retained and source revisions invalidate loaded metadata. |
| M03 | Notebook created from validated original FILE_ID only; unknown filesystem birth is not an original-creation substitute. | **Implemented / automated checks pass; device delivery open:** validated native noteCreatedAt is used for sorting and New notes; filesystem birth is not substituted. |
| M04 | Page created from actual page metadata, only for applicable exact notebook-page results. | **Implemented / automated checks pass; device delivery open:** actual page date is offered only for applicable exact-page results. |
| M05 | File size using actual bytes, with numeric bounds entered in KB. | **Implemented / automated checks pass; device delivery open:** actual bytes and KB input bounds are retained. |
| M06 | Number of pages for notebooks. | **Implemented / automated checks pass; device delivery open:** recorded notebook page count is used only where applicable. |
| M07 | Handwriting last updated from recorded recognition/writing metadata, not fabricated file activity. | **Implemented / automated checks pass; device delivery open:** recorded handwriting timestamps are retained; absent values stay unknown. |
| M08 | File type sorting/filtering, including folder identity where applicable. | **Implemented / automated checks pass; device delivery open:** file type/extension and folder identity remain distinct. |
| M09 | Folder/path sorting/filtering. | **Implemented / automated checks pass; device delivery open:** parent path comparison and filtering are shared. |
| M10 | Ascending/descending; one additional metadata filter with appropriate text/numeric/date input; retain Search Best match/Newest first and existing scope/content/date filters. | **Implemented / tested:** applicable sort/filter fields, ascending/descending, typed bounds and the older Best match/Newest first preference coexist without hidden constraints. |
| M11 | Missing data stays unknown, sorts last in both directions and never satisfies an active value filter. | **Implemented / tested:** missing values sort last in both directions and fail an active value filter. Native metadata availability remains a device check. |
| M12 | Preserve default ordering/exact page navigation; sort before preview pagination; Recent stays within its existing source/category; new metadata choices are local to the visit. | **Implemented / tested:** temporary metadata choices no longer overwrite persisted Search Best match/Newest first. Sorting precedes preview pagination and retains exact navigation/category boundaries. |
| M13 | Use bounded on-demand native reads and existing index as read-only seed; no new persistent tracking store. Invalidate loaded metadata when source files/index change. | **Implemented / tested:** bounded reads reuse only fresh index seeds; request keys include source mtimes, sizes, index revisions and page metadata. There is no new persistent activity tracker. |

## I — artwork and privacy

Sources: [manifest](../assets/icons/manifest.json), [icon registry](ICON_REGISTRY.md), [approved mapping](../src/approvedIcons.ts), [asset generator](../scripts/generate_pretty_assets.py), [design standards](DESIGN_STANDARDS.md).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| I01 | Keep A01–A06 plus B01–B84: 90 SVGs/84 functional icon choices, exact existing artwork and manifest hashes. Qualify B84 as native-reference-derived. | **Verified inventory:** manifest count and IDs checked. Older 89/83 wording is historical and corrected at the registry entry point. Final device appearance is not verified. |
| I02 | Preserve B07 Planned versus B83 Recent; B82 All versus reserved B37; B79 Inbox/B80 custom lists/B81 information/B74 Completed. | **In code:** current registry/mappings contain the corrected assignments; complete screen usage review remains. |
| I03 | Preserve B05 Stars search/shortcut, B69 starred-page/Favorites artwork, B68 not-favorited state; icon approval does not authorize a native Favorites feature. | **In code:** mappings and destination distinction retained. |
| I04 | Keep B13 native date/task/calendar/search distinct from B49 external events; B64 is the overlap exception and may retain its approved dynamic rendering. Preserve B56 clear/B57 close, radio/checkbox meanings where applicable, List/Previews and navigation semantics. Settings binary preferences now use ON/OFF toggles; task destinations use the native selection mark, not radio artwork. | **Implemented semantic corrections / physical review open:** B49 identifies external agenda rows; B13 remains native date/calendar/task controls. Settings uses switches, task destinations use B79/B80/B63, and question-mark help uses the supplied native control pattern. No new SVG identity is invented. |
| I05 | Keep exact SVGs and licenses in package generation; no generic third view or unapproved artwork. Visually inspect the actual directional art, then verify physical size/touch behavior. | **Implemented package gates / device appearance open:** exact approved SVG generation/hash/license verification remains mandatory. Native preview rendering uses canonical/taught geometry; icon art and directional rotations remain unchanged. |
| I06 | No personal photos, handwriting, notebook/task/calendar content, mappings, account IDs, private URLs/tokens or configuration in public source, docs, releases or logs. Use synthetic examples; private runtime data stays in its intended integration/storage. | **Current changes reviewed / release gate required:** source/tests/docs contain synthetic data only, private recovery/account/keyword data stays on device, and package exclusions are retained. This does not claim a rewrite/audit of the entire repository history. |

## V — versions, packaging and acceptance

Sources: [version script](../scripts/versioning.py), [01.14 ledger](01.14-device-test.md), [01.15 review](01.15-device-test.md), [build workflow](../.github/workflows/build-supernote.yml), [published releases](https://github.com/bvmccune/MySuperPrettyDashboard/releases).

| ID | Current requirement | Status and remaining work |
|---|---|---|
| V01 | Preserve production rollback 00.11.137. | Verify version cycle and unique workflow number before packaging. |
| V02 | Embed actual version in plugin manifest/dashboard/package and `.snplg` filename; correct 257/258/259/260/262 to 01.14.BBB using original sources. Failed 261 has no package. Preserve original source/tag history. | **Verified release records:** corrected five release assets exist with the expected names; reconstruction workflow/ledger exists. No binary reinspection was performed in this audit. |
| V03 | Check TypeScript, app, native code, packaging, assets and privacy. | See DASHBOARD_REVIEW.md. Android compilation and package verification remain open. |
| V04 | Check Manta navigation, previews, To-do, visual fit and performance. | Device acceptance open. |

## Accepted boundaries — not a renewed implementation backlog

These are current scope decisions, not replaced requests to revive:

- Do not expand Quick Access search beyond existing Stars. General Search/category/saved-query/specific-symbol shortcut exploration is closed; retain the existing destinations and one-Stars/one-Calendar rule.
- Native Favorites is unsupported; do not substitute the Files folder. Existing pins can be edited/removed.
- Native Calendar-to-Today is a no-go on the tested path; the shortcut launches Calendar normally. Obsolete research controls stay out of Settings.
- Genuine native Recent history may be used if available; do not invent a replacement opens/counts database. Modified remains the honest fallback.
- Native Quick Access import is not wanted. Native Keywords-screen navigation and native Search prepopulation are not renewed work; integrated keyword search remains active.
- The current authenticated iPhone calendar pipeline stays. Two-way/native calendar synchronization, extra gesture research and landscape redesign remain deferred considerations, not approved implementation.
- Real PDF/book page previews remain an accepted capability limit; .note previews are implemented. Type-icon fallbacks are labeled honestly.

## Remaining acceptance

See [next device test](DEVICE_TEST_NEXT.md). Physical acceptance remains open.
