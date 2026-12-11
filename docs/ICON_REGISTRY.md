# Icon registry — artwork and permitted usage

> Current requirements and audited status: [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md). That register resolves conflicting older directions in this document; historical text is retained as context, not a second active backlog.

This registry records icon artwork and permitted meanings; it does not certify a working build or device appearance. The current manifest contains 90 SVGs: A01–A06 and B01–B84, with 84 functional Quick Access choices. The original 89 designs and their recorded assignments were ratified; B84 is the separately authorized native-reference-derived direction-arrow replication, with physical comparison still pending. Exact sources are in [assets/icons](../assets/icons/); [manifest.json](../assets/icons/manifest.json) maps stable IDs to canonical filenames and Git blob hashes. The active requirements register controls later usage corrections; older counts and provisional restrictions below are historical.

## Latest Settings controls and navigation direction

The native navigation references permit the approved **B21 Back / B22 Forward** pair within the simplified Settings hierarchy, including individual symbol configuration owned by Settings. Use one clear hierarchy and origin-aware return; avoid unnecessary Settings-within-Settings. The user now requests one design for review, not the earlier pair of layout alternatives. These application changes are not implemented in 01.15.274.

Reuse existing SVGs unchanged. Direct **B47 Delete, B04 Edit and B08 Rename** actions should reduce nesting where those actions are needed. The symbol task-destination chooser follows native Move task with **B79 Inbox**, **B80 custom lists** and the native selected-option mark (**B63**, not radio circles). Preserve accessible action/destination labels. Back/Forward navigate; they must not silently save options. B57 retains Close/dismiss semantics, B84 remains Quick Access movement, and B52/B53 stay reserved.

**Binary Settings preferences use ON/OFF toggles rather than checkboxes.** This supersedes the prior use of B60/B61 for those switches; it does not remove the approved checkbox/radio artwork or change its valid use for actual multiple-/single-choice controls elsewhere. It also does not establish a new static toggle asset: match the supplied native control in the reviewed design and track the implementation separately.

**Contextual help uses the question-mark control shown in the supplied native photograph and opens a focused help window, not a nested help page.** The photograph authorizes this usage. There is no newly approved shipped question-mark SVG, stable B ID or manifest/hash entry; do not substitute B81 Information or claim the asset exists. The current inventory remains 90 SVGs and 84 functional Quick Access artwork choices.

Task-link failure presentation follows the supplied native prompt references, with Searching/Cancel optional when lookup needs feedback; the earlier inline-feedback/Retry recommendation is superseded. B81 retains its existing information/prompt role, but the reference does not authorize inventing additional assets. No SVG mutation, asset generation, application build or version change accompanies this documentation update. See N04–N07/N10, T13, Y12 and I04 in [active requirements](ACTIVE_REQUIREMENTS.md).

## Whimsical artwork

| ID | Canonical filename | Use |
|---|---|---|
| A01 | jellyfish.svg | Universal Symbols category icon: symbol search in enhanced Search/SuperSearch, SymbolSearch and symbol management; no longer app branding or launcher. Individual custom symbols continue to display their own taught shapes. |
| A02 | stardust-v4.svg | Plugin launcher; remove from Home Screen |
| A03 | coffee.svg | Events quadrant |
| A04 | plant.svg | To-do quadrant |
| A05 | crystal.svg | Quick Access quadrant |
| A06 | lizard.svg | Recent notes quadrant |

## Quick Access icon selection

Every approved functional icon (B01–B84, including B64 and icons reserved for future functional use) is available as a user-selectable Quick Access shortcut icon, regardless of the shortcut destination or its type. This is an explicit exception to the per-icon functional usage restrictions: the selected artwork is a visual identifier only and does not change the shortcut action, trigger the icon's normal function, or authorize additional use elsewhere in the UI. Use the exact approved SVGs and stable icon IDs from the manifest. Do not add unapproved artwork or duplicate source assets.

The functional-use restrictions below apply to system-assigned controls and indicators, not to user-selected Quick Access shortcut artwork. Existing whimsical artwork assignments remain unchanged. Choosing Search/category/symbol artwork does not create a corresponding shortcut action. Do not expand Quick Access search beyond the existing Stars destination. General Search/category/query/specific-symbol shortcut exploration is closed; the one-Stars/one-Calendar rule and existing notebook/document/page/folder behavior remain unchanged.

## Functional artwork

| ID | Canonical filename | Approved meaning and use / restrictions |
|---|---|---|
| B01 | battery.svg | Home Screen battery status |
| B02 | files.svg | Quick Access folders, folder search and folder results |
| B03 | lightning.svg | Charging indicator only |
| B04 | edit.svg | Edit symbols and other approved editing controls; use direct symbol Edit actions to reduce Settings nesting. No permanent Quick Access edit header. |
| B05 | stars.svg | Star search and Stars Quick Access; NOT starred pages or file Favorites |
| B06 | refresh.svg | Dashboard refresh, search refresh, symbol library refresh |
| B07 | planned.svg | Native Planned task category; retain original diagonal clock artwork (12 and 4:30); NOT Recent files, notes or search history |
| B08 | rename.svg | Rename native tasks, notebooks, shortcuts and symbols; direct symbol Rename actions reduce Settings nesting. |
| B09 | keyword.svg | Keyword search, keyword results, register symbol as keyword |
| B10 | calendar-dot.svg | Specific date, Today and date shortcut; native task calendar actions use B13; additional uses require review |
| B11 | check-circle.svg | Incomplete task (light gray check); NOT completed task |
| B12 | new-note.svg | Create new notebook only |
| B13 | calendar.svg | Native Supernote dates, task date selection (Add Task and contextual task date), date searches, filters, date ranges and native Calendar; NOT external calendar events; preserve four interior date marks |
| B14 | ocr-notebook.svg | Text-recognition notebook (OCR), NOT automatic refresh; canonical filename reflects this meaning |
| B15 | notebook.svg | Universal notebook representation, including notebook associated with a task; replaces task-notebook artwork |
| B16 | search.svg | General/non-specific search |
| B17 | settings.svg | SmartyNote, Search and SymbolSearch settings; dashboard gear opens plugin settings |
| B18 | open-notebook.svg | Recently opened notebooks, open notebook shortcut and opening notebooks from results |
| B19 | cloud-sync.svg | Supernote Cloud and task synchronization |
| B20 | wifi.svg | Universal Wi-Fi |
| B21 | back-arrow.svg | Previous day/week/month/page/preview group and Back within the required simplified Settings hierarchy. Exact placement is shown in the current single-design review; the new hierarchy is not shipped. Navigate without silently saving options. |
| B22 | forward-arrow.svg | Next day/week/month/page/preview group; entering folders/destinations and necessary detail choices within the simplified Settings hierarchy. Avoid unnecessary nested Settings pages. New hierarchy placement remains unimplemented. |
| B23 | insert.svg | Insert function; Quick Access quadrant header opens new shortcut window; add symbol in symbol management; NOT new task, new notebook or link |
| B24 | text.svg | Typed text search mode and results |
| B25 | link.svg | Link; reserved, no active assignment |
| B26 | page.svg | Individual page, distinct from notebook; page results and page-specific shortcuts |
| B27 | expand.svg | Open search-type selector and filter dropdowns; expand sections; next month/year in task date dialog |
| B28 | collapse.svg | Close search-type selector and filter dropdowns; collapse sections; previous month/year in task date dialog |
| B29 | plugins.svg | Identify Supernote plugins; reserved |
| B30 | set-cover.svg | Set notebook cover; reserved |
| B31 | quick-access.svg | Selected Quick Access tile: open Link type selector; also Quick Access identification on native-style surfaces; no Quick Access View All or management screen |
| B32 | export-share.svg | Export/share; reserved |
| B33 | lock.svg | Reserved |
| B34 | unlock.svg | Reserved |
| B35 | filter-sort.svg | Open filtering and sorting options in Search, Recent Notes and file browsers; not a direct sort-direction toggle |
| B36 | list.svg | Universal list-view selector on screens offering multiple display modes |
| B37 | small-icons.svg | Reserved; superseded by B82 for To-do quadrant View All; not a generic third display mode |
| B38 | large-icons.svg | Universal page-preview selector |
| B39 | page-overview.svg | Recent Notes quadrant View All: open the full Recent Notes screen |
| B40 | contents.svg | Reserved for future use; do not substitute for Recent Notes View all |
| B41 | multiple-pages.svg | Reserved |
| B42 | lasso.svg | SymbolSearch gesture instructions |
| B43 | move.svg | Reorder Quick Access shortcuts |
| B44 | cut.svg | Reserved |
| B45 | heading.svg | Heading search mode and results |
| B46 | unlink.svg | Reserved |
| B47 | delete.svg | Delete tracked symbol or native task; use direct symbol Delete actions to reduce Settings nesting. Remove a shortcut without deleting its original file. |
| B48 | more-options.svg | Contextual actions for Search, symbols and Quick Access |
| B49 | calendar-events.svg | External read-only calendar events and schedule ONLY; NOT date search or event creation |
| B50 | new-task.svg | Create native task, including confirmed recognized handwritten task |
| B51 | handwriting.svg | Handwriting search mode, handwriting search results and handwriting input functionality |
| B52 | left-arrow.svg | Reserved for future use; not interchangeable with paging chevrons |
| B53 | right-arrow.svg | Reserved for future use; not interchangeable with paging chevrons |
| B54 | first-page.svg | First page/group of any paginated results or previews, including Search and Recent Notes |
| B55 | last-page.svg | Last page/group of any paginated results or previews, including Search and Recent Notes |
| B56 | clear-text.svg | Universal clear-text control within editable fields, including search query and notebook name |
| B57 | close.svg | Close secondary screens, dismiss dialogs/pop-ups and remove applied search filters |
| B58 | radio-unselected.svg | Unselected single-choice option |
| B59 | radio-selected.svg | Selected single-choice option |
| B60 | checkbox-unchecked.svg | Unselected multiple-choice option; no longer the requested control for binary Settings preferences, which use ON/OFF toggles. |
| B61 | checkbox-checked.svg | Selected multiple-choice option; no longer the requested control for binary Settings preferences, which use ON/OFF toggles. |
| B62 | checkmark.svg | Reserved for future use; not task completion |
| B63 | selected-option.svg | Native selected-option indicator, including search type, sort/filter and the required Move task-style symbol task-destination chooser; do not substitute radio circles there. |
| B64 | overlapping-events.svg | Overlapping external calendar events on Home, seven-day schedule and event details; preserve existing geometry and placement |
| B65 | go-to-page.svg | Navigate directly to a specified page number; open a page-number navigation dialog |
| B66 | recognition-language.svg | Reserved for future use; no current functionality |
| B67 | wifi-disconnected.svg | Home Screen disconnected Wi-Fi status; approved gray variant of B20 |
| B68 | favorites.svg | Identify a file that is not favorited; Favorites empty state; Favorites entry point and Quick Access use B69 |
| B69 | starred.svg | Favorited file; selected Favorites toggle; Favorites Quick Access and Favorites functionality; pages containing handwritten stars, including starred-page search results |
| B70 | document.svg | Generic non-notebook documents; document search mode and results; Document Quick Access shortcuts; Document folder identification |
| B71 | inbox.svg | Reserved for future use; no current assignment |
| B72 | screenshot.svg | Identify image-type files; not restricted to screenshots |
| B73 | mystyle.svg | Native MyStyle folder identification and MyStyle Quick Access shortcut |
| B74 | completed.svg | Completed tasks; Completed task list; completed task selection state |
| B75 | move-to.svg | Move task to another task list; move file to another folder; retain for future use; distinct from B43 shortcut reordering |
| B76 | digest.svg | Identify Supernote Digest functionality; retain for future use |
| B77 | scan-text.svg | Identify Scan Text functionality; retain for future use |
| B78 | manual-entry.svg | Identify manual-entry functionality; retain for future use |
| B79 | task-inbox.svg | Identify the native To-do Inbox, including the required symbol task-destination chooser; symbol Inbox routing is not implemented in 01.15.274. |
| B80 | task-list.svg | Identify custom native task lists, including task-list selection menus and the required Move task-style symbol task-destination chooser. |
| B81 | info.svg | Information, confirmation prompts and informational dialogs |
| B82 | all-tasks.svg | Native All tasks category and To-do quadrant View All; replaces B37 for this purpose |
| B83 | recent.svg | Recent files, Recent Notes entries and recent search history; horizontal clock hands at 12 and 3; NOT Planned tasks or Recent Notes header View All |
| B84 | move-up.svg | Native-inspired outlined directional arrow for Quick Access movement; rotate for left/right/down; derived from official native To-do reference per maintainer direction |

B64 is the sole approved non-Supernote functional icon exception (apart from the separate whimsical collection). Original TRMNL-derived geometry: diameter 12, overlap 2, container 23 x 13 reference units; retain existing dynamic implementation or equivalent rendering with the same proportions. B58–B61 follow approved control illustrations, not independently verified native references. Checked selection artwork has transparent cutouts. B35 opens filtering and sorting options; no separate sort-direction artwork is required for the approved design. B22 is also approved for entering folders and destination navigation.

## Ratification status

All Batch 8 and 9 artwork is approved. B66, B68 and B72 have revised usage assignments, not revised artwork. Starred-page artwork is covered by B69; no separate icon required. Batch 10 B79–B83 artwork and uses are ratified. B07 was renamed Planned, with its original artwork unchanged. B83 is the approved distinct horizontal-hand Recent clock (12 and 3); do not use B07 for Recent. B82 supersedes B37 for To-do View All; B37 remains approved artwork and available in the Quick Access picker. Separate PDF/EPUB icons are optional; no additional sort-direction artwork is required. No additional assignments are inferred from filenames. Dynamic taught symbol artwork is private runtime data, not a shipped static asset.

## Final migration gate

- Preserve exact reviewed SVGs; do not infer usage from filenames or substitute generic icon libraries. Keep the original shape, scale, optical weight and permitted exceptions. Canonical filenames may change without changing SVG artwork.
- New functional vectors: 120 x 120 canvas, 24 x 24 viewBox, nominal 1.9 stroke, transparent background, pure black with explicitly approved exceptions (e.g. incomplete task gray check and B67 disconnected Wi-Fi). Match native reference proportions, including smaller triangles. Use real vector geometry, not raster tracing by background removal. Back/forward and expand/collapse are exact mirrored pairs.
- Retain reserved designs even if unused. Do not retain unapproved, rejected or duplicate sources, including obsolete compressed archives and generated rasters. Replace superseded programmatic glyphs only after their approved replacements are ready.
- Use assets/icons/ and manifest.json as the authoritative approved source and allowlist with stable IDs, filenames and hashes; permitted uses are defined in this registry. Generate only necessary derived assets when migrating the build. Validate source and package allowlists, references and forbidden extras in CI. No unapproved assets in final package.
- Until approved asset migration and build validation are complete, existing build inputs remain transitional; do not claim compliance prematurely. No new substitute artwork. Replace temporary icon labels with the ratified artwork during migration.
- Verify public distribution rights and attribution as appropriate for third-party-inspired artwork. No claim of official affiliation or ownership of native designs.

## Stable-ID migration
The build generates the 90 manifest stable-ID rasters plus B01-frame, the empty-frame derivative of B01 for dynamic battery charge. Legacy preference identifiers are accepted only as migration aliases in application data. Transitional raster names are no longer generated. Source and package validation remain required for each release.

Post-255 override: A01 may be used as the standalone Symbol search launcher in the former dashboard Starry Night position and the direct Symbol search action in Search. It is not a dropdown option or app branding. Existing approved artwork remains unchanged.

Latest maintainer direction replaces old B04/B31/B23 Quick Access assignments; all B01–B84 functional artwork is available in the icon-only keyboard. B84 is a newly traced outline based on the official native To-do reorder icon, subject to visual QA, not a previously individually ratified asset. Existing artwork is unchanged.

B08/B31/B47 and B84 rotations appear on the selected Quick Access item; B84 direction order Left–Up–Down–Right. B23 remains Insert in the header; A01 optical display size may differ from B12 container size to match visible ink height. Existing SVG bytes unchanged. The B84 replicated arrow is pending device visual QA.

Visual comparison (latest): rendered registered B21, B22, B43, B52, B53 and B84 SVG paths; native task photograph shows hollow stem/outline head, B84 is the matching family. Rotations 0/180/-90/90 for Up/Down/Left/Right. Native edit sequence B08/B31/B84 Up/Down/Left/Right/B47. No new art required. This supersedes the flattened Left–Up–Down–Right and multi-row proposal.
