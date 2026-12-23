# Deployment skill changes

## Verified HTTPS staging for Zhangzhou

- **Trigger** — Serialized VM commands add a full control operation for every small part. The upload requirement is 10 MiB within 10 seconds, including integrity verification.
- **Change** — [Fast HTTPS staging](../SKILL.md#fast-https-staging) uses a single control operation and four bounded HTTPS streams. Require at least five successful timed transfers, full receipts, private staging, restored Nginx configuration and separate activation checks. Keep Azure control time and transfer time distinct.
- **Evidence** — Two independent runs on the intended host with different random fixtures passed the per-transfer limit and restored the original route. [Local checks](../../../../deployment/scripts/tests/fast-upload.test.py) cover real TLS, rejection of incomplete or slow transfers, configuration restoration and compatibility with the existing receiver. Store individual results in private goal records.
- **Scope** — Only approved Zhangzhou upgrades of at most 16 MiB on the existing listener. Other service procedures and release authorizations stay unchanged.
- **Rollback condition** — Suspend this path on a timing, identity, integrity, health or cleanup failure. Reconcile the stage and original site using the [recovery guide](../../../../deployment/docs/fast-upload.md#check-cleanup-and-recover). Require a successful new benchmark before reuse. Apply the standard service procedure if compatible with the required timing and scope.
