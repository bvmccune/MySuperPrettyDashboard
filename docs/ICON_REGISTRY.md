# Icon registry — artwork review in progress

This registry governs the approved design and permitted meaning of SmartyNote icons. It does not certify that the current build contains the reviewed artwork. Artwork approval and usage approval are separate. Earlier artwork approvals are superseded by this review. There are 56 approved designs (6 whimsical, 50 functional); exact reviewed SVG bytes must be supplied and verified before integration. Filenames below identify reviewed designs or planned canonical names, not necessarily existing repository paths.

## Whimsical artwork

| ID | Reviewed filename | Use |
|---|---|---|
| A01 | jellyfish.svg | App branding; retain; not the plugin launcher after the Starry Night change |
| A02 | stardust-v4.svg | Plugin launcher; remove from Home Screen |
| A03 | coffee.svg | Events quadrant |
| A04 | plant.svg | To-do quadrant |
| A05 | crystal.svg | Quick Access quadrant |
| A06 | lizard.svg | Recent notes quadrant |

## Functional artwork

| ID | Reviewed filename | Approved meaning and use / restrictions |
|---|---|---|
| B01 | battery.svg | Home Screen battery status |
| B02 | files(1).svg | Quick Access folders, folder search and folder results |
| B03 | lightning.svg | Charging indicator only |
| B04 | edit(1).svg | Edit tasks, shortcuts and symbols; Quick Access edit header requested; further uses require review |
| B05 | stars(1).svg | Star search and Stars Quick Access; NOT starred pages or file Favorites |
| B06 | refresh(1).svg | Dashboard refresh, search refresh, symbol library refresh |
| B07 | planned-matched(1).svg | Recent notes entries and recent searches; NOT planned items or Recent Notes header View all |
| B08 | rename(1).svg | Rename notebooks, shortcuts and symbols |
| B09 | keyword-corrected(1).svg | Keyword search, keyword results, register symbol as keyword |
| B10 | calendar-dot(1).svg | Specific date, Today, date shortcut and task due date; additional uses require review |
| B11 | check-circle.svg | Incomplete task (light gray check); NOT completed task |
| B12 | new-note.svg | Create new notebook only |
| B13 | calendar(2).svg | Native Supernote dates, date searches, filters, date ranges and native Calendar; NOT external calendar events; preserve four interior date marks |
| B14 | auto-refresh.svg | Text-recognition notebook (OCR), NOT automatic refresh; rename canonically to reflect this meaning |
| B15 | notebook.svg | Universal notebook representation, including notebook associated with a task; replaces task-notebook artwork |
| B16 | search.svg | General/non-specific search |
| B17 | settings.svg | SmartyNote, Search and SymbolSearch settings; dashboard gear opens plugin settings |
| B18 | open-notebook.svg | Recently opened notebooks, open notebook shortcut and opening notebooks from results |
| B19 | cloud-sync.svg | Supernote Cloud and task synchronization |
| B20 | wifi.svg | Universal Wi-Fi |
| B21 | back-arrow.svg | Previous day/week/month/page/preview group; NOT return to previous screen |
| B22 | forward-arrow.svg | Next day/week/month/page/preview group; folder navigation not approved |
| B23 | insert.svg | Insert function and add Quick Access shortcut tile; NOT header, new task, new symbol, new notebook or link |
| B24 | text.svg | Typed text search mode and results |
| B25 | link.svg | Link; reserved, no active assignment |
| B26 | page.svg | Individual page, distinct from notebook; page results and page-specific shortcuts |
| B27 | expand.svg | Open search-type selector and filter dropdowns; expand sections |
| B28 | collapse.svg | Close search-type selector and filter dropdowns; collapse sections |
| B29 | plugins.svg | Identify Supernote plugins; reserved |
| B30 | set-cover.svg | Set notebook cover; reserved |
| B31 | quick-access.svg | Quick Access on secondary screens/settings; Quick Access header View all requested |
| B32 | export-share.svg | Export/share; reserved |
| B33 | lock.svg | Reserved |
| B34 | unlock.svg | Reserved |
| B35 | filter-sort.svg | Filtering/sorting in Search, Recent Notes and file browsers |
| B36 | list.svg | Universal list-view selector on screens offering multiple display modes |
| B37 | small-icons.svg | Specific functional assignment only; proposed To-do View all, not a generic third display mode |
| B38 | large-icons.svg | Universal page-preview selector |
| B39 | page-overview.svg | Reserved; proposed Recent Notes View all, awaiting explicit assignment approval |
| B40 | contents.svg | Reserved for future use; do not substitute for Recent Notes View all |
| B41 | multiple-pages.svg | Reserved |
| B42 | lasso.svg | SymbolSearch gesture instructions |
| B43 | move.svg | Reorder Quick Access shortcuts |
| B44 | cut.svg | Reserved |
| B45 | heading.svg | Heading search mode and results |
| B46 | unlink.svg | Reserved |
| B47 | delete.svg | Delete tracked symbol; remove shortcut, not original file |
| B48 | more-options.svg | Contextual actions for Search, symbols and Quick Access |
| B49 | new-event.svg | External read-only calendar events and schedule ONLY; canonical name calendar-events.svg; NOT date search or event creation |
| B50 | new-task.svg | Create native task, including confirmed recognized handwritten task |

## Remaining review

Required gaps identified for further review: disconnected Wi-Fi, Favorites, starred page, handwriting, symbol search/library, first/last page, native screen close, circled clear, non-notebook document. PDF, EPUB, picture, selection indicator, completed task, overlap marker and recognize-as-text are candidates; do not create or assign automatically. Some controls may remain programmatic if expressly approved. Dynamic taught symbol artwork is private runtime data, not a shipped static asset.

## Final migration gate

- Preserve exact reviewed SVGs; do not infer usage from filenames or substitute generic icon libraries. Keep the original shape, scale, optical weight and permitted exceptions. Canonical filenames may change without changing SVG artwork.
- New functional vectors: 120 x 120 canvas, 24 x 24 viewBox, nominal 1.9 stroke, transparent background, pure black with explicitly approved exceptions (e.g. incomplete task gray check). Match native reference proportions, including smaller triangles. Use real vector geometry, not raster tracing by background removal. Back/forward and expand/collapse are exact mirrored pairs.
- Retain reserved designs even if unused. Do not retain unapproved, rejected or duplicate sources, including obsolete compressed archives and generated rasters. Replace superseded programmatic glyphs only after their approved replacements are ready.
- Finalize assets/icons/ as the sole source directory and an explicit allowlist with stable IDs, filenames, approved uses and hashes; generate only necessary derived assets. Validate source and package allowlists, references and forbidden extras in CI. No unapproved assets in final package.
- Until the review is complete, existing build inputs remain transitional; do not delete them or claim compliance prematurely. No new substitute artwork. Temporary labeled text controls are allowed only for development where a final icon is not yet assigned.
- Verify public distribution rights and attribution as appropriate for third-party-inspired artwork. No claim of official affiliation or ownership of native designs.
