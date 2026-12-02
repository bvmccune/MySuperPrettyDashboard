# Enhanced Recent notes — development batch 01.12.xxx

Status: design approved; feasibility reviewed. Enhanced Search and Enhanced Recent notes are both in the same 01.12.xxx development batch. The middle version segment advances only after a device-tested milestone, not for each feature. Keep production-approved baseline 00.11.137 and its published package unchanged. The next device-test candidate should contain both enhancements.

## Approved design

Keep the four dashboard quadrants and compact Recent notes list. On Recent notes > View all, display the selected day's notebook pages with a list/grid toggle, modeled after the native notebook Pages view. Preserve the selected date on toggling and remember the preferred view. Show actual page thumbnails at native aspect ratio, page number and notebook name; tap opens the source notebook at its exact page. Match native density, spacing and pagination after checking a current Manta screenshot. Do not add page editing, moving, copying or deletion actions.

## Technical findings

- SuperSearch's PageRec provides one-based page number, page-added timestamp, first recognized handwriting timestamp, last changed timestamp and blank/star indicators. Use actual saved activity timestamps, not notebook creation date alone. Do not infer intermediate writing dates that the file metadata does not preserve. Standard notebooks do not expose handwriting activity times; label page-added matches separately.
- Supernote Book demonstrates the SDK's generateNotePng, getNotePageTemplate and generateNoteTemplatePng APIs for rendering ink and template layers. Its renderer uses zero-based pages. SmartyNote's openFile already converts one-based display page numbers to zero-based SDK pages. Validate the conversion for both thumbnails and opening.
- Supernote Book's README says MIT, but there was no standalone LICENSE file at the inspected revision. Independently implement the rendering via SDK APIs; do not copy code until attribution/license terms are confirmed.
- Generate only the visible thumbnail batch; cache locally with bounded size and invalidate on notebook modification. Keep generated files in private plugin storage; no transfer or sync. Handle missing templates, denied access, changed/deleted notes, render failure and older SDKs with a labeled placeholder or list view. No write to original notebook files.
- Reuse the Enhanced Search index; do not scan all notebooks on dashboard start. Keep search and date filtering responsive during incremental indexing.

## Acceptance gates

1. Enhanced Search integration commits and passes automated regression checks; both enhancements share the next device-test milestone.
2. Verify supported SDK page-rendering calls on Manta, including a multi-page real-time recognition notebook and standard notebook, custom template, and modified page.
3. Validate date selection, empty days, distinct page match reasons, no duplicate pages, accurate thumbnails and exact page navigation.
4. Match native Pages view against a device screenshot, then check pagination, e-ink performance, cache bounds and list/grid persistence.
5. No regression to dashboard size, task controls, calendar feed, native Search or quick access. No new permissions unless justified and approved.

## References

- https://github.com/weedwhitesandwine/SuperSearch/tree/3483dc381bd3e973cd5fb04e8fc078e7a6c92807
- https://github.com/burgoon/supernote-book/tree/c45ca79601ae96e8b81c34d9697a51269be57828
