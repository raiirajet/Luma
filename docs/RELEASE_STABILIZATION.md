# Limba Auto 1.9.8 / Build 23 — Release-Stabilisierung

Stand 14.12.2026. Basis: vollständiges Phase-6-Archiv 1.9.7/22. **Release nicht freigegeben.** Keine APK, kein Deployment, kein Zugriff auf Produktionsdaten. Die vollständige Checkliste `RELEASE_CHECKLIST.md` bleibt verbindlich; keine früheren offenen Punkte wurden ohne entsprechenden Nachweis geschlossen.

## Korrigiert und vorbereitet

- Uploadreservierung, Foto-Upload (vor Bildverarbeitung und nochmals beim transaktionalen Abschluss) sowie Inseratmeldungen lesen die Kontosperre innerhalb der jeweiligen Firestore-Transaktion. Dies schliesst die Lücke zwischen der äusseren Callable-Prüfung und dem Datenbank-Commit. Storage-Schreibvorgänge sind nicht atomar mit Firestore: bei einer Sperre während des Uploads kann ein noch nicht referenziertes Objekt bis zur Bereinigung existieren. Keine umfassende Fotoersetzungsfunktion.
- `functions/ops/photo-token-inventory.cjs`: lesende Inventur, ausschliesslich lokale Demo-Emulatoren, max. 100 Objekte pro Seite und standardmässig 10 Seiten. Liefert aggregierte Kategorien, `complete=false` bei Erreichen des Limits. Keine URLs, Tokenwerte oder UIDs in der Ausgabe. Kein Tokenwiderruf und keine Migration. Tatsächliche Demo-Emulator-Ausführung noch offen.
- Demo-Löschskript bereinigt zusätzlich `lastSenderUid` bei erhaltenen Chat-Threads und das Lesebestätigungs-Ratelimit. Produktionslöschung bleibt bewusst deaktiviert. Noch keine vollständige Aufbewahrungs-, Lösch- und Wiederherstellungsabnahme.
- Der bestehende CSP-Test erhält neben der bereits vorhandenen Meta-CSP auch die echten Header aus `firebase.json` und kontrolliert den CSP-Response-Header. HTTP-Ausführung ist lokal blockiert; Syntaxprüfung erfolgreich.
- Offizielle Gradle-8.9-Prüfsummen übernommen: https://gradle.org/release-checksums/ . `generate_gradle_wrapper.sh` prüft den offiziellen Wrapper-JAR-Hash und die Distributionseinstellung; `release_preflight.py` kontrolliert diese bei vorhandenen Wrapperdateien. Keine künstliche JAR-Datei erstellt.
- Der manuelle GitHub-Workflow `release-recovery.yml` hat zwei unabhängige Jobs: Erzeugung eines npm-Kandidaten im temporären Verzeichnis und Erzeugung/Prüfung des offiziellen Wrappers, danach Android-Kompilierung, Unit-Tests und Lint ohne Packaging. Kein automatischer Commit, kein APK-Build, keine Deploy-Aktion. YAML/Shell-Syntax geprüft, Workflow noch nicht auf GitHub ausgeführt.
- Der npm-Kandidatenlauf `scripts/prepare_node22_candidate.sh OUTPUT` versucht den vorherigen `@firebase/database-compat`-Stand 2.1.7 per Override, lässt npm den Lockfile auflösen, prüft `npm ci --engine-strict` und führt die Backendtests aus. Er gibt Manifeste nur nach Erfolg aus; Emulator-Tests sind separat zwingend, weil einzelne Backendtests ohne Emulator übersprungen werden. Das vorhandene Manifest und der Lockfile sind unverändert. Dieser Kandidat ist keine bestätigte Abhängigkeitskorrektur.

## Ausgeführte Prüfungen

- `bash scripts/test_phase1.sh`: Exit 0 (ohne Browseroption). 26/26 Node-Tests mit Doubles, inkl. drei neuer Tests; sieben separate Katalog-/Feature-/Filter-/Client-/Borderless-/Übersetzungsprüfungen, Kotlin-JVM-Tests, Web-Staging, JS/Python-Syntax, JSON/XML, Versions- und Release-Guards. Die nachträglich ergänzten Preflight-, Guard- und Emulator-Testdateien zusätzlich per Syntax-/Guard-Prüfung kontrolliert. Keine komplette Android-Kompilierung.
- Sechs Browser-Smoketests mit Desktop/Mobil bzw. vier Bildschirmgrössen: Swipe, lokale Speicherfehler, Datenschutzexport/Löschantrag, Fotosortierung, Design/14 Sprachen, Chat/Preisalarme/Borderless. Jeweils Exit 0. Simulierte Serverantworten, keine Firebase-End-to-End-Prüfung.
- Vier HTTP-Browsertests versucht: `web_pwa.py`, `qa_regression.py`, `web_mvp.py`, `web_security.py`. Alle blockiert durch `net::ERR_BLOCKED_BY_ADMINISTRATOR` beim Aufruf des lokalen HTTP-Servers. Nicht als bestanden gewertet.
- Sieben Workflow-YAML-Dateien syntaktisch eingelesen. Neue reale Emulator-Testfälle für gesperrte Konten in `functions/test/marketplace-security.test.js` vorbereitet; Syntax geprüft, mangels SDK/Emulator nicht ausgeführt.
- `release_preflight.py`: Exit 1, sieben Blocker. Node v22.16.0 vorhanden, zwei Lockfile-Pakete verlangen >=24.12.0, Firebase Admin/Rules-Testing fehlen, Wrapper und Gradle fehlen, Android API 35 fehlt.
- npm-Kandidatenlauf versucht: Exit 1 (`EAI_AGAIN registry.npmjs.org` bei Metadatenabfrage). Kein Kandidatenlockfile erzeugt. Gradle-Skript versucht: Exit 1, Gradle fehlt. Download der offiziellen JAR nicht möglich. Kein Versuch, die Engine-Prüfung abzuschalten.

## Nächste Schritte in einer netzfähigen, isolierten CI

1. Den manuellen Workflow `Limba release recovery (no APK, no deploy)` auf einem Entwicklungsbranch starten. Das Node-Artefakt reviewen, in den Branch übernehmen und die bestehende Firebase-Rules-CI mit Demo-Emulatoren ausführen. Keine Freigabe bei Fehlern oder ungewollten übersprungenen Tests. Den geprüften Wrapper (mit ausführbarem `gradlew`) übernehmen, Android-QA erneut ausführen.
2. In einem getrennten Staging-Projekt: App Check, vollständige Regeln, Uploads/Fotoersetzung und alter Tokenabruf, Löschkaskade, Admin, Preisalarme, Suchindizes, Chat, Push und Händlerfunktionen abnehmen. Die Inventur ist ein Diagnosewerkzeug, kein Widerruf. Vor einer Migration müssen versionierte, referenzierte Objekte und Client-Abrufpfade gemeinsam umgestellt werden; alte Token sowie Caches und geteilte Links separat prüfen.
3. Offene Funktionen aus der Checkliste vervollständigen: sicheres Hinzufügen/Ersetzen/Entfernen von Bildern; vollständige Löschung mit Aufbewahrungsregeln; vollständige Admin-Konsole, Firmenlogos/-fotos, Händlerpakete; Motorenkatalog, Inseratvorschau, Archivnavigation und verbleibende Übersetzungen. Kein Anspruch auf vollständige Implementierung in diesem Stand.
4. Erst nach erfolgreicher Staging-End-to-End-, Geräte-, Last-, Wiederherstellungs- und Rechtsprüfung über APK und Deployment separat entscheiden.

## Freigabeentscheidung

Der Stand ist offline regressionsgeprüft, aber nicht releasefähig nach der eigenen Checkliste. Alle bisher offenen P0-Release-Kriterien bleiben offen. Die neue CI ist ein überprüfbarer Reparaturweg, kein bestätigter Build-Erfolg.
