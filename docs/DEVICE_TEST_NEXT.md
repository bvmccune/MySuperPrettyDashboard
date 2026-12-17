# Next SmartyNote device test

**01.18 development.** Verify on the previously scanned notebook first. Open Symbols, select a taught symbol from the results area, and verify exact-page opening. Scan the current notebook, close management and verify that a single matched symbol opens its results automatically. Search Keywords by its human-readable name and confirm the displayed page. A count of one symbol/page pair may represent many marks.

Live test on a disposable page only. Write a fresh line, highlight the words with the native highlighter, switch to the black writing pen and draw an assigned mark beside the highlight. Let the notebook sit idle. Check the last task status and verify the native task and page link. Test conversion independently with an isolated mark. Check live motion, match counts, queued or failed conversion status and reopen the note. An earlier historical scan cannot generate a task.

**Earlier baseline.** Keep 00.11.137 available for rollback. The device confirmed ordinary Inbox creation and symbol teaching in 276. Preserve the existing library on upgrade.

## Recognition first

1. With a saved, enabled hashtag, run Scan existing handwriting for the current notebook. This read-only recognition pass should report one symbol/page pair for a page containing three hashtags. It does not replay live tasks or alter ink.
2. In a disposable notebook, draw a new four-stroke hashtag with no highlight. Confirm a live match and no task. Check ink, highlights, groups compared and rejection reason if matches stay at zero. Live counters exclude the historical scan.
3. Test the two independent paths below with new marks. Use isolated black ink on the main layer. Test one assigned mark after highlighting a synthetic line of text. A mark alone must never submit a task.
4. On an upgrade from 276 skip the one-time empty library check. The migration below applies only to fresh or pre-migration installations.

## Independent feasibility checks

Use a disposable notebook with ordinary black main-layer ink and synthetic text. Record the build and stage reached without publishing notebook contents. Stop at the first failure in each independent path.

1. Create one ordinary Inbox task. Verify it in native To-do after synchronization. If confirmation is uncertain, inspect native To-do before any further submission.
2. Teach a hashtag and reopen the library. With tasks and conversion off, draw it again. Check pen events, matches, keyword writes and exact-page search separately. A keyword alone proves neither replacement nor task creation.
3. Enable only conversion alongside recognition. Draw a slightly uneven hashtag away from unrelated writing, wait for idle, then close and reopen the note. Compare it with the digital preview. Require preserved neighboring strokes, a recovery copy and a searchable result. Stop on a recovery warning.
4. Disable conversion. Assign Inbox and enable task automation. Highlight a synthetic handwritten line, draw the hashtag last and continue writing elsewhere. Verify one task, only the highlighted words, today’s due date and the exact page link in native To-do. Check that reopening does not duplicate the task.
5. Test both paths together only after separate passes. A successful cloud readback does not establish native synchronization.


The source implementation and automated/package gates are recorded separately. This is the physical acceptance sequence for all changed and retained flows, using the existing [126 requirement IDs](ACTIVE_REQUIREMENTS.md). No new design approval is required before testing.

## 1. First launch and the one-time cleanup

Requirements: Y02, Y05, N06, V01–V04.

1. Install the new package and confirm its version in About/dashboard.
2. Open **Settings → Symbols**. The library should be empty, with Teach a new symbol available. Automatic recognition/task creation begin off after the reset.
3. Open Symbol management and inspect the old-keyword cleanup status. Exact old SmartyNote-owned keywords are removed only after a verified notebook backup/write. Ordinary keywords, native Stars and handwriting remain.
4. If notebooks are pending because they are open, close them and use **Symbol management → Retry symbol keyword cleanup**. Missing/unreadable/changed notebooks remain pending; ambiguous duplicates are blocked; labels with missing ownership evidence are preserved as unverified. These are honest statuses, not a false completed cleanup.
5. After teaching a new symbol in step 2 below, close/reopen SmartyNote and restart the device. The new definition and its options must remain. The migration must not run again or remove newly taught symbol keywords.

Record the counts/status, without posting notebook content publicly. A manual keyword is never authorized for deletion by its spelling alone.

## 2. Teach through the real UX

Requirements: N06–N07, Y03–Y04, Y06–Y09.

1. Tap **Teach a new symbol** and draw a representative task symbol. The page must remain still while the pen draws inside the box. No stroke counter/minimum/maximum should appear.
2. Save, rename it, return to Symbols and reopen its options. **Saved sample** must match the taught drawing. Try Clear and Cancel; cancelled work must not replace a saved sample.
3. Separately teach a dot, a single line and a sample using more than five strokes. All nonempty samples should save. A blank canvas cannot save a drawing.
4. Use Edit to retrain; verify a successful drawing save survives later option cancellation. While saving or while the pen is down, navigation must not discard the drawing.
5. Toggle recognition, native keyword registration, Search inclusion and conversion independently. Save/reopen and restart to verify each persisted value.
6. Turn on global Automatic recognition, return to a notebook and draw the taught shape. Check native keyword behavior (if enabled), Symbol search (if included), page context and exact-page opening. Teach a closed shape and redraw it starting at a different point/direction.

If anything fails, record the exact action, visible status and build. The previous scrolling failure is considered closed only after this real pen test succeeds.

## 3. Clean digital output

Requirements: Y04, Y15–Y17.

1. Compare **Saved sample** with **Digital symbol**. A new symbol should derive its output from the drawing. Check that no catalog choice is required.
2. Verify clean lines and preserved intersections. A shape that differs from the intended symbol fails acceptance even when the write succeeds.
3. Save with conversion off, draw a recognized symbol and confirm ink is retained. Then enable conversion for that symbol and draw another.
4. On a supported notebook page, let processing finish, leave the notebook, reopen it and confirm the clean replacement persists. Nearby handwriting, highlights, unrelated dots and other metadata must remain unchanged.
5. Search for the converted symbol and open its exact page. Reopening/rescanning must not repeatedly convert it or create a second task.
6. In Symbol management, test explicit historical conversion on a closed notebook and verify its original recovery copy/export. Historical work must not create tasks.

Conversion currently refuses mixed-content/non-main-layer pages where preservation cannot be verified. Recognition/search/tasks are independent of that conversion guard. A refusal must be visible and must leave the page intact; it is not a successful conversion.

## 4. Automatic task creation — priority acceptance test

Requirements: Y07, Y11–Y13, T01, T08, T13.

### Setup

1. In **Settings → To Do Sync**, connect the existing account if needed and run **Test sync**. Native To-do cloud synchronization must also be enabled so cloud-created tasks appear in the device's native To-do app.
2. In **Settings → Symbols**, enable **Automatic recognition** and **Automatic task creation**.
3. Open the taught task symbol. Leave **Recognize new handwriting** on, choose **Task destination → Inbox**, tap Done, then **Save symbol**. Digital conversion can stay off for the first task test.

### Create and verify

1. In a notebook, write a short unique test reminder.
2. Use the native marker/highlighter over that handwriting. For multiple lines, highlight each intended line.
3. Switch to a handwriting pen and **draw the assigned symbol last**, on the same page/layer context. Do not navigate away while processing.
4. Check the task status under Symbols if necessary. Success must be reported only after native-account read-back verifies the actual task.
5. Confirm one task with the intended recognized title, **due today**, in **Inbox**. After native sync, confirm it in native To-do as well as the dashboard.
6. Tap its notebook icon and confirm the exact notebook and page opens.
7. Redraw the symbol over the same selection and reopen/restart. The existing task must not be blindly duplicated.
8. Assign a second symbol to a real custom list and repeat with different text. Confirm the destination and exact link. Switch a symbol to No task creation and verify it stops task creation independently of Search/keywords.

### Failure/recovery checks

- With automation off or without a fresh highlight, no automatic task should be submitted.
- Native marker contours are preferred. Explicitly absent contours can use the independently measured current Manta marker profile; other unsupported widths/pages and malformed contours are refused. If marker geometry, visible layers, OCR, context or destination cannot be verified, a specific failure must be visible and no task sent.
- If a response is uncertain after submission, the pending journal must be retained; repeating the gesture must not blindly resubmit. Reconnect/refresh and inspect actual task state.
- Highlighted text on another visible layer is supported; hidden ink must not become a task. Changing page/layer between the fresh highlight and final symbol cancels that gesture.
- Historical scan, keyword cleanup and conversion alone never generate old tasks.

## 5. Settings and navigation

Requirements: G02–G04, N01–N10, SE14–SE15, I04.

- Verify the persistent **Calendar / To Do Sync / Search / Symbols / About** rail, native black header and selection indicator.
- Verify ON/OFF switches, direct Rename/Edit/Delete icons, help windows and the Move task-style Inbox/list destination chooser.
- The Search pane has one annotation toggle; no Symbols row, text size or date preference. Enter a numeric date such as 03/04 and confirm month/day interpretation.
- Search's gear opens its corresponding Settings pane and Close returns to the same query/results/mode. A dirty symbol draft offers Save/Discard/Keep editing.
- Event details, Search/Recent filters, teaching, routing and help use windows. Back closes the current child before its parent.
- A failed task link uses the information Prompt/OK over its task context. Editing a task remains separate.
- Compare secondary font sizes/weights and physical window dimensions with native Supernote. Google Sans Flex belongs only to dashboard text.

## 6. Search, Recent, metadata and previews

Requirements: R01–R10, SE01–SE15, M01–M13.

- Open Recent repeatedly: first category/Modified (or actual native Opened when available), List default; Today at top right.
- Confirm New notes is original notebook creation, New pages is actual added-page time, and later edits do not fabricate a new creation date.
- Exercise Search categories, first-tap submission, last ordinary mode persistence, empty Stars, taught-symbol selection and independent Jellyfish entry.
- Compare shared list rows/labels with Page previews. Notebook results open last view; exact matches open their page. Notebook cards omit First Page. PDF/book/image type-icon fallback remains an accepted capability boundary.
- Test all applicable metadata fields: name, modified, notebook created, page created, size, page count, handwriting updated, type and folder. Missing values sort last and do not match active bounds.
- Change source data and refresh. Metadata should update without leaving the visit. Switch to an incompatible mode; a hidden old filter must not remove all results.
- Choose a temporary metadata sort; confirm it does not overwrite the saved Search Best match/Newest first default. Sort before changing preview pages.
- Exercise New pages Retry and index Cancel; retain category/date/view/query and usable partial results without unrelated Home/network refreshes.

## 7. Home, Quick Access, ordinary tasks and calendar

Requirements: H01–H09, Q01–Q14, T01–T13, C01–C08.

- Four quadrants fit without scrolling; clock/status icons/branding remain in the approved positions. Return from secondary pages retains snapshots and avoids unnecessary full reloads.
- Quick Access permits one Stars and one Calendar; creation and link changes reject duplicates. No new general/category/symbol search shortcuts appear.
- Hold a tile for contextual Rename/Link/Up/Down/Left/Right/Delete. Tile/neighbor geometry remains stable; moves do not wrap columns, and overflow pins persist. Rename/link/icon changes preserve unrelated pin fields; Delete removes only the shortcut.
- Stars opens Search Stars. Calendar launches the native app normally. Favorites remains clearly unavailable.
- Add an ordinary task to Inbox, including with no custom lists. Rename, due date, Move, Complete and Delete must preserve unrelated fields and verify the mutation. Test Cancel/Today/No due date and exact linked-note navigation.
- Check external event names/times/durations, ended-today visibility, overlaps, seven-day arrows/Today and event-detail return. Verify actual feed authorization/offline snapshots and supplied rich fields without invented values.
- Create a note with the approved template/recognition/orientation flow; existing names must not be overwritten.

## 8. Final acceptance record

Record version, device/firmware, pass/fail requirement IDs, exact visible errors and reproduction steps. Measure initial/return/search/recognition latency, storage growth and battery behavior during ordinary use. Private notebooks, task text, photos and credentials stay private; public reports use synthetic reproduction data.

Passing this batch closes physical acceptance. Passing CI alone does not. Keep the same 01.15 cycle until the next actual review is complete.
