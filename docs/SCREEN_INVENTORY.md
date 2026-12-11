# SmartyNote — current screens and windows

This is the **2026-12-11 implementation inventory**. Final source/build/package evidence is in [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md); physical checks are in [DEVICE_TEST_NEXT.md](DEVICE_TEST_NEXT.md). The [126-request register](ACTIVE_REQUIREMENTS.md) is the active authority when older design documents disagree.

## Normal pages

There is **Home plus exactly five secondary page groups**. Search modes, Settings panes, local windows and errors do not add more normal pages.

| Page group | Entry | Content and return behavior |
|---|---|---|
| Home | Plugin entry / return from a page | Four fixed quadrants: Events, To-do, Quick Access and Recent notes. No scrolling. |
| Seven-day events | Events header action | Agenda/date navigation; events open a floating details window and return to the same agenda. |
| Recent | Recent notes → View all | Modified/available true Opened, New notes, New pages; shared List/Page previews and Filter/Sort. |
| Search | Dashboard Search, Jellyfish, or Stars Quick Access | Ordinary categories, Symbols and Stars share this page. Mode, query, selected symbol, results and preview pagination stay in context. |
| Plugin Settings | Home gear / Search gear | One persistent category rail and right content pane. Search remains mounted when Settings opens from Search. |
| New Note / Templates | Home New Note | Creation form and template selection are states in this group; Back returns to the retained form. |

Native Calendar, native To-do, Files/viewers, device Settings and the handwriting keyboard are external system surfaces, not additional SmartyNote pages. Native Favorites remains unavailable; no generic folder is presented as Favorites.

Sources: [App](../App.tsx), [Home](../src/PrettyHome.tsx), [Search](../src/supersearch/SearchScreen.tsx), [Recent](../src/PrettyRecentPages.tsx), [New Note](../src/PrettyNoteCreate.tsx).

## Settings: one rail, one right pane

The header follows the supplied black native Settings treatment. The rail has icons, dotted separators, a vertical divider and right-edge selected indication. Binary preferences use native ON/OFF switches. Question-mark controls open focused help windows.

| Rail category | Right pane | Local windows/states |
|---|---|---|
| Calendar | Existing authenticated feed source, API token, status, refresh and connection feedback | Contextual help; device keyboard. Existing save actions persist their own connection data. |
| **To Do Sync** | Existing Supernote account connection, verification, Test sync, Disconnect and status | Authentication/verification remain local pane states. Help explains native device cloud synchronization. |
| Search | One **Recognize handwritten annotations in PDFs and books** switch, Include newly added pages, Refresh search index, Clear recent searches | Help windows; cancellable index progress stays inline. No Symbols row, text-size control, date-format preference or duplicated consent. |
| Symbols overview | Automatic recognition, Automatic task creation, live status/history, taught-symbol rows, Teach a new symbol, Symbol management | First use has an empty library; teaching and management open windows. Cleanup status includes preserved/unverified records. |
| Individual symbol options | A right-pane state while Symbols remains selected: direct Rename/Edit/Delete, Saved sample and Digital symbol previews, independent behavior switches and Task destination | Back returns to the overview. Drawing, output choice, destination choice, help and confirmation are windows. Dirty departure requires Save/Discard/Keep editing. |
| About | Version, navigation guidance and attribution | No additional page. |

The annotations setting recognizes **text** written on PDFs/books. A symbol's Recognize new handwriting detects its taught **shape**. Include newly added pages concerns date evidence when a writing date is absent. These are different operations; there is no second annotations switch.

The Digital symbol preview now represents the actual cleaned/snapped canonical output, separate from the saved handwriting sample. An uncertain shape stays unassigned until chosen. Choosing an output or route edits the option draft; Save commits options. Saving/retraining a drawing is a separate verified transaction.

Sources: [Settings](../src/PrettySettings.tsx), [native controls](../src/PrettyNativeControls.tsx), [Search preferences](../src/supersearch/SearchSettingsPane.tsx), [symbol overview/management](../src/supersearch/SymbolPanel.tsx), [symbol options](../src/supersearch/SymbolSettings.tsx).

## Floating windows and local controls

| Window | Entry and content | Return/persistence behavior |
|---|---|---|
| Event details | Tap an event from Home or the seven-day page | Read-only; return to the original page/date. |
| Search Filter / Sort | Search filter icon | Scope, content, date and metadata choices over retained results. Inapplicable metadata criteria are cleared when modes change. |
| Recent Filter / Sort | Recent filter icon | Same shared window/metadata controls; preserves category, date and List/Previews. |
| Date / date range | Search/Recent/agenda/filter date control | Shared S01 calendar; non-task flows omit No due date. |
| Folder scope | Search Filter / Sort | Local browser inside the filter flow, Cancel/Use folder; only validated roots/subfolders. |
| Teach / Edit symbol drawing | Symbols overview / individual Edit icon | Native Android canvas, no scrolling parent or stroke limit; Clear/Cancel/Save. Pen-down/inflight guards, retained failed-save sample and verified writes. |
| Digital output | Individual symbol output control | Clean dot/line/rectangle/circle/ellipse/triangle/star/check/cross/composite choices. Selected output is previewed before conversion is enabled. |
| Task destination | Individual symbol options | No task creation, Inbox B79, native lists B80 and B63 selection mark. Cancel preserves the entry draft; Done updates the draft only. |
| Symbol management | Settings Symbols or the Search symbol selector | One scrollable window for scope, scans, keyword operations, historical conversion, cleanup retry and recovery export/verification. No nested maintenance pages. |
| Symbol/help/dirty/delete/convert prompts | Contextual action | Focused help or explicit confirmation; no extra page hierarchy. Inflight work is protected. |
| Quick Access Create | Header Insert B23 | Destination, file/folder and exact/last-page choices; at most one Stars and one Calendar. |
| Shortcut Rename / icon keyboard | Hold tile, Rename | Compact name/icon window with approved icon-only keyboard; underlying destination stays intact. |
| Shortcut Link type | Selected tile Link icon | Current destination reference plus native choices; name/artwork preserved. File/folder choices continue inside the window. |
| Shortcut Remove | Selected tile Delete | Confirmation removes only the pin; source files remain. Reordering remains in the selected Home tile. |
| Add Task / Edit Task | New Task / selected task Rename | Native-style name window with clear, Cancel/Add or OK; handwriting input and independent date picker. Ordinary Add uses Inbox. |
| Move / Delete Task | Selected task actions | Native list picker or information Prompt; verified mutation preserves unrelated fields. |
| Task due date | New task calendar / selected due-date action | Shared S01 calendar, Today/No due date, explicit Cancel/OK; parent draft retained. |
| Linked-page failure | Exact target cannot be verified or opened | Native **Prompt**, B81, **Unable to open the linked page.**, OK. Task editing does not replace this path. No automatic deletion or artificial search progress. |

Search type/symbol selectors are anchored menus. Result errors, permission guidance, connection status, scan/index progress, cleanup summaries and save failures are states within their owner. The shared [PrettyResultRow](../src/PrettyResultRow.tsx), [PrettyWindow](../src/PrettyWindow.tsx) and [date picker](../src/PrettyTaskDatePicker.tsx) keep equivalent flows consistent while retaining approved S01/S02 and Quick Access geometry.

## Exceptional recovery surface

`DashboardError` remains a full-page root fallback when Home fails to initialize/render. It offers Settings access. It is an exceptional recovery route, not a sixth normal secondary page group. Symbol rendering errors remain inside their allocated window/pane with retry/close.

## Retired presentations and code

Removed paths include separate Stars/Keywords/Favorites pages, standalone Search Settings, a full-page symbol library, the old floating individual-symbol editor, nested maintenance/recovery pages, old JS-only drawing responders, duplicated annotations consent, date/text-size preferences, inactive gesture/spatial helpers and bounded implicit built-in recognition. Active historical scanning, metadata cleanup, task delivery, native launchers and recovery remain.

## Typography and device boundary

Google Sans Flex is dashboard-only. Secondary pages/windows and shared Search/Recent rows inherit the platform font. Role sizes follow the existing native reference proportions, with no user text-size multiplier. Exact Supernote app font metrics, physical pen/palm handling, e-ink appearance, keyboard/Back order and native data/write round trips still require Manta acceptance. This inventory describes implementation, not a physical approval.
