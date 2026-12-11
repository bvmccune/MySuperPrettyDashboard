# Design standards

[ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md) is the current request/status register. This document defines the current design rules; [dashboard design](DASHBOARD_DESIGN.md), [search design](SEARCH_DESIGN.md), [native UI review](NATIVE_UI_REVIEW.md) and the [icon registry](ICON_REGISTRY.md) supply the detailed specifications. Later explicit maintainer instructions replace the corresponding rule in place. Historical builds and review evidence are not competing active requirements or proof of current implementation.

SmartyNote uses the established TRMNL-derived dashboard presentation and native Supernote conventions for secondary interfaces. Explicit ratified decisions, including intentional departures from native behavior, take precedence. Where there is no direct native equivalent, use the native interaction and visual language as the guide.

## Dashboard and typography

Preserve the established four-quadrant Home proportions, heading heights, dividers, clock, decorative artwork and New Note position. Home does not scroll. Keep ordinary Search in its narrower launcher-slot layout with separate A01 Symbol search beside New Note, matching the approved optical spacing and visible artwork heights. No unrelated Home redesign is authorized by the navigation changes.

Google Sans Flex is for **dashboard text only**. Maintain its scale tokens in `src/prettyDesign.ts`: clock weight 500, brand 16, heading 21/650, body 18/500 and action 13 in reference units. Every Supernote-modeled secondary page and floating window requires Supernote's default fonts and native role-specific sizes, including windows hosted inside Home and the approved S01/S02 task dialogs. Preserve their approved geometry, monochrome selection, dotted dividers, readable controls and navigation semantics. The plugin text-size chooser and old saved multipliers are retired.

Current working source removes the forced Google Sans Flex family from reachable secondary UI and inherits the device/platform font. **That is an implementation step, not proof of the native app's typeface or exact metrics.** Native role sizes and physical typography parity still need verification. Do not describe estimated reference-unit sizes or a platform fallback as a measured native match.

## Pages, windows and navigation

There are five secondary page groups: seven-day events, Recent, Search, plugin Settings and New Note/Templates. Symbols and Stars are modes of the existing Search page. Home is the dashboard. Native Calendar, native To-do, native Search, notebook/document viewers and the file manager are external destinations, not extra plugin page groups.

Use floating native-style windows for event details, Search Filter / Sort, symbol-library management, drawing/retraining and individual-symbol settings. Preserve existing local task/date/shortcut windows and the approved New Note preview. Windows must retain the originating page and its relevant context; close the active picker or child window before leaving its parent. Readable scrolling belongs inside a page or window when content requires it. A fixed number of pages is not permission to remove supported functionality or to force a drawing surface into an unsuitable inline panel.

Search's gear opens the relevant category of the shared plugin Settings page: ordinary Search opens Search; Symbol search opens Symbols. Closing Settings returns to the mounted Search context. Filter / Sort remains a window over results. Symbol management can be reached from the Search symbol selector or from the appropriate Settings pane, and opens the same library window.

The Settings layout follows the supplied native reference: persistent left category rail, dotted separators, visible selected category, solid vertical divider and a right content pane. Its categories are Calendar, To-do, Search, Symbols and About. Existing Calendar feed/token and native To-do connection actions keep their persistence. Search preferences, help and index maintenance belong in Search; global recognition and task-automation preferences belong in Symbols. Individual-symbol recognition, search inclusion, keyword registration, conversion and task destination stay in the individual editor. Switching categories must not discard unrelated connection drafts or rewrite Quick Access preferences.

Remove obsolete competing full-screen settings/management paths and inactive Quick Access management/reorder/delete/catalog branches. Keep the working create, rename, link, remove and contextual movement flows. Stars enters Search in Stars mode, without a duplicate results page.

Error recovery is a derived implementation safeguard, not another requested feature page. Symbol failures remain recoverable within their window; unresolved linked-task information uses a floating recovery window. The exceptional root Dashboard error fallback remains available when Home cannot load/render and must offer access to Settings.

## Controls and artwork

- Screen return/close is distinct from date/page previous/next navigation. Use B57 to close the appropriate surface; do not repurpose paging arrows as screen navigation.
- B36 List and B38 Page previews are the shared display modes. B54/B55 apply to first/last pagination, B21/B22 to previous/next, and B22 also enters folders/destinations. B35 opens Filter / Sort. B37 is reserved, not a universal third view.
- Preserve B82 All for native To-do, B79 Inbox, B80 custom lists, B74 Completed, B81 information/confirmation, B07 Planned and B83 Recent. B39 opens full Recent Notes.
- Keep native date/search/task-calendar B13 distinct from external read-only events B49 and specific-date shortcut B10. B05 identifies Stars search; B69 remains valid starred-page/Favorites artwork without authorizing an unsupported Favorites destination.
- Use exact approved SVGs and stable IDs. The manifest contains A01–A06 and B01–B84: 90 assets, including 84 functional choices. B84 is the approved native-reference-derived outline arrow, rotated for direction; it is not claimed to be an extracted firmware asset.
- B64 is the sole approved non-Supernote functional-artwork exception and retains the established two-circle proportions/dynamic rendering. The six whimsical designs remain separate. Do not substitute a generic icon set, modify source bytes or infer new functionality from approved artwork.
- Quick Access's icon keyboard is the explicit exception to system-assigned artwork semantics: every B01–B84 choice, including reserved/status artwork, may identify a shortcut. Choosing an icon changes its appearance only. Show no visible icon names/search/filter in that keyboard; retain accessibility labels.
- B56 clears editable text, B57 also removes applied filter chips, B63 indicates dropdown selection, B58/B59 indicate single choice and B60/B61 multiple choice. B23 Insert adds a shortcut or symbol in its respective context.

Quick Access's permanent header action is B23 Insert only. A 200 ms hold selects a tile; its geometry stays unchanged and a single horizontal row inside it contains Rename, Link type, Up, Down, Left, Right, Delete. Only the displayed name may be ellipsized. Rename and link preserve independent name, artwork and destination values. At most one Stars and one Calendar destination is allowed across choices, mutations and legacy saved state. Existing Favorites pins remain editable/removable, but native Favorites is not a new destination and must never fall back to a folder. Details are in [dashboard design](DASHBOARD_DESIGN.md).

## Native reference and consolidated review

Independently compare every distinct page, window and important state with its native equivalent before presenting the consolidated candidate. Use official Manta/Nomad manuals, firmware changelogs, illustrated support guides and icon references, supplemented by already supplied private device observations. Ask for another reference only when a material detail remains unavailable or firmware-specific after research. Do not claim to have inspected a complete screenshot or measured exact pixels when only text, a crop, an icon or an inaccessible source was available.

For each surface, record the reference, current implementation, icon IDs, typography, geometry, spacing, dividers, selection, touch targets, keyboard and navigation behavior. Distinguish measurements from estimates. Use synthetic content in proportional overview and readable detail views; identify deviations and unresolved decisions. Preserve S01 and S02 ratifications and the later explicit navigation/typography corrections. An explicit approved implementation direction is sufficient authorization for that work; the review process does not add repeated per-screen approval gates.

Present one consolidated visual review package, with one opportunity to review exceptions. Internal screen-by-screen QA is still required. Automated functional tests do not certify native visual parity or physical behavior. The [native review ledger](NATIVE_UI_REVIEW.md) tracks ratification and remaining verification; the [screen inventory](SCREEN_INVENTORY.md) records reachable surfaces, not hypothetical pages or dead code.

## Data, scope and privacy

Exploratory questions authorize research and an answer, not an unrequested implementation or tracking system. Keep evidence, recommendations, approved requirements and verified behavior distinct.

Use actual native metadata for approved Search/Recent sorting. No separately maintained open-date/open-count database, synthetic opens from modification times, or Most Opened substitute. Genuine native Recent history may be used only if accessible; otherwise label the real fallback Modified. Remove the retired `opened.json` by exact name from plugin-private and legacy cache locations without touching native history or unrelated files. The explicitly approved metadata fields and their applicability are in [search design](SEARCH_DESIGN.md).

Use synthetic, non-identifying fixtures in tests and examples. Never publish personal notebook content/names, handwriting, screenshots, calendar/task data, symbol mappings, account identifiers, private endpoints, authorization headers, credentials or personal configuration. Keep local recognition/indexing and private symbol data in their intended device storage; external task/calendar traffic stays limited to the intended integration. Private reference images must not enter source, documentation, release artifacts or logs.

Review generated packages for private material and required licenses. Historical exposure, if found, requires a separate history review; removing a file from the current tree does not erase old versions. Do not rewrite repository history or remove releases without a separately authorized plan. Describe generic capabilities, not a particular user's habits or data, and retain required third-party attribution.

## Release evidence and acceptance

Preserve production rollback 00.11.137 and remain in `01.15.BBB` until another actual physical review; BBB is the immutable CI build number. Follow the [release checklist](search-symbol-release-checklist.md) and [current cycle ledger](01.15-device-test.md). Distinguish source implementation, automated checks, packaged release and physical acceptance.

The recorded 01.15.272 evidence remains historical. The navigation/window/Settings, singleton, native-cache and inactive-code changes now have their own passing record: [01.15.274](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.274), application source [`fe74e71e6c7bf8287812256ce66d99e246c3b174`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/fe74e71e6c7bf8287812256ce66d99e246c3b174), [independent validation 143](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663126) and [native build 274](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48713663106). Do not infer successful native behavior, exact typography, pen input, task routing, conversion persistence or device performance from a documentation update or a passing source test.
