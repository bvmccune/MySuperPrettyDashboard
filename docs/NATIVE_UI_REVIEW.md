# Native UI reference and screen review ledger

[ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md) is the current request/status register. This ledger records references, ratified geometry and the remaining consolidated visual review. A ratified design, source implementation, automated check and physical acceptance are different evidence. No personal screenshots, handwriting, notebook data or task details are stored here.

## Current review scope and typography

Review every distinct page, window and important state internally, then present one consolidated candidate with readable details and explicit unresolved differences. The maintainer's later explicit navigation instructions authorize the current page/window and Settings restructuring; the older per-screen approval cadence is retired. Preserve S01/S02 ratifications and other approved behavior. Reference dimensions are proposals/normalized targets unless directly measured from a complete native screenshot.

Google Sans Flex is limited to dashboard text. All Supernote-modeled secondary pages and windows, including S01/S02, require Supernote's default fonts and native role-specific sizes. Current reachable secondary source inherits the device/platform family instead of forcing Google Sans Flex. Exact native-app family/role metrics and physical parity are **still open**; existing approximate sizes are not verified native measurements. The old text-size setting and saved multiplier are removed independently. See G04/H09 and the [reachable surface inventory](SCREEN_INVENTORY.md).

## Official reference index — historical check on 2026-12-10

These entries preserve the earlier reference check; they are not a fresh claim about the latest firmware or the device's installed version.

| Area | Official source | Evidence recorded at that check / limitation |
|---|---|---|
| Manta / Nomad manual | [Download Manual](https://support.supernote.com/en_US/download-manual) | Listed V3.28.42; the [linked PDF](https://ib.supernote.com/x2/X2_V3.28.42_EN.pdf) could not be retrieved in that session. |
| Firmware | [Manta & Nomad changelog](https://support.supernote.com/changelog-for-manta-and-nomad) | Listed Chauvet 3.32.46 dated Dec 3, 2026; actual installed firmware was not established. |
| To-do | [The To-Do App](https://support.supernote.com/Whats-New/the-to-do-app) | Task selection, rename, immediate list selection, calendar/OK date confirmation and notebook links; official calendar/rename icon images were inspected. Article update recorded as Jun 26, 2024. Exact modal/font metrics were not established. |
| Calendar | [Supernote Calendar](https://support.supernote.com/en_US/Tools-Features/1752821-supernote-calendar) | Month/year popup, directional arrows, week-start setting and navigation. |
| Search | [Global Search Based on Categorization](https://support.supernote.com/organizing/global-search-using-categorization) | Categories, formats, results, sorting, view selection and direct navigation. |
| Quick Access | [Favorites and Quick Access](https://support.supernote.com/organizing/favorites-and-quick-access) | Native shortcut interaction reference; does not change the unsupported native Favorites API determination. |
| New Note / Recent / navigation | [Using the New Sidebar](https://support.supernote.com/en_US/Tools-Features/using-the-new-sidebar) | Native launcher, New Note, recent-files popup and Quick Access. |
| Icons | [Introduction to the Toolbar](https://support.supernote.com/en_US/Tools-Features/introduction-to-the-toolbar) | Toolbar semantics; the approved local SVGs remain the implementation source. |

Indexed older-manual pages 112–113 (V3.24.38) described task creation/contextual actions; the full PDF was unavailable in the prior session. Do not derive exact geometry from snippets. Already supplied private native photographs/crops and the latest Settings screenshot fill reference gaps, but are not copied into the repository or release.

## S01 — task due-date picker — ratified 2026-12-10

The supplied private native reference shows a narrow portrait outline without title/header, adjacent month/year selectors with up/down triangles, muted adjacent values separated from the current value by thin rules, a Monday-first grid, filled circular selection, footer breathing room and equal wide outlined slightly rounded Cancel/OK buttons. The photograph is cropped, so absolute width relative to the device screen is not measurable. Official To-do/Calendar sources establish the interaction, not exact typography or modal dimensions.

The earlier 265 source used 62% screen width and .70 width/height and was rejected as too large. The **ratified target is centered 54% of usable portrait width with .70 width/height**, capped to fit available space. This is approximately 58% of a 3:4 portrait screen's height. Keep a stable six-row region for all month lengths without out-of-month dates, B28 previous/B27 next month/year controls, thin square outer border, regular native typography and equal wide outlined footer buttons. Never clip the footer or day targets and do not scale from dashboard density.

Today and No due date are approved SmartyNote additions within the existing reserved area, without increasing the dialog dimensions. Dismiss handwriting input while open, preserve the parent draft on Cancel, and commit only on OK. Non-task date windows omit No due date. The later font correction replaces the old Google Sans Flex clause without changing ratified geometry or behavior.

Geometry and draft/cancel/save paths are in source and preceded the current navigation follow-up. Exact font/role sizes, physical dimensions, month/year interaction, all month lengths and keyboard restoration remain to verify on device.

## S02 — Add Task — ratified 2026-12-10

The official To-do creation flow uses a name field, calendar trigger, optional date and Add. The private native reference includes clear text and handwriting input. SmartyNote intentionally uses a floating window because its dashboard quadrant has no permanent task-entry row.

Retain the approved 70% usable-width, content-height window: square outline, centered regular title, thin horizontal dividers, single name entry, B56 clear only when populated, B13 opening S01, outlined Cancel and black Add aligned right. Request handwriting autofocus where supported. Show optional due date in friendly US month/day form and keep ISO only in data.

Create in real native Inbox even if there are no custom lists; no list selector. Disable blank/inflight/uncertain Add, preserve the draft across S01 Cancel/OK, commit once with read-back verification, and discard unsaved draft on Cancel. Existing 18/17/16 reference-unit text sizes are historical implementation estimates, not the governing native metrics. The typography correction applies here too. Layout and date-label behavior are implemented; physical input, verified task delivery and native typography remain open.

## S03 — Rename Task — implemented; physical visual review open

The official flow is select task, pencil, name, OK. The private Edit Task photo shows a square outline, centered regular title, two thin rules, prefilled field with clear circle, outlined Cancel, black OK and handwriting input. It is cropped; approximately 1.9 width/height is a reference estimate, not an exact native measurement.

The current compact source uses the S02-related 70% width, B08 trigger, prefilled name, B56 clear and Cancel/OK. Preserve due date, list and link; disable blank/inflight writes and verify rename. Avoid clipping with handwriting input. Exact padding, role sizes, physical height and native comparison remain in the consolidated review. This pending visual refinement does not revive an individual approval gate or authorize unrelated behavior changes.

## Current navigation and Settings specification

The current explicit navigation direction keeps **five secondary page groups**: seven-day events, Recent, Search, plugin Settings and New Note/Templates. Symbols and Stars are modes of Search. Home remains the dashboard. Native app/viewer launches are external destinations.

| Surface | Current treatment and source status | Native/device review still needed |
|---|---|---|
| Plugin Settings | Full page with persistent left Calendar/To Do Sync/Search/Symbols/About rail, dotted separators, selected state, solid vertical divider and right content pane | Compare against supplied native Settings reference; verify fonts/sizes, scrolling and category/keyboard behavior |
| Search preferences | Content pane in plugin Settings → Search, opened by ordinary Search gear; returns to mounted results | Query/scope/view preservation, preference propagation, maintenance cancellation and restart |
| Global symbol preferences | Content pane in plugin Settings → Symbols, opened by Symbol search gear; recognition and automatic-task controls with library launcher | Master/per-symbol independence, persistence and accurate task state/counts |
| Symbol library | Floating native-style management window from Search selector or Settings | Native spacing, parent context and failure recovery |
| Symbol teaching/retraining | Dedicated floating drawing window over library/editor | Actual pen input, capture area, keyboard and busy/cancel behavior |
| Individual Symbol settings | Settings right pane with independent switches, clean output, direct Rename/Edit/Delete and child drawing/route windows | Options/routing independence, draft return, native storage recovery |
| Search Filter / Sort | Shared Search/Recent `PrettyWindow` at .76 width/.8 height with Close/Done; folder scope remains a local pane and date selection a nested S01 window | Back order, no hidden constraints, results/context preservation and usable consent/error states |
| Event details | Floating read-only window from Home or seven-day agenda | Native sizing, rich-field scrolling, agenda/date context and physical stacking |
| Stars | Existing Search screen in Stars mode | Actual metadata-backed results after native allowlist repair |
| Linked-task failure | Native information Prompt/OK as explicitly requested | Return to task context without opening an unverified target |
| Dashboard load/render error | Exceptional root fallback with Settings access; **derived safeguard**, not a normal page group | Recovery remains possible even when Home cannot render |

The current Settings/symbol/prompt changes are recorded in [release verification](RELEASE_VERIFICATION.md) and the [screen inventory](SCREEN_INVENTORY.md). The 01.15.274 evidence is historical. Native pen capture and SDK task/conversion fixes are implemented; physical success still requires the next Manta test.

## Review queue

The IDs are retained for continuity; retired pages are represented by their current replacement surface, not a request to restore them. This is an internal consolidated review queue.

| ID / surface | Current status and remaining review |
|---|---|
| S01 Task due-date picker | Ratified geometry/interactions implemented; exact native typography and physical acceptance open |
| S02 Add Task | Ratified geometry/interactions implemented; actual native input/delivery and typography open |
| S03 Rename Task | Current compact window; implementation complete; exact physical dimensions/keyboard fit open |
| S04 Move to | Current-list reference and immediate move approved; window proportions/native behavior unverified |
| S05 Delete Prompt | Current B81/native-style confirmation; physical layout/deletion verification open |
| S06 To-do selected row | Contextual actions/no reordering retained; actual tap targets and selection review open |
| S07 Dashboard | Preserve approved headers, optical Search/A01/B12 spacing and fixed-size one-row Quick Access controls |
| S08 Seven-day agenda | Full page, equal arrows, top-right Today and S01 date selection; physical fit open |
| S09 Event details | Floating window; read-only content and origin/context review open |
| S10 New Note / Templates | Preserve approved preview and active flow; typography/native creation acceptance open |
| S11 Quick Access contextual controls | Separate management page retired; review original-size selected tile and neighbor movement |
| S12 Quick Access editor | Compact create/rename/link windows; inactive full-screen branches removed; keyboard/persistence review open |
| S13 Quick Access icon picker | Icon-only keyboard with all 84 choices; no labeled/searchable catalog; physical targets open |
| S14 Recent List/Page previews | Shared controls/gallery/Filter window and local New pages Retry implemented; shared rows/sort fixes implemented; native retry/data acceptance open |
| S15 Search | Results page, Filter / Sort window and shared Settings pane; review each state and return path |
| S16 Symbol search/library | Search mode plus library window, not extra full-screen management; physical recognition/search failures remain |
| S17 Symbol teaching/retraining | Floating drawing window; pen input and persistence need real-device acceptance |
| S18 Task automation settings | Global controls in Symbols Settings pane; per-symbol route in editor; real workflow remains open |
| S19 Plugin Settings | New persistent category rail/right pane; reference comparison and connection/return behavior open |

## Directional artwork, data and release boundaries

B84 was visually compared with the enlarged private native task reference. It replicates the native outline arrow family; B21/B22 chevrons, B52/B53 line arrows and B43 object-move artwork are not interchangeable substitutes. It is a close native-reference-derived replica, not an extracted native asset. Keep its source and use rotations.

The latest Quick Access order is **Rename, Link type, Up, Down, Left, Right, Delete in one row inside the unchanged tile**. The former two-row/spatial-order adaptation is retired. Keep all five supported destinations, exact-page/folder browsing and the singleton Calendar/Stars rule. A link example never authorizes changed destination semantics.

Native metadata sort/filter fields are explicitly requested in Search/Recent. No local opens/counts tracker or Most Opened inference is allowed; retain true Modified when native history is unavailable. Delete only the retired `opened.json` in the two intended cache locations. The metadata/search-mode filename allowlist mismatches are repaired in current source, with native integration still unverified.

Current navigation, platform-font inheritance, singleton, cache and cleanup changes have their own passing record: [01.15.274](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.274), application source [`fe74e71e6c7bf8287812256ce66d99e246c3b174`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/fe74e71e6c7bf8287812256ce66d99e246c3b174), [independent validation 143](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663126) and [native build 274](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663106). The 01.15.272 evidence remains historical. No new physical review, native typography measurement or production acceptance is implied. The consolidated visual package must still cover real states, keyboard behavior, shared Search/Recent rows/sort, approved artwork and unresolved native limitations. All reference photographs remain private.
