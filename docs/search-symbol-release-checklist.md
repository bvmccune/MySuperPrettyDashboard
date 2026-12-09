# Search and symbol integration — release acceptance checklist

This is the development branch's acceptance checklist. Do not mark an item complete until its implementation and relevant regression checks pass. Device-dependent behavior requires Manta validation. Source implementation alone is not device validation.

## Search experience
- [ ] Search-type selection directly from the dashboard, within its existing search box footprint.
- [ ] Persist and restore the last selected search type across launches.
- [ ] Search-specific indexing and execution: select the appropriate source before querying; keyword and symbol lookups must not trigger unrelated handwriting recognition or historical scanning.
- [ ] Unified results across search types, with consistent list and lazy-loaded page-preview modes for page-based results.
- [ ] Consistent native-style search screens: shared navigation header, approved typography, spacing, dividers and navigation.
- [ ] Dedicated symbol management screen, separate from ordinary search.
- [ ] Descriptive symbol names and descriptive native keywords, with stable internal IDs and compatibility with existing metadata.
- [ ] Independent per-symbol keyword registration and task automation settings, including search inclusion and destination list.
- [ ] Separate historical scanning and index maintenance; explicit progress, cancellation and safe registration.
- [ ] Preserve native Search through dashboard search-button long-press.

## Symbol recognition and conversion
- [ ] Teach custom symbols; display their own taught shape.
- [ ] Efficient systemwide recognition during handwriting, with opt-in and safe lifecycle.
- [ ] Discover symbols in existing notebooks using incremental, cached scanning.
- [ ] Persistent digital symbol conversion for newly recognized handwriting; verify SDK capability, exact source stroke identity, replacement persistence and undo/rollback behavior before enabling.
- [ ] Persistent digital conversion of recognized historical symbols, with explicit opt-in, safe notebook backup/recovery and verified replacement; never modify unrelated strokes.
- [ ] Independent conversion preference; metadata and task routing must not require conversion.
- [ ] Task creation from recognized symbol plus associated handwritten enclosure; due today, correct configured list, linked notebook/page, duplicate prevention; historical scans must not create tasks.
- [ ] Reconcile stale plugin-owned metadata conservatively without deleting unrelated keywords.

## Design and packaging
- [ ] Starry Night plugin launcher; remove Starry Night Home Screen shortcut.
- [ ] Home Screen gear opens plugin settings.
- [ ] Preserve existing Home Screen quadrants, clock, typography, search box position/size, New Note button position and spacing; no unsolicited layout changes.
- [ ] Temporary labeled icon placeholders for new artwork until approved collection is provided; do not independently design replacement icons.
- [ ] Approved collection integrated and verified when supplied; no private assets or personal content in public repository/package.
- [ ] Preserve search query clearing when leaving dashboard search.
- [ ] Run automated regression, type checks, packaging and independent validation; use existing 01.12.xxx development version convention.
- [ ] Validate on Manta firmware, including actual navigation, previews, indexing latency, recognition accuracy, persistence, task routing and safe conversion. Keep production unchanged until approved.

## Release gate
All requirements remain open until verified or explicitly deferred by the maintainer. Record test evidence and limitations against the corresponding checklist item. Do not treat partial scaffolding or a successful package build as proof that device functionality is complete.
