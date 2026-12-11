# Search and symbol integration — release acceptance checklist

> Current requirements and audited status: [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md). That register resolves conflicting older directions in this document; historical text is retained as context, not a second active backlog.

This is the development branch's acceptance checklist. Do not mark an item complete until its implementation and relevant regression checks pass. Device-dependent behavior requires Manta validation. Source implementation alone is not device validation.

## Search experience
- [ ] Search-type selection directly from the dashboard, within the expanded search box.
- [ ] Persist and restore the last selected search type across launches.
- [ ] Search-specific indexing and execution: select the appropriate source before querying; keyword and symbol lookups must not trigger unrelated handwriting recognition or historical scanning.
- [ ] Unified results across search types, with consistent list and lazy-loaded page-preview modes for page-based results.
- [ ] Consistent native-style search screens: shared navigation header, approved typography, spacing, dividers and navigation.
- [ ] Dedicated symbol management screen, separate from ordinary search.
- [ ] Descriptive symbol names and descriptive native keywords, with stable internal IDs and compatibility with existing metadata.
- [ ] Independent per-symbol keyword registration and task automation settings, including search inclusion and destination list.
- [ ] Separate historical scanning and index maintenance; explicit progress, cancellation and safe registration.
- [ ] Preserve native Search through dashboard search-button long-press.

### Search acceptance details
- [ ] Support the native categories (file, keyword, star and handwriting) and integrated SuperSearch categories: All, folders/file names, handwriting, typed text, keywords, headings, starred pages, dates, date mentions, handwritten PDF/book annotations, and custom symbols. Preserve existing document, picture and page filters; retain scope, date range, sorting and close-match controls.
- [ ] Use the same search-type selector on the dashboard and results screen; changing type on results must not require returning Home. Provide type-appropriate input, including selection of a taught symbol instead of typing its keyword.
- [ ] Search results for keywords, symbols, handwriting, stars, headings and dates must show actual page previews, not generic document thumbnails, using the existing Recent Pages preview design and navigation. Load previews only in preview mode and for visible results; selecting a result opens the correct notebook page.
- [ ] Expand the right-half search box into the retired launcher space. Selector stays inside it; no extra dashboard rows, resized quadrants, or moved New Note. Submit on the first tap.
- [ ] Ordinary search must not expose teaching, task routing, conversion or index administration as primary controls. Keep SuperSearch as the underlying engine rather than a separate visible product experience.
- [ ] Preserve search history. Date activity dots belong only in date-specific views, not the ordinary search landing. Do not confuse date of writing with a date mentioned in handwriting.
- [ ] Make native keyword names intuitive and visible in native search, not merely descriptive UI labels hiding SS0001-style metadata. Preserve older registrations safely.
- [ ] Symbols excluded from native keyword registration but included in symbol search remain findable through the private index; task-only symbols can be excluded from both. Changing a setting must not silently remove unrelated or manually added metadata.

## Symbol recognition and conversion
- [ ] Teach custom symbols; display their own taught shape.
- [ ] Efficient systemwide recognition during handwriting, with opt-in and safe lifecycle.
- [ ] Discover symbols in existing notebooks using incremental, cached scanning.
- [ ] Persistent digital symbol conversion for newly recognized handwriting; verify SDK capability, exact source stroke identity, replacement persistence and undo/rollback behavior before enabling.
- [ ] Persistent digital conversion of recognized historical symbols, with explicit opt-in, safe notebook backup/recovery and verified replacement; never modify unrelated strokes.
- [ ] Independent conversion preference; metadata and task routing must not require conversion.
- [ ] Task creation from recognized symbol plus associated highlighted handwriting; due today, correct configured list, linked notebook/page, duplicate prevention; historical scans must not create tasks.
- [ ] Reconcile stale plugin-owned metadata conservatively without deleting unrelated keywords.

### Symbol and task acceptance details
- [ ] Teach, name, edit, retrain and remove individual symbols; display the user's actual taught shape in search and configuration.
- [ ] Per-symbol settings independently control recognition, search inclusion, native keyword registration, digital conversion and task routing. A symbol may be used only for tasks, only for search, or for both.
- [ ] Verify actual persistent standardized symbol replacement, not merely an overlay, icon or keyword. Test reopening the notebook and searching converted symbols; avoid duplicate conversion or duplicate tasks.
- [ ] Historical conversion must work on existing supported notebooks, not just live pen events. Provide explicit control and clear scope; retain original handwriting if verification fails.
- [ ] Verify task gesture usability with highlight first, then task symbol, including multiline handwriting; native lasso is not required. Task creation requires the associated handwriting, due today, correct list and notebook/page link.
- [ ] Keep recognition and indexing device-local; use incremental updates and measure latency, battery and storage impact. No personal notebook content or examples in repository or package.

Capability correction: a manually drawn enclosure is not a supported task-creation gesture. The unused enclosure-hint stub and its runtime clear hook have been removed. The active workflow remains highlight first, then the assigned symbol. Region-selection parsing remains in the task-preview path; it does not provide a manual-enclosure trigger. Enclosure support is not an additional active requirement.

## Dashboard task creation
- [ ] Add New task action beside To-do View all in the existing header; preserve header height, quadrant dimensions and existing View all navigation.
- [ ] Open a native-style creation screen with task name, optional due date and native destination list; use the existing date picker. Save to the connected Supernote account, verify creation, refresh dashboard tasks, and prevent duplicate submissions after uncertain responses. Use the approved New Task icon.

## Design and packaging
- [ ] Starry Night plugin launcher; remove Starry Night Home Screen shortcut.
- [ ] Home Screen gear opens plugin settings.
- [ ] Preserve existing Home Screen quadrants, clock, typography, expanded search box, New Note button position and spacing; no unsolicited layout changes.
- [ ] Use the approved A01–A06 and B01–B78 icon manifest; do not independently design replacement icons. Use only maintainer-supplied final artwork, not generic libraries, generated glyphs or substitute artwork.
- [ ] Approved collection integrated and verified when supplied; no private assets or personal content in public repository/package.
- [ ] Preserve search query clearing when leaving dashboard search.
- [ ] Run automated regression, type checks, packaging and independent validation; use current 01.13.xxx device-test convention.
- [ ] Validate on Manta firmware (Chauvet 3.32.46), including actual navigation, previews, indexing latency, recognition accuracy, persistence, task routing and safe conversion. Keep production unchanged until approved.

## Release gate
All requirements remain open until verified or explicitly deferred by the maintainer. The [batch 13 acceptance matrix](01.13-device-test.md) records the latest review, evidence and blockers; it supplements, rather than replaces, this checklist. Record test evidence and limitations against the corresponding checklist item. Do not treat partial scaffolding or a successful package build as proof that device functionality is complete.

## Safety and device validation
- Live conversion remains opt-in and requires observed pen-motion events, a quiet pen, stable page identity and a verified original backup. Conversion must stop on a new pen-down or changed context. In-memory replacement is saved before disk verification. Closed-note conversion uses a staged copy and verified original recovery file.
- Device-dependent SDK behavior, highlighting geometry, historical staging, keyword metadata, and handwriting recognition must be checked on a disposable notebook before enabling writes on valuable notebooks. No source or automated test is evidence of a completed device test.

## Device test batch 13
- Build 231 was physically tested and reported failures. Preserve its immutable version `01.12.231` and production rollback `00.11.137`.
- Subsequent GitHub build numbers (232 onward) belong to device-test batch 13, `01.13.BBB`. Do not increment the middle number for each CI run. Advance only after another physical test batch.
- Native Favorites is unsupported until a verified navigation mechanism exists; do not open a generic Files folder as if it were Favorites.
- Verify startup, Settings → Symbol management, adding a symbol, historical scan, highlight-to-task routing, shared previews, and shortcut edits before claiming physical acceptance. Device test screenshots and handwritten samples remain private.

Latest overrides: use the separate Jellyfish launcher and compact icon-only Home search type; ordinary Add Task defaults to Inbox with no list selector; Quick Access uses contextual dashboard actions, header Insert, icon-only keyboard and no secondary management page; native-style shared date windows and list/gallery controls across Search and Recent. Manifest now includes A01–A06, B01–B84; retain exact art and verify B84 visually. Use 01.15.BBB for this review cycle; prior version references are history. Shared list/sort audit and remaining functional/device acceptance remain required.

Latest override: no local open-date/open-count history, including inherited opened.json. Native metadata only. Exploratory questions are research, not authorization. Verify A01/B12 equal visual size and gaps. Quick Access contextual editing actions belong inside the selected tile; B31 opens native Move to-style Link type popup. No management page. Preserve name/icon on link changes and verified preference writes. Full visual and functional validation is still required.
