# Settings wireframe review after 01.15.274

This is a design review, not a new application release. Application source remains [fe74e71](https://github.com/bvmccune/MySuperPrettyDashboard/commit/fe74e71e6c7bf8287812256ce66d99e246c3b174), packaged as [01.15.274](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.274). [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md) remains the authoritative current register. The review uses generic sample symbols, notebook names and task lists; private reference photographs are not included in the repository.

## New required ownership

Individual symbol configuration belongs to **plugin Settings**. Global recognition and automatic-task switches remain in Settings > Symbols. Per-symbol recognition, native keyword registration, inclusion in symbol search, digital conversion and task destination stay independent. The current library-owned individual floating editor has not yet been moved.

## Layout alternatives

### In-pane editing (recommended)

- Keep the persistent Calendar / To-do / Search / Symbols / About rail.
- The Symbols pane shows global controls and named symbol rows with the actual taught sample. A row opens that symbol's options in the same right-hand pane. Symbols stays selected in the rail.
- A parent Back arrow returns to Symbols. It preserves the local option draft; Save commits it and Cancel restores the last saved options.
- Task destination opens a focused chooser. No task creation, actual available native lists and an unavailable current assignment remain supported. The proposal adds no new destination type.
- Teaching/retraining stays in a floating window with a fixed drawing region. Supplementary content must not make the drawing surface scroll.
- Library-wide scanning, keyword maintenance, conversion and recovery use the Symbol management window. Their child views replace the current window body, with Back returning one level.

This gives individual configuration the most space and avoids placing the long option form in a second stacked window.

### Window navigation (alternative)

- The same Settings rail and global Symbols pane remain behind a single Settings-owned window.
- Manage symbols opens a Symbol library body. Selecting a symbol replaces that body with Symbol settings; Back returns to the library.
- Task destination, drawing, scan/maintenance and recovery replace the appropriate window body. They do not stack several floating editors on top of one another.
- Use distinct titles: Symbol library, Symbol settings, Scan and maintenance, Advanced maintenance and Recovery copies.

This more closely follows the supplied native window's forward-row navigation, while giving long forms less space. The reference visibly shows a forward chevron; the child Back state is a proposed corresponding navigation state, not a measured recreation of a visible back arrow in the photo.

## Shared behavior and review boundaries

Back navigates within Settings; Close returns to the originating Home/Search context. Search mode, query, results, scope and view must survive the visit. Forward/Back never silently commit options. A child chooser may update the unsaved parent draft; its Cancel restores the choice on entry. Escape/hardware Back follows the same hierarchy as visible Back.

The current application saves a new or retrained drawing before returning to the options editor. The wireframe keeps that boundary: saving a drawing is separate from saving name/behavior/task options. Canceling those options does not undo an already saved drawing. The options draft survives retraining. Proposed Undo-last-stroke is additional UI, not an existing released control.

Search index maintenance retains progress, Cancel, and annotation consent inside the Search pane. Recovery shows a retained original and its Export/Verify action, not only an empty state. Task automation shows the missing recognition/list prerequisite in its owning pane. User-entered configuration values and status stay local to the interactive mockup; it does not connect accounts, refresh the real index or write notebooks.

The wireframes use approximate native-style typography. They are not authoritative font measurements. Google Sans Flex remains dashboard-only, and there is no text-size setting in either proposal. Final native family, role sizes, touch geometry, keyboard behavior and pen delivery still require physical comparison.

## Search Quick Access feasibility

This is exploration, not a shipped feature. [SearchMode](../src/supersearch/SearchMode.tsx) defines All, Files and folders, Keywords, Stars, Handwriting, Typed text, Headings, Symbols and Dates.

Three different targets should be distinguished:

| Target | Example | Expected meaning |
|---|---|---|
| Search category | Headings | Open that mode ready for a query. A blank heading/keyword mode does not currently browse every heading/keyword. |
| Saved query/criteria | Headings containing a saved phrase, optionally in a folder | Restore mode, query and supported criteria and run that search. Persistence and launch parameters must be added explicitly. |
| Specific symbol | A taught question mark | Resolve a stable symbol ID and run Symbols search for that definition. An icon or name alone is not the identity. |

Stars already has a shortcut into the existing Search screen; blank Stars searches can produce results. Dates opens the date/range interaction. Shapes correspond to custom Symbols, not a separate general geometric search engine. Other categories require their appropriate text/criteria. The existing shortcut normalization and Home dispatch do not yet support generalized search targets or a specific symbol ID.

Keep at most one Stars and one Calendar destination. Distinct saved queries/symbols could perform distinct actions; duplicate detection should compare the canonical search target, not its user-chosen label/artwork. Deleted or unavailable symbol targets must not silently resolve to a different symbol. These are design recommendations, not additional implemented requirements.

## Linked-task presenter audit

The old Settings note-link diagnostic control was removed in [383b84a](https://github.com/bvmccune/MySuperPrettyDashboard/commit/383b84afec8c4e643ab308219066332b548a95c0). The native-style task editing work in [5fe9ca0](https://github.com/bvmccune/MySuperPrettyDashboard/commit/5fe9ca0a631128f677bf5e6c024664d9fb4d8ecd) still had a separate task-link failure path. [Current Home](../src/PrettyHome.tsx) opens the Linked task window only when the notebook action cannot resolve or open the verified target. Editing a task's name/date does not replace its link identity check.

Recommendation: remove the separate failure presenter and show a concise failure plus Retry in the existing To-do context. Retain [exact target verification](../src/prettyTaskLink.ts) and the [verified page opener](../src/open.ts). Do not substitute a stale page number or an ambiguous notebook. This presentation change is a proposal; it is not included in 01.15.274.

## Teaching failure and stroke limit

**Teach/Add/Retrain has not passed the user's device test.** The reported surface scrolls when attempting to draw. Current synthetic tests directly invoke responder callbacks and do not prove actual Manta stylus delivery or parent-interception behavior.

[SymbolTeacher](../src/supersearch/SymbolTeacher.tsx) still nests the pad in a ScrollView. Its grant callback returns no value; React Native's [Android responder guidance](https://reactnative.dev/docs/0.79/view#onrespondergrant) specifies returning true to prevent other native components taking the responder. The pad also stops requesting ownership after five completed strokes. These are concrete source gaps and plausible contributors, not proof of the cause in the last physically tested build.

The 2-5 range appeared in the engine migration [3328e11](https://github.com/bvmccune/MySuperPrettyDashboard/commit/3328e1168d0f17c1da6ac6eaee7c446ed18de425), before the teaching UI [1bd8049](https://github.com/bvmccune/MySuperPrettyDashboard/commit/1bd8049393a2e247cdaa2c1c2ed88791a4858ab9). The repository does not document a native Supernote requirement or measured justification for five. Native Stars uses different metadata; the history does not establish that this custom limit was copied from Stars.

The restriction is currently enforced by teaching/retraining, saved-example validation, the custom matcher, live stroke grouping, historical grouping, highlight-to-task association and digital-conversion checks. The custom template matcher requires the same number of strokes as the taught example, although order/direction can vary. Its current correspondence search explores permutations; simply raising the maximum would expand work and leave other layers inconsistent. A one-stroke minimum is also an implementation choice, not a demonstrated platform restriction.

Recommended engineering order:

1. Use a fixed drawing region and correct native ownership/cancellation handling; append the final event position and preserve completed strokes after an interruption.
2. Keep contact inside that region captured at the limit, with a visible message rather than scroll fallthrough. Add/retrain save failures retain ink.
3. Verify the actual pen path, pointer/tool handling and coordinate frame on the Manta. If native input is needed, register a real drawing View; an unexported SDK declaration is not a working canvas.
4. Separately decide and benchmark the supported custom-symbol range. Update validation, live/history grouping, task association and conversion together; retain old definitions. Optimize stroke assignment before increasing the cap substantially.
5. Close acceptance only after real drawing, save/reopen, retraining and later recognition tests. Search, task creation and opt-in conversion are separate downstream checks.

The drawing wireframe continues to show the current 2-5 range so it does not promise unimplemented capacity. It illustrates the intended fixed-canvas/retained-ink behavior, not a passed native test.
