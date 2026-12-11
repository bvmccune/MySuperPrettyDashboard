# Search and symbol integration — current release gates

Authority: [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md), containing 126 unique active requests and latest superseding directions. Final run/package evidence: [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md). Physical acceptance: [DEVICE_TEST_NEXT.md](DEVICE_TEST_NEXT.md). Older batch ledgers are historical evidence, not a second active backlog.

## Implementation gates

| Area | Required behavior in this candidate |
|---|---|
| Search | One shared page/mode selector, first-tap execution, context retention, appropriate source-specific indexing, fixed US numeric dates and honest preview boundaries. |
| Recent/metadata | Real creation/activity metadata, applicable filter/sort fields, source-aware invalidation, missing values last, retained default Search sort and shared result rows/gallery. |
| Settings | Native rail/panes, To Do Sync name, one annotations preference, switches/help, Settings-owned symbol options and flat management. No text-size/date-order/duplicate Symbols preferences. |
| Symbol reset | One-time empty library with retained private recovery; newly taught symbols survive restart. |
| Keyword cleanup | Exact frozen ownership only, backups, stable identities, before/after verification, resumable pending/uncertain operations, preservation of manual/unverified labels. |
| Teaching | Native pen canvas, full samples, dot/line/many strokes, no stroke-count restrictions, retained failed-save drafts and native registration. |
| Recognition | Actual SDK pixel/event/layer contracts, bounded polynomial matching, start/direction-independent closed shapes and no implicit old definitions. |
| Digital output | Canonical cleaned geometry separate from sample, actual preview, explicit ambiguous choice, saved native replacement and verified original recovery. |
| Automatic tasks | Fresh highlight-first/symbol-last, visible handwriting selection, local OCR, due today, None/Inbox/List routing, exact Base64 native links, account-bound verification and durable deduplication. |
| Home/Quick Access | Approved four-quadrant layout, one Stars/one Calendar, contextual editing/reordering, no expanded search shortcuts and no unsupported Favorites substitution. |
| Manual tasks/calendar | Existing approved creation/edit/date/move/delete/link flows, native failure Prompt, source-specific snapshots and authenticated feed remain. |
| Public release | 90 approved SVGs with exact manifest hashes/licenses; synthetic fixtures only; private runtime/account/notebook/keyword data stays off the public repository. |

## Automated and package gates

The build and independent validation run the full suite, including newly added tests; no hard-coded test list may silently omit new coverage.

- Whole-project TypeScript.
- All Jest suites and Node integration tests.
- Native Java Calendar/session and ink-buffer checks.
- Calendar Worker/authentication/runtime tests.
- Approved icon hash/reference generation and font/license preparation.
- Android native compilation and registration of DashboardPackage/SmartyNoteInkViewManager.
- Exact actual `01.15.BBB` version in manifest, dashboard and `SmartyNote-01.15.BBB.snplg`; BBB is the immutable CI run number.
- Package structure, app.npk, JavaScript bundle, icons, licenses and privacy exclusions.
- Published artifact identity/size/hash and matching application source.

Production rollback `00.11.137` remains unchanged. No new physical review means no middle-version increment. Failed/cancelled build numbers are never reused.

## Device-only acceptance

Physical pen/palm delivery, exact native typography, e-ink latency, native account synchronization, saved conversion/reopen, marker-outline/current-profile delivery, recovery and real metadata delivery require the Manta. Passing source tests and packaging does not establish these outcomes. Record failures against the existing requirement IDs in the next-test plan.

Recognition, keyword registration, Search visibility, conversion and task routing remain independent. Historical scans/cleanup never create tasks. Native lasso/enclosure gestures, extra Quick Access search destinations, native Favorites, Calendar-to-Today, two-way calendar and landscape are not renewed scope.
