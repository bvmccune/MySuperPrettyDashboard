# Icon integration audit — development snapshot

> Current requirements and audited status: [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md). That register resolves conflicting older directions in this document; historical text is retained as context, not a second active backlog.

Source inspected at commit `680918b634043087a263d89633935e16f981d258`. This is an artwork coverage audit, not a claim that the build has migrated or that new features are implemented.

- Existing dashboard header and add-shortcut placeholders: B49, B37, B50, B31, B04, B39 and B23 all have reviewed SVG files. B37/B39 final usage remains provisional per registry. B10 due-date, B43 move and B47 remove shortcut placeholders are covered.
- Existing list/grid drawings: B36/B38. Existing paging arrows: B21/B22. Existing clear text, close, radio, checkbox, dropdown triangle and selected menu states: B56/B57/B58/B59/B60/B61/B27/B28/B63. Existing overlap marker: B64. Existing shortcut folder and notebook artwork: B02/B15. Settings/refresh/search and calendar already covered.
- Symbols category: A01 Jellyfish is now explicitly assigned. No additional static symbol-category art needed. Individual taught shapes and genuine user file/page thumbnails remain runtime data, not static public assets.
- Actual missing artwork: disconnected Wi-Fi (PrettyHome); Favorites (legacy generated filled star in PrettyHome/PrettyQuickEditor); starred-page indicator (PrettyHome/SearchScreen); distinct non-notebook document/file representation (PrettyHome, QuickEditor, Search and Recent). Legacy generator aliases file to notebook, and generates the disconnected Wi-Fi and filled-star glyphs; these are not final approved sources.
- Separate sort-direction arrow currently rendered in SearchScreen for a direct order toggle; either obtain approved art or redesign the control as an actual filter/sort menu using B35. Do not use B35 as a directional state indicator without approval.
- Existing folder/destination-row chevrons and Recent first/last page-group controls need usage review for B22 and B54/B55 respectively; artwork exists, but these uses are not currently authorized. B21/B22 remain previous/next paging controls, not screen return.
- Completed task icon is a conditional gap: Home displays active tasks only; a distinct completed state needs approved art if exposed by the plugin. Do not use B11, B62 or B63 for completed tasks.
- Non-notebook file types currently use generic representations or actual picture thumbnails. Separate PDF/EPUB/picture fallback icons are optional design decisions, not automatic new requirements. Add-symbol currently has a text label; B23 must not be used to create symbols. No new icon is required if the text control remains intentional.
- Proposed additional native reference icons: Go To Page (boxed arrow), Recognition Language (globe); not approved for inclusion until the artwork review is completed. Export already has B32.
- Do not commit reference screenshots or real notes/thumbnail data. Preserve all existing build assets until the reviewed collection is integrated and tested. Update allowlist and docs after each approved batch.

## Batch 8–9 approved artwork update

B65, B67, B69–B71 and B73–B78 are now approved sources. B67 replaces the legacy disconnected Wi-Fi drawing; B69 replaces the legacy filled Favorites star; B70 supplies distinct document art; B74 supplies the completed-task state. B65 covers direct page-number navigation. Remaining artwork and restrictions are tracked in the registry; historical gaps above describe the original inspected snapshot, not current approval status. B66, B68 and B72 are also approved and included in the asset directory and manifest; the review revised their usage only. B66 is reserved, B68 identifies non-favorited files and the Favorites empty state, and B72 represents image-type files. No new feature is authorized merely by an artwork approval.

## Starred-page assignment

B69 (filled star) is approved for pages containing handwritten stars, in addition to its existing Favorites uses. B05 remains the Star search and Stars Quick Access icon. B68 remains the non-favorited-file and Favorites empty-state icon. No separate starred-page SVG is required; the collection remains 84 approved SVGs. This resolves the remaining required artwork gap identified in the historical audit; optional artwork and usage decisions, build migration and validation remain separate.

## Final artwork and usage ratification

All 84 approved SVGs and the six outstanding usage decisions are ratified. B37 opens the full native To-do list from its quadrant; B39 opens full Recent Notes from its quadrant; B22 enters folders/destinations in addition to next navigation; B54/B55 apply to all pagination; B35 opens filtering/sorting options instead of a direct order toggle; B23 Insert adds symbols using the add-shortcut pattern (text-only Add Symbol was not approved). These decisions supersede provisional restrictions in the historical snapshot above. No further required static artwork or unresolved usage decisions are identified within the reviewed scope. This is design approval, not implementation or device-test approval. Use the registry and hash manifest for migration; preserve the public-safe rules and existing layout. Legacy assets and placeholders still require migration, cleanup and validation.

## Quick Access icon picker coverage

All 78 approved B-series icons are authorized for user-selected Quick Access shortcut artwork, including reserved icons and B64. The picker must not restrict the available functional icons by shortcut type or normal icon semantics. Use stable IDs and the approved manifest; preserve shortcut actions independently of the selected visual. This is a design requirement, not a claim that the existing picker has been migrated. No new artwork is required.

## Native To-do icon review (Batch 10, ratified)

B79 Task Inbox, B80 Task List, B81 Info and B82 All are approved artwork and usage assignments. B07 retains the exact existing diagonal clock SVG bytes and stable ID, renamed from recent.svg to planned.svg and reassigned exclusively to native Planned tasks (outside user-selected shortcut artwork). The previous proposal to correct B07 into Recent and add B83 Planned is superseded. The separate horizontal-hand Recent clock is now approved as B83, with Recent Notes and recent-search-history uses restored. B74 already covers Completed; B71 is a separate inbox design, B36 a list-view selector and B41 stacked folded-corner documents. B82 supersedes B37 for To-do View All; B37 is reserved and remains selectable. Approved collection: 89 SVGs, 83 functional choices. Preserve existing View All text-label layout per post-255 override; use B82 wherever the To-do View All icon is rendered. No personal screenshots or data are committed.

Maintainer override: Quick Access permanent header action is B23 Insert only; B31 and B04 no longer open a management page. B08, B47 and B84 (rotated for four directions) are contextual controls. B84 is native-reference-derived and pending visual comparison. Icon keyboard uses B01–B84 with no visible names.

Latest override: B31 is selected tile Link type action; B08/B47/B84 are inside selected tile, not quadrant header. Direction sequence Left–Up–Down–Right. B23 remains permanent Insert. A01/B12 layout matches visible artwork height/gaps, without modifying original SVGs.
