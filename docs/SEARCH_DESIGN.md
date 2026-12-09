# Search and SymbolSearch design

Use the existing SuperSearch engine as the underlying search implementation, not a separate visible application. Preserve the dashboard search box position, dimensions and surrounding controls. The same search-type selector is available on Home and results; B27/B28 denote closed/open dropdown actions. Persist last selected type. Preserve native Search via existing long press and clear query on departure.

## Search types and results

Support All/general (B16), files/folders (B02 folders, B15 notebooks, B70 non-notebook documents, B72 image-type files), keyword (B09), symbols (A01 Jellyfish, universal Symbols category icon), star (B05 for search mode, B69 filled star for pages containing handwritten stars), headings (B45), dates/date mentions (B13), handwriting (B51; also for results and handwriting input), typed text (B24). Preserve document, picture and page filters and PDF/book annotation search. Distinguish dates of writing from dates mentioned in content. Do not use B49 for date results; it is external calendar events only.

- Execute and index only the relevant source; keyword/symbol lookup must not trigger unrelated handwriting recognition or historical scan.
- Preserve folder scope, date ranges, sorting, close match controls and search history. B35 filter/sort; B10 specific date; B07 history; B63 indicates the selected dropdown option. B56 clears editable input; B57 closes screens/dialogs and removes applied filters. B58/B59 are single-choice radio controls; B60/B61 are multiple-choice checkbox controls. B54/B55 navigate to the first/last page of paginated search results only; B21/B22 handle previous/next date/page navigation. B62, B52 and B53 remain reserved. Separate sort-direction artwork and folder-row chevron use are not approved.
- Consistent results with native typography, dotted separators and B36 list / B38 page-preview controls across all relevant search types and Recent Notes. B37 is not a universal third view option. Actual page previews, lazy-loaded for visible results only; open exact page. Distinguish notebook B15 and individual page B26.
- No teaching, task routing, conversion or index administration as primary search controls; dedicated symbol management screen.

## Symbol management and task automation

- Teach, name, edit, retrain and remove symbols. Use A01 Jellyfish for the Symbols category and symbol-management identity; render the actual taught shape for individual symbol definitions and occurrences; keep private definitions and mappings out of repository and package. Use descriptive native keywords and stable internal IDs; preserve previous registrations safely.
- Independent per-symbol recognition, search inclusion, native keyword registration, digital conversion and task routing settings. Private index supports symbols excluded from native metadata. B09 keyword registration, B06 refresh, B08 rename, B04 edit, B47 delete, B48 contextual actions; add-symbol artwork not assigned (B23 not permitted).
- Incremental, cached historical scanning with explicit scope, progress and cancellation. Conservative reconciliation only of plugin-owned metadata. Historical scans never create tasks.
- Persistent standardized digital symbol conversion for live and historical handwriting requires verified SDK support, exact stroke identity, safe backup/recovery, persistence after reopening and rollback; independent opt-in and no unrelated stroke changes. Do not claim conversion if only overlay/metadata exists.
- Handwritten task gesture: recognized symbol plus enclosed associated handwriting, due today, correct configured native list, linked notebook/page, duplicate prevention and verified creation. B42 for gesture instructions, B50 for task creation, B15 linked notebook, B10 due date. Distinguish native lasso integration from ink enclosure; verify on device before claiming support.
- Keep recognition/indexing local, incremental and bounded; test latency, battery and storage. No private handwriting in repo, examples or logs.
- See [release acceptance checklist](search-symbol-release-checklist.md) for device verification. The icon review does not authorize additional UI features or imply implementation is finished.
