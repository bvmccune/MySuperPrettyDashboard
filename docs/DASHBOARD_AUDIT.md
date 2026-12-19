# Dashboard acceptance review for 01.18

The 106 entries below follow the [active register](ACTIVE_REQUIREMENTS.md) in order. Each link identifies a primary source location. The observation records a code review, an automated check or an outstanding validation need. A source link alone cannot establish behavior on the tablet.

## Changes since 279

- Home retains compatible search text and clears it on departure. Templates handles Back before New Note.
- New Note checks for conflicts before each template attempt, blocks repeated taps and stops on an uncertain response. Concurrent creation outside this plugin cannot be ruled out by a directory check.
- Recent distinguishes unavailable folders from empty lists, keeps useful rows and supports targeted retries. Explicit refresh bypasses both levels of the modified-file cache.
- Metadata rejects changed notebook sizes even with equal modification times. Failed reads leave stale fields unknown. Invalid saved page shortcuts stay editable and no longer open an unrelated page.

## Test coverage

Local review ran 217 Jest tests across 25 suites, TypeScript, five Node tests, the Java notebook keyword test, 70 calendar navigation assertions and 83 Worker tests. The automated build repeats these checks and verifies the Android package and release download. Consult [the workflow](https://github.com/bvmccune/MySuperPrettyDashboard/actions/workflows/build-supernote.yml) for the run matching the release commit.

| Area | Regression evidence |
|---|---|
| Home and windows | [Home navigation](../src/prettyHomeNavigation.test.tsx), [Settings](../src/PrettySettings.test.tsx) |
| Shortcuts | [Editor](../src/prettyQuickEditor.test.tsx), [preferences](../src/prettyPrefs.test.ts), [open targets](../src/open.test.ts) |
| Tasks | [Manual task](../src/prettyCloud.manualTask.test.ts), [writes and readback](../src/prettyCloud.test.ts), [page identity](../src/prettyTaskLink.test.ts) |
| Calendar | [Feed and layout](../src/prettyCalendar.test.ts), [Worker](../cloudflare/calendar) |
| Recent | [Retry](../src/PrettyRecentPages.test.tsx), [partial walks](../src/scanner.recent.test.ts), [snapshots](../src/recent.test.ts), [renderer](../src/prettyPagePreview.test.ts) |
| Search and metadata | [Search interactions](../src/supersearch/SearchScreen.ux.test.tsx), [sorts and filters](../src/prettyMetadataSort.test.ts), [keyword refresh](../src/supersearch/keywordRefresh.test.ts) |

## Open evidence

Physical Manta acceptance remains open across the relevant rows. The native keyboard, font metrics, live accounts, notebook navigation, preview output and performance cannot be established by mocked native bridges. The deployed calendar feed needs separate confirmation. See the [single device pass](DEVICE_TEST_NEXT.md). No custom gesture tests are required.

## Individual findings

| ID | Primary evidence | Review result or remaining check |
|---|---|---|
| G01 | [ACTIVE_REQUIREMENTS.md](../docs/ACTIVE_REQUIREMENTS.md#L44) | Register has 106 distinct retained IDs. Removed 20 symbol-only IDs. Use this table for evidence. |
| G02 | [PrettyWindow.tsx](../src/PrettyWindow.tsx#L20) | Windows keep a close action, constrained size and keyboard handling. Compare native frame and pen behavior on Manta. |
| G03 | [SCREEN_INVENTORY.md](../docs/SCREEN_INVENTORY.md#L7) | Review covers routes and controls. Fresh side-by-side physical captures and a current visual comparison remain open. |
| G04 | [prettyDesign.ts](../src/prettyDesign.ts#L3) | Dashboard weights and sizes retained. Secondary SCREEN_FONT inherits platform typography. Physical parity open. |
| G05 | [generate_pretty_assets.py](../scripts/generate_pretty_assets.py#L23) | Reviewed the 90 rendered assets and outline arrow orientation. Generator rejects changed sources. |
| G06 | [DEVICE_TEST_NEXT.md](../docs/DEVICE_TEST_NEXT.md#L54) | Source review, tests, release package and physical acceptance tracked separately. |
| N01 | [PrettyHome.tsx](../src/PrettyHome.tsx#L88) | Five secondary groups. Stars shares Search. Local edits use overlays. |
| N02 | [PrettyHome.tsx](../src/PrettyHome.tsx#L899) | Event details close independently of Home and agenda. |
| N03 | [SearchScreen.tsx](../src/supersearch/SearchScreen.tsx#L410) | Filter and date windows preserve results. Back handles nested selection first. |
| N04 | [PrettySettings.tsx](../src/PrettySettings.tsx#L149) | Four sections, selected indicator, help and Back. Check native keyboard and switch hit areas. |
| N05 | [SearchSettingsPane.tsx](../src/supersearch/SearchSettingsPane.tsx#L79) | Single annotation preference and cancellable index management. Fixed US date policy. |
| N08 | [PrettyHome.tsx](../src/PrettyHome.tsx#L294) | Stars opens with an empty query without replacing ordinary Home mode. |
| N09 | [PrettyHome.tsx](../src/PrettyHome.tsx#L88) | Checked route union and removed controls. New Note preview remains. |
| N10 | [App.tsx](../App.tsx#L11) | Settings fallback exists. Task failures preserve the target and show a prompt. |
| H01 | [PrettyHome.tsx](../src/PrettyHome.tsx#L28) | Four bounded quadrants and approved art. Check bottom row fit on hardware. |
| H02 | [PrettyHome.tsx](../src/PrettyHome.tsx#L729) | B49 Events, B82 All, B50 Add, B23 Insert and B39 Recent. |
| H03 | [PrettyHome.tsx](../src/PrettyHome.tsx#L658) | Status and creation indicators are conditional. Verify actual power and Wi-Fi state changes. |
| H04 | [generate_pretty_assets.py](../scripts/generate_pretty_assets.py#L41) | Launcher uses Starry Night. Home opens Settings without a separate profile shortcut. |
| H05 | [PrettyHome.tsx](../src/PrettyHome.tsx#L672) | Search expands within the right column. New Note keeps its own touch area. |
| H06 | [PrettyHome.tsx](../src/PrettyHome.tsx#L235) | Timed snapshots, generation guards and explicit refresh. Measure cold and warm returns on Manta. |
| H07 | [PrettySettings.tsx](../src/PrettySettings.tsx#L24) | Connection and credit UI retained without navigation diagnostics. |
| H08 | [PrettyNoteCreate.tsx](../src/PrettyNoteCreate.tsx#L107) | Fixed duplicate taps, case conflicts, ambiguous SDK replies, fallback name recheck and Back from Templates. SDK disk behavior open. |
| H09 | [prettyPrefs.ts](../src/prettyPrefs.ts#L41) | Legacy size ignored. Existing shortcuts preserved. |
| Q01 | [prettyPrefs.ts](../src/prettyPrefs.ts#L42) | Per-destination singleton on load. Editor disables used Stars and Calendar targets. |
| Q02 | [PrettyHome.tsx](../src/PrettyHome.tsx#L332) | Insert in header only. No add cell. |
| Q03 | [prettyDesign.ts](../src/prettyDesign.ts#L13) | Hold configured for 200 ms. Verify physical pen timing. |
| Q04 | [PrettyHome.tsx](../src/PrettyHome.tsx#L780) | Selected label and actions stay within tile. Check long names at Manta width. |
| Q05 | [PrettyHome.tsx](../src/PrettyHome.tsx#L765) | Inline rename, link, four directions and remove in that order. |
| Q06 | [prettyQuickLayout.ts](../src/prettyQuickLayout.ts#L17) | All 1,860 direction attempts for grids of one to thirty pins tested for boundaries and reversibility. |
| Q07 | [PrettyQuickEditor.tsx](../src/PrettyQuickEditor.tsx#L244) | Notebook and document page options, folder and two permitted app links retained. |
| Q08 | [open.ts](../src/open.ts#L136) | Unsupported native shortcut displays an explanation. No Files substitute. |
| Q09 | [PrettyQuickEditor.tsx](../src/PrettyQuickEditor.tsx#L184) | Compact rename and icon choice keep the exact destination. |
| Q10 | [PrettyHome.tsx](../src/PrettyHome.tsx#L815) | Read-only current link, app save verification and file selection window. |
| Q11 | [PrettyQuickEditor.tsx](../src/PrettyQuickEditor.tsx#L4) | Uses 84 functional images with accessibility labels and no action remapping. |
| Q12 | [PrettyHome.tsx](../src/PrettyHome.tsx#L587) | Fixed invalid saved pages falling through to last view. Editor distinguishes explicit pages. |
| Q13 | [PrettyHome.tsx](../src/PrettyHome.tsx#L815) | Confirmation removes the selected preference only. |
| Q14 | [PrettyHome.tsx](../src/PrettyHome.tsx#L755) | Verified preference readback and 30-pin bound. Check measured group changes physically. |
| T01 | [prettyCloud.ts](../src/prettyCloud.ts#L159) | Existing account and cached tasks. Continuation and repeated cursor handling tested. |
| T02 | [PrettyHome.tsx](../src/PrettyHome.tsx#L197) | Due buckets, OVERDUE badge and native All entry retained. |
| T03 | [PrettyHome.tsx](../src/PrettyHome.tsx#L504) | Title selects actions. Complete, due and link stay independent. |
| T04 | [prettyCloud.ts](../src/prettyCloud.ts#L311) | Reads the current task and verifies completed status, list, date, name and link. Live sync open. |
| T05 | [PrettyTaskDatePicker.tsx](../src/PrettyTaskDatePicker.tsx#L8) | S01 uses 54 percent width and 0.70 ratio. Six Monday-first rows with blank outside dates. |
| T06 | [PrettyTaskDatePicker.tsx](../src/PrettyTaskDatePicker.tsx#L44) | Today, undated and Cancel use draft state. Only OK commits. |
| T07 | [PrettyHome.tsx](../src/PrettyHome.tsx#L821) | Add dialog has autofocus, clear, date and localized label. Handwriting keyboard fit open. |
| T08 | [PrettyHome.tsx](../src/PrettyHome.tsx#L517) | Manual Add defaults to Inbox and allows custom list selection before submission. |
| T09 | [prettyCloud.ts](../src/prettyCloud.ts#L386) | Journal reserves before sending. Unknown outcomes block a second submission. Check restart with native storage. |
| T10 | [prettyCloud.ts](../src/prettyCloud.ts#L288) | Rename verifies retained fields on reread. |
| T11 | [PrettyHome.tsx](../src/PrettyHome.tsx#L511) | Excludes current destination. No alternatives disables Move. Inbox and list imagery checked. |
| T12 | [prettyCloud.ts](../src/prettyCloud.ts#L280) | Confirmation prompt precedes DELETE and readback. Verify actual disappearance on device. |
| T13 | [prettyTaskLink.ts](../src/prettyTaskLink.ts#L123) | Stable page lookup refuses ambiguity. Verify actual navigation after a notebook move. |
| C01 | [prettyCalendar.ts](../src/prettyCalendar.ts#L34) | Five-minute feed interval and explicit refresh. Native shortcut launches Calendar. |
| C02 | [PrettyHome.tsx](../src/PrettyHome.tsx#L175) | Monday strip and date membership retain prior events. Check upstream duplicate and birthday policy separately. |
| C03 | [prettyCalendar.ts](../src/prettyCalendar.ts#L256) | Compact periods, point events, midnight and duration formatting tested. |
| C04 | [PrettyAgenda.tsx](../src/PrettyAgenda.tsx#L68) | Uses measured complete rows and interval overlap. Check final counts on e-ink. |
| C05 | [PrettyHome.tsx](../src/PrettyHome.tsx#L863) | Seven-day page uses paired controls and floating read-only details. |
| C06 | [PrettyHome.tsx](../src/PrettyHome.tsx#L325) | Today resets agenda position. Shared picker omits task-only undated choice. |
| C07 | [prettyCalendar.ts](../src/prettyCalendar.ts#L120) | Optional rich fields tested with synthetic feed. Deployed feed delivery open. |
| C08 | [prettyCalendar.ts](../src/prettyCalendar.ts#L309) | Header, denial and offline fallback tested. Native encrypted credentials and private snapshot code reviewed. Live authorization open. |
| R01 | [PrettyRecentPages.tsx](../src/PrettyRecentPages.tsx#L27) | List starts first. Home defaults to Modified until native history succeeds. |
| R02 | [recentPageActivity.ts](../src/recentPageActivity.ts#L38) | Distinct modified, notebook-created and exact page-created sources. No edit-time fallback. |
| R03 | [PrettyRecentPages.tsx](../src/PrettyRecentPages.tsx#L74) | Date navigation resets preview pagination. |
| R04 | [PrettyPageGallery.tsx](../src/PrettyPageGallery.tsx#L20) | Only page-specific previews show a page number. |
| R05 | [recentPageActivity.ts](../src/recentPageActivity.ts#L42) | Last view for notebook rows and explicit target for page rows. SDK refusal does not redirect. |
| R06 | [prettyPagePreview.ts](../src/prettyPagePreview.ts#L16) | Eight visible slots in four columns. Serial rendering and bounded cache use path, page and modification time. |
| R07 | [recent.ts](../src/recent.ts#L25) | Fixed incomplete walks replacing useful results. Forced retry bypasses scanner cache. |
| R08 | [scanner.ts](../src/scanner.ts#L596) | Native modification time only. No synthetic opening database. |
| R09 | [recent.ts](../src/recent.ts#L44) | Two private locations checked. Native deletion restricted to the exact legacy filename. |
| R10 | [PrettyRecentPages.tsx](../src/PrettyRecentPages.tsx#L90) | Added category-local Retry and incomplete results notice for Modified and New notes. Existing New pages retry retained. |
| SE01 | [SearchMode.tsx](../src/supersearch/SearchMode.tsx#L6) | Ordinary integrated modes and optional annotation handling retained. |
| SE02 | [SearchMode.tsx](../src/supersearch/SearchMode.tsx#L14) | Compact selector shares mode persistence. Check restart on Manta. |
| SE03 | [PrettyHome.tsx](../src/PrettyHome.tsx#L293) | First submit passes the query. Departure and background clear the field. Long press enters native Search. |
| SE04 | [PrettyHome.tsx](../src/PrettyHome.tsx#L288) | Fixed Home text loss across compatible modes. Dates resets unrelated text. Results rerun without a second submit. |
| SE05 | [engine.ts](../src/supersearch/engine.ts#L183) | Names and metadata have separate paths. Keyword refresh and blank browse covered. |
| SE06 | [SearchScreen.tsx](../src/supersearch/SearchScreen.tsx#L45) | Filter applicability, directory, date, matching and annotation controls reviewed. |
| SE07 | [dates.ts](../src/supersearch/dates.ts#L119) | Date mentions and recorded activity remain separate with fixed US numeric dates. |
| SE08 | [SearchScreen.tsx](../src/supersearch/SearchScreen.tsx#L139) | Calendar restricted to date workflows. Shared picker uses activity dots without No due date. |
| SE09 | [SearchScreen.tsx](../src/supersearch/SearchScreen.tsx#L11) | Reconciles incompatible filters and supports clearing chips and resetting. |
| SE10 | [PrettyResultRow.tsx](../src/PrettyResultRow.tsx#L16) | Shared compact rows, list and preview controls. Compare real title density against native folders. |
| SE11 | [PrettyScreen.tsx](../src/PrettyScreen.tsx#L32) | First, previous, jump, next and last controls shared by paginated previews. |
| SE12 | [open.ts](../src/open.ts#L45) | One-based exact page converted once. Failed page requests refuse a last-view fallback. |
| SE13 | [prettyPagePreview.ts](../src/prettyPagePreview.ts#L48) | Real notebook renderer checks saved output. Documents retain type icons. |
| SE14 | [PrettyHome.tsx](../src/PrettyHome.tsx#L266) | Search stays mounted beneath Settings and restores results. |
| SE15 | [SearchScreen.tsx](../src/supersearch/SearchScreen.tsx#L204) | Nested Back and permission retry tested. Native modal stacking remains open. |
| M01 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L7) | Name sorting and case-insensitive text matching. |
| M02 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L7) | Native file time, separate from activity time. |
| M03 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L25) | Original notebook FILE_ID used. Filesystem birth excluded. |
| M04 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L35) | Exact pages only. Last-view notebook preview does not count as a page match. |
| M05 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L72) | Numeric KB thresholds converted to bytes. |
| M06 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L7) | Recorded page count for notebooks only. |
| M07 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L7) | Page timestamp or latest recorded writing across the notebook. |
| M08 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L20) | Folder identity stays separate from file extension. |
| M09 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L7) | Parent path supports case-insensitive filtering and both sort orders. |
| M10 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L94) | All nine fields exercised in both directions. Typed bounds and existing default sort retained. |
| M11 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L80) | Missing values stay last and fail active filters. Failed rereads cannot revive outdated page data. |
| M12 | [SearchScreen.tsx](../src/supersearch/SearchScreen.tsx#L45) | Visit-local sort before preview pagination. Exact targets preserved. |
| M13 | [prettyMetadataSort.ts](../src/prettyMetadataSort.ts#L36) | Added size comparison to mtime, request invalidation and bounded directory/page reads. Removed repeated full file searches in request keys. |
| I01 | [generate_pretty_assets.py](../scripts/generate_pretty_assets.py#L13) | All 90 identities and source hashes checked. B84 is derived from the native reference. |
| I02 | [approvedIcons.ts](../src/approvedIcons.ts#L91) | Planned, Recent, All, Inbox, custom list, information and completed identities checked against the registry. |
| I03 | [prettyPrefs.ts](../src/prettyPrefs.ts#L17) | Stars and Favorites remain distinct. No new native Favorites feature. |
| I04 | [PrettyAgenda.tsx](../src/PrettyAgenda.tsx#L50) | External events use B49. Native date B13, clear B56, close B57 and overlap artwork reviewed. |
| I05 | [generate_pretty_assets.py](../scripts/generate_pretty_assets.py#L30) | Inspected rendered icons including B84 and its assigned rotations. Package workflow requires three licenses. |
| I06 | [build-supernote.yml](../.github/workflows/build-supernote.yml#L219) | Reviewed changed paths and synthetic fixtures. Package exclusions automated. No private captures included. |
| V01 | [01.14-device-test.md](../docs/01.14-device-test.md#L5) | Verified rollback tag remains present. No tag rewriting. |
| V02 | [versioning.py](../scripts/versioning.py#L12) | Version derives from immutable run number. Checked corrected tags 257 through 260 and 262. No 261 package claimed. |
| V03 | [build-supernote.yml](../.github/workflows/build-supernote.yml#L66) | Require TypeScript, tests, Android, manifest, licenses and downloaded asset comparison. See release workflow for final status. |
| V04 | [DEVICE_TEST_NEXT.md](../docs/DEVICE_TEST_NEXT.md#L54) | Open. Requires Manta navigation, previews, actual tasks, typography, timing, storage and battery measurements. |
