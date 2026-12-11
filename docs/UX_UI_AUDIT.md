# SmartyNote UX/UI audit — batch 13

> Current requirements and audited status: [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md). That register resolves conflicting older directions in this document; historical text is retained as context, not a second active backlog.

Baseline: build 01.13.251, commit 413e8b783c865dd7f21d42083f261a49156a70f0. Reviewed Home, agenda/event details, New Note, To-do create/edit/date/link, Quick Access list/editor/browser/reorder/icon catalog, Recent, Search/filter/date/scope/settings, plugin Settings, Symbols management/teaching/settings/task routing/scan/recovery, and shared components. Compared with DESIGN_STANDARDS, DASHBOARD_DESIGN, SEARCH_DESIGN, ICON_REGISTRY and search-symbol-release-checklist. Source/interaction audit only; no firmware visual test. Build 251 passed independent validation and package workflow, not physical acceptance.

## Prior feedback — individual disposition

| ID | Feedback | Audit disposition |
|---|---|---|
| D13-01 | Favorites opens folders | Unsupported; retired native destination, no folder substitute. Existing shortcut remains editable/removable and visibly marked unavailable. Not a pass. |
| D13-02 | Too many edit clicks | Direct 200 ms hold from dashboard and list; one-tap pencil from list and management. Separate hit targets. |
| D13-03 | Icon picker poor UX | Compact suggestions plus all 78 approved icons searchable by name/ID. Enlarge tiles, artwork and text, add clear and no-match state. Physical legibility open. |
| D13-04 | Quick Access UX | Add/launch/edit/reorder/remove separated; return to originating full list after edit/cancel. Folder entry uses B22. Retain 30-pin storage and exact overflow accounting. |
| D13-05 | Reload on return | Calendar central 5-min policy; tasks shared 60-sec verified session cache and in-flight requests across Home remounts; recent 30-sec cache and creation metadata 60-sec cache. Notes no longer wait for network requests. |
| D13-06 | Calendar research in Settings | Remove obsolete firmware/launcher research wording and task-link diagnostics; retain connection status and ordinary help. |
| D13-07 | First Page label | Shared Tile labels exact page hits only; notebook preview opens last viewed page and omits label. |
| D13-08 | Today top right | Recent header Today resets day and pagination; no Refresh substitute. |
| D13-09 | Expand Home Search | Search fills remaining right-hand space; New Note fixed adjacent; no Starry Night Home shortcut. |
| D13-10 | Search needs second tap | Home passes initialSubmit/query/type/symbol; initial search runs on source readiness. |
| D13-11 | Search settings design | Shared black header, Google Sans Flex, approved radio/checkboxes, dotted rules. Remove visible SuperSearch branding from OCR prompt. |
| D13-12 | Search vs Recent previews | Same PageGallery/pagination, 9 previews and 8 list results per group. Grid error feedback. Actual saved notebook page renderer; non-notebooks use approved fallback, not actual PDF previews. |
| D13-13 | Home symbol dropdown | Shared selector with taught shape/name; compact icon scaled to field. |
| D13-14 | Symbols from plugin Settings | Direct Symbol management entry, same component as Search. |
| D13-15 | Redundant filter/sort | Per-mode content filters, direct folder scope, date semantics, applicable close-match controls; hidden scope reset on mode switch. |
| D13-16 | Symbol settings crash | Fixed invalid RN text, render/teaching/scan regressions. Increase typography, recognition checkbox; remove duplicate heading/save action. Device pen and storage still unverified. |
| D13-17 | Auto task failed | Simulated complete gesture->OCR->cloud payload/journal/readback passes. Actual pen, cloud sync, exact link and duplicate behavior still unverified; prior failure not a pass. |

## Additional screens
- Home: preserve proportions, no scrolling, clock/brand/status order, headings and quadrant actions. Avoid remounting measured calendar rows solely due to retrieval timestamp. Validate actual fit, hit targets and long titles.
- Calendar: retain agenda, read-only feed, overlap indicator and distinct date arrows. No native Today automation or event creation.
- To-do: native list, direct title/due edit, New Task right of View all, native list and optional date, shared font and B21/B22 date arrows. Verify sync and cached/stale states.
- New Note: B58/B59 radio and B56 clear replace drawn controls. Template previews explicitly schematic, not verified native bitmaps. Keep Cancel/Create.
- Quick Access: separate pencil and launch targets, compact suggested icons, exact approved artwork and destination/page choices. Reorder remains tap-select/tap-place, not an invented drag gesture. Check physical legibility.
- Recent: Today, three categories, common pagination, actual page labels. Open history inaccessible on current firmware; labeled Modified fallback, not native history acceptance.
- Search: scoped browsing, date reasons, per-mode controls, lazy previews, visible grid errors. PDF/book annotations not printed text. Actual PDF page thumbnails are not implemented. Check back/close behavior, accuracy and speed.
- Settings: remove diagnostic button, shorten navigation guidance, preserve secure connections, font size, Symbols and attribution. Further simplify connection setup/status separation after visual review. Legacy unreferenced picker code must not become a Favorites replacement.
- Symbol management: direct tap/hold to edit, approved Insert, recognition/task checkboxes, scope, scan/cancel and recovery. Teach with one Save action. Further separate advanced maintenance from routine editing and reduce jargon; retain confirmations and independent options.
- Shared design: black headers, Google Sans Flex, monochrome states, approved artwork. Remaining legacy typography, spacing, text-only controls and color variations require optical review. B65 go-to-page and clear/date-control consistency require further audit. Package icon allowlist is not a semantic audit.

## Refresh policy
Calendar checks every 5 minutes while active, on resume if stale, explicit Refresh or credential change. Existing data stays painted. Tasks reuse verified session cache for 60 seconds (audit default, not an explicit user choice); active Home checks once per minute and on resume, explicit Refresh or mutation. No second task database. Stale failed reads labeled, guarded writes. Recent paths 30 seconds, creation metadata 60 seconds; on Home entry/resume when stale or explicit Refresh, independently of network; no periodic note walk just to update tasks. New Note invalidates only note metadata. Cold process restart may still read encrypted disk cache. Device timing/battery not measured.

## Release gate
All D13 rows accounted for, not all accepted. Favorites and native open history unsupported, no silent substitute. Real firmware testing necessary for layout, gestures, cloud sync, search previews, safe conversion and persistence. Do not claim device readiness solely from CI. Remaining PDF preview and other unresolved features must be reconciled with maintainer.

## Follow-up: screen-depth review
User accepted native Favorites no-go, requested removal from new destinations, and explicitly approved the current New Note preview. New rule: one functional secondary screen with an optional settings/editor; no third-level full screens. Direct Quick Access management delete with inline confirmation, editor confirmation stays on same screen, destination browse retains editor header, symbol management expands within plugin Settings, advanced symbol maintenance collapses in place, retraining uses an embedded drawing area, Search filter date and folder controls expand inside Filter / Sort, task due dates expand inside New/Edit Task (direct due-column shortcut still opens its single picker). New Note source and preview unchanged. Agenda event details expand in place; Home event tap remains one detail screen. Date-mode selection expands on Search, filter dates and folders within Filter / Sort. OCR permission/consent remains an exceptional necessary prompt, not a navigation level. Native screens are outside plugin layout control. Two prior CI failures corrected (cached task result reference and Stars test selector). No physical layout claims.

## Focused Search audit
Findings: selecting a search mode cleared useful text and required repeat submission; each date/scope change could trigger another index refresh; filter state disappeared after results; Symbols management was hidden behind a hold and gear behavior varied by mode; PDF consent replaced the entire results page; physical Back bypassed settings; folder/period refinement had redundant controls. Implemented compatible query carry-over and automatic star/symbol lookup, visible removable filter chips, reset, one compatible source refresh per visit, stable gear/settings plus explicit symbol management, in-place symbol editors, inline consent, permission retry and delegated Back. Date/folder selection already inline; existing shared preview/gallery retained. UI validation and physical E Ink fit pending.

Search source-level refinement: no additional full-screen symbol editor or nested management screen from settings. Added actual screen regression tests for filter reuse/removal, query carry-over, back navigation and permission retry. Source tests still await CI.
