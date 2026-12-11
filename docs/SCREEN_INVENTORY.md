# SmartyNote screen and window inventory

This inventory records the presentation implemented in **01.15.274**, followed by the newer decided requirements whose layout is now under wireframe review. Normal full-page navigation in that release consists of **Home plus five page groups**: New Note, Search, Recent, Seven-day agenda, and Plugin Settings. Search includes Symbols and Stars modes. In the released source, editors, filters, event details, symbol management and drawing use floating windows over their originating page. The newer simplified Settings, prompt and unrestricted-drawing requirements below are not shipped.

“Implemented” below means the presentation and entry path exist in source. This inventory is packaged in [01.15.274](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.274), application source [`fe74e71e6c7bf8287812256ce66d99e246c3b174`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/fe74e71e6c7bf8287812256ce66d99e246c3b174), [independent validation 143](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663126) and [native build 274](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663106). Both workflows pass, including native package verification. Physical Supernote acceptance remains separate. See [active requirements](ACTIVE_REQUIREMENTS.md) for the broader implementation and acceptance record.

## Latest requirements after 01.15.274 — implementation open

The user has decided the following behavior. The new wireframes review one simpler arrangement; they do not reopen these decisions or change application source, package or version.

| Required presentation | Difference from released 01.15.274 |
|---|---|
| One Settings hierarchy with the persistent Calendar/To-do/Search/Symbols/About rail and native B21/B22 navigation. Individual symbol configuration belongs to Settings. Avoid unnecessary Settings-within-Settings and use direct Delete B47, Edit B04 and Rename B08 actions to reduce nesting. | The rail exists, but individual options remain a library-owned floating editor. The earlier two-alternative design pack is superseded; one simpler design is now requested. |
| Binary Settings preferences use ON/OFF toggles. A native question-mark control opens contextual help in a window, not a nested help page. | Current Search/symbol controls use checkboxes and Search help expands in the pane. The question-mark photograph authorizes the new help usage; no shipped question-mark SVG asset has been established. |
| Search settings has no duplicated Symbols link and no numeric-date preference. Dates always use en-US MM/DD interpretation/display. | The current Search pane still has Symbol management, Month first/Day first radios and expandable help. These are implementation gaps, not retained design choices. |
| Per-symbol options begin with an explicit digital output preview. Recognition, keyword registration, search inclusion, conversion and task route remain independent. | The released editor shows the taught symbol and uses checkboxes; the explicit output preview and new presentation are not implemented. |
| Symbol task destination follows native Move task: Inbox B79, custom lists B80 and the native selection mark. Preserve No task creation and unavailable-current-assignment handling. | Current individual options show custom-list radio choices and do not offer symbol Inbox routing. The required chooser and routing change are open. |
| No symbol stroke-count minimum or maximum; the user may teach a dot or single line. Teach/Add/Retrain must capture ink reliably. | Release source still enforces 2–5 strokes across several layers and rejects unsupported small/point samples. Removing the limits and supporting the permitted shapes are open. The reported drawing-scroll failure remains unresolved; source guards do not prove prevention. Prior recommendations to retain/adjust a cap are superseded. |
| Task-link failure uses the supplied native prompt style while retaining exact-page refusal. Searching/Cancel is optional when actual lookup needs progress feedback; error-only is permitted. | The released Linked task failure window remains active. The earlier inline-feedback/Retry recommendation is superseded. Task editing and the retired Settings diagnostic control are separate. |
| Quick Access search stays limited to existing Stars; preserve one Stars, one Calendar and notebook/document/page/folder support. | General Search/category/saved-query/specific-symbol shortcut exploration is closed. No new shortcut destinations or schema are requested. |
| The review PDF presents one design, unique screens in logical order and continuous page numbering. | The prior two-alternative pack is superseded. A wireframe is not a release or a native-device acceptance. |

See the [Settings wireframe review](SETTINGS_WIREFRAME_REVIEW.md), N04–N07/N10, Q07, T13, SE07/SE14, Y03/Y04/Y12/Y15 and I04 in [active requirements](ACTIVE_REQUIREMENTS.md), and the [icon registry](ICON_REGISTRY.md). The source tables below describe the release as it exists; they are not approval of its pen behavior or claims that the latest requirements are implemented.

## Typography direction and evidence boundary

- **Home/dashboard:** keeps Google Sans Flex and the established dashboard sizing and weights.
- **Secondary pages and floating windows:** inherit the platform font. The shared `SCREEN_FONT` does not force a named font; changed symbol UI also omits a custom font family. Shared agenda rows use dashboard typography on Home and platform typography in Seven-day agenda.
- **Exact native typography remains a device check.** Inheriting the platform font does not prove the corresponding Supernote application's font family, weight, size, or line spacing. Existing native-inspired sizing estimates remain until they can be checked against the actual device reference. No Roboto substitution or exact native font metrics are claimed.
- The removed text-size preference is not an alternate scaling path for these surfaces. Approved S01/S02 geometry and task behavior remain separate requirements.

Sources: [shared chrome](../src/PrettyScreen.tsx), [floating window](../src/PrettyWindow.tsx), [Home text](../src/PrettyHome.tsx), [agenda rows](../src/PrettyAgenda.tsx), [symbol drawing](../src/supersearch/SymbolTeacher.tsx), [symbol editor](../src/supersearch/SymbolSettings.tsx).

## Normal full-page groups

| Group | Reachable entry and presentation | Implemented boundary | Source |
|---|---|---|---|
| **Home/dashboard** | Plugin toolbar entry or return to Home. | Main dashboard with Events, To-do, Quick Access, and Recent notes. Home is the starting page. | [entry](../index.js), [app router](../App.tsx), [Home](../src/PrettyHome.tsx) |
| **New Note** | Home → New Note. | Full-page notebook creation. Templates → View All is a state within this group; choosing a template or going Back returns to the creation form. | [New Note and Templates](../src/PrettyNoteCreate.tsx) |
| **Search** | Home search submission, Jellyfish/Symbols action, or Stars Quick Access. | One Search page for text/file/keyword/heading/handwriting/date modes **and Symbols/Stars**. Modes, result lists, page previews, queries, pagination, and selected-symbol state stay within this group. There is no separate Stars page or standalone Symbol search page. | [Search](../src/supersearch/SearchScreen.tsx), [mode selectors](../src/supersearch/SearchMode.tsx), [Home launches](../src/PrettyHome.tsx) |
| **Recent** | Home → Recent notes → View all. | Full-page Recent notes, with Modified/available native Opened, New notes, and New pages categories. List and Page previews remain display modes of this group. | [Recent](../src/PrettyRecentPages.tsx) |
| **Seven-day agenda** | Home → Events header action. | Full-page seven-day view with date navigation. Selecting an event opens the floating Event details window; details no longer form an extra full page or expand inline within this agenda. | [agenda route and event window](../src/PrettyHome.tsx) |
| **Plugin Settings** | Home → Settings gear; Search → Settings opens the relevant Search or Symbols section. | One full-page Settings layout with a **left navigation rail and right content pane**. Search's own query/results remain mounted when Settings is opened from Search and are available again on close. | [Settings](../src/PrettySettings.tsx), [Search settings entry](../src/supersearch/SearchScreen.tsx), [Home hosting](../src/PrettyHome.tsx) |

A full-page group can have several states without creating another navigation destination. A React Native `Modal` used to host a page is not, by itself, evidence that the user sees a floating window; the tables distinguish full-page hosts from centered windows.

## Plugin Settings in 01.15.274: one rail and one content pane

| Left-rail section | Right-pane content | Window or nested state |
|---|---|---|
| **Calendar** | Feed URL and API token configuration, cached/current status, refresh, and connection feedback. | Inputs and results stay in the pane. The keyboard is supplied by the device. |
| **To-do** | Supernote connection, sign-in/verification, test sync, disconnect, and connection status. | Sign-in and verification are pane states. They do not create a separate plugin page. |
| **Search** | Released content: PDF/book handwriting recognition, newly added-page behavior, numeric-date interpretation, index maintenance, recent-query clearing, help and attribution. | Maintenance/help expand here and PDF consent is inline. The duplicate Symbol management action, date-order radios and help expansion remain in 01.15.274 but must change under the new requirements above. |
| **Symbols** | Released content: global automatic recognition and automatic task creation, assignment count/status, and Manage symbols. | In 01.15.274, Manage symbols opens the library window and individual options use its floating editor. The required simpler design places individual configuration in Settings with direct actions and an explicit digital output preview; it is not implemented. Global and per-symbol controls stay independent. |
| **About** | Dashboard navigation guidance and attribution. | Pane content only. |

Sources: [Settings rail and hosting](../src/PrettySettings.tsx), [Search preferences](../src/supersearch/SearchSettingsPane.tsx), [Symbols preferences](../src/supersearch/SymbolPanel.tsx), [task automation section](../src/supersearch/SymbolTasks.tsx).

## Floating windows implemented in 01.15.274

| Window | Entry and content | Return, draft, and safety boundary | Source |
|---|---|---|---|
| **Event details** | Tap an event on Home or in Seven-day agenda. | Centered window over the originating page; closing restores that page. | [Home event window](../src/PrettyHome.tsx) |
| **Search Filter / Sort** | Search → Filter / Sort. | Centered window over live results. Filters apply immediately. Closing preserves the query, mode, results, view, and selected symbol. The folder browser is embedded here; date selection uses the shared picker window. | [Search window](../src/supersearch/SearchScreen.tsx), [folder browser](../src/supersearch/SearchFolderScope.tsx) |
| **Recent Filter / Sort** | Recent → Filter / Sort. | Shared `PrettyWindow` at .76 width/.8 height, matching Search's Close/Done presentation, with shared metadata controls. Recent's selected category/date and List/Previews mode remain in the page. | [Recent](../src/PrettyRecentPages.tsx), [metadata controls](../src/PrettyMetadataControls.tsx) |
| **Symbol management** | Plugin Settings → Symbols → Manage symbols; Search's symbol selector → Manage symbols; Search Settings pane's management action. | Shared library content inside a floating window. It contains Add/Edit/Remove access, scan scope, historical scanning, keyword maintenance, conversion, and recovery copies. Closing signals an active scan/maintenance operation to cancel. Global recognition/task switches live in the Symbols settings pane. | [management content](../src/supersearch/SymbolPanel.tsx), [Settings host](../src/PrettySettings.tsx), [Search host](../src/supersearch/SearchScreen.tsx) |
| **Individual Symbol settings — released location to change** | Symbol management → tap a symbol; Add symbol → successful drawing save. | The current floating editor contains name, recognition, keyword registration, search visibility, conversion and custom-list destination. Source save locks and draft handling remain. Settings ownership, ON/OFF controls, direct actions, digital output preview and native task-destination chooser are required but not implemented. | [symbol editor](../src/supersearch/SymbolSettings.tsx) |
| **Add symbol / Retrain symbol — device acceptance failed/open** | Management → Add symbol; individual editor → Retrain symbol. | Both use the same drawing window. Source pen/scroll guards attempt to retain strokes, but the user reports the surface scrolls while drawing; Teach/Add/Retrain is not accepted on device. The source still enforces 2–5 strokes; the latest requirement removes all symbol stroke-count limits and allows a dot or single line. That change is unimplemented. Source Cancel/failed-save/inflight handling exists; Add opens the new editor and Retrain returns to its existing draft, but real input/persistence remains unverified. | [teacher](../src/supersearch/SymbolTeacher.tsx), [management](../src/supersearch/SymbolPanel.tsx), [editor](../src/supersearch/SymbolSettings.tsx) |
| **Create Quick Access shortcut** | Home → Quick Access Insert. | Destination selection, file/folder browsing, and page choice stay within the window flow. There is at most one Stars destination and one Calendar destination. | [Home](../src/PrettyHome.tsx), [shortcut editor](../src/PrettyQuickEditor.tsx) |
| **Rename shortcut / choose icon** | Hold a Quick Access tile → Rename. | Floating name/icon editor; the approved icon keyboard expands inside this window. | [shortcut editor](../src/PrettyQuickEditor.tsx) |
| **Change shortcut link type** | Hold a Quick Access tile → Link type. | Floating choice window; notebook/document/folder choices continue through the windowed browser. Existing Stars/Calendar destinations cannot be duplicated. | [Home link window](../src/PrettyHome.tsx), [shortcut editor](../src/PrettyQuickEditor.tsx) |
| **Remove shortcut** | Hold a Quick Access tile → Delete. | Floating confirmation; original files/folders remain untouched. | [Home](../src/PrettyHome.tsx) |
| **Add Task / Edit Task** | Home To-do → New Task; select a task → Rename. | Floating task-name entry. Existing task drafts and save/uncertain-result handling stay in this flow. | [Home task windows](../src/PrettyHome.tsx) |
| **Move task / Delete task** | Selected Home task → Move or Delete. | Floating list destination or confirmation window. These do not create an additional task-list page. | [Home task windows](../src/PrettyHome.tsx) |
| **Task due-date picker** | Add Task calendar control; existing task due-date action. | Shared S01 calendar inside the task-window flow. The underlying task draft is retained. | [task picker](../src/PrettyTaskDatePicker.tsx), [Home task flow](../src/PrettyHome.tsx) |
| **Date navigation / date range** | Agenda/Recent date selector; Search Dates or Filter / Sort date action; metadata date filter. | Shared centered calendar window, with range/activity variants where applicable. | [picker window](../src/PrettyTaskDatePicker.tsx), [metadata controls](../src/PrettyMetadataControls.tsx), [Search](../src/supersearch/SearchScreen.tsx) |
| **Linked task failure — released presenter to change** | The task notebook action cannot resolve a verified target or the exact-page opener fails. | 01.15.274 displays a floating failure window over Home and refuses unverified targets. The latest native failure-prompt presentation is required but not implemented, with Searching/Cancel optional when needed; it supersedes the inline-feedback/Retry proposal. This remains distinct from task editing and retired Settings diagnostics. Physical navigation/recovery is unverified. | [Home linked-task window](../src/PrettyHome.tsx), [target resolution](../src/prettyTaskLink.ts), [exact opener](../src/open.ts) |

The newly converted windows share [PrettyWindow](../src/PrettyWindow.tsx), which supplies the centered surface, close/save header actions, keyboard avoidance, and screen bounds. Its caller owns scrolling, drafts, cancellation, and save locks. Existing S01/S02 and Quick Access window geometry is retained rather than being replaced by one generic size.

## Menus, embedded sections, and prompts in 01.15.274

| Surface | Presentation |
|---|---|
| Search type selector and symbol selector | Anchored popup menus over Home/Search. Selecting a mode or symbol updates Search; Manage symbols opens the library window. |
| Search results, permission/retry feedback, and PDF recognition consent | States or inline sections of Search. List/Previews share the current result data and pagination. |
| Search folder scope | Browser embedded in the Filter / Sort window, with Cancel and Use folder. It has no full-page alternative or `inline` mode switch. Only validated direct subfolders of allowed roots are shown. |
| Metadata choices, page-number entry, and recent-query list | Embedded controls in their owning page/window. |
| Symbol scan scope/progress, Advanced maintenance, and Recovery copies | Sections of the library window. The underlying scanner, keyword, conversion, and recovery helpers remain active. |
| Task destination choices | Released custom-list radios in the individual symbol editor. The required native Move task-style chooser, Inbox route, B79/B80 icons and selection mark are not implemented. |
| Recognition/task/conversion enablement, symbol removal, keyword registration/refresh, and historical conversion confirmation | Native confirmation prompts. No additional plugin page is allocated. |
| Symbol render-error boundary | Retry/Close content inside the library window's allocated area. It does not introduce another page or discard the outer navigation. |

Sources: [selectors](../src/supersearch/SearchMode.tsx), [Search](../src/supersearch/SearchScreen.tsx), [folder browser](../src/supersearch/SearchFolderScope.tsx), [management](../src/supersearch/SymbolPanel.tsx), [symbol editor](../src/supersearch/SymbolSettings.tsx), [symbol boundary](../src/supersearch/SymbolBoundary.tsx).

## Exceptional root fallback

**DashboardError remains a full-page root fallback** when Home configuration cannot load or its error boundary catches a rendering/initialization failure. It offers a route to Plugin Settings. It is an exceptional recovery surface, not a sixth normal secondary page group. Source: [App](../App.tsx).

Other connection, indexing, permission, template and save failures remain in their owning panes/windows or native prompts. Linked-task failure is windowed in 01.15.274 as listed above. The newer native failure-prompt direction, with optional Searching/Cancel when needed, replaces the inline-feedback proposal and remains open implementation; it does not create a sixth normal page group.

## Retired presentation paths

The current source removes these duplicate or inactive UI presentations:

- Separate Home Stars, Keywords, and Favorites page branches. Stars uses Search; integrated keyword search remains active. An inherited Favorites shortcut can still follow the native availability/error path.
- Search's standalone Settings page. Search preferences now live in Plugin Settings → Search, and global symbol preferences live in Plugin Settings → Symbols.
- The old Search `Month`, full-page `InkAsk`, and `ResultList` presentation implementations. Active date selection uses the shared picker, PDF handwriting consent remains inline, and results use the current list/gallery.
- The full-page Search Filter / Sort and Symbol management presentations.
- The old inline Symbol editor/teacher variants and `SymbolPanel`'s non-management results branch. Search owns symbol results; management owns only library operations.
- The full-page Add/Retrain drawing modal and full-page individual Symbol settings modal.
- `SearchFolderScope`'s dormant full-page alternative and `inline` prop.
- The old full-page Quick Access management/reorder presentation. Current editing uses the tile actions and floating editor.
- Full-page Event details, inline agenda event details, and the full-page Linked task failure route.

The orphan symbol-results helper/test pair, unused `AgendaDay`, and inactive enclosure-hint module/runtime hook are also removed. The supported task gesture remains highlight first, then the assigned symbol; a manually drawn enclosure is not an active trigger.

Removing presentation alternatives does not remove working search, scanner, metadata, task, keyword, or conversion helpers. A helper's file or exported name is not itself an extra screen.

## Native destinations outside the plugin

- Native To-do from the Home To-do header action.
- Native Calendar from its sole Calendar Quick Access destination.
- Native Search from holding the Search action.
- Native notebook/document viewers and the file manager when opening files, pages, or folders.
- A native Favorites launch attempt from an inherited pin, with an unavailable message when unsupported.
- The device keyboard and operating-system permission/confirmation UI.

Sources: [Home navigation](../src/PrettyHome.tsx), [native launch helpers](../src/open.ts), [shortcut editor](../src/PrettyQuickEditor.tsx).
