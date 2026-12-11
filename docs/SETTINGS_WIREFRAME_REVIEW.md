# Settings wireframe review - Revision 2

Updated December 11, 2026 from the maintainer's latest corrections and native reference photographs. This is one revised design for review. It replaces the earlier two-layout proposal, Quick Access Search expansion, capped-stroke proposals, and inline linked-task Retry recommendation.

Application source remains [fe74e71](https://github.com/bvmccune/MySuperPrettyDashboard/commit/fe74e71e6c7bf8287812256ce66d99e246c3b174), packaged as [01.15.274](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.274). New interface requirements below are not shipped or device-accepted by this documentation update. [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md) is the current requirement/status register; [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md) separates released surfaces from the required design.

Only generic synthetic symbols, notebook names and task lists appear in the review. Private reference photographs, calendar addresses/tokens, account details and real handwriting remain outside the public repository.

## Decided requirements

| Area | Current direction |
|---|---|
| Quick Access | Keep Stars as the only Search shortcut. Do not add general Search, category, saved-query, heading, keyword or specific-symbol shortcuts. Preserve existing non-Search destinations and at most one Stars and one Calendar. |
| Settings ownership | Keep Calendar / To-do / Search / Symbols / About in the rail. Individual symbol options belong to Settings. Remove the duplicate Symbols-management row from Search settings. |
| Native presentation | Black full-page header, Close X and Settings at the left, current pane title over the right content area, outline category icons, dotted rail boundaries, narrow active marker at the rail's right edge and solid content dividers. |
| Binary settings | Use native-style ON/OFF toggles for Yes/No preferences, rather than checkboxes. Mutually exclusive choices use a right-aligned selected mark, following the supplied native selection pane. |
| Help | Use the supplied circled question-mark pattern beside the relevant setting. Open a focused help window instead of another help pane or Settings-within-Settings. |
| Dates and fonts | Fixed en-US MM/DD for numeric date parsing/display; no date-order or text-size preference. Google Sans Flex is dashboard-only. Secondary UI uses native Supernote typography. Exact family/role sizes remain a device-comparison gate; PDF measurements are provisional. |
| Symbol actions | Approved Rename B08, Edit B04 and Delete B47 controls replace redundant action rows/panes. Rename edits in place; Edit opens drawing; Delete opens a confirmation prompt. |
| Digital preview | Show Saved sample and Digital symbol at the top of individual options. The output depicts the stored conversion template, not a newly invented clean geometric shape. |
| Task destination | Use the Move task visual vocabulary: Inbox B79, other lists B80, selection B63 at the right. No task creation, Inbox and a named list are distinct meanings. |
| Teaching | Remove all symbol stroke-count limits, including the minimum. A dot or single line is allowed. Do not add a replacement cap, Undo requirement or previous limit/boundary states. The drawing-scroll failure remains open. |
| Failed links | Use the supplied native contextual prompt family. An error-only prompt is sufficient without a visible search phase. Do not create a separate error page or replace verified-target checks. |

The photographed switch is cropped. The review establishes its ON/OFF role and placement, not exact native geometry. The circled question mark is authorized by the reference; it is not claimed as a new shipped SVG or assigned a fictitious registry ID.

## Review order

The revised PDF uses one continuous physical page sequence, one index and matching bookmarks. There is no separate screen counter to confuse with page numbering. Each window follows its owning settings flow; the final linked-page prompt is explicitly outside Settings.

| PDF page | View | Purpose |
|---|---|---|
| 1 | Review map | Scope, sequence and design-versus-release status. |
| 2 | Calendar | Feed address/token, connection and direct refresh. |
| 3 | To-do | Connection and direct Test/Disconnect. |
| 4 | Search | Two independent preferences, direct maintenance and help. |
| 5 | Search help | Explains annotation recognition without a second consent preference. |
| 6 | Symbols | Global switches, saved symbol rows, Teach and management. |
| 7 | Individual symbol settings | Saved/output previews, icon actions, preferences and destination. |
| 8 | Task destination | No task creation, Inbox and named lists with native icons/selection. |
| 9 | Teach/redraw | Fixed drawing area; one line is valid in the required behavior. |
| 10 | Digital conversion help | Stored template, future recognition and explicit historical conversion. |
| 11 | Delete symbol prompt | Removes the definition, retaining existing handwriting/native keywords. |
| 12 | Symbol management | Scope, scan, keyword actions, conversion and recovery in one window. |
| 13 | About | Version and attribution. |
| 14 | Linked-page failure prompt | Native contextual error outside Settings navigation. |

The delivered Revision 2 pack contains 14 pages, 14 matching bookmarks, 13 index links and 13 distinct product frames. Page order, numbering, text boundaries and each rendered page were checked.

The drawing window appears once, rather than as empty, failed-save and stroke-boundary duplicates. Save failures must still retain the drawing; that requirement does not need another full duplicate wireframe.

## One Settings hierarchy

Selecting a category changes the right pane. Selecting a symbol opens its options there while Symbols remains selected. The native Back arrow returns to the Symbols overview. Direct actions and contextual help do not create extra full pages.

Saved symbols appear directly in the Symbols overview, without an intervening library pane. Global recognition and automatic-task switches remain there. Per-symbol recognition, native keyword registration, search inclusion, digital conversion and task assignment stay independent.

Symbol management is one focused window containing scan scope, explicit maintenance actions and a recovery-copy section. The former Advanced maintenance and Recovery copies child pages are removed from this proposal. Retained originals can be exported directly; a long recovery list must remain usable without stacking another settings hierarchy.

Back navigates, without silently saving. A chooser's Done updates the option draft; Cancel restores its entry value. Save commits the option draft; Cancel restores saved options. Leaving a dirty option draft requires an explicit save/discard decision rather than silent loss. Close returns to the originating Dashboard/Search context with query, mode, results, scope and view preserved.

Saving a taught/retrained drawing remains separate from saving options, as in the current application. The option draft survives the drawing visit; canceling options does not undo a separately saved drawing. The interactive review keeps its operations local and does not write notebooks, update the real index or connect accounts.

## One handwritten annotation control

[SearchSettingsPane](../src/supersearch/SearchSettingsPane.tsx) and [the Search engine](../src/supersearch/engine.ts) use one `pdfInk` preference for both the old Recognize handwriting toggle and Include handwritten annotations consent. These are not independent features.

Revision 2 labels the setting **Recognize handwritten annotations in PDFs and books**. Its help window explains that it makes annotations searchable, excludes printed document text and may take time initially. Turning it off stops further recognition; previously indexed annotations remain searchable. The old consent is not presented as another option. Explicitly enabling the toggle supplies that choice; progress and Cancel remain inside Search.

**Include newly added pages** stays separate: it concerns page/date evidence when a writing date is unavailable, not annotation recognition. A symbol's **Recognize new handwriting** is also different: it detects its configured shape in pen strokes rather than recognizing text in document annotations.

Removing the duplicate Symbols-management row from Search settings does not remove Symbols as a Search result mode. Finding occurrences belongs in Search; teaching definitions and configuring their behavior belong in Settings > Symbols.

## Inbox is a required new symbol destination

[Manual Move task](../src/PrettyHome.tsx) already uses B79 for Inbox and B80 for other lists. Its Inbox request maps to `taskListId: null` in [prettyCloud](../src/prettyCloud.ts).

Current [SymbolSettings](../src/supersearch/SymbolSettings.tsx), [private symbol storage](../src/symbols/private-library.js), [task preview](../src/symbols/task-preview.ts) and [task payload](../src/symbols/task-payload.js) do not support that route: empty/null means No task creation, while an enabled route expects a nonempty custom-list ID. Adding an Inbox row alone would be incorrect. Preserve an unavailable current assignment and a failed list-read state; do not silently reset either to Inbox or No task creation.

Implementation must preserve distinct disabled, Inbox and named-list assignments through persistence, validation, preview, transaction, payload and verification. The wireframe shows the newly required Inbox state. Choosing it updates the symbol draft; it does not immediately move an existing task as the manual Move window does.

## The digital preview shows the actual output template

[Digital symbol planning](../src/symbols/digital-symbol-plan.js) renders `definition.icon`. Untouched built-ins use a preset template; custom/retrained symbols use normalized/resampled taught paths. The code fits and centers them; it does not straighten edges, idealize circles, square corners or otherwise beautify a shape. [Native conversion](../src/symbols/digital-convert.ts) writes the planned strokes.

Revision 2 places two labeled previews above the options:

- **Saved sample:** the persisted recognition example, without claiming to recover raw original teaching ink.
- **Digital symbol:** the stored output template fitted into a comparable preview box.

For a taught/retrained definition these may look almost identical, which is truthful. The review uses the same slightly irregular synthetic boxed-X paths in both. A stock built-in instead shows its preset output; Circle with cross has a vertical/horizontal cross, not a diagonal X.

The store does not retain untouched raw teaching capture. A historical before/after comparison must not be promised without adding that storage. Conversion stays independent and does not immediately rewrite existing pages when enabled. Historical conversion remains an explicit management action with existing verification/recovery safeguards.

## Unrestricted teaching is the approved target

There is **no minimum or maximum stroke count** in the requested behavior. A dot or single line is a legitimate user-chosen sample. The new window omits counters, range guidance, limit states and the previous Undo proposal. Only a wholly empty canvas has no drawing to save.

Release 01.15.274 still limits capture, stored-example validation, live/history matching and conversion across [SymbolTeacher](../src/supersearch/SymbolTeacher.tsx), [symbol-library](../src/symbols/symbol-library.js), [private-library](../src/symbols/private-library.js), [event-engine](../src/symbols/event-engine.js), [historical-index](../src/symbols/historical-index.js) and conversion checks. Single points and zero-width/height examples encounter additional normalization/path checks. Removing the visible counter alone cannot meet the requirement.

Application changes remain open. The prior capped-range recommendations are superseded. Real-device testing must still establish pen delivery, saving/reopening the sample and later recognition. Local prototype drawing or synthetic callback tests cannot close the reported Manta scrolling failure.

## Failed links and task editing

Task editing changes task content/date/list; it does not replace notebook-page resolution. Retired Settings diagnostics are distinct from the active failure path in [Home](../src/PrettyHome.tsx). [Task-link verification](../src/prettyTaskLink.ts) and [the page opener](../src/open.ts) remain necessary.

Revision 2 uses a native Prompt with an information icon, **Unable to open the linked page.**, and one lower-right **OK** button. This is the error-only option allowed by the maintainer. It stays over the originating task context and adds no plugin page. If lookup takes long enough to need feedback, the supplied Searching/Cancel prompt is the appropriate progress state; no artificial wait is added.

The reference's target-does-not-exist/Delete-the-link message must not be used for every open failure. An unverified or temporarily inaccessible target is not proven missing. This review does not introduce automatic unlinking or Delete task. Any later delete-link option must remove only the link after a verified missing-target result.

## Implementation and acceptance

The wireframes record the current decisions and revised layout. They do not replace the application package or certify native typography, pen delivery, Inbox routing or unrestricted-stroke recognition. The requirement register keeps those implementation/device checks open. No application code, SVG asset, release number or build changes in this review.
