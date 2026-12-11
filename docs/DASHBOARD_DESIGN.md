# Dashboard design

[ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md) records current status and resolves precedence. This document contains the active dashboard specification; superseded add tiles, management pages, expanded selected tiles, two-row shortcut controls and per-screen approval gates are not alternative designs to restore.

## Home structure and header

Preserve the established 2×2 layout, proportions, typography, heading heights, dividers, clock and New Note position. Home does not scroll. Google Sans Flex and the dashboard scale tokens apply to dashboard text only. All Supernote-modeled secondary pages and Home-hosted windows require native typography; the current source inherits the device/platform font, while exact native-app fonts, role sizes and physical parity remain unverified. The plugin text-size preference and saved multiplier are retired.

| Quadrant | Decorative header artwork | Permanent action | Additional action |
|---|---|---|---|
| Events | Coffee | B49: open the read-only seven-day agenda page | None |
| To-do | Plant | B82 All: open native To-do | B50 New Task, beside All |
| Quick Access | Crystal | B23 Insert: open the create-shortcut window | None |
| Recent Notes | Lizard | B39: open the full Recent page | None |

These retain the approved 255 header treatment with the later Insert-only Quick Access exception. Header actions are smaller than decorative artwork; retain established hit areas, header heights and contextual labels/overflow meaning. There is no permanent Quick Access Edit or View All action and no add tile.

Starry Night v4 is the plugin launcher, not another Home shortcut. A01 Jellyfish is the separate Symbol search launcher, and the gear opens plugin Settings. Preserve the SmartyNote label and required attribution without the withdrawn personal/name label. Retain status order: Refresh, Settings, Wi-Fi, battery percentage, battery, and lightning only while charging. Keep note-created date-strip dots where source data supports them.

Ordinary Search stays in the narrower 146-style launcher slot. Extend it slightly and shift A01 right to match New Note's visible height and optical gaps without moving New Note's established center. Reference units: both launcher slots 43.5 wide, gaps 14, right inset 11.75, A01 image 45 and B12 image 43.5; preserve SVG bytes and use non-overlapping hit areas. These are approved layout targets, not a claim of final physical fit.

Home's ordinary search selector shows the selected icon with dropdown indication; menu entries retain descriptive names. Symbols is not an ordinary dropdown choice. Submit query or selected symbol on the first tap, clear Home input on departure/submission, preserve the last ordinary mode independently, and retain native Search on a 200 ms hold. A01 opens the same Search screen in Symbols mode. A Stars shortcut opens that screen in Stars mode with an empty query.

## Quick Access

### Selection and movement

B23 Insert opens a create window. Hold an existing tile for 200 ms to select it. Tap its label to deselect; selecting another tile transfers selection. Empty-space gestures do not open editing or reordering.

Selection preserves the tile's original width, height, position and logical column, including its neighbor. Ellipsize only the displayed name; keep the saved name intact. Suppress the decorative shortcut icon only during selection and measure against the original unselected geometry. All seven contextual actions occupy a **single horizontal row inside the selected tile**:

**B08 Rename → B31 Link type → B84 Up → Down → Left → Right → B47 Delete.**

Use the exact native-reference-derived outline B84 and rotations for direction. Gray impossible directions, swap only occupied adjacent cells, never wrap across columns, preserve all pins and retain selection. Compact action slots require physical pen/touch acceptance. No tile expansion, second action row, header relocation or separate management page is active.

Retain up to 30 saved pins, with next/previous groups inside the quadrant when they do not fit. Home remains non-scrolling. This paging approach preserves existing pins without a View All page.

### Creation, names, icons and destinations

Preserve all five destinations: Notebook, Document, Folder, Calendar and Stars. Notebook/document shortcuts support last-viewed or exact page; folder browsing remains bounded to supported roots. Validate whole positive page numbers and reject duplicate destinations while allowing distinct explicit pages of the same file. Native exact-page opening must not silently substitute the wrong page.

**Allow at most one Calendar and one Stars shortcut, regardless of name or artwork.** Disable an app destination already used by another pin in both create and link choices; exclude the current edited pin from that check. Recheck mutations. Legacy normalization retains the first valid pin for each of these app destinations and removes only later duplicate instances, preserving unrelated shortcuts and favorites. Read back saved preferences before reporting success.

Native Favorites is not an available new destination, and must never silently open a folder. Retain inherited Favorites pins for editing/removal and show their native-opening limitation. B69 remains a valid selectable shortcut image independently of that limitation.

Rename is a compact native Edit Task-like window: current icon as icon-only keyboard trigger, name field, B56 clear, outlined Cancel and solid OK. Preserve the destination and exact page. Link type is a native Move to-inspired window: read-only Current link above a divider, the existing supported alternatives below, and Cancel. A file/folder choice continues inside the window; a direct app choice saves only after verification. Changing a link or page mode preserves both the saved name and chosen artwork, including the previously displayed default icon.

The plugin-rendered icon keyboard offers **all B01–B84 functional icons**, including reserved/status artwork, with no visible names, search or filter controls. Retain accessibility labels. Icons identify the shortcut visually and never change its action. The inactive labeled/searchable catalog and full-screen management/reorder/delete editor branches are removed from the current source.

Delete uses a compact confirmation and updates shortcut preferences only; never delete the underlying notebook, document or folder. Failed or unverifiable saves retain the editable draft; block overlapping submissions and dismissal while a save is unresolved.

## Native To-do and task windows

Use the existing native task account, tasks and lists; preserve snapshots while refreshing. Show incomplete tasks in due-date order with overdue treatment. No second task database, task manual reordering or list-management interface is requested. B82 All still launches native To-do.

Tap a task name to select its row and reveal B08 Rename, B75 Move, B13 Date and B47 Delete. Completion circle, due-date column and linked-notebook actions are independent. Use B11 for an incomplete task, B15 for its notebook link, B79 Inbox, B80 custom lists, B07 Planned, B74 Completed and B81 information/confirmation. No task long-press requirement remains.

Completion, rename, move, date changes and deletion operate on the actual native task and require read-back. Keep stale/error/uncertain-response protections and durable duplicate prevention. Successful linked-notebook navigation verifies the exact notebook/page and clears task selection. Refuse unverified targets. An unresolved link uses the floating Linked task recovery window; this is a derived recovery safeguard, not another normal page.

### Ratified S01 date picker

Use a centered window at 54% of usable portrait width and .70 width-to-height ratio, capped to fit the available screen. This replaces the earlier 62% target. Retain thin square outline, no added title, adjacent month/year selectors using B28/B27, Monday-first grid, stable six-row region without out-of-month dates, and a filled circle for selection. Keep Today and No due date in the reserved area and equal outlined Cancel/OK buttons.

Dismiss handwriting input while the picker is open. Cancel restores the parent task/draft; OK alone applies the selected date. Non-task uses omit No due date. The later typography correction replaces the earlier Google Sans Flex clause without changing approved geometry or interactions. Native role sizes, month/year controls, all month lengths and actual physical fit remain acceptance checks.

### Ratified S02 Add Task and remaining task windows

Add Task uses 70% usable width and content-based height, with native-style centered title, thin rules, input and right-aligned Cancel/Add. B56 clears a populated name; B13 opens S01; request native handwriting autofocus where supported. Show an optional friendly US month/day label, retaining ISO in data only. Ordinary Add always targets real native Inbox, even with no custom lists; there is no destination selector. Disable blank, inflight or uncertain submissions, retain draft across S01, and verify successful creation before refreshing Home.

Rename uses a prefilled compact native-style name/B56/Cancel/OK window, preserving due date, list and link. Move to shows current list read-only above a divider and verified alternative Inbox/custom lists below, using B79/B80; tapping moves immediately. Disable movement if destinations cannot be verified or none exists. The approximate Move target is 44% width/.69 ratio with scrollable destinations. Delete uses a left-aligned Prompt, B81 beside the message, no outer header/footer rules and right-aligned buttons at approximately 73% width. These remaining visual details belong to the consolidated review, not repeated individual approval gates.

## Events and Recent

Keep the authenticated iPhone Shortcuts → Worker → read-only feed architecture. Native Calendar Quick Access launches the native app only; no native-to-Today workaround or new calendar synchronization project is active. Retain the five-minute refresh interval, explicit Refresh, offline snapshot/error behavior and current data while navigating.

Preserve established date inclusion, including earlier current-week days, today's finished events and supplied future dates. Monday-based week and upstream duplicate/provider-birthday filtering remain. Use the established TRMNL event-name/time/duration syntax and keep substitutions upstream. Do not invent absent rich fields or add another local calendar configuration.

B49 represents external event functionality; B13 remains native date/calendar/search. Retain B64 overlap proportions and dynamic geometry, default 8–6 schedule bounds extended for actual intervals, complete visible rows and accurate overflow counts. Event-row artwork and final visual coverage still require the semantic review recorded in I04.

Seven-day agenda remains a full page with equal-size arrows, appropriate content alignment and top-right Today. Today resets the selected date and agenda position; the date control uses S01 without task-only No due date. Event details open in a floating read-only window from either Home or agenda. Keep the originating agenda/date context beneath the window and display only supplied location, notes, URL, organizer and attendee fields.

Recent retains its first category and List on every opening: actual native Opened only if available, otherwise honest Modified across all dates. New notes/New pages use their approved date-specific sources. Top-right Today resets date/pagination, and S01 controls day selection. Recent and Search share B36 List/B38 Page previews, the 3×3 gallery and first/previous/jump/next/last pagination. Notebook previews omit redundant “First Page”; exact-page results retain their page number. Notebook-level rows open last-viewed and page-level rows open exact pages. Preserve the approved New Note preview/type/orientation/template flow and safe non-overwriting creation.

Do not create open-date/open-count tracking or infer opens from modifications. Delete exactly the retired `opened.json` from both plugin-private and legacy cache locations, leaving native history and unrelated files alone. Metadata sorting/filtering and remaining integration limits are defined in [search design](SEARCH_DESIGN.md).

## Settings, navigation and acceptance

The five secondary page groups are seven-day events, Recent, Search, plugin Settings and New Note/Templates; Symbols and Stars are Search modes. Home's gear opens the shared native-style Settings layout with Calendar, To-do, Search, Symbols and About in the persistent left rail. Search and global symbol preferences are right-side panes; symbol library/drawing/individual settings are floating windows. Search entry to Settings returns to its preserved query/results context. Keep connection persistence, cached data and required attribution; obsolete Calendar research controls, task-link diagnostics and text-size controls remain removed.

These rules describe the current requested design. Implementation status and specific gaps are in the active register. The current navigation/window/singleton/cache changes are packaged in [01.15.274](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.274), application source [`fe74e71e6c7bf8287812256ce66d99e246c3b174`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/fe74e71e6c7bf8287812256ce66d99e246c3b174), [independent validation 143](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663126) and [native build 274](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663106). Automated validation, native compilation and package checks pass. Physical acceptance and the specific partial requirements remain open. Remain in `01.15.BBB`; no new device review is implied.
