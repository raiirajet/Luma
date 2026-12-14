# Limba Auto – Phase 1: Technische Stabilisierung

**Stand:** 2026-12-14, unveröffentlichte Entwicklung 1.9.2 (Android Build 17)  
**Basis:** Benutzer-ZIP `Luma-44507087f1ad025523a3faf5afbaf4dc4dd5bf29.zip` (1.9.1/16).  
**Status:** Offline-Teil erfolgreich, technische Vollabnahme offen. Keine APK, kein Deploy, kein Zugriff auf Produktionsdaten.

## 1. Arbeitsstand nach Entwicklungsplan

| Arbeitspunkt | Stand und Ergebnis |
|---|---|
| Quellcodeprüfung / Fehlerkorrekturen | Gezielte Prüfung von Client-Persistenz, Suche, Firestore-Deserialisierung, Konto- und Listener-Lebenszyklus, QA und Release-Workflows; keine lückenlose zeilenweise Abnahme aller Module. |
| Web-/Android-Datenmodelle | 18 Suchfelder, Grenzlängen und Radiusgrenzen abgestimmt, statischer Vertragsvergleich mit Backend. Fahrzeugkategorie in Android-Read-Pfaden analog zur Website. Vollständige Datenmodell-/Backend-Parität weiterhin zu testen. |
| Gradle-Wrapper / Abhängigkeiten | Gradle 8.9 in CI gepinnt, JUnit gepinnt, Playwright gepinnt; offizielles Wrapper-Generierungsskript hinzugefügt. Wrapper-JAR und Skripte nicht generiert, weil Gradle und Netzwerkzugriff fehlen. Node-Engine-Konflikt im bestehenden Lockfile bleibt offen. |
| MainActivity modularisieren | Katalognormalisierung und Suchvertrag nach `LimbaClientState.kt`, Firebase-Datenklassen nach `LimbaModels.kt`; zentrale Activity bleibt bestehen. Weitere Aufteilung nach bestandener Android-Kompilierung und Gerätetests. |
| app.js modularisieren | Web-Persistenz und Suchzustand nach `limba-client-state.js`, bestehende Module erhalten. Weitere UI-Aufteilung nach vollständiger Browserregression. |
| Firebase-Fehlerbehandlung | Android: Fehler bei eigenen Inseraten/Favoriten führen nicht mehr zu stillen leeren Listen. Konto- und Listener-Guards, defensive Feldtypen. Web: veraltete private Listen werden sofort beim Kontoereignis aus dem UI entfernt. Nicht alle Firebase-Operationen vollständig vereinheitlicht. |
| Navigation / Lebenszyklus | Android: gültige gespeicherte Screens und Verlauf, Suchfiltervalidierung, Listener-Abmeldung und Zerstörungs-Guards. Private Daten bei Kontowechsel zurücksetzen. Gerätetest (inkl. Rotation, Prozessneustart, Kamera-Rückkehr) fehlt. |
| Automatisierte Tests | Client-Persistenz, Filtervertrag, Kotlin-JVM-Smoke, JUnit, Browser-Starttest und Release-Guard ergänzt. |
| GitHub-CI | Feature-Branch-QA, separater Android-Compile-/Test-/Lint-Workflow, manuelle APK-/Pages-Auslösung. YAML lokal geparst, keine tatsächliche GitHub-Workflow-Ausführung. |
| README / CHANGELOG | Aktualisiert, dieser Prüfbericht ergänzt. |
| Versionsnummern | Android-Entwicklungsstand 1.9.2/17 in Buildkonfiguration, README und CHANGELOG abgestimmt. Backend-Paketversion 1.7.0 und Flags `v1_9` sind separate Schnittstellen und bleiben unverändert. |

## 2. Reproduzierbare Ergebnisse

Ausgeführt mit Node 22.16.0, Python 3.13, Playwright 1.57.0, lokalem Chromium, Kotlin-CLI und Java 21. Android-CI ist für Java 17 vorgesehen.

| Prüfung | Ergebnis |
|---|---|
| `bash scripts/test_phase1.sh` | PASS (Exit 0; standardmässig ohne Browser-/Firebase-/Android-SDK-Tests) |
| `scripts/check_phase1.py` | PASS Versionsabgleich, Release-Guards, JSON-/XML-Parser, npm-Manifest/Lockfile-Konsistenz |
| `scripts/stage_web.py` und Preview-Generator | PASS, inklusive neuem Modul im öffentlichen Asset-Graph |
| JavaScript/ESM/CJS und Python-Syntax | PASS, alle entsprechenden Quelldateien in lokaler Prüfkette |
| `tests/model_catalog.test.mjs` | PASS |
| `tests/lux_experiences.test.mjs` | PASS |
| `tests/search_filters.test.mjs` | PASS, 14 Sprachen |
| `tests/client_state.test.mjs` | PASS, beschädigter Speicher und 18-Felder-Vertrag |
| `scripts/test_kotlin_client.sh` | PASS, echte Kompilierung und Ausführung des reinen Kotlin-Moduls auf der JVM |
| `test_swipe_pointer.py` | PASS 1440×900 und 390×844, vier Richtungen, Detail-Rücknavigation und Home |
| `tests/web_storage_smoke.py` | PASS 1440×900 und 390×844, beschädigte gespeicherte Werte, keine JS-Pageerrors |
| `qa_regression.py` | BLOCKIERT – Chromium meldet `ERR_BLOCKED_BY_ADMINISTRATOR` beim lokalen HTTP-Aufruf |
| `tests/web_mvp.py` | BLOCKIERT – dieselbe Loopback-HTTP-Beschränkung |
| `tests/web_security.py` | BLOCKIERT – dieselbe Loopback-HTTP-Beschränkung; CSP-Konfiguration statisch parsebar, Laufzeittest offen |
| Sechs GitHub-Workflow-YAML-Dateien | PASS syntaktische YAML-Analyse, keine Ausführung in GitHub Actions |
| `npm ci --prefix functions --offline --ignore-scripts --no-audit --no-fund` | BLOCKIERT – ENOTCACHED (u. a. yallist), keine Netzwerkverbindung zum npm-Registry |
| `npm test --prefix functions` | BLOCKIERT – fehlende Firebase-Admin-/Functions-Pakete, nicht als erfolgreiche Backend-Prüfung gewertet |
| Firebase Rules / Emulatoren | NICHT AUSGEFÜHRT – fehlende Abhängigkeiten/Emulatoren |
| Android-Gradle-Kompilierung, JUnit, Lint | NICHT AUSGEFÜHRT – Gradle 8.9 und SDK 35 fehlen; JVM-Smoke ersetzt diese Prüfungen nicht |
| Produktive Firebase-Verbindung | NICHT GEPRÜFT, absichtlich |

Die Browser-Smoke-Tests verwenden `set_content` mit einer lokalen Vorschau, nicht die echte Produktionswebsite, kein HTTP-Hosting und keine Firebase-Verbindung. Sie ersetzen weder die vollständigen Browser-Regressionstests noch den CSP-Laufzeittest.

## 3. Offene Abnahmeblocker

1. **Backend Node-Runtime:** Das bestehende `functions/package-lock.json` löst `@firebase/database@1.1.6` und `@firebase/database-compat@2.1.8` auf. Beide deklarieren `node >=24.12.0`, das Backend und CI hingegen Node 22. Ein Offline-Installationsversuch zeigt `EBADENGINE`. Die Warnung allein beweist keinen tatsächlichen Laufzeitabsturz. In einer Online-Entwicklungsumgebung kompatible Firebase-Admin-Abhängigkeiten bestimmen, Lockfile mit npm reproduzierbar erzeugen und vollständige Backend-/Emulatortests durchführen. Keine ungeprüfte manuelle Änderung von Integritätshashes und kein eigenmächtiger Runtime-Wechsel.
2. **Gradle-Wrapper:** `bash scripts/generate_gradle_wrapper.sh` mit Gradle 8.9 und dem verifizierten offiziellen SHA-256 (`LIMBA_GRADLE_89_SHA256`) ausführen. `gradlew`, `gradlew.bat`, `gradle/wrapper/gradle-wrapper.jar` und `gradle-wrapper.properties` danach prüfen und einchecken. Anschliessend Android-QA ausführen.
3. **Browser/HTTP:** Alle ursprünglichen Browserregressionen in einer Umgebung mit lokalem HTTP-Zugriff ausführen, insbesondere Inserat-Lebenszyklus und CSP. Kein Ersatz durch vorgetäuschte Erfolgsmeldung.
4. **Android-/Firebase-Gesamtabnahme:** Kompilierung, Unit-Tests, Lint, Emulatoren, Kontowechsel, privater Datenzugriff, Lifecycle und realer Staging-Gerätetest. Danach verbleibende Activity-/UI-Modularisierung und Fehlerbehandlung abarbeiten.

## 4. Ausführen (keine APK)

```bash
bash scripts/test_phase1.sh
python3 -m pip install -r requirements-qa.txt
python3 -m playwright install chromium
LIMBA_RUN_BROWSER_QA=1 bash scripts/test_phase1.sh
# Optional: LIMBA_CHROMIUM_EXECUTABLE=/pfad/zu/chromium
```

Android mit Java 17, SDK 35 und Gradle 8.9:

```bash
cd android
gradle --no-daemon --stacktrace :app:compileDebugKotlin :app:testDebugUnitTest :app:lintDebug
```

Für Firebase nach Auflösung der Node-Kompatibilität ausschliesslich die bestehende Demo-Emulator-Konfiguration verwenden:

```bash
npm ci --prefix functions
npm install --no-save firebase@12.6.0 @firebase/rules-unit-testing@5.0.0
npx -y firebase-tools@15.37.0 emulators:exec --project demo-limba --only firestore,storage 'node tests/firebase_rules.test.mjs && npm test --prefix functions'
```

## 5. Freigaberegel

Die erste Entwicklungsphase ist im technisch lokal umsetzbaren Umfang bearbeitet, aber **nicht vollständig abgenommen**. Die offenen P1-/Phase-1-Abnahmeblocker sollten vor tiefgreifender Phase-2-Implementierung geklärt werden. Firebase-Regeln, Backend-Daten, App-IDs, Design-Assets und Produktionskonfigurationen wurden nicht geändert. Die automatischen APK- und Pages-Trigger wurden bewusst durch manuelle Freigabe ersetzt; bestehende manuelle Release-Funktionalität bleibt erhalten. Keine APK und kein produktiver Deploy in diesem Paket.

## 6. Archivabgleich

- 166 ursprüngliche Dateien; 149 byte-identisch, 17 geändert; keine entfernt.
- 50 visuelle Original-Assets byte-identisch.
- 16 neue Dateien; insgesamt 182 Quelldateien und Assets im Ausgabearchiv.
- Generierte Buildverzeichnisse, npm-Installationsreste und Python-Caches sind ausgeschlossen.
