# Native UI reference and screen review ledger

Status: active screen-by-screen review, beginning with the task due-date picker. No personal screenshots, notebook data or task details are stored here. All dimensions below are normalized proposals unless directly measured from a complete native screenshot. Ratification is separate from implementation and physical acceptance.

## Official reference index (checked 2026-12-10)

| Area | Official source | What is established / limitation |
|---|---|---|
| Manta / Nomad manual | [Download Manual](https://support.supernote.com/en_US/download-manual) | Lists V3.28.42; PDF URL https://ib.supernote.com/x2/X2_V3.28.42_EN.pdf could not be retrieved in this session. |
| Firmware | [Manta & Nomad changelog](https://support.supernote.com/changelog-for-manta-and-nomad) | Lists Chauvet 3.32.46 dated Dec 3, 2026; actual installed firmware not established. |
| To-do | [The To-Do App](https://support.supernote.com/Whats-New/the-to-do-app) | Native task selection, rename, immediate list selection, calendar icon and OK date confirmation, notebook link; official calendar and rename icon images inspected. Article updated Jun 26, 2024. Does not establish exact modal dimensions or font metrics. |
| Calendar | [Supernote Calendar](https://support.supernote.com/en_US/Tools-Features/1752821-supernote-calendar) | Month/year popup with directional arrows, week-start setting and calendar navigation. |
| Search | [Global Search Based on Categorization](https://support.supernote.com/organizing/global-search-using-categorization) | Category and format selection, results, sorting, display view and direct navigation. |
| Quick Access | [Favorites and Quick Access](https://support.supernote.com/organizing/favorites-and-quick-access) | Native shortcut interaction reference; does not change unsupported native Favorites API determination. |
| New Note / Recent / navigation | [Using the New Sidebar](https://support.supernote.com/en_US/Tools-Features/using-the-new-sidebar) | Native launcher, New Note, recent files popup and Quick Access. |
| Icons | [Introduction to the Toolbar](https://support.supernote.com/en_US/Tools-Features/introduction-to-the-toolbar) | Native toolbar semantics; exact approved local SVGs remain the implementation source. |

Older illustrated official manual indexed pages 112–113 (V3.24.38) describe task creation and contextual actions; full PDF unavailable in this session. Do not infer exact dimensions from search snippets. Use already supplied native device references to fill gaps; do not upload those images.

## S01 — Task due-date picker — proposed, awaiting ratification

Native evidence: existing private native photo shows a narrow portrait outline, no title/header, two adjacent month/year selectors with up/down triangles, muted adjacent values separated from the current value by thin rules, Monday-first grid, a filled circular selection, substantial footer breathing room, and equal wide outlined slightly rounded Cancel/OK buttons. Official To-do guide verifies B13-like calendar trigger and OK confirmation; official Calendar guide verifies month/year navigation. Native photo is cropped, so absolute width relative to full screen is not measurable. Official sources do not publish the exact font metrics.

Current implementation (265 source): width 62% of screen, width/height .70, body 17 times screen-based scale. User rejected the large calendar size. Proposed target, pending approval: centered dialog width 54% of usable portrait screen, aspect ratio .70 (height 77.14% of screen width, about 58% of a 3:4 portrait screen). Compare to prior 62%: 13% smaller linear size and 24% less area at same ratio. Keep dialog geometry consistent for 4–6 week months; use a stable six-row grid region without showing out-of-month dates. Avoid scaling based on dashboard density or adding a title. Preserve readable regular-weight Google Sans Flex text, black/gray contrast, B28 previous/B27 next, thin square outer border and wide equal outlined footer buttons. Fit within available screen; never clip buttons or day targets. Dismiss handwriting keyboard for picker, restore parent draft on Cancel, commit only on OK. Optional Today and No due date shortcuts remain proposed SmartyNote-specific departures, not native features verified by the reference. If retained, use the existing reserved space below the grid; no increase in modal dimensions. Do not change implementation until the screen design is ratified.

## Review queue

| Screen | Status |
|---|---|
| S01 Task due-date picker | Active — proposal |
| S02 Add Task | Pending individual review |
| S03 Rename Task | Pending individual review |
| S04 Move to | Pending individual review; current list reference and immediate move previously approved |
| S05 Delete Prompt | Pending individual review |
| S06 To-do selected row | Pending individual review; contextual actions/no reordering previously agreed |
| S07 Dashboard | Preserve approved 255 quadrant headers with B82; review remaining concerns only |
| S08 Seven-day agenda | Pending |
| S09 Event details | Pending |
| S10 New Note / template | Preserve approved preview; review only outstanding issues |
| S11 Quick Access management | Pending |
| S12 Quick Access editor | Pending |
| S13 Quick Access icon picker | Pending |
| S14 Recent Notes list and previews | Pending |
| S15 Search landing, results, filters and settings | Review individual states separately |
| S16 SymbolSearch and management | Review individual states separately |
| S17 Symbol teaching and retraining | Pending; original functionality, native conventions |
| S18 Task automation settings | Pending |
| S19 SmartyNote settings | Pending |

No broad screen redesign is ratified by this ledger. Record each accepted design and later actual device result separately.
