# Limba Auto 3.0 – Phase 1 / Arbeitsblock 1.11: Abnahmebericht

Stand 2026-12-15. Status: **Implementiert/teilweise geprüft, vollständige Phasenfreigabe blockiert.** Kein Produktionsrelease.

## 1–3. Version und Prüfstand
Ausgangs- und Entwicklungsversion 2.0.3 / Build 28. Ziel 2.1.0 erst nach vollständiger Freigabe. Branch feature/limba-3-experience, Ausgangscommit 53763d3e274e9cdc408f5e61db3d26b1f80b46fa; Phase-1-Basis 03f1ec8705869bbfa6f5667d7e933f8db81c5f16. Neueste geprüfte Code-Commits Android 7b1ab20dd44bd540515d1ce9cfe74103563771c7, Web e276e5bdb7413547a18d6d272d4b7577aa3c6b86; Firebase-Testcommit 44d0ab6fdf0a3b7941360956c283821635410d52.

## 4–6. Funktionsinventur, Verbesserungen und Fehlerkorrekturen
| Block | Befund und verbleibender Umfang |
|---|---|
| 1.1 Designsystem | Gemeinsame Tokens, Standard-Light, Dark/System, Kontrasttests; einzelne Legacy-Ansichten und vollständige manuelle visuelle Prüfung offen. |
| 1.2 Icons | Bestehende Assets und neue Icon-Zuordnungen erhalten; noch nicht sämtliche zukünftigen Feature-Icons als eigenständige 3D-Grafiken abgenommen. |
| 1.3 Navigation | Fünf Hauptziele, Badges, Filter-/Scrollzustand; Android-Geräte-/IME-/Gestenabnahme offen. |
| 1.4 Home | Gastmodus, verfügbare personalisierte Daten und Opt-out; keine erfundenen Profilbilder/Radar/Empfehlungen, fehlende Module in späteren Phasen. |
| 1.5 Karten | Bilder, Galerie, Daten, Favoriten, Vergleich und evidenzbasierte Preis-/Neu-Hinweise; Value/Trust erst nach Implementierung. |
| 1.6 Details | Struktur, Galerie, Verkäufer, Fahrzeugpass und vorhandene Aktionen; fehlende Bewertungen, Termine, Angebote und optionale Daten nicht vortäuschen. |
| 1.7 Dashboard | 13 Kategorien, Kontodaten und Rollen; private Profilbilder, Termine und eigene Fahrzeuge offen. |
| 1.8 Wizard | Zehn Schritte, Textentwurf und Wiederaufnahme, atomarer Abschluss; Fotoentwurf über Neustart und reale Geräteprüfung offen. |
| 1.9 Fotoverwaltung | Auswahl/Ersetzung/Entfernen/Reihenfolge/Titelbild/Drehung/mittiger Zuschnitt/Beschreibung/Neukodierung/Retry; freie Ausschnittwahl, direkte Remote-Bearbeitung, echtes Teilupload-Resume und reale Medien-/Metadatenprüfung offen. |
| 1.10 Motion/A11y | Reduzierte Bewegung, Fokus, Haptik, Labels, Fortschritt; beide abschliessenden QAs erfolgreich, WCAG-2.2-AA-/TalkBack-Vollabnahme offen. |
| 1.11 Abnahme | Neue tatsächliche Browser-Screenshots, Reflow- und Sprach-/Theme-Matrix, Firebase-Konflikttests, Android-/Web-Editor- und Konto-Guards. |

Android: Kamera-/Galerie-/Berechtigungsrückmeldungen dem auslösenden Editor und Konto zugeordnet; verspätete Ergebnisse verworfen, nur content-URIs für Galerie. Web: aktuelles Konto und Editor vor und nach asynchronen Foto-/Bearbeitungsoperationen und beim Transaktionsversuch erneut geprüft; serverseitige Autorisierung bleibt entscheidend. Keine neuen Datenmodelle oder Umgehung sicherer Medienabrufe.

## 7–9. Dateien
Geändert: app.js, android/app/src/main/java/ch/luma/auto/MainActivity.kt, tests/web_design_smoke.py, tests/web_mvp.py, tests/firebase_rules.test.mjs, .github/workflows/web-qa.yml, README.md, CHANGELOG.md, android/README.md, docs/RELEASE_CHECKLIST.md, docs/LIMBA_3_ACCESSIBILITY_MOTION.md. Neu: dieser Bericht. Keine bewusst entfernten Dateien. Vergleich gegen die Phase-1-Basis ergab vor 1.11 keine Änderungen an den Original-Assets, Firebase-Regeldateien oder Functions; 1.11 ändert diese ebenfalls nicht.

## 10–12. Firebase, Sicherheit, Übersetzungen
Keine produktive Firebase-Konfiguration geändert, keine Datenmigration, keine Flags aktiviert. Emulatorprojekt demo-limba isoliert; neue Tests für konkurrierende Entwurfsrevisionen, stale writes und verbrauchte Upload-Grants. Keine neuen Sprachschlüssel; alle 14 vorhandenen Sprachen weiterverwendet und in beiden Web-Themes im Suchlayout geprüft. Keine vollständige linguistische Prüfung.

## 13–15. Testergebnisse und historische Prüfung
Jeweils abschliessende dokumentierte Android-/Web-QA-Läufe aus 1.1–1.10 erneut abgefragt: 19 von 20 abrufbar und erfolgreich; Web 1.4 ID 49522296817 antwortet 404, frühere Web 1.4 ID 49521823738 erfolgreich; neuer phasenweiter Web-Lauf ersetzt nicht fehlende historische Belege. 1.10 Web 49549482029 und Android 49549461417 erfolgreich.
- Neue Web-QA [49550546944](https://github.com/raiirajet/Luma/actions/runs/49550546944) und [49550571119](https://github.com/raiirajet/Luma/actions/runs/49550571119) erfolgreich. 4 Viewports (320,390,820,1440), 14 Sprachen x 2 Themes, bestehende Browserregressionen, 200%-Basisschrift-Reflow. Kein Nachweis, dass jeder Text jeder Legacy-Ansicht ohne Abschneiden dargestellt wird.
- Firebase-QA [49550650566](https://github.com/raiirajet/Luma/actions/runs/49550650566) erfolgreich: Firestore/Storage-Regeln, atomarer Entwurfsabschluss, konkurrierende Revisionen, verbrauchter Upload-Grant und Functions-Tests (23 Tests, 0 Fehler im Log). Kein Live-Firebase-Nachweis.
- Abschliessende Android-QA [49550847487](https://github.com/raiirajet/Luma/actions/runs/49550847487) und Web-QA [49550932618](https://github.com/raiirajet/Luma/actions/runs/49550932618) erfolgreich abgeschlossen. Wizard-Screenshot-Lauf [49550686485](https://github.com/raiirajet/Luma/actions/runs/49550686485) ebenfalls erfolgreich. Keine APK erzeugt.

## 16. Performance und tatsächliche Screenshots
Offline Chromium erfasst DOMContentLoaded-Zeit und HTML-Grösse für vier Viewports in qa-evidence/offline-performance.json; keine repräsentative Live-Latenz, LCP, Android-Speicher-/Last-/Akkumessung. Werte werden nicht behauptet, solange der JSON-Inhalt nicht ausgewertet wurde.
Erstes nachgewiesenes Browser-ZIP [Artefakt 16885471300](https://github.com/raiirajet/Luma/actions/runs/49550571119/artifacts/16885471300) (2,044,662 Bytes, gültig bis 2026-12-29). Tatsächliche Offline-Vorschau, keine produktiven Nutzerdaten. Vollständiges aktuelles Browser-Artefakt inklusive Wizard-Aufnahmen: [16884621740](https://github.com/raiirajet/Luma/actions/runs/49550932618/artifacts/16884621740), 3,736,982 Bytes, gültig bis 2026-12-29. Das Artefakt ist nachgewiesen, aber nicht Bild für Bild manuell ausgewertet. QA-Artefakt-Aufbewahrung 14 Tage; kein Hosting, keine APK. Visuelle manuelle Bild-für-Bild-Abnahme und Android-Gerätescreenshots nicht durchgeführt.

## 17. Offene Abnahmeblocker
- Sichere persistente Fotoentwürfe über Neustart, Wiederaufnahme einzelner Uploadteile, frei wählbare Ausschnitte, direkte Bearbeitung regelgeschützter veröffentlichter Fotos. Kein unkontrollierter persistenter Foto-Speicher; keine Umgehung der sicheren Uploadpipeline.
- Reale Geräte, TalkBack, Font-Scaling und vollständige WCAG-2.2-AA-Prüfung aller Ansichten; Installation der PWA auf Geräten, reale Push-/Neustart-/IME-/Kontowechseltests. Android-Installationsprüfung bleibt aufgrund APK-Verbot offen.
- Sichere Pipeline-Konfiguration/Flags, reale Firebase-Parallelität, Upload-Retry, Orphan-Cleanup, EXIF/GPS-Tests mit echten Dateien, Performance-/Lastmessung im Staging. Emulatorerfolg ersetzt diese nicht.
- Noch nicht implementierte Inhalte gemäss Tabelle (1.4, 1.6, 1.7) erst mit den passenden Phasen sicher entwickeln; keine Platzhalter als reale Funktionen.
- Vollständige visuelle Abnahme und ausdrückliche Phasenfreigabe nicht erteilt; 2.1.0 nicht setzen.

## 18–20. Entscheidungen, Kosten und nächste Phase
Screenshots und Leistungsdaten als isoliertes, zeitlich befristetes GitHub-QA-Artefakt (14 Tage), zwei Bildschirmgrössen für Screenshots, vier für Layout. Kein Live-Datenzugriff, kein neuer Dienst, keine zusätzliche feste Betriebskostenposition; Actions-Speicher/Minuten können dem bestehenden Kontingent belastet werden. Phase 2.1 Limba Smart erst nach ausdrücklicher Freigabe; offene technisch lösbare Blocker zuerst abarbeiten und keine vollständige Phase-1-Abnahme behaupten. Keine APK, kein Merge, kein Deploy.


### 3.8 – Limba Trust: vorläufige Abnahme (17.12.2026)
- Ausgangscommit `ce092ce0816204f979d82fc9b9a35cf58d5acd96`: Android 49989186040, Web/PWA 49989185912, Firebase 49989186024 erfolgreich; Firebase-Log 83/83 Tests, 0 Fehler, 0 Skips. Vorherige Web-Fehler 49988392265/49988593029 auf Nachfolgecommit nicht mehr reproduziert (Fail-closed-Fixtures korrigiert). Offene Codespaces-Prebuilds u.a. 49989185405, 49988840272, 49988592990, 49988391272, 49986785222 noch Template-Erstellung/-Upload; keine bestätigte Vollabnahme.
- Trust-Entscheid und Widerruf: aktuelle Auth-Rolle des ersten Prüfers beim Zweitentscheid kontrollieren, dessen Sperr-/Löschzustand in der Transaktion prüfen und Auth-Prüfung an die aktuelle erste Prüfer-ID binden. Bei konkurrierender neuer Erstentscheidung Abbruch statt ungeprüfter Freigabe. Tests für Rollenentzug, Sperre, Löschung und Widerruf ergänzt. Externe Auth und Firestore bleiben nicht atomar; erneute QA auf diesem Commit erforderlich. Bei dauerhaft unberechtigtem Erstprüfer bleibt der Fall blockiert; kein automatischer Ersatz und keine Eigenfreigabe.
- PDF bleibt bewusst abgelehnt; keine isolierte PDF-Rasterisierung oder amtliche Fahrzeugdokumentprüfung behauptet. Weitere offene Punkte und Prüfgrenzen: [Phase-3-Abnahmebericht](https://github.com/raiirajet/Luma/blob/main/docs/LIMBA_3_PHASE3_ACCEPTANCE.md). Phase 1/2/3 nicht vollständig abgenommen; Phase 4 nicht begonnen. Version 2.0.3/28 unverändert. Keine APK/AAB, neuen Branches, produktive Migration, Deploy, Live-Flags oder kostenpflichtige KI. Keine Änderung an Logo, Assets, Sprachdateien oder Firebase-Regeldateien.


### 3.8 – Fortsetzung: PDF-QA und Prüfer-Neuzuweisung (17.12.2026)
- Ausgangscommit `9671c26d5ad46a36b88ae0a669dff974097d73fd`: Android 49990960764, Web 49990960678 und Firebase 49990960742 erfolgreich (83/83, 0 Fehler/Skips). Vorherige vier Prebuilds erfolgreich, 49990959897 beim Abruf Template-Upload laufend. Letzte 100 main-Läufe plus in_progress/queued geprüft, keine vollständige historische Loganalyse.
- Neue explizite serverseitige Trust-Aktion `reassign`: nur unabhängiger aktueller Prüfer, Erstprüfer nachweislich ohne Rolle/deaktiviert/gelöscht/gesperrt bzw. in Löschung; kein Reset bei temporärem Auth-Fehler oder weiterhin gültigem Erstprüfer. Fallgeneration rotiert, alte View-Receipts/Entscheide ungültig; Dokumentablauf unverändert. Entscheid zurück auf pending ohne neue Zustimmung, Widerruf bleibt in_review und benötigt eine unabhängige Zweitentscheidung; zwei Audit-Einträge. Emulator-Negativtests ergänzt. Keine neue UI, keine Live-Aktivierung; Auth/Firestore nicht atomar. Staging und Bedienoberfläche in allen 14 Sprachen noch offen.
- Neuer isolierter QA-Prototyp tools/pdf-sandbox: synthetische PDFs ausschliesslich, max. 2 MiB Eingang, 1–3 Seiten, 1400px, 400 KiB je JPEG, Zeitlimits; Container ohne Netz/Hostmounts, read-only, tmpfs, unprivilegiert, Capabilities entfernt, Ressourcenlimits. Kein HTTP-/Firebase-Anschluss, keine echten Nutzerdokumente, PDF im Produkt weiterhin abgewiesen. Docker-QA als separater Firebase-Workflowjob. Abhängigkeiten/Ubuntu-Tag noch nicht digest-gepinnt, Parser-Härtung, erweiterter Angriffskorpus, Staging-IAM, verschlüsselte/aktive/komplexe Dokumente, Clientintegration und Datenschutzabnahme offen. Neue QA noch nicht bestätigt.
- Weiter offen: unabhängige amtliche Fahrzeugdokumentprüfung, produktive Tokenmigration/Löschung, EEA, vollständige AI/Währungsumrechnung, Scan-/Betrugs-/Bewertungs-/Geräte-/Sprach-/Last-/WCAG-Abnahme und weitere Altblocker. Keine APK, neue Branches, Versionserhöhung, Migration, Deploy, Live-Flags, kostenpflichtige KI oder Phase 4. Original-Assets, Logo, Sprach- und Firebase-Regeldateien unverändert.
