# Offline PDF QA prototype

Only synthetic fixtures. No user evidence. No production deployment. Build and test in an isolated Linux CI runner with Docker:
```
docker build --pull -t limba-pdf-qa:local tools/pdf-sandbox
python3 tools/pdf-sandbox/test_worker.py
```
The test runner uses a fresh container with no network, no host mounts, non-root user, dropped capabilities, read-only filesystem, bounded tmpfs, CPU, memory, process and wall-time limits. The worker never returns PDF metadata, original files or parser errors, only bounded JPEG pages. This is a prototype, not proof of malware-free content or authenticity. Container isolation is not a strong multi-tenant security boundary. No production wiring; existing Firebase rejects PDF. Before staging: digest-pin/scan dependencies, review runtime policy (separate sandbox or VM, no credentials), validate output with independent decoder and hard output limits, fuzz malformed/encrypted/active/huge PDFs, enforce quotas, retention, auditable authorization and deletion, privacy review, all client flows and 14 languages. Do not mount or process real documents using this prototype.
