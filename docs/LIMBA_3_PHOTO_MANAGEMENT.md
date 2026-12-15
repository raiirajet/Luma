# Limba 3.0 – Experience – Arbeitsblock 1.9: Fotoverwaltung 2.0

Stand: 2026-12-15. Ausgangscommit: a141ae27ec1e63b9884a9842fefc0aac11859b0c. Version 2.0.3 / Build 28 unverändert. Umsetzung nach Masterprompt Abschnitt 1.9; vorheriger Arbeitsblock 1.8 samt offenen Abnahmepunkten berücksichtigt.

## Implementiert (Abnahme noch nicht vollständig)
- Web/PWA und Android: einzelne sitzungsgebundene Fotos hinzufügen, ersetzen, entfernen, per Pfeiltasten/Schaltflächen sortieren; erstes Foto als Titelbild kennzeichnen. Fotoart und Beschreibung bleiben bei Verschiebung und lokaler Bearbeitung beim zugehörigen Foto; echtes Ersetzen entfernt die Beschreibung des alten Fotos.
- Web: Vorschaubilder, additive Dateiauswahl, Drag-and-drop zur Dateiauswahl, Dateityp-/Grössen-/Anzahlprüfungen, responsive Bedienflächen; bestehende Preview-Beschränkung auf ein Foto bleibt. Native Galerie-/Kamerafunktionen und sechs Fotos für Live-Inserate erhalten.
- Lokales Drehen um 90 Grad und mittiger 4:3-Zuschnitt mit Bestätigung; Originaldatei nicht überschreiben. Android-Zwischenkopien im vorhandenen privaten Kamera-Cache, zur Bereinigung vorgemerkt; keine neue persistente Fotoentwurfsbibliothek. Web-Dateien bleiben sitzungsgebunden. Bildauflösungshinweis unter 640 x 480 und Fehlerhinweis für nicht lesbare Bilder; keine KI-Schadensdiagnose.
- Web-Neu- und Ersatzuploads: JPEG-Neukodierung, maximal 1600 Pixel lange Kante, Qualitätsfaktor 0.82 und Ausgabe unter 5 MiB. Android: vorhandene JPEG-Neukodierung um EXIF-Ausrichtung einschliesslich Spiegelungen und begrenzten Zuschnitt erweitert. Keine Übernahme von EXIF/GPS-Attributen in neu kodierte Dateien. Lokale native Fotoansichten ohne Glide-Disk-/Memory-Cache; keine Änderung der regelkontrollierten Abrufarchitektur.
- Bestätigter Uploadfortschritt pro Foto bei Neuveröffentlichung (keine simulierten Byte-Prozente). Wiederholungsversuch nach Fehler mit unveränderter Auswahl in der laufenden Sitzung; kein Upload-Resume einzelner Bytes/Slots über Neustart. Vorhandene serverseitige konfliktgeschützte Fotooperationen für veröffentlichte Inserate und transaktionaler Entwurfsabschluss erhalten. Keine produktive Aktivierung vorhandener Pipeline-Flags.
- Acht neue Übersetzungsschlüssel in 14 vorhandenen Sprachen; kein Logo-/Asset-/Firebase-Regel-/Backend-/Versionswechsel. Keine APK, kein Merge, kein Deploy, keine neuen kostenpflichtigen Dienste.

## Geänderte Dateien
app.js, styles.css, release-i18n.js, android/app/src/main/assets/release-i18n.json, android/app/src/main/java/ch/luma/auto/{MainActivity.kt,LimbaFirebase.kt,LimbaClientState.kt}, android/app/src/test/java/ch/luma/auto/LimbaWizardTest.kt, tests/{phase6_i18n.test.mjs,web_mvp.py,web_release199_smoke.py,web_release201_smoke.py}, README.md, CHANGELOG.md, android/README.md, docs/RELEASE_CHECKLIST.md; dieser Bericht neu. Keine bewussten Dateilöschungen.

## Prüfstatus beim Einchecken
- 1.8: vorhandene erfolgreich dokumentierte Web-QA 49544428341 und Android-QA 49544443151; echte Geräte-/Firebase-/Parallelitätsabnahme bleibt offen.
- Erste Web-QA [49546365528](https://github.com/raiirajet/Luma/actions/runs/49546365528) fehlgeschlagen: ältere isolierte Medien-Smokes extrahierten die neue Bildkodierungsfunktion nicht mit und verwendeten kein decodierbares JPEG. JavaScript-Syntax, Katalogtests, Inserat-Lebenszyklus und CSP-Smoke bestanden in diesem Lauf. Tests mit browserkodiertem gültigem JPEG und zusätzlichem Negativtest für falsche Daten korrigiert; Konflikt-/Wiederholungsprüfungen beibehalten.
- Android-QA [49546520083](https://github.com/raiirajet/Luma/actions/runs/49546520083) und [49546895940](https://github.com/raiirajet/Luma/actions/runs/49546895940) erfolgreich für frühere Implementierungsstände. Neue native JUnit-Prüfung für Zuschnittgeometrie, Randfälle und Dimensionsgrenze ergänzt.
- Neueste Android-QA [49547440780](https://github.com/raiirajet/Luma/actions/runs/49547440780) erfolgreich; korrigierte Web-QA [49547101264](https://github.com/raiirajet/Luma/actions/runs/49547101264) und [49547204053](https://github.com/raiirajet/Luma/actions/runs/49547204053) erfolgreich. Abschliessende Web-QA [49547460838](https://github.com/raiirajet/Luma/actions/runs/49547460838) beim Bericht noch laufend. Zusätzliche Browserregressionen für Entfernen, tatsächliches Drehen, Zuschneiden und Beschreibungserhalt, Übersetzungsparität. Keine vollständige Abnahme behaupten, bis diese Läufe erfolgreich nachgewiesen sind.
- Keine realen Geräte-, TalkBack-, Live-Firebase-, Emulator-, Last-, Performance- oder visuellen Screenshots geprüft. Keine Produktionsdaten verändert.

## Offene Abnahmeblocker / Entscheidungen
- Persistenter Fotoentwurf nach Neustart weiterhin nicht implementiert: private Originale nicht unkontrolliert in localStorage, IndexedDB oder dauerhaften Android-Caches ablegen. Textentwurf und Schritt-Wiederaufnahme wie 1.8; Fotoauswahl erneut erforderlich. Ein aktueller Entwurf je Konto, keine Mehrfachentwurfsbibliothek.
- Freie Ausschnittwahl statt mittigem 4:3-Zuschnitt, direktes Drehen/Zuschneiden bereits veröffentlichter Remote-Fotos und echtes Wiederaufnehmen partieller Uploads bleiben offen. Keine unsichere Umgehung durch öffentliche URLs.
- Live-Parallelitätsprüfung, tatsächliche Upload-/Retry-/Orphan-Bereinigung, EXIF/GPS-Verifikation mit realen Dateien auf Geräten, Kontowechsel/Neustart und Aktivierungsprüfung der sicheren Pipeline aus 1.8/1.9 erforderlich. Sprachliche Stichproben und mobile/visuelle Abnahme offen.
- Grenzwerte 640 x 480 als Hinweis (keine Blockierung), 1600px JPEG-Kante, 4:3-Mittelzuschnitt und dateibasierter Fortschritt als technische Entscheidungen. Keine zusätzliche feste Betriebskostenposition; reale Firebase-Nutzung nicht gemessen.

## Nächster Arbeitsblock
Erst aktuelle CI prüfen, technisch lösbare Fehler beheben und offene Abnahmen dokumentieren. Nach Freigabe 1.10 Animationen/Barrierefreiheit gemäss Masterprompt. Keine APK bis Phase 7 und ausdrücklicher Freigabe.
