# Limba Auto – Phase 4: Design und Benutzerfreundlichkeit

**Stand:** 2026-12-14, Entwicklungsstand 1.9.5 / Android Build 20. Grundlage: `Limba_Auto_1.9.4_Phase3_Quellcode.zip`. Kein produktiver Deploy, keine APK, keine Änderung produktiver Daten, Suchflags, App-Check-Erzwingung, Firebase-Runtime oder Lockdateien.

## 1. Technische Altlasten aus Phase 1–3

- Node 22.16.0 / npm 10.9.2: `npm ci --prefix functions --offline --ignore-scripts --no-audit --no-fund --engine-strict` endet mit `EBADENGINE` (`@firebase/database@1.1.6` erfordert Node >=24.12.0; im Lockfile gilt dies auch für `@firebase/database-compat@2.1.8`). Ein begrenzter Registry-Aufruf endet mit `EAI_AGAIN`. Daher keine ungeprüfte Paket- oder Runtime-Migration. Gradle/Android-SDK fehlen weiterhin. Der bestehende Gradle-8.9-QA-Workflow ohne Packaging bleibt erhalten.
- **Neu:** nativer JSON-Datenexport über den bestehenden, paginierten `exportPersonalData`-Callable (Account, eigene Datenbereiche, Inserate, Preisverläufe, eigene Nachrichten). Keine neue serverseitige Berechtigung. `LimbaPrivacyExport.kt` prüft UID und aktuelle Exportgeneration über die aufrufende Activity, Cursor und Umfang. `LimbaExportPolicy.kt` begrenzt 25 MiB JSON-Nutzlast inklusive finaler Serialisierung, 10'000 Anfragen je Export und 1'000 unterschiedliche Cursor je Teilabfrage. Kein persistenter Zwischenexport; Ausgabe nur per Android `ACTION_CREATE_DOCUMENT` an einen explizit gewählten Speicherort. Ein Abbruch oder Kontowechsel verwirft wartende Exportdaten; ein Prozessende während der Dateiauswahl erfordert einen neuen Export. Ein Schreibfehler kann eine leere/teilweise Zieldatei hinterlassen; der Benutzer erhält eine Fehlermeldung. Fotos bleiben Referenzen. Kein vollständiger Backup-/Retention-Export. Die native Integration ist **noch nicht mit Android SDK/Firebase kompiliert oder end-to-end geprüft**; der pure Kotlin-Grenzwerttest ist erfolgreich.
- Web-Export: zusätzlich Cursor-Typprüfung, Gesamtanfragen-Limit, Prüfung der finalen Dateigrösse. Vorhandene Rollen-/Löschantragsprüfung und Demo-Löschwerkzeug unverändert. Kein produktiver Löschworker oder Token-Migrationsjob freigegeben.
- Aus Phase 3 erhalten: optionale Firestore-Pagination, Elasticsearch, Foto-Reihenfolge, Favoritensynchronisierung, Preisverlauf, Filterkataloge, Suchalarme. Foto-Ersetzung, automatische Preisänderungsalarme, erweiterte Inseratvorschau, Motorenkatalogausbau, Produktionsabnahme der Suche sowie die 300er-Grenze der nicht umgestellten Legacy-Suche bleiben offen. Diese Aufgaben sind nicht durch das Design ersetzt worden.

## 2. Designentscheidungen

Die vorhandene blaue Limba-Identität, native Android-Struktur, sämtliche Navigationseinträge und 50 Original-Design-Assets bleiben erhalten. Keine neue App und kein Framework-Wechsel.

- **Web:** gemeinsame semantische Farbpalette, kontraststärkerer Text/Preis, 16:10-Fahrzeugfotos, technische Daten als kompakte Chips, Kartenabstände, Detailkacheln, fokus- und hoverbasierte Zustände, adaptive Layouts (einspaltig bei <=360 px, zweispaltige Markt-Karten im mittleren Bereich, bestehendes Desktop-Grid). Performance-Sonderbereich bleibt dunkel. Bestehende Formulare, Buttons, Filter, Galerie und sonstige Marktplatzfunktionen bleiben erhalten. Header und untere Navigation sind angepasst, ohne Routen zu entfernen.
- **Native:** `LimbaDesign.kt` mit denselben semantischen Farbwerten und 48-dp-Bedienziel; neue Ripple-Interaktion, Button-Accessibility-Rollen, ausgewählter Navigationszustand. Formulare wechseln bei schmalem Display oder grosser Schrift auf eine Spalte. Marktplatzkarten erhalten ab 700 dp (Fontscale <=1.25) ein Zweispalten-Layout, technische Fahrzeugdaten ein adaptives Kachelraster. Hero-Texte verwenden bestehende Übersetzungen aller 14 Sprachen; der Titel ist auch im Dark Mode hell lesbar. Native Dialoge und übrige bestehende Screens nutzen weiter ihre bisherigen Layouts und die semantischen Farben. Keine vollständige native visuelle Neugestaltung aller Screens nachgewiesen.
- **Web-Zugänglichkeit:** Sprunglink zum Hauptinhalt, `inert` auf dem Hintergrund während offener Modaldialoge, Fokuswiederherstellung, bestehendes Tab-Trapping/Escape-Verhalten erhalten, sichtbarer Fokus und reduzierte Animation bei `prefers-reduced-motion`. Dark/Light/System bleiben bestehen, Browser-Theme-Color reagiert auf die Einstellung und Systemwechsel. Kontrast der reinen Farbpalette im JVM-Test >= 4.5:1. Keine vollständige WCAG-Zertifizierung; Screenreader, Tastaturpfade aller Dialoge und Fontscale-Gerätetests bleiben offen. Neue Texte im Datenschutz und Offline-Fallback derzeit DE/EN; keine vollständige Übersetzungsprüfung aller neuen Texte.

## 3. Installierbare PWA (vorbereitet, nicht ausgerollt)

- Relatives Manifest (`start_url`, `scope`, `id`) für Hosting und Pages-Unterpfade, originale 512px-Appgrafik plus daraus abgeleitete 192px-Datei, Standalone-Anzeige.
- `limba-pwa.js` registriert den Service Worker nur im sicheren Top-Level-Kontext, nicht in der Offline-Vorschau. `service-worker.js` verwendet Network-first-Navigation und cached **ausschliesslich** `offline.html` und `offline.css` unter einem scope-spezifischen Cache. Keine CacheStorage-Kopie von Konten, Firebase-Antworten, Fotos, Inseraten, Chats, Konfiguration, App-Shell oder persönlichen Daten. Navigations-HTTP-Fehler bleiben unverändert; nur Netzwerkfehler führen zur neutralen 503-Offline-Seite. Keine Offline-Suche oder Offline-Publikation. Alte eigene Offline-Cacheversionen werden beim Aktivieren gelöscht, fremde Caches nicht. Kein erzwungenes Übernehmen eines aktiven Tabs.
- Staging-Builder kopiert Manifest, Worker und statische Offline-Dateien. CSP erlaubt explizit `manifest-src 'self'` und `worker-src 'self'`, bestehende übrige Restriktionen bleiben erhalten; Worker erhält no-cache. Die Browserintegration wird über `tests/web_pwa.py` geprüft, jedoch blockiert die lokale Browser-Richtlinie den tatsächlichen HTTP-Aufruf. Installierbarkeit, Update-Verhalten, Offline-Wiederherstellung und Safari/Android-Gerätetest müssen vor Veröffentlichung verifiziert werden.

## 4. Prüfungen

- `scripts/check_phase1.py`: erfolgreich; Version 1.9.5/20, Release-Guards, JSON/XML, Lockfile-Manifest. 6 Workflow-YAML-Dateien parsebar. `scripts/stage_web.py` erfolgreich. JS-/Python-Syntax in der Offline-Prüfkette erfolgreich; nach den letzten Änderungen Worker, App und Datenschutzmodul separat geprüft.
- `node --test tests/phase2_privacy.test.cjs tests/phase3_marketplace.test.cjs tests/phase4_pwa.test.cjs`: **14/14 bestanden** (7 Datenschutz/Moderation, 5 Marktplatz, 2 PWA mit Cache-/Fetch-Doubles und Manifest-Iconprüfung). Keine Firebase- oder Service-Worker-Laufzeitabnahme durch diese Doubles.
- Katalogkonsistenz, Limba-Experiences, 14 Sprachfilter, 18 gemeinsame Filterfelder, Client-Speicher und Suche/selektive Cursor bestanden; Kotlin-Client-Smoke bestanden. Neuer Kotlin-JVM-Test für Palette, Tablet-Breakpoints und Exportgrenzen bestanden. Keine Android-Gesamtkompilierung.
- `tests/web_design_smoke.py`: 320×720, 390×844, 820×1180, 1440×900; Theme-Wechsel, reduzierte Animation, Detailmodal, Fokus, Escape, 14 Sprachen und Layoutbreite bestanden; Browser-Preview ohne externe Medien/Backend. Kein Screenshot-/Screenreader-Audit aller Ansichten.
- Swipe, fehlerhafte Speicherdaten, Datenschutz-Download (simulierte Callables) und Fotosortierung (simulierte Callables): jeweils Desktop 1440×900 und Mobil 390×844 bestanden.
- `qa_regression.py`, `tests/web_mvp.py`, `tests/web_security.py` und `tests/web_pwa.py`: durch `net::ERR_BLOCKED_BY_ADMINISTRATOR` auf loopback blockiert. Die Browser- und PWA-Gesamtabnahme ist nicht grün.
- `npm test --prefix functions`: fünf Testdateien starten nicht wegen fehlender Firebase-/Sharp-Abhängigkeiten; `node tests/firebase_rules.test.mjs`: `ERR_MODULE_NOT_FOUND` für `@firebase/rules-unit-testing`. Keine fachlich vollständige Backend-/Rules-Abnahme. Keine echten Produktionskonten verwendet.
- Die ursprüngliche Offline-Prüfkette wurde bis zu den erfolgreich ausgeführten Kotlin-Tests protokolliert; der Tool-Aufruf wurde vor gesichertem Gesamt-Exitcode beendet. Die Einzelprüfungen wurden ausgewertet und die neuen/relevanten Tests separat wiederholt. Kein pauschal behaupteter grüner Gesamtlauf.

## 5. Freigabekriterien

1. Node-Engine-Konflikt reproduzierbar mit kompatibler Lockdatei lösen, Gradle-Wrapper/SDK bereitstellen, Android Compile/Lint/Unit-Tests ohne APK und Emulatorprüfungen durchführen. Alle HTTP-Browser- und PWA-Tests in erlaubter Staging-Umgebung ausführen.
2. Native Datenschutzexporte inklusive Mehrseitigkeit, Kontowechsel, Dateiauswahl, Abbruch, Schreibfehler und Wiederanmeldung auf echten Geräten prüfen; produktive Löschkaskade, Aufbewahrung/Backups, Admin-Oberfläche, Bildtoken-Migration, App Check und vollständige Datenschutzübersetzungen bleiben separate Freigabepunkte.
3. Suche und Indizes in Staging prüfen, sichere Foto-Ersetzung, Preisänderungsalarme, Entwürfe/Vorschau und Fahrzeugkatalog ergänzen. Kosten und Quoten messen; keine automatische Produktionsaktivierung.
4. Alle Ansichten auf Android und Web, Händler, Chat, Drive, Garage, Entwürfe und Einstellungen visuell prüfen; Fontscale, Screenreader, Touchziele, Tastatur und 14 vollständige Übersetzungen abnehmen. PWA auf echten Geräten installieren und Offline-/Online-Wechsel prüfen. Phase 4 ist ein implementierter Entwicklungsstand, keine Vollabnahme.

## 6. Ausführung

```bash
bash scripts/test_phase1.sh
node --test tests/phase4_pwa.test.cjs
bash scripts/test_kotlin_client.sh
python3 build_preview.py
python3 tests/web_design_smoke.py
# Mit erlaubter Loopback-/Browserumgebung:
python3 scripts/stage_web.py
python3 tests/web_pwa.py
LIMBA_RUN_BROWSER_QA=1 bash scripts/test_phase1.sh
```

Keine APK, kein produktiver Deploy. Original-App-ID `ch.luma.auto` unverändert. Die bestehenden manuellen Release-Workflows wurden nicht ausgelöst.

**Archivabgleich:** 194 ursprüngliche Dateien, 17 geändert, 14 neu, 0 entfernt. 42 ursprüngliche Design-PNGs (Assets und Android-Drawable-nodpi) byte-identisch. Ausschliesslich bekannte Original- und neue Quelldateien, keine Build-/npm-Caches oder APKs.
