# Native file Favorites — implementation gate

> Current requirements and audited status: [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md). That register resolves conflicting older directions in this document; historical text is retained as context, not a second active backlog.

Decision: keep Supernote as the sole source of truth. Do not use the manually configured SuperHubOne favourites zone or confuse handwritten FIVESTAR with file favorites. The current native Files fallback is not acceptance.

## Research
- Pinned SDK: sn-plugin-lib 0.2.3 (same as SmartyNote). Audit native/JS methods for a supported reader or launcher.
- Published Manta/Nomad 3.31.45 archive, linked by Ratta in https://www.reddit.com/r/Supernote_dev/comments/1x3qtce/plugin_release_manta_nomad_chauvet_33045_and_a5x/. Official update page https://support.supernote.com/en_US/change-log/how-to-update-your-supernote. Research only, do not install or downgrade.
- Existing firmware unpacking research: https://github.com/ta1312/supernote-a5x. Audit uses full OTA images, no device modification, no APK publication. DEX identifiers are leads, not evidence of exported access or exact semantics.
- Existing native folder navigation: https://github.com/AgP42/SuperDashboard/blob/28e8ddb50c30d29850e0193bc0cdb319c2eb312e/docs/FINDINGS.md
- Existing SDK audit: https://github.com/apclark31/supernote-plugin-research/blob/8c64cde400fa872c6bee70779d9cb036c90d5ba7/docs/sdk-native-audit.md
- SuperHubOne favourites paths are user-configured, not native: https://github.com/weedwhitesandwine/SuperHubOne/blob/d36ab7abaa45415d78f691468ee26a134d7b9cda/src/home.tsx#L556-L598
- Search terminology: 收藏夹, 文件收藏, 收藏文件, 插件开发; お気に入り, ファイル管理, プラグイン開発; favoris, Favoriten, favourites.

## Implementation decision tree
1. Prefer supported SDK or exported, permitted read-only file favorites interface. Confirm signature, semantics and permission before writing an adapter.
2. If no reader but a verified exported native Favorites route exists, use that rather than invent a second collection.
3. If firmware evidence points to metadata in an authorized notebook or shared file, compare a synthetic note before/after native starring and unstarring; only implement if the designation reliably tracks both operations. Never probe another app's private DB or bypass sandbox permissions.
4. If no authorized data source/route exists, document the limitation and request the smallest API from Ratta (listFavoriteFiles or openFavorites). Do not ship a fake Favorites screen.

Provider contract: return an authoritative list of paths, or explicit unavailable status; empty list only if a successful source query returned zero. Refresh on opening and app resume, no network or dashboard startup scan. Filter paths to accessible native files; no duplicate user-managed list. Reuse Recent list/gallery UI, filled star shortcut, open last viewed page. Keep native starred pages independent.

Acceptance: star two test notebooks in native Files, open SmartyNote Favorites, compare exact membership; unstar one, rename/move the other, return and verify; test zero favorites; check offline and access denial. No production approval until actual native membership is demonstrated.

The research branch is isolated from device builds. Audit outputs are limited to relevant public SDK/firmware identifiers; no proprietary binaries retained. SDK and firmware retrieval/extraction are not yet verified.

## First audit result (2026-12-04)

SDK 0.2.3 retrieved; keyword scan identified no explicit file Favorites API. Public firmware downloaded (SHA-256 a060e53bc0bb1fe8aed78e90b296873ab108e379162d10e34d54d910db9ae793), full block-based partition archives present. Extraction failed because transfer header count was incorrectly treated as maximum destination block address. Revised parser derives extent from destination ranges, verifies payload size, rejects incremental operations, and has synthetic sparse-range regression coverage. Broaden APK scan and report manifest component declarations when aapt is available. No native source/route confirmed yet.

## Successful extraction — next gate

Run #2 recovered inbox.apk in system_ext and identified FavoritesFragment, FAVORITES_FRAGMENT_KEY, CollectFileInfoDB, CollectFileInfoDao, getCollectList and favoritesLiveData. This is evidence of an internal file-manager fragment and database, not proof of a plugin-accessible API. Run #3 traces actual uses of relevant constants, calls and intent extras, and reads manifest component declarations, permissions and intent filters. Prefer a documented or demonstrably exported authorized interface; do not access an app-private database or bypass permissions. A direct native launch is preferable to a duplicate list if no supported read interface exists. The analysis does not ship a new plugin or touch user data. The trace dependency and extraction are not yet verified together.

## Run #3 reviewed — final interface gate (2026-12-06)

- Run 47473284344 completed, but the method/event caps truncated coverage. `FAVORITES_FRAGMENT_KEY` is passed to FragmentManager.getFragment/putFragment with saved instance state, not established as an Intent extra. `showFavorites()` constructs and displays the native fragment in the activity; it is not an independently launchable component. `initData()` was truncated, so do not claim all incoming intent routes have been excluded.
- The manifest declares `FileManageProvider`, authority `com.ratta.supernote.inbox.provider`, exported and enabled. Export alone does not prove that its query/call methods return Favorites or that the plugin is authorized. Run #4 prioritizes this provider and activity entry points and expands trace limits (commit 40d91a5). Do not probe guessed URIs or invoke unrelated operations.
- Build 146 launched Folders rather than native Favorites; this is a failed acceptance test, not a fallback to ship. Do not release another speculative launcher. If the remaining trace identifies no accessible native route or authorized Favorites reader, retire Favorites until Ratta provides an interface or concrete new evidence appears. No device-side tests until an actual candidate is established.

## Final disposition — retire

Run 47742071119 completed successfully. FileManageProvider.query handles encryption and lock metadata only; no Favorites read route was found. Its update path references the Favorites DAO for path maintenance, not retrieval. CollectFileInfoUtils constructs a Room database using application context. No supported external navigation or authorized Favorites reader was established. Activity trace remains bounded, so this is a development stop decision, not proof of impossibility. Retire the feature; remove misleading Folders fallback from future device builds. Reopen only on a demonstrated native route or supported reader. No additional device diagnostics requested.

## Batch 13 disposition
The December 9 device feedback confirms the old fallback opened folders. No new demonstrated native navigation contract was identified. The development stop decision remains applicable to Chauvet 3.32.46: no new shortcut to this unsupported destination, existing saved shortcuts remain editable/removable, no generic Files or plugin-owned Favorites replacement. Retain the approved filled-star artwork as an independent shortcut icon. Reopen only with concrete evidence of an authorized native route. This is a documented unsupported feature, not a passed functionality test.
