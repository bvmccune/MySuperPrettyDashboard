# Current device-test candidate — verification

Implementation audit: 2026-12-11 (America/New_York). Branch: `development/symbol-task-integration`.

The final native build/run/version and downloadable package will be recorded here after CI completes. Do not treat prior 01.15.274 evidence as verification of changed source. The immutable next CI run number supplies the final `01.15.BBB` version; no number is reserved manually.

## Required gates

- Whole-source TypeScript.
- All Jest suites, including Settings navigation, metadata freshness, native task payload/read-back, reset/cleanup and digital geometry regressions.
- Node integration cases with synthetic taught definitions, real SDK-shaped events and native link encoding.
- Native Java Calendar/session and ink-input buffer assertions.
- Calendar Worker/authentication/runtime tests.
- Exact 90-SVG manifest hashes, generated-asset references and licenses.
- Independent validation and Android native compilation.
- Packaged version/config/classes/bundle/icon/license/privacy checks and release asset integrity.

## Evidence boundary

These gates verify source behavior and a buildable installable candidate. They do not establish physical Manta pen delivery, e-ink appearance, actual task-account synchronization, saved notebook conversion/reopen/recovery, or acceptable battery/latency. Those checks are [DEVICE_TEST_NEXT.md](DEVICE_TEST_NEXT.md).

Production rollback `00.11.137` remains unchanged. Current active requirements and accepted capability limits are in [ACTIVE_REQUIREMENTS.md](ACTIVE_REQUIREMENTS.md).
