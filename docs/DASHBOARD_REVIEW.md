# SmartyNotes dashboard review

This production line retains the native keyword reader from build 278. The release workflow verifies the packaged asset before publication. The review covers available project chats, the requirements register, device reports, tests, and GitHub open issues and pull requests. Neither GitHub search returned another open item.

## Current findings

1. **Native keyword lookup failed on 277.** A saved label on the earlier notebook could not be found. Retained the external keyword reader. Blank keyword browsing now runs from Home and mode changes. Explicit refresh invalidates stale metadata even when file size and timestamp stay unchanged. Confirm that browse, name search and exact-page navigation agree after a refresh. The latest notebook had no saved keyword and cannot establish a reader failure.
2. **Recent row density remains disputed.** Compare the number of visible titles and row padding against the Manta folder and link pickers. Search and Recent now use the same compact row with the existing font size and a minimum tap height of 44. Retain dashboard typography separately.
3. **Manual Inbox creation was successful on device.** Keep the existing account, Inbox fallback and durable manual duplicate protection. Task reads and edits now follow continuation tokens and reject incomplete lists. All edits verify the linked notebook after write. Check native sync, uncertain writes and exact page opening. No custom list should be necessary.
4. **Scope changed.** Remove custom symbols and the automation pipeline. Retain native Stars, keyword reading, ordinary text recognition, heading and annotation search, and recognition notebook creation. Preserve existing private data. Old generated keywords remain visible if saved. No cleanup or migration is scheduled. Prior custom recovery copies will no longer have an export interface in this dashboard.

## Earlier reports with source changes awaiting physical confirmation

| Priority | Area | Acceptance criteria |
|---|---|---|
| High | Search | First tap runs the query, compatible mode changes retain text, back restores results, Stars opens directly. Metadata, dates, scope and missing fields behave consistently. |
| High | To-do | Rename, move, date, complete and delete persist. Reopening a linked task finds its actual page. Date dialog fits, Cancel retains drafts, failed links show a useful message. |
| High | Dashboard | No repeated full refresh after navigation. Retain calendar, notes and tasks while refreshing. Check launch time and stale or offline states. |
| High | Recent | Modified list is the default. New notes and new pages use creation data. Today, Retry and navigation work. Nine notebook previews, pagination and exact-page opening agree with Search. |
| Normal | Quick Access | Verify the 200 ms hold, inline actions, icon picker, tile movement, paged pins and persistence. Only one Stars and one Calendar shortcut. |
| Normal | Calendar | Check equal agenda arrows, Today, overlap counts, timing and event details. Live authenticated feed and optional fields require external confirmation. |
| Normal | Settings and New Note | Four settings categories, working switches, native font and dialog sizes, handwriting keyboard and Back behavior. Check naming, clear button, template previews, orientation and overwrite prevention. |
| Release | Distribution | Verify release version, rollback, Android build, package contents, licenses and privacy. Then use one consolidated physical acceptance pass. |

## Deferred or closed

Keep native Favorites retrieval, Calendar opening directly to Today, native Quick Access import, fabricated opened history, direct native Keywords navigation, native Search prefill, two-way calendar sync and landscape redesign outside this release. PDF and book previews retain type icons. Notebook previews remain required.

## Verification

The dashboard-only source passed TypeScript, 208 Jest tests, four Node checks, the Java keyword reader test, 70 calendar navigation assertions and 83 calendar Worker tests. Metro built the Android JavaScript bundle. Native compilation and package checks run in the build workflow. No physical acceptance or public release is claimed.
