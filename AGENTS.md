# Limba Auto – verbindliche Entwicklungsrichtlinien

- Repository: raiirajet/Luma. Einzige aktive Entwicklungsbasis: `main` seit 15.12.2026. Keine neuen Entwicklungsbranches, kein Wechsel auf frühere Feature-/Build-/Backup-Branches ohne ausdrückliche Freigabe. Historische Branches nicht löschen.
- Vor jeder Arbeit den aktuellen Remote-HEAD von main prüfen. Nur auf aktueller Basis schreiben, parallele Änderungen erhalten, keine Force-Pushes. Bei Konflikt stoppen, neu lesen und sicher integrieren.
- Arbeitsblöcke gemäss ursprünglichem Limba-3.0-Masterprompt und bestehender Dokumentation. Aktueller fachlicher Block: 3.7 Limba Trust – Sichere Daten- und Fotoarchitektur (ausdrücklich freigegeben am 17.12.2026). Offene Abnahmeblocker aus Phase 2 weiterführen; Phase 2 nicht als vollständig abgenommen ausgeben.
- Android, Website und PWA gemeinsam berücksichtigen; alle 14 Sprachen, Original-Logo, Original-Assets, bestehende Nutzer-/Fahrzeugdaten, Firebase-Regeln, Datenschutz, Authentifizierung und serverseitige Autorisierung erhalten. Keine erfundenen Daten. Neue experimentelle Funktionen standardmässig deaktivieren.
- Vor Abschluss: Regressionen, Android-Kompilierung/Unit-Tests/Lint ohne Paketierung, Web-/PWA-QA und Firebase-Emulator-QA prüfen. Jeder Push auf main löst diese drei Qualitätsworkflows aus. CI-Status nachweisen, offene oder fehlgeschlagene Checks nicht als bestanden markieren.
- Bei jedem Arbeitsblock README.md, CHANGELOG.md, android/README.md und docs/RELEASE_CHECKLIST.md aktualisieren; tatsächliche Änderungen, überprüfte Run-IDs und offene Blocker dokumentieren.
- Version 2.0.3 / Build 28 bis ausdrücklicher Freigabe unverändert lassen. Kein APK-/AAB-Build, keine Veröffentlichung, kein produktiver Deploy, keine Live-Flag-Aktivierung und keine produktive IAM-/Regeländerung ohne gesonderte ausdrückliche Freigabe.
- Produktions- und APK-Workflows sind manuell; nicht zum Testen auslösen. Nur die QA-Workflows verwenden. Live-/Geräteabnahme bleibt getrennt von CI.
