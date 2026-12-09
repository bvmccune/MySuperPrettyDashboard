# Design standards

SmartyNote is a native-style monochrome Supernote plugin. This document and the [icon registry](ICON_REGISTRY.md), [dashboard design](DASHBOARD_DESIGN.md), and [search design](SEARCH_DESIGN.md) are the design source of truth for new development. Explicit later approved changes supersede older provisional designs; review decisions are not proof of implementation.

- Preserve the established four-quadrant Home Screen proportions, no scrolling, typography, spacing, dividers, clock and search/New Note positions. No unrelated redesign.
- Google Sans Flex; maintain established scaled design tokens in src/prettyDesign.ts, including clock weight 500, brand 16, heading 21/650, body 18/500 and action 13 in reference units. Preserve native-style secondary screens, black headers, monochrome selection states, dotted dividers, readable hit areas and consistent navigation.
- Native-style screen return/close is distinct from date/page previous/next arrows. Do not reuse paging arrows for screen navigation. Use approved List and Large Icons for display mode changes; Small Icons has a specific functional assignment only.
- Maintain separate semantics for native dates/search (B13), external read-only events (B49) and specific date/task due date (B10).
- Use exact approved artwork; no generic icon sets, unsolicited alternatives, or unapproved artwork. Maintain a separate registry of artwork and allowed usages. B64 overlapping events is the sole approved exception to native-style functional iconography, separate from the six whimsical designs. The source registry now includes the exact SVGs in assets/icons/ and hash manifest; build migration and enforcement remain pending. B56 clears input; B57 closes interfaces/removes filters; B63 marks dropdown selections. See migration gate in the registry.
- Use synthetic, non-identifying fixtures for all examples and tests. Never commit personal notebook names/content, handwriting, screenshots, calendar data, real task names/list mappings, account identifiers, private endpoints, authorization headers, tokens, credentials or personal configuration. Keep data and custom symbols device-local where applicable; external task/calendar traffic must be limited to its intended integration.
- No raw reference screenshots or personal assets in the public repository, releases, build artifacts, logs, or docs. Review changes and generated packages for private material before publishing. Review existing repository/history separately; removing a file from the current tree does not remove historical copies. Do not rewrite history or remove releases without a separate approved plan.
- Document generic functionality, not a particular user's habits or data. Assess distribution rights and relevant attribution for third-party-inspired imagery.

## Release process

Follow existing versioning and device acceptance practices. Keep production baseline intact until tested. Do not claim native integration or device validation from code alone. Complete the [release checklist](search-symbol-release-checklist.md), reconcile artwork registry, and validate package contents before marking the review complete.
