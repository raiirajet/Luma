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


### 17.12.2026 – P0 / 3.2, 3.3: PDF-Empfängergrenze (synthetische Integration)

- Isolierter Python-Worker liefert versioniertes Ergebnis und SHA-256 der Eingabebytes. Neuer interner Node-Empfänger prüft begrenztes JSON, exakte Felder, Eingabehash, 1–3 kanonische Base64-JPEGs, Einzelgrenzen 400 KiB/1400px, unabhängiges sharp-Decoding und frische JPEG-Kodierung ohne übernommene Metadaten. Fehler oder unvollständige Seite verwirft alle Ergebnisse; temporäre Bytepuffer werden soweit möglich überschrieben. Keine Herkunftsauthentifizierung allein durch Hash, kein Malware-/Echtheitsnachweis.
- PDF-CI führt mit synthetischen Ein-/Dreiseiten-PDFs den tatsächlichen Docker-Worker und Node-Empfänger nacheinander aus; falscher Eingabehash muss abgelehnt werden. Zusätzliche Unit-Tests für manipulierte Antwort, falsches Format, Limits, ungültiges JPEG und Metadaten. Keine Parser-/Containeranbindung in Cloud Functions, keine Netzwerk-/IAM-/Mandantentrennung oder echte Dokumente, bestehende Callable-PDF-Ablehnung unverändert. Produkttransport, sicherer Runtime- und Supply-Chain-Nachweis, Mehrseiten-Datenmodell, Freigaben/Retention und UI-Abnahme offen. Keine produktive Aktivierung.
- Ergänzender Emulator-Test für aktivierte/deaktivierte Aktivitätshinweise mit Sperr- und Löschgrenzen. Vorheriger Betrugsschutzcommit cd8052af2f1aee2e81b42765edb0b8614cfebdcf: Android 50092630469, Web 50092630482, Firebase 50092630506, Prebuild 50092625202 beim Abruf laufend; neue QA erforderlich. P0 bleibt offen, unabhängige amtliche Fahrzeugprüfung, vollständige Export-/Restdatenabdeckung und echte Reputationsquelle separat. Keine APK, Versionserhöhung, neue Branches, produktiver Deploy/Migration, kostenpflichtige KI, P1/P2 oder Phase 4.


QA-Nachweis 6f70aa2: Firebase 50093171546, PDF-Sandbox 154444560384 (5 Tests erfolgreich), Validate 154444560061 (100/100, keine Skips; PDF-Empfänger-Test 75). Synthetische Integration bestanden, Produkttransport und Runtime-Freigabe weiterhin offen.
