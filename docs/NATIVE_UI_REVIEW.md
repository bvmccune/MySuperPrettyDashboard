# Native UI reference and screen review ledger

> Current requirements and audited status: [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md). That register resolves conflicting older directions in this document; historical text is retained as context, not a second active backlog.

Status: active screen-by-screen review, beginning with the task due-date picker. No personal screenshots, notebook data or task details are stored here. All dimensions below are normalized proposals unless directly measured from a complete native screenshot. Ratification is separate from implementation and physical acceptance.

## Current typography correction

Google Sans Flex is limited to dashboard text. Every Supernote-modeled secondary screen and window must use Supernote's default fonts and corresponding native text sizes, including S01 and S02. This supersedes the older Google Sans Flex and estimated text-size clauses below, while retaining approved dialog geometry, controls and behavior. The historical point/reference-unit values document the previous implementation, not verified native metrics. Exact native font families and role sizes remain to establish and apply; the current code is not compliant yet. See the [reachable surface inventory](SCREEN_INVENTORY.md) and G04/H09 in [active requirements](ACTIVE_REQUIREMENTS.md). The plugin text-size control and old preference multiplier are removed independently of that migration.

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

## S01 — Task due-date picker — ratified 2026-12-10

Native evidence: existing private native photo shows a narrow portrait outline, no title/header, two adjacent month/year selectors with up/down triangles, muted adjacent values separated from the current value by thin rules, Monday-first grid, a filled circular selection, substantial footer breathing room, and equal wide outlined slightly rounded Cancel/OK buttons. Official To-do guide verifies B13-like calendar trigger and OK confirmation; official Calendar guide verifies month/year navigation. Native photo is cropped, so absolute width relative to full screen is not measurable. Official sources do not publish the exact font metrics.

Current implementation (265 source): width 62% of screen, width/height .70, body 17 times screen-based scale. User rejected the large calendar size. Ratified target: centered dialog width 54% of usable portrait screen, aspect ratio .70 (height 77.14% of screen width, about 58% of a 3:4 portrait screen). Compare to prior 62%: 13% smaller linear size and 24% less area at same ratio. Keep dialog geometry consistent for 4–6 week months; use a stable six-row grid region without showing out-of-month dates. Avoid scaling based on dashboard density or adding a title. Preserve readable regular-weight Google Sans Flex text, black/gray contrast, B28 previous/B27 next, thin square outer border and wide equal outlined footer buttons. Fit within available screen; never clip buttons or day targets. Dismiss handwriting keyboard for picker, restore parent draft on Cancel, commit only on OK. Today and No due date are explicitly approved SmartyNote-specific departures; use the reserved space below the grid without increasing dialog dimensions. User approved layout and both shortcuts with no additional feedback. S01 implementation updated to the ratified dimensions with fit-to-window cap, proportionate interior scale and stable six-row grid; physical verification remains pending.

## Review queue

| Screen | Status |
|---|---|
| S01 Task due-date picker | Ratified; implemented; awaiting CI and physical verification |
| S02 Add Task | Ratified; implemented; awaiting CI and physical verification |
| S03 Rename Task | Active — proposal |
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

## S02 — Add Task — ratified 2026-12-10

Official [To-Do App guide](https://support.supernote.com/Whats-New/the-to-do-app), Create a To-Do task: enter name, calendar icon at right, select date if desired, Add to create. The native device reference previously supplied shows an inline entry row within the To-do screen, clear-text control when populated and native handwriting input. SmartyNote intentionally uses a floating Add Task dialog because the dashboard quadrant has no permanent input row. Match native Edit Task dialog framing (centered regular-weight title, thin horizontal dividers, square outline, outlined Cancel and solid black Add aligned right). Retain the current 265 compact width target of 70% usable screen width; height content-based with no empty panel. Approximate reference-unit typography: 18 title, 17 input/action, 16 due-date label at 760 screen width, independent of dashboard density. Exact native metrics unavailable. B56 clear input only when populated; B13 calendar opens ratified S01; native handwriting autofocus where supported. Add disabled for empty/whitespace name or active/uncertain write. No list selector: create in Inbox even when no custom lists exist. Optional chosen date displayed under field in native-friendly US format rather than ISO (approved). Preserve draft across date-picker Cancel/OK; Add commits once with read-back verification; Cancel discards unsaved draft. User approved S02 without revisions. The existing 70% width, layout and controls are retained; the due-date label is now formatted as month name and day, and draft/date behavior has regression coverage. Use synthetic sample content only.

## S03 — Rename Task — proposed, awaiting ratification

Official To-Do App guide, Rename tasks: select task, tap the pencil, enter new name, tap OK. The previously supplied native Edit Task photograph shows a square outline, centered regular title, two thin horizontal rules, single prefilled text field with clear-text circle at right, right-aligned outlined Cancel and black OK, and handwriting keyboard. The native photo is cropped; its approximate width-to-height ratio is 1.9 and exact screen width/typography are unavailable. Proposed: match S02 width of 70% usable screen width, with native-like approximately 1.9 width/height at normal one-line content, generous padding, and no clipping when keyboard is open. Use the S02 regular Google Sans Flex typography (18 title, 17 entry/action at reference width 760), B08 contextual Rename trigger, B56 clear control, no calendar/list/delete controls, prefilled text with caret at end where supported, autofocus native handwriting input, disabled OK for blank name or active write. Cancel discards draft; OK renames existing task only, preserving date, list and notebook link. Return to dashboard after verified save. No unapproved application change until S03 ratification.

## Consolidated user design review (2026-12-10; supersedes individual approval cadence)
Perform the native-first, screen-by-screen reference comparison and design QA independently for every distinct screen, dialog and important state. This is an internal development requirement, not a sequence of user approval gates. After completing the review, present one consolidated visual review package with a consistent device-scale overview, readable detail views, approved SVG usages, key interactions, explicit deviations from native, and genuinely unresolved decisions. Provide a single opportunity to approve the entire proposal with exceptions; do not require individual confirmations for each screen. Preserve prior ratifications (S01 calendar and S02 Add Task) and all established functional, privacy, versioning and safety requirements. Do not silently change approved designs. Pending screens may be prepared and reviewed together; batch ratification is sufficient for implementation. Distinguish design proposals, implemented behavior, automated checks and physical device acceptance. Do not request new reference photos unless essential information is unavailable from official sources and existing references. No new application changes are authorized by this process change alone.

## Latest maintainer direction — consolidated review
Retain S01/S02 approvals; revise pending designs using native references without per-screen approval. S07 Quick Access uses contextual on-dashboard operations and Insert popup; remove management page and standalone edit/view-all; icon keyboard instead of labeled catalog. S08/S14 top-right Today, shared date navigation window. S15 dashboard search icon only; Search visual overhaul, shared result view controls and page gallery with Recent, shared range picker. Source comparison: repository 01.13 matrix explicitly records Today top-right in Recent, not a separate Events requirement. Earlier conversation search unavailable; do not state an unverified historic Events decision. Official To-do reorder reference https://support.supernote.com/Whats-New/the-to-do-app provides up/down directional artwork; B84 replicates outline up arrow and runtime rotations. No user-specific images in repo. Most Opened has no verified native source; local tracking explicitly rejected; native history remains no-go. Next consolidated review must include Search/Recent shared list and sort behavior, modal layouts/keyboard, and all remaining screens and functional states.

## Latest maintainer clarifications
Feasibility questions are not implementation authorization. No persistent open dates/counts or new history store. The inherited opened.json use is removed from the modified-files fallback. S07 visual correction: equal artwork height and equal gaps for Search/A01/B12; contextual controls inside selected shortcut tile, not header; B08 rename compact window plus icon-only keyboard, B31 Link type window modeled on native Move to, B47 delete, B84 Left–Up–Down–Right. The two-row layout inside a half-width tile is a space-driven implementation choice; retain the neighboring tile and validate tap targets. References: supplied private native task photo and header crop (not stored), official global search guide above, ETSI EG 202 116 §8.2.4.2 https://www.etsi.org/deliver/etsi_eg/202100_202199/202116/01.02.02_60/eg_202116v010202p.pdf and Microsoft keyboard interaction guidance https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-keyboard. Guidance supports spatial direction relationships and reading order; flattened order is an adaptation, not a standards mandate. No separate approval request for routine design. Full Search/Recent list/sort and remaining review outstanding.

Latest user correction: single-row selected shortcut same geometry, text truncation, native edit order Rename/Link/Up/Down/Left/Right/Delete. Verified rendered SVG B84 against enlarged native task photo: outlined arrow family matches, B21/B22 chevrons, B52/B53 line arrows and B43 object move do not. B84 is close replication not extracted asset; keep original artwork and use rotations. Existing five link types remain. Upstream SuperSearch main supports only Best match and Newest first. Shared native metadata sort/filter requested; no private open history and explicitly delete inherited opened.json on upgrade, exact file name only. Source changes pending CI and device verification. All prior photos remain private.
