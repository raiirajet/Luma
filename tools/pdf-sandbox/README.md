# Offline PDF QA prototype

Only synthetic fixtures. No user evidence. No production deployment. Build and test in an isolated Linux CI runner with Docker:
```
docker build --pull -t limba-pdf-qa:local tools/pdf-sandbox
python3 tools/pdf-sandbox/test_worker.py
```
The test runner uses a fresh container with no network, no host mounts, non-root user, dropped capabilities, read-only filesystem, bounded tmpfs, CPU, memory, process and wall-time limits. The worker never returns PDF metadata, original files or parser errors, only bounded JPEG pages. This is a prototype, not proof of malware-free content or authenticity. Container isolation is not a strong multi-tenant security boundary. No production wiring; existing Firebase rejects PDF. Before staging: digest-pin/scan dependencies, review runtime policy (separate sandbox or VM, no credentials), validate output with independent decoder and hard output limits, fuzz malformed/encrypted/active/huge PDFs, enforce quotas, retention, auditable authorization and deletion, privacy review, all client flows and 14 languages. Do not mount or process real documents using this prototype.

### Independent output validation (QA only)
Pillow is installed from Ubuntu packages as a separate JPEG decoder. The worker verifies JPEG signature/size, format, mode and dimensions (1–1400 per edge) before full decoding. Synthetic tests cover invalid signatures with JPEG markers, truncated files, overlong edges and oversized bytes, using the same container restrictions. This is not an independent security boundary; both decoders are inside the sandbox. Package/image digest pinning, scanning, active/encrypted PDF corpus and production isolation remain open. No live integration.

Parser hardening (QA only): discard stderr, cap child file writes at 2 MiB, reject stdout above 64 KiB, disable core dumps, require pdfinfo Form=none and JavaScript=no. Synthetic JavaScript catalog fixture must fail. These are defensive checks, not an exhaustive active-content detector or production sandbox. No real documents.

CI 50062959707 exposed that pdfinfo alone did not detect the synthetic OpenAction/JavaScript fixture. Add bounded qpdf JSON object inspection before rendering; reject listed action/form/attachment structures. Large structural output or parser warning/error is rejected, so complex benign PDFs can also be refused. Keep the original negative test. This is QA-only, not a complete malware detector.

P0 masterplan: reject all annotations and additional action/attachment/encryption names in structural inspection; require qpdf page count to agree with pdfinfo and raster output; reject symlink output. New isolated fixtures for escaped action names, link annotations and embedded-file dictionary. Conservative QA policy may reject benign annotated PDFs. Not production integration or malware certification.
