# Dashboard acceptance checklist

Use one consolidated build after package checks. Confirm the version, retained preferences, shortcuts and existing keywords. Home, Settings and Search should have no custom symbol controls. No symbol setup, migration, handwriting exercises or cleanup are needed.

- Search an existing native keyword by name and confirm the exact page. Browse with a blank keyword query. Check Stars separately.
- Keep existing manual task history when upgrading. Check that an uncertain submission is not repeated.

## 1. Settings and navigation

Requirements: G02–G04, N01–N05 and N08–N10, SE14–SE15, I04.

- Verify the persistent **Calendar / To Do Sync / Search / About** rail, native black header and selection indicator.
- Verify ON/OFF switches, help windows and the four settings panes.
- The Search pane has one annotation toggle; no Symbols row, text size or date preference. Enter a numeric date such as 03/04 and confirm month/day interpretation.
- Search's gear opens its corresponding Settings pane and Close returns to the same query/results/mode.
- Event details, Search/Recent filters and help use windows. Back closes the current child before its parent.
- A failed task link uses the information Prompt/OK over its task context. Editing a task remains separate.
- Compare secondary font sizes/weights and physical window dimensions with native Supernote. Google Sans Flex belongs only to dashboard text.

## 2. Search, Recent, metadata and previews

Requirements: R01–R10, SE01–SE15, M01–M13.

- Open Recent repeatedly: first category/Modified (or actual native Opened when available), List default; Today at top right.
- Confirm New notes is original notebook creation, New pages is actual added-page time, and later edits do not fabricate a new creation date.
- Exercise Search categories, first-tap submission, last ordinary mode persistence and empty Stars.
- Compare shared list rows/labels with Page previews. Notebook results open last view; exact matches open their page. Notebook cards omit First Page. PDF/book/image type-icon fallback remains an accepted capability boundary.
- Test all applicable metadata fields: name, modified, notebook created, page created, size, page count, handwriting updated, type and folder. Missing values sort last and do not match active bounds.
- Change source data and refresh. Metadata should update without leaving the visit. Switch to an incompatible mode; a hidden old filter must not remove all results.
- Choose a temporary metadata sort; confirm it does not overwrite the saved Search Best match/Newest first default. Sort before changing preview pages.
- Exercise New pages Retry and index Cancel; retain category/date/view/query and usable partial results without unrelated Home/network refreshes.

## 3. Home, Quick Access, ordinary tasks and calendar

Requirements: H01–H09, Q01–Q14, T01–T13, C01–C08.

- Four quadrants fit without scrolling; clock/status icons/branding remain in the approved positions. Return from secondary pages retains snapshots and avoids unnecessary full reloads.
- Quick Access permits one Stars and one Calendar; creation and link changes reject duplicates. No new general/category/symbol search shortcuts appear.
- Hold a tile for contextual Rename/Link/Up/Down/Left/Right/Delete. Tile/neighbor geometry remains stable; moves do not wrap columns, and overflow pins persist. Rename/link/icon changes preserve unrelated pin fields; Delete removes only the shortcut.
- Stars opens Search Stars. Calendar launches the native app normally. Favorites remains clearly unavailable.
- Add an ordinary task to Inbox, including with no custom lists. Rename, due date, Move, Complete and Delete must preserve unrelated fields and verify the mutation. Test Cancel/Today/No due date and exact linked-note navigation.
- Check external event names/times/durations, ended-today visibility, overlaps, seven-day arrows/Today and event-detail return. Verify actual feed authorization/offline snapshots and supplied rich fields without invented values.
- Create a note with the approved template/recognition/orientation flow; existing names must not be overwritten.

## 4. Regression checks after 279

- Enter text on Home, switch to Keywords and submit once. Return to Home and confirm the field is clear. Switching to Dates must clear unrelated text.
- Open Templates, use device Back and confirm the New Note draft remains. Try an existing name with different capitalization. Cancel without modifying the original.
- During a folder permission failure, verify that Recent retains known rows and offers Retry for the active category. After access returns, Retry must restore the list without changing the chosen day or view.
- Confirm exact-page shortcuts open the requested page. An invalid saved page must give a repair message without opening another page.

## 5. Final acceptance record

Record version, device/firmware, pass/fail requirement IDs, exact visible errors and reproduction steps. Measure initial/return/search/recognition latency, storage growth and battery behavior during ordinary use. Private notebooks, task text, photos and credentials stay private; public reports use synthetic reproduction data.

Passing this batch closes physical acceptance. Passing CI alone does not.
