# SmartyNote 01.15.275 — release verification

Implementation audit: **2026-12-11 (America/New_York)**. Branch: `development/symbol-task-integration`.

Application source: [`74f50c9059dec3ac728b5cb2b984368fec08b74c`](https://github.com/bvmccune/MySuperPrettyDashboard/commit/74f50c9059dec3ac728b5cb2b984368fec08b74c). The published source tree matches the locally verified staged tree `83d0cbdeac421a5b667f139945f25ce809482d41` exactly.

**Published device-test candidate: [SmartyNote 01.15.275](https://github.com/bvmccune/MySuperPrettyDashboard/releases/tag/v01.15.275).** [Download SmartyNote-01.15.275.snplg](https://github.com/bvmccune/MySuperPrettyDashboard/releases/download/v01.15.275/SmartyNote-01.15.275.snplg). Immutable CI build 275 supplies the version. Both workflows passed on the exact application source above, on their first attempts.

| Gate | Final-source result |
|---|---|
| Whole-project TypeScript | **Passed locally and in both CI workflows** |
| Full Jest suite | **313 tests / 34 suites passed** locally and in both CI workflows |
| Node symbol integration | **39 passed** locally and in both CI workflows |
| Native Java Calendar/session policy | **70 assertions passed** locally and in both CI workflows |
| Native ink-input buffer contract | **8 assertions passed** locally and in both CI workflows |
| Calendar Worker/auth/runtime | **83 tests passed** locally and in both CI workflows, including workerd runtime |
| Approved icon sources | **90 SVG hashes verified**; generated assets and 91 image references verified in CI |
| Independent validation 144 | [**Passed**](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48730387571) |
| Native build 275 | [**Passed**](https://github.com/bvmccune/MySuperPrettyDashboard/actions/runs/48730387622) |
| Packaged config/classes/bundle/icons/licenses | **Passed in CI and by inspection of the downloaded artifact** |
| Published SNPLG size/hash | **9,602,753 bytes**; SHA-256 verified against GitHub release digest |

## Download integrity

The Actions artifact ZIP has SHA-256 `dddb27d77783949dafba5db1f33775337ce03970be9b14ab2e70ec1d5eb81d57`. Its single SNPLG matches the published release asset exactly:

```text
SmartyNote-01.15.275.snplg
Size:   9602753 bytes
SHA256: 4ed4c1b63a9b1de936d76227d23953d1c78e00372203a7ba16272f510ee3efd5
```

Both ZIP layers pass integrity checks. PluginConfig version/name/native packages are correct, the JavaScript bundle contains the actual 01.15.275 dashboard label and SmartyNoteInkView registration, and app.npk contains compiled DashboardPackage, SmartyNoteInkView, SmartyNoteInkViewManager and InkStrokeBuffer classes. All three required license files are present. There is no application source difference between the validated and packaged commit.

## Changed native contracts

- Native Android pen canvas replaces the JS responder drawing surface; the package gate checks its actual compiled classes in app.npk.
- SDK0.2.3 events and page elements use page pixels and actual page size, without a second EMR transform.
- Valid native empty arrays are handled despite the SDK accessor's truthy-zero bug, only after native read-only confirmation.
- Marker contours are preferred; a measured current Manta marker profile has a narrow absent-outline fallback. This is a tested engineering inference, not a universal SDK width conversion.
- Tasks use distinct None/Inbox/List routes, Base64 UTF-8 native links and exact account-bound destination/date/link read-back. Cursor errors or repeated cursors fail visibly; current live-server pagination is not claimed empirically verified.
- One-time symbol reset/keyword cleanup retains private recovery and deletes only exact frozen ownership records; manual or unverifiable labels remain preserved and reported.

## Evidence boundary

These gates verify source behavior and an installable candidate. They do not establish physical Manta pen/palm delivery, exact native typography/e-ink appearance, actual account synchronization, saved conversion/reopen/recovery, or acceptable battery/latency. Those checks are [DEVICE_TEST_NEXT.md](DEVICE_TEST_NEXT.md).

No task was created in the user's account and no physical notebook was modified from this development environment. The authorized one-time migration/cleanup will run on the device after installation. Unsupported mixed/non-main-layer conversion and missing historical keyword ownership remain explicit boundaries.

Production rollback **00.11.137** remains unchanged. [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md) retains the complete 126-request register; [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md) records the current pages/windows.
