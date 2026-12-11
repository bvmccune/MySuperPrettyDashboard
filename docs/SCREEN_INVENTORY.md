# SmartyNote screen and dialog inventory

This inventory follows reachable entry points in the active application. A reusable component, an inline expansion, a modal window and a full-screen page are recorded separately where that distinction affects review. The presence of a route does not establish a passing build or physical device acceptance. See [active requirements](ACTIVE_REQUIREMENTS.md) for implementation status.

## Current typography direction

- **Dashboard/Home:** retain Google Sans Flex and the established dashboard sizing and weights.
- **Windows and screens modeled on Supernote:** use the corresponding native Supernote font and font sizes. Match the actual native reference for that surface; do not assume that the dashboard font or dashboard scale is appropriate.
- **Status: implementation open.** Current secondary components still use Google Sans Flex in many places. Exact native font identity and metrics must be established from native evidence before claiming parity. This direction supersedes older blanket Google Sans Flex instructions for secondary UI; it does not itself change the approved S01/S02 geometry or behavior.

## The six areas already identified

| Area | Current entry path and presentation | Source |
|---|---|---|
| Symbol search | Home → Jellyfish; or Search → Jellyfish. Uses the Search results screen in Symbols mode, with a symbol selector and lookup results. It shares the Search settings, Filter / Sort and List/Previews infrastructure. | [Home](../src/PrettyHome.tsx), [Search](../src/supersearch/SearchScreen.tsx) |
| Seven-day events | Home → Events header action. Full-screen **Seven-day agenda**. Tapping an event here expands details within the agenda. | [Home agenda route](../src/PrettyHome.tsx) |
| Recent | Home → Recent header action. Full-screen **Recent notes**, with Modified/available native Opened, New notes and New pages categories. List and Page previews are display modes within this screen. | [Recent](../src/PrettyRecentPages.tsx) |
| Search | Home → Search submission. Full-screen search/results surface with ordinary search types, recent queries and List/Previews modes. Symbol search is another mode of this same screen. | [Search](../src/supersearch/SearchScreen.tsx), [type selector](../src/supersearch/SearchMode.tsx) |
| Plugin settings | Home → Settings gear. Full-screen **Settings**, containing plugin configuration and connection controls. It is separate from Search settings. | [app router](../App.tsx), [Settings](../src/PrettySettings.tsx) |
| Symbol settings | In the current UI this title means the full-screen editor for **one symbol**: Symbol management → tap a symbol. Overall recognition, the symbol library, scans and automation belong to **Symbol management**, a different surface described below. | [individual symbol settings](../src/supersearch/SymbolSettings.tsx), [management](../src/supersearch/SymbolPanel.tsx) |

If “Symbol settings” is being used informally for the overall management area, both the management page and the individual-symbol editor still need review. Their names should remain distinct in requirements and test reports.

## Additional normal full-screen surfaces

| Surface | Reachable entry path | Presentation and review boundary | Source |
|---|---|---|---|
| Home/dashboard | Plugin toolbar/Home entry | Main four-quadrant dashboard. | [app](../App.tsx), [Home](../src/PrettyHome.tsx) |
| New Note | Home → New Note | Full-screen notebook creation form with name, type, orientation and templates. | [New Note](../src/PrettyNoteCreate.tsx) |
| Templates | New Note → Templates → View All | Full-screen **state of the New Note component**, titled Templates. Back or selecting a template returns to the creation form. It needs its own visual/state review without being counted as a separate implementation component. | [New Note `viewAll` state](../src/PrettyNoteCreate.tsx) |
| Event details | Home → tap an event row | Full-screen detail view. The same detail content is inline when opened from Seven-day agenda. | [Home event routes](../src/PrettyHome.tsx) |
| Stars | Home → a Stars Quick Access shortcut | Full-screen plugin list of starred notebook pages. Its Native search button leaves the plugin. This list is separate from Search's Stars mode. | [Quick Access/Stars route](../src/PrettyHome.tsx) |
| Search settings | Search or Symbol search → Settings gear | Full-screen page within Search, with search options, numeric-date interpretation, management expansion, maintenance and help. | [Search `page='settings'`](../src/supersearch/SearchScreen.tsx) |
| Search Filter / Sort | Search or Symbol search → Filter / Sort | Full-screen page within Search. Folder selection expands inline; date selection opens a floating shared picker. Recent's equivalent is a floating window, not this page. | [Search `page='filters'`](../src/supersearch/SearchScreen.tsx) |
| Symbol management | Plugin Settings → Symbol management; or Symbol search → symbol selector → Manage symbols | Full-screen library/recognition/automation/scan page. Both routes use the same management content. Search settings can also expand that content inline. | [Settings](../src/PrettySettings.tsx), [Search](../src/supersearch/SearchScreen.tsx), [management](../src/supersearch/SymbolPanel.tsx) |
| Add symbol / Retrain symbol | Symbol management → Add symbol; or individual Symbol settings → Retrain symbol | Full-screen drawing modal, using the **same `SymbolTeacher` component** with different titles/save actions. Saving Add symbol opens the new symbol's settings; saving Retrain returns to the existing settings. Both states need review. | [teacher](../src/supersearch/SymbolTeacher.tsx), [management](../src/supersearch/SymbolPanel.tsx), [symbol settings](../src/supersearch/SymbolSettings.tsx) |

## Exceptional full-screen states

| State | When it appears | Source |
|---|---|---|
| Dashboard error | Home configuration cannot load, or the dashboard error boundary catches a render/initialization failure. Offers return to Settings. | [app error handling](../App.tsx) |
| Linked task | A task's linked notebook/page cannot be verified or opened. Full-screen failure/help surface reached from the task's notebook action. It is not a normal task editor. | [Home task-link handling](../src/PrettyHome.tsx) |

The Symbol management error boundary replaces its allocated content with Retry/Return feedback. It can appear inside a management page or an inline management expansion; it is **not an additional independent full-screen route**. Connection, indexing, permission, template and save failures otherwise appear within their existing surfaces or native prompts. Source: [symbol error boundary](../src/supersearch/SymbolBoundary.tsx).

## Floating windows and embedded pickers

| Window or picker | Entry path and boundaries | Source |
|---|---|---|
| Create Quick Access shortcut | Home → Quick Access Insert. Destination selection, file/folder browsing and page choices stay within the window's flow. | [Home](../src/PrettyHome.tsx), [Quick Access editor](../src/PrettyQuickEditor.tsx) |
| Rename shortcut / choose icon | Hold a Quick Access tile → Rename. Compact name/icon window. The icon keyboard expands inside the active window. | [Quick Access editor](../src/PrettyQuickEditor.tsx) |
| Change shortcut link type | Hold a Quick Access tile → Link type. Floating choice window; notebook/document/folder choices continue through the windowed browser. | [Home link window](../src/PrettyHome.tsx) |
| Remove shortcut | Hold a Quick Access tile → Delete. Floating confirmation. | [Home removal window](../src/PrettyHome.tsx) |
| Add Task | Home To-do → New Task. Floating task entry window. | [Home task windows](../src/PrettyHome.tsx) |
| Edit Task / rename | Select a Home task → Rename. Floating prefilled task-name window. | [Home task windows](../src/PrettyHome.tsx) |
| Move task | Select a Home task → Move. Floating native-list destination window. | [Home task windows](../src/PrettyHome.tsx) |
| Delete task | Select a Home task → Delete. Floating confirmation prompt. | [Home task windows](../src/PrettyHome.tsx) |
| Task due-date picker | Add Task → calendar control; or an existing task's due-date action. Shared S01 calendar within the floating task-window flow. | [task date picker](../src/PrettyTaskDatePicker.tsx), [Home](../src/PrettyHome.tsx) |
| Date navigation / date range | Agenda or Recent date selector; Search Dates or Filter / Sort date action; metadata date filter. Uses the shared centered date-picker window, with range/activity variants where applicable. | [shared picker](../src/PrettyTaskDatePicker.tsx), [metadata controls](../src/PrettyMetadataControls.tsx) |
| Recent Filter / Sort | Recent → Filter / Sort. Floating window containing the shared metadata controls. | [Recent](../src/PrettyRecentPages.tsx) |
| Search-type / symbol menus | Home or Search type control; Symbol search symbol selector. Anchored popup menus. | [selectors](../src/supersearch/SearchMode.tsx) |
| Native confirmation prompts | Enabling recognition/automatic tasks/conversion, removing a symbol, registering scanned keywords, refreshing owned keywords or converting scanned symbols. These are confirmation dialogs, not plugin pages. | [management](../src/supersearch/SymbolPanel.tsx), [symbol settings](../src/supersearch/SymbolSettings.tsx), [automation](../src/supersearch/SymbolTasks.tsx) |

## Same-page states and inline sections

- **Search:** ordinary search categories, Symbol search, recent queries, result rows, List/Previews, applied-filter chips, permission/retry feedback and PDF handwriting-recognition consent. These do not each create another full-screen route.
- **Search Filter / Sort:** folder-scope browser, metadata-field choices and text/numeric inputs expand in the current page. The helper named `DatesPage` opens the shared modal rather than an inline full calendar.
- **Search settings:** Symbol management, Search help and Index maintenance expand inline. Search settings → Symbol management is an alternate presentation of the same feature reached through the full-screen routes above.
- **Symbol management:** recognition switch, automatic-task controls/status, scan scope/progress, Advanced maintenance and Recovery copies. `SymbolTasks` is an embedded automation section, not a separate task-list screen.
- **Individual Symbol settings:** name/options, native-task destination choices, errors and removal trigger. The task destinations are inline radio choices; Retrain opens the drawing modal.
- **Recent:** source categories, List/Previews, pagination and page-number entry are states of the existing page/gallery.
- **Seven-day agenda:** selected-event details expand within the agenda. Date navigation and its floating picker reuse the existing page.
- **Plugin Settings:** configuration, connection/login/verification progress and result messages remain within Settings.

Sources: [Search](../src/supersearch/SearchScreen.tsx), [folder scope](../src/supersearch/SearchFolderScope.tsx), [symbol management](../src/supersearch/SymbolPanel.tsx), [symbol automation](../src/supersearch/SymbolTasks.tsx), [Recent](../src/PrettyRecentPages.tsx), [pagination](../src/PrettyScreen.tsx), [Settings](../src/PrettySettings.tsx).

## Dormant alternatives and external destinations

### Existing code that is not an active plugin screen

- Search's live page states are `search`, `settings`, `filters` and `symbols`. There is no reachable `page='preview'` page. Previews are the gallery mode of the current results surface.
- The old Search `Month`, full-screen `InkAsk` and `ResultList` implementations have no active rendering call sites. Current date selection uses the shared picker; actual PDF-recognition consent is inline.
- `SearchFolderScope` has a full-screen rendering alternative, but the production caller passes `inline`.
- Symbol editing/teaching supports inline alternatives, but current management callers use the full-screen modal versions. The older non-management results mode inside `SymbolPanel` is also not the active Symbol search route.
- Legacy Keywords/Favorites Home render branches have no current navigation action into them. Integrated keyword search remains available. An old Favorites pin uses the native-availability/error path rather than opening that old plugin Favorites page.
- The old full-screen Quick Access management/reorder presentation is not the current Home route. Active Home editing uses contextual tile actions and floating windows.

### Native destinations outside the plugin

- Native To-do, launched by the Home To-do header action.
- Native Calendar, launched by the Calendar Quick Access shortcut.
- Native Search, launched by holding Search or using the Stars page's Native search action.
- Native notebook/document viewers and the file manager, reached when opening files, pages or folders.
- A native Favorites launch attempt from an inherited pin, with an unavailable message when unsupported. This is not an implemented plugin Favorites screen.
- The device handwriting keyboard and operating-system permission/confirmation UI.

Sources: [active Home navigation](../src/PrettyHome.tsx), [open/launch helpers](../src/open.ts), [Search](../src/supersearch/SearchScreen.tsx), [Quick Access editor](../src/PrettyQuickEditor.tsx).

Review the distinct reachable states above without inventing a total from component names: one component can supply several visual states, and the same management content can be hosted in a full-screen page or inline section.
