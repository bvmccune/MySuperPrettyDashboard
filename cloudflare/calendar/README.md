# Authenticated calendar Worker

This is the existing calendar normalization and polling Worker with a header-based authorization gate. Authorization runs before any calendar KV read, request-body read, or KV write.

| Credential binding | GET `/calendar` | POST `/calendar` |
| --- | --- | --- |
| `TRMNL_READ_TOKEN` | Allowed | Denied |
| `SMARTYNOTE_READ_TOKEN` | Allowed | Denied |
| `IPHONE_WRITE_TOKEN` | Denied | Allowed |
| Missing, malformed, unknown, or query-only credential | Denied | Denied |

All three bindings must be configured as nonempty secrets. A writer token matching either reader token fails closed. The two reader tokens may have the same value for backward-compatible basic read access, but rich event fields are only returned when the SmartyNote token is distinct. The handler compares SHA-256 digests with the Workers `crypto.subtle.timingSafeEqual` extension. It accepts only HTTPS for calendar data routes and never redirects credentials.

The event fields, date coverage, Shortcuts body formats, provider-birthday filtering, custom birthday marker, deduplication, `updated_at`, and fresh `polled_at`/`polled_epoch` are retained. The health route contains no calendar data. All responses retain `no-store`; errors contain generic messages.

## Tests

```sh
cd cloudflare/calendar
npm ci --ignore-scripts
npm test
```

`calendar-auth.test.mjs` runs isolated Node contract tests with synthetic KV and checks that denied requests never read the body or access KV. Node's real Web Crypto SHA-256 is used; a test-only adapter provides the Workers timing-safe-comparison extension.

`calendar-runtime.test.mjs` runs the deployed module shape in actual `workerd` with local KV and the production compatibility date, **2026-08-14**. Miniflare and workerd are pinned separately so the runtime supports that date. No real token, calendar record, URL, or Cloudflare account is used in either suite.

## Deployment

Read and retain the current deployed source, deployment identifier, and settings before uploading. Verify that the configured secret names exist; secret values do not need to be retrieved or replaced.

Upload `index.js` as an ES module using multipart metadata. Preserve the existing `CALENDAR_DATA` KV binding, compatibility date and flags, usage model, and other existing settings. Set `keep_bindings` to `["secret_text"]` so the existing client tokens survive the upload. Account-specific binding identifiers and deployment metadata must stay outside this public source directory.

After deployment, verify that all three secret names and the original KV binding remain. Anonymous GET and POST requests must return 401 and must not change stored data. Use the already configured iPhone, TRMNL, and SmartyNote clients for positive end-to-end checks. Never send fixture events to production, request tokens in a public issue, or temporarily remove authorization to make a client pass.

Bearer authentication protects access to the endpoint over HTTPS. It does not make the data end-to-end encrypted from Cloudflare.

## Optional event details

The iPhone dictionary may additionally include string properties `location`, `description` (calendar Notes), `url`, `organizer`, and `attendees` (plain text). Omit unavailable fields. Existing five-field uploads remain supported. TRMNL always receives only the five original fields. A shared reader credential never receives rich details. No credentials or real calendar data belong in the repository. Deploy the Worker before enabling these fields in Shortcuts. Verify distinct reader credentials before checking rich detail delivery.
