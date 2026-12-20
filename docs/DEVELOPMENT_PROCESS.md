# Development, QA and release process

Reusable for public-source device applications and other software projects.

## 1. Durable work
- Use a persistent development branch; do not use a chat session or an uncommitted workspace as the only source of truth.
- Start from a verified commit and retain rollback releases. Commit small, coherent changes with neutral messages after pre-push checks. Use an atomic commit or a reviewed pull request; verify the resulting remote SHA.
- Keep a private acceptance register with unique IDs, requirement history, superseding decisions, implementation references, actual test evidence, unresolved clauses, and the last validated commit. Keep screenshots containing real data, private configurations, diagnostics and recovery notes outside public source. Maintain a durable private checkpoint and a recovery entry at each milestone.
- Reconstruct the workspace using the remote SHA, lockfiles, build instructions and private register. Never reconstruct requirements from memory alone or assume a prior pass applies to a changed build.

## 2. Privacy gate before every public write
- Use invented fixture names, dates, text and directories. Never commit real notes, account details, private identifiers, user preferences, screenshots, tokens, feeds, or logs. Store private configuration on-device or in an appropriate secret store.
- Inspect the complete staged diff including images, binary assets, file paths, docs, test fixtures, workflow inputs and commit metadata. Scan for credentials and personal data; review ambiguous matches privately. Reject unreviewed binary or sensitive content.
- Inspect generated bundles, nested packages and build output before public artifact upload. A pattern scan is a supplemental check, not a guarantee. Never print raw secret matches into logs. Do not deploy related services without explicit scope.
- Do not commit private QA registers to a public repo. Preserve approved public assets and license notices.

## 3. Verification before readiness
- Reconcile the baseline register with later feedback. Explicitly record superseded and retired requirements; do not silently discard outstanding items.
- For each active requirement, verify behavior using the real application implementation, automated tests and appropriate visual captures. Test ordinary, boundary, empty, failure, recovery and upgrade cases. Keep fixtures synthetic. Review all changed and affected screen states, including orientation/size, typography, controls, data preservation, navigation and pagination.
- Distinguish build success, mock/host tests, rendered source-state inspection, emulator testing and actual device execution. Never present one evidence level as another. For a device-test candidate, distinguish development defects from checks that genuinely require the physical target, its firmware or a live account. Exhaust feasible development tests before handing off; list remaining hardware-only checks explicitly. Those checks are final production acceptance gates, not automatic blockers to device-test publication. A known implementation defect or unverified feasible test still blocks the candidate.
- Record test commands/results, CI run, commit, package digest, and any unresolved limitation. Re-run affected validations after each fix.

## 4. Separate validation and release
- The persistent checkpoint branch runs validation-only CI with read-only repository permissions, no release step and no artifact upload. Keep it safe to push frequently.
- Use the established versioning script and canonical build-run identifier; never recycle or guess version numbers. Match the embedded manifest, UI label and package filename.
- Device-test publication is a separate, explicit action after all feasible development acceptance tests and the privacy gate pass. Production publication additionally requires the applicable physical-device acceptance tests. Promote only the exact audited commit and package digest; if rebuilding changes either, validate again before publishing.
- Preserve the last known-good release. Verify the public release target, asset digest and download after publication. Do not ask users to troubleshoot known defects or label an untested build production-ready.

## 5. Handoff and recovery
- Every checkpoint records the branch, commit, CI status, latest test evidence, active blockers and next action in the private register. A new session starts by reading these remote checkpoints.
- Report readiness and limitations accurately. Do not publish a device candidate while any pre-device gate remains unmet; do not describe a device-test candidate as production-approved. No silent downgrade of failed or untested feasible requirements to hardware-only.

This repository's checkpoint branch is `development/next-device`. Its workflow builds and validates without publishing. Existing published releases are not modified by the checkpoint workflow.
