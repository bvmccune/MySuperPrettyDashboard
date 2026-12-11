# Settings implementation and wireframe history

**Current implementation: 2026-12-11.** The latest user directions supersede the earlier review wherever they differ. The source-backed [screen inventory](SCREEN_INVENTORY.md), [active register](ACTIVE_REQUIREMENTS.md), [release evidence](RELEASE_VERIFICATION.md) and [next test](DEVICE_TEST_NEXT.md) describe the current behavior.

## What changed after the review

| Topic | Current implemented behavior |
|---|---|
| Cloud rail category | **To Do Sync**. The dashboard quadrant remains To-do. |
| First-use symbols | Empty library. All former built-in/taught definitions retire once; new teaching survives relaunch. |
| Old keywords | One-time resumable deletion of exact SmartyNote-owned symbol keywords only. Manual/unverifiable metadata is preserved and reported. |
| Digital output | **Cleaned, snapped canonical geometry**, separate from recognition sample. The former rough normalized-template explanation is superseded. Actual output is previewed and selectable. |
| Drawing | Native Android ink surface; full sample retained, no min/max strokes and no symbol-count cap. Dots/single lines allowed; Clear/Cancel/Save; no Undo added. |
| Symbol task route | Distinct No task creation, Inbox and named-list data across persistence/payload/read-back. B79 Inbox, B80 lists and B63 selected mark. |
| Settings structure | Calendar / To Do Sync / Search / Symbols / About; individual symbol editor in the right pane; direct Rename/Edit/Delete and focused help. |
| Search preferences | One annotations toggle; no duplicated Symbols link, no date-order preference and no text-size setting. Fixed en-US MM/DD. |
| Link failure | Native Prompt / information icon / Unable to open the linked page. / OK; no automatic link deletion. |

## One Settings hierarchy

Changing category changes the right pane. Opening a symbol retains Symbols selection and presents its options there. Back returns to the overview. Direct actions, destination selection, clean-output selection, drawing and help use focused windows; Symbol management holds scope/scan/keywords/conversion/recovery together.

Back does not silently save. A destination chooser's Done updates only the option draft; Cancel restores its entry value. Save commits options, and a dirty departure offers Save/Discard/Keep editing. A successfully saved drawing is a separate transaction and survives later option cancellation. Search context remains mounted beneath Settings.

## The two handwriting concepts

**Recognize handwritten annotations in PDFs and books** is the single `pdfInk` preference. It recognizes text for search; printed document text is not part of that operation. Explicitly turning it on enables future recognition. Turning it off stops further recognition; existing indexed annotations remain searchable. There is no second Include handwritten annotations switch or automatic timed opt-in.

**Recognize new handwriting** on a symbol means matching that taught shape in new strokes. It is independent of native keyword registration, Symbol search visibility, digital conversion and task destination. **Include newly added pages** is separate date-evidence behavior when writing dates are unavailable.

## Clean digital symbols

The saved handwriting example and canonical output are distinct. The output catalog supplies dot, snapped line, rectangle, circle, ellipse, triangle, regular star, check, cross, boxed X/check and crossed circle. Ambiguous inference does not guess an output; the chooser makes it explicit. Selecting a clean output does not add a built-in symbol definition or independently create a new live task trigger.

The exact preview template is fitted into the recognized mark for native persistent conversion. Existing pages are changed only by explicit historical conversion. Backup, stable identity, unchanged unrelated content and read-back verification remain required; unsupported mixed/non-main-layer pages are visibly refused.

## Historical Revision 2 PDF

The previously delivered review had **14 pages**, 14 matching bookmarks, 13 index links, 13 distinct product frames and continuous numbering. It remains useful as layout history. It is **not the final implementation specification for digital output or startup cleanup**.

| Page | Historical frame |
|---|---|
| 1 | Review index/navigation |
| 2 | Calendar settings |
| 3 | To-do connection (now named To Do Sync) |
| 4 | Search settings |
| 5 | Search help |
| 6 | Symbols overview (now starts empty) |
| 7 | Individual symbol options (now clean digital output) |
| 8 | Native task destination |
| 9 | Unrestricted drawing window |
| 10 | Digital conversion help (clean geometry supersedes rough template) |
| 11 | Delete symbol Prompt |
| 12 | Flat Symbol management |
| 13 | About |
| 14 | Linked-page failure Prompt |

No duplicate review screens or old alternative designs are additional active requirements. Private photographs/handwriting stay outside this repository. The new installable implementation is verified through the release gates, while actual Manta pen delivery, native account synchronization, conversion/reopen/recovery and typography remain physical acceptance.
