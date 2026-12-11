# Search and symbols design

[ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md) is the current requirement/status register. This document replaces older inline-only, dedicated full-screen settings/management and repeated individual-approval prescriptions with the latest navigation rules. See the [reachable surface inventory](SCREEN_INVENTORY.md) for actual entry paths.

## Search page and shared results

Use integrated SuperSearch as the underlying engine, without a separate visible product. Search is one secondary page group with ordinary, Symbols and Stars modes. Home's ordinary field and results share the ordinary type selector; A01 Jellyfish separately enters Symbols. Symbols is not an ordinary dropdown item. Preserve the last ordinary mode independently, submit on the first tap and clear Home's input on departure/submission. Keep native Search on a 200 ms hold. Stars shortcuts enter this same Search screen in Stars mode with an empty query; no duplicate starred-pages page is required.

Google Sans Flex is dashboard-only. Search, Recent, Settings, windows, menus and shared controls require Supernote's default fonts and native role-specific sizes. Current reachable secondary code inherits the platform/device family rather than forcing Google Sans Flex. Exact native-app typeface, sizes and physical parity remain unverified. The text-size setting and saved multiplier are retired; approved S01/S02 geometry is unchanged.

| Mode or result | Artwork and semantics |
|---|---|
| All/general | B16 |
| Files/folders | B02 folder, B15 notebook, B70 document, B72 image-type file; B26 exact notebook page |
| Keywords | B09; preserve integrated keyword lookup |
| Symbols | A01 for category; actual taught shape for an individual symbol or occurrence |
| Stars | B05 for search/destination; B69 filled star for pages containing handwritten stars |
| Headings | B45 |
| Dates/date mentions | B13; distinguish writing dates from dates mentioned in content |
| Handwriting | B51 |
| Typed text | B24 |

Preserve document, picture, page and PDF/book annotation search. Execute/index only the relevant source; file names, keyword and symbol lookups must not trigger unrelated handwriting recognition or historical scans. Reuse compatible caches during query/filter/sort refinement; refresh explicitly or when source requirements change.

Mode changes preserve a useful query between compatible text modes and run it without another submit. Empty Stars searches starred pages. Selecting a taught symbol runs cached occurrence lookup immediately. Dates and Symbols must not inherit unrelated text. Ordinary landing has no calendar; date controls belong to Dates or Filter / Sort.

Search and Recent use the same B36 List/B38 Page previews control, gallery and pagination, equivalent terms and corresponding row/filter/sort behavior. Search retains match excerpts and actual reasons. Use readable scrolling lists and nine-position 3×3 preview groups, with B54 first, B21 previous, jump, B22 next and B55 last. B37 is not a third view. Use actual notebook-page renderings, lazy-load visible previews and invalidate them by modification time; do not describe type icons for PDF/book/image files as real document-page previews.

Notebook-level results open the intended last view; exact-page matches open that verified page without silent substitution; folders open directly. Notebook previews omit redundant “First Page” text while exact-page results keep their page number. Sorting happens before preview pagination.

## Filters, dates and transient feedback

B35 opens a **floating Filter / Sort window over results**. Search and Recent share `PrettyWindow` at .76 width/.8 height with Close/Done and native Back handling. The parent Search page remains mounted with query, scope, results and display state. Keep applicable content/document/image/page filters, folder scope, date range, close matches and sorting. Show applied filters on results with one-tap removal and Reset; incompatible hidden criteria must not silently constrain another mode.

Scope browsing stays within the filter flow, with clear folder entry, Up/root boundaries and cancellation. Search date/range selection uses the shared S01 window: first/last date, writing-activity dots where real data supports them, Today and the shared geometry/arrows/footer. Omit task-only No due date. Dates are not a permanent calendar on ordinary Search. B10 is reserved for specific-date shortcut semantics, B13 for native date/search and B49 for external calendar events.

Back closes the active nested picker before the filter window; closing the filter window returns to the same results. Consent, permission, progress and failure messages stay in their relevant flow. Preserve verified partial results, provide file-permission retry, avoid unresolved hidden consent prompts, and cancel/settle active maintenance safely when leaving. These recovery details implement the requested navigation coherently; they are not additional normal page groups.

B56 clears editable text; B57 closes the appropriate window/page or removes a filter chip. B63 indicates dropdown selection, B58/B59 single choice and B60/B61 multiple choice. B83 identifies recent queries; B07 is Planned. B22 also enters folders/destinations. B62/B52/B53 remain reserved, and no extra sort-direction artwork is requested.

## Shared plugin Settings

Search's gear opens the shared plugin Settings page at **Search**. In Symbols mode it opens **Symbols**. Closing Settings returns to the preserved Search context, not Home. Settings uses a persistent left category rail with dotted separators and a selected indication, solid vertical divider and right content pane. Its categories are Calendar, To-do, Search, Symbols and About.

`SearchSettingsPane` is content within Settings → Search, with preferences, help and explicit index maintenance. It serializes fresh-read preference patches and informs mounted Search without replacing its query or result context. Search reloads symbol definitions on Settings return and settles delayed consent so a hidden prompt cannot stall indexing. Index work remains permission-aware, cancellable and separate from primary result controls. The old full-screen Search-settings branch is removed.

`SymbolPreferencesPane` is content within Settings → Symbols. It contains the global automatic-recognition control and automatic-task controls/status/instructions, with a Manage symbols launcher. Per-symbol recognition, search inclusion, native keyword registration, conversion and task routing remain independent individual options. No new global search-inclusion control is implied by moving settings. Calendar connection/token storage and native To-do authentication remain in their existing relevant panes; category navigation does not replace their save behavior or rewrite Quick Access preferences.

## Symbol library, drawing and individual settings

The library is a **floating Symbol management window**, accessible from the Search symbol selector and Settings. It contains definitions, add/edit/remove, explicit scan scope/history and advanced maintenance. Keep global preferences in the Settings pane rather than duplicating them in library management.

B23 Insert opens a dedicated floating teaching window. Selecting/holding a definition for 200 ms opens its individual Symbol settings window; retraining opens the drawing window from that editor. These windows preserve their parent library and originating Settings/Search context. Use a readable drawing area with appropriate scroll separation and native-style framing; no full-screen replacement editor or inline drawing panel is required. Keep actual taught shapes visible, use descriptive native keywords and stable internal IDs, and preserve prior registrations safely.

Teach, name, edit, retrain and remove symbols. Keep independent per-symbol recognition, private search inclusion, native keyword registration, digital conversion and native task-list mapping. Verified private writes and recovery on storage/listener failure remain necessary. B09 denotes keywords, B06 refresh, B08 rename, B04 edit, B47 delete and B48 contextual actions. Approved artwork does not authorize new functionality. Definitions, handwritten examples and mappings remain private.

Initial recognition covers boxed X, boxed check including a two-stroke box, and crossed circle; withdrawn arrows do not return. Existing 2–5 stroke teaching and 64-custom-symbol limits are implementation constraints. Prior physical failures in pen input, tracking, persistence, search and automation remain open until actual device retest; source or responder tests do not certify Manta behavior.

## Recognition, tasks and conversion

Systemwide recognition is opt-in and bounded, with safe lifecycle, context reset and listener retry. Ordinary Symbol search reads verified existing occurrences with exact notebook/page context; it does not launch an unrelated historical scan.

Historical discovery uses explicit notebook/folder/all scope, incremental page/file caches, progress, cancellation and honest partial/failure reporting. Registration and current-page refresh are explicit advanced maintenance; reconcile only plugin-owned metadata and preserve unrelated native keywords. Historical scans/registration must never create tasks.

The primary handwritten-task workflow is: highlight associated text, including multiple lines, then draw its assigned symbol last. Create a task due today in the configured existing native list with the exact notebook/page link, durable duplicate prevention and verified creation. Native lasso or a drawn enclosure is not required. Different symbols can map to different existing lists; master and per-symbol controls remain independent. Ordinary Add Task's Inbox behavior does not establish unsupported symbol Inbox routing. The inactive enclosure-hint stub and its runtime hook are removed. A manually drawn enclosure is not a supported task-creation gesture or an additional active requirement; region-selection parsing remains part of task preview.

Digital conversion is independently optional. Live conversion and explicit historical conversion require verified native stroke identity, supported notebook/page/layer format, unchanged unrelated ink and persisted results after reopening. Historical mutation uses closed-notebook staging and a verified original recovery copy, stops on ambiguity/uncertainty and offers safe original export/recovery. Do not claim conversion from overlays/metadata alone, or claim native Undo/automatic rollback without evidence. Existing support limits and pending recovery drills remain in the active register.

Keep recognition/indexing local, incremental and bounded. Verify actual pen events, highlights, OCR, task creation/routing, exact links, saved conversions and recovery on device; measure latency, battery and storage. Use synthetic data only in public code/tests/docs. See the [release checklist](search-symbol-release-checklist.md).

## Approved native metadata sorting and filtering

The explicitly requested fields are Name, Last modified, Notebook created, Page created, File size, Number of pages, Handwriting last updated, File type and Folder/path. Apply only fields relevant to the current Search/Recent result source. Preserve upstream Search Best match/Newest first and existing content/scope/date filters.

| Field | Required source or constraint |
|---|---|
| Name | Actual displayed file/notebook name |
| Last modified | Actual file modification time; never relabel it as opened |
| Notebook created | Validated original FILE_ID creation value; unknown filesystem birth is not a substitute |
| Page created | Recorded page-added metadata for applicable exact notebook-page results |
| File size | Actual bytes; numeric bounds entered in KB |
| Number of pages | Actual notebook page metadata |
| Handwriting last updated | Recorded recognition/writing timestamp; no synthetic activity |
| File type | Actual type/extension, including folder identity where applicable |
| Folder/path | Actual parent path |

Offer ascending/descending and one additional metadata filter with text, numeric bounds or S01 date range as appropriate. Missing values remain unknown, sort last in both directions and do not satisfy an active value filter. Preserve the existing source/category in Recent and exact navigation; metadata selection is local to the visit and must not overwrite the older saved Search default.

Use bounded on-demand native `listDir`/`scanNoteMetadata` reads and the existing index as a read-only seed; no new persistent tracking store. Invalidate loaded metadata when source files/index revisions change. Current source still has unresolved freshness, applicability and saved-default issues; see M10–M13. Recent now exposes a local New pages Retry that invalidates its metadata-read timer and reruns metadata-only indexing with PDF handwriting disabled, preserving category, date, display mode and metadata criteria without refreshing unrelated Home/network sources. Its focused regression passes; native recovery remains to verify under R10.

Do not maintain local open dates/counts, infer opens from modified timestamps or invent Most Opened. Use genuine native history only if callable; otherwise retain honest Modified. Delete exactly the retired `opened.json` from both plugin-private and legacy cache locations without affecting native history or unrelated files. Native permission/deletion/read-back still needs device verification.

## Current source and acceptance boundary

The current Java cache allowlist now includes `search-mode.json` and `metadata-index.json`, repairing the known source mismatch that blocked ordinary-mode restart persistence and metadata-only Search/Recent cache writes. Native compilation, actual cache round-trips and on-device Stars/Keywords/Headings/New pages delivery still need verification for this change.

The current window/Settings restructuring, font-override removal, cache fixes and inactive-code cleanup are packaged in [01.15.274](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.274), application source [`fe74e71e6c7bf8287812256ce66d99e246c3b174`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/fe74e71e6c7bf8287812256ce66d99e246c3b174), [independent validation 143](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663126) and [native build 274](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663106). Integrated regressions, native compilation and package checks pass on that source. Consolidated visual review and physical results remain separate. The full Search/Recent row/sort equivalence review, exact native typography, document-preview limits and prior symbol failures remain open.
