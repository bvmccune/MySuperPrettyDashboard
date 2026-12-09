# Dashboard design

Preserve the established 2x2 layout and all existing proportions, typography, heading heights, search box footprint and adjacent button positions. No scrolling.

| Quadrant | Whimsical header artwork | View all action | Other header action |
|---|---|---|---|
| Events | Coffee | B49 Calendar Events: open external read-only seven-day schedule | None |
| To-do | Plant | B37 Small Icons: open full native To-do list | B50 New Task, next to View all |
| Quick Access | Crystal | B31 Quick Access: display all shortcuts | B04 Edit: shortcut management/reorder |
| Recent Notes | Lizard | B39 Page Overview: open full Recent Notes screen | None |

View all becomes a function-specific icon, not generic text. Preserve existing contextual labels (selected date/Today, overflow counts) and their meaning. Header actions are smaller than whimsical heading artwork; keep existing hit areas, heading heights and layout. All four header action assignments are ratified; preserve existing layout and verify icon dimensions/spacing on device.

- Quick Access Insert (B23) belongs in the add-shortcut tile inside the quadrant, never the header. Edit opens existing shortcut management; Move (B43) reorders, Delete (B47) removes the shortcut only. Keep 200 ms long-press on existing shortcut tiles and full-list entries for editing. Empty space is inert and Insert only adds; neither opens reorder on hold. Overflow counts open the full list; never show an Add action in the quadrant header. The full list can add shortcuts even when the Insert tile is clipped.
- Quick Access icon picker: Every approved functional icon (B01–B78, including B64 and icons reserved for future functional use) is available as a user-selectable Quick Access shortcut icon, regardless of the shortcut destination or its type. This is an explicit exception to the per-icon functional usage restrictions: the selected artwork is a visual identifier only and does not change the shortcut action, trigger the icon's normal function, or authorize additional use elsewhere in the UI. Use the exact approved SVGs and stable icon IDs from the manifest. Do not add unapproved artwork or duplicate source assets. Existing shortcut creation/editing, layout and 200 ms long-press behavior remain unchanged.
- Recent Notes clock (B07) is for recent entries, not its header. B15 represents notebooks, B26 individual pages; use B36/B38 for list/preview in secondary screens. Preserve current Recent default category and list behavior as specified in device-test notes.
- To-do New Task creates a native task using native-style entry, destination list and optional due date; verify creation and avoid duplicate submissions. Incomplete tasks use B11, linked notebook uses B15, due date selector B10. Tap the task name to edit (no long press); tap its due-date column to open the date picker directly. Saving the direct picker updates the native task; cancellation leaves it unchanged. New Task is right of View All.
- External calendar is read-only, uses B49 for personal/external events, schedule and related display. B13 is exclusively native Supernote date/calendar/search functionality; do not swap. Coffee remains the decorative Events heading. No event creation action. Preserve B64 overlapping-event marker on Home, agenda and event details at the existing dimensions; it is the sole non-Supernote functional artwork exception.
- Starry Night v4 is the plugin launcher, not a Home Screen shortcut. Dashboard gear opens SmartyNote settings. Jellyfish (A01) is now exclusively the Symbols category icon, not app branding or the launcher.
- Preserve search clearing on departure and native Search long-press (200 ms). Keep the same 200 ms threshold for individual symbol editing and shortcut editing; do not increase it. Do not resize search area or shift New Note. B56 clears editable text fields (including notebook name and search query); B57 closes secondary screens and dismisses pop-ups. B58/B59 represent single-choice selections in New Note. B54/B55 are approved for first/last page or page group in all pagination, including Recent Notes; B21/B22 handle previous/next, and B22 is also approved for entering folders.

These are design requirements, not implementation status. Existing build behavior may differ until the reviewed asset integration is complete.
