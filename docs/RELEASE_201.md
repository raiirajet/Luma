# Limba Auto 2.0.1 / Build 26 – Administration und Medien

**Entwicklungsstand, nicht freigegeben.** Basis: vollständiges Archiv 2.0.0/25. Keine APK, kein Deployment, keine produktiven Datenzugriffe, keine produktive Migration oder Löschung.

## Funktionsänderungen

- Web-Inseratmedien: Ersetzen, Hinzufügen und Entfernen im vorhandenen Editor. Hinzufügen nur bis sechs Fotos, Entfernen nur bei mindestens zwei; Bestätigung vor Entfernen, Datei/MIME/Grösse prüfen, Konto- und Dialogwechsel prüfen. Backend behält die bereits in 2.0.0 eingeführte transaktionale Konfliktprüfung, Bildnotiz-Neuzuordnung, Titelbild und verzögerte Bereinigung bei.
- Tokenfreier Erstupload: `reserveListingUpload` fixiert den Modus aus `marketplaceRelease/v1_9.rulePhotoWritesEnabled` im serverseitigen Grant. Alte Grants und ausgeschalteter Schalter bleiben im Legacy-Modus. Tokenfreier Modus schreibt `limbaRulePhoto=true`, `private,no-store` und kanonische URL; 412-Wiederholungen prüfen Metadaten, bevor eine vorhandene Datei akzeptiert wird. Keine Änderung an produktiven Schaltern. Beide SDK-Clients, App Check, Gast-/Eigentümerzugriff, CORS und Storage-Regeln müssen vor Aktivierung echt getestet werden.
- Demo-Migration: `functions/ops/migrate-demo-photo-urls.cjs` prüft vollständige Referenzlisten, Bucket, Eigentümer, Objektgeneration und Metageneration. Die Inseratverweise werden transaktional vor dem Tokenwiderruf geändert; erneutes Ausführen setzt bei bereits kanonischen Referenzen fort. Je Lauf höchstens 10 Seiten à 50 Dokumente im CLI, Fortsetzung über `--after=LISTING_ID`. Nur `demo-*` mit drei Loopback-Emulatoren und passendem Bucket. Die bestehende Inventur erkennt nun auch nicht referenzierte Dateien. Der bestehende Demo-Widerruf markiert widerrufene Dateien zusätzlich regelkontrolliert und setzt no-store. Für vollständige Migration zuerst referenzierte Bilder umstellen, danach Restinventur und verwaiste Tokens behandeln. Demo-Werkzeuge nicht bei laufenden Clients/Workern ausführen. Suchindex, CDN-/Browser-/Share-Cache und Rückrollstrategie bleiben echte Abnahmepunkte. Share-Preview akzeptiert nun auch gültige Ersatzbildpfade; noch nicht mit installiertem Backend-SDK getestet.
- Admin-Web: 20 Auth-Konten pro Seite, exakte UID-Suche, Sperrübersicht, Händlerantragsliste und Auditprotokoll. Benutzerübersicht liefert UID, E-Mail-Bestätigungsstatus, deaktivierte Anmeldung, Schreib-/Löschsperre und Händlerstatus, aber keine E-Mail-Adressen oder Chattexte. Die Rollen werden serverseitig anhand lebender Auth-Claims und Token-Claims geprüft; kürzliche Anmeldung erforderlich. Auditabfragen sind auf die Aktionsarten der jeweils berechtigten Rolle(n) begrenzt. Bestehende Meldungs-/Löschantrags- und Vier-Augen-Moderation erhalten.
- Händlerentscheidungen: neuer Callable `reviewDealer`, zwingende Begründung, Live-Rolle, keine Eigenfreigabe, Antrag muss noch pending sein, keine Freigabe für gesperrte, deaktivierte oder nicht verifizierte Konten. Entscheidung und Audit in derselben Firestore-Transaktion. Web und Android auf Callable umgestellt. Der neue Rules-Fence `auditedDealerReviewsEnabled` blockiert alte direkte Entscheidungen erst bei ausdrücklicher späterer Aktivierung. Neue Clients benötigen den neuen Backendstand; in Staging zuerst Backend bereitstellen, dann Clients testen, zuletzt den alten Schreibweg sperren. Kein stiller Rückfall auf nicht auditierte Entscheidungen. Händlerwiderruf, Pakete und vollständige native Adminoberfläche sind weiterhin offen.
- Demo-Kontolöschung: nach bereits abgeschlossenen Löschschritten direkte UID-Queries, beteiligte Threads, Root-Dokumente und Storage-Präfix erneut prüfen. Bei spät aufgetauchten Daten werden betroffene Checkpoints zurückgesetzt; Auth-Löschung und Completed-Status werden bis zum nächsten erfolgreichen Lauf verhindert. Kein produktives Löschverfahren; isolierter Single-Worker erforderlich. Vollständige verschachtelte Restdatenprüfung, asynchrone Schreiber, Drittbetroffenheit, Suchindex, Retention, Backups und unabhängige Betriebsprüfung bleiben offen.
- 11 explizite neue Admin-Texte pro 14 Sprachen (154 Einträge), Web/Android identisch. Keine Zusage vollständiger Übersetzung aller Bestands-/Fehler-/Rechtstexte.
- CI: die manuelle Backend-Funktionsliste enthält nun auch `setDealerMedia`, `replaceListingPhoto`, `cleanupReplacedListingPhotos`, `lookupAdminAccount`, `reviewDealer`. Statischer Test erkennt künftig eine Abweichung der unbedingten Exporte von dieser Liste. Keine Änderung an manueller Produktionsfreigabe. Web-QA umfasst die bestehenden Medien-Backendtests, Token-URL-Test und den neuen Browser-Smoke-Test. Emulator-Regeltest für optionalen Legacy-Händler-Fence ergänzt.

## Lokale Demo-Werkzeuge – nur in isolierter Testumgebung

Voraussetzung: echte lokale Auth-, Firestore- und Storage-Emulatoren mit einem `demo-*` Projekt und passendem Bucket, keine produktiven Zugangsdaten, sämtliche Clients und Worker gestoppt, Testdaten gesichert. Zunächst nur lesen und Ergebnisse prüfen:

```bash
node functions/ops/photo-token-inventory.cjs
node functions/ops/migrate-demo-photo-urls.cjs
```

Nur für ausdrücklich freigegebene Demo-Testdaten: `node functions/ops/migrate-demo-photo-urls.cjs --execute-demo`. Bei Unterbrechung dieselbe Seite erneut prüfen; nach erfolgreicher Seite mit `--after=<nextCursor>` fortsetzen, bis `complete:true`. Dann Inventur erneut ausführen und erst nach Überprüfung das Demo-Widerrufswerkzeug für übrige nichtöffentliche/verwaiste Tokens verwenden. Keine produktive Ausführung; reale Emulator-API-Semantik und Clientanzeige noch nicht abgenommen.

## Testergebnisse

- Kombinierter Offline-Lauf `bash scripts/test_phase1.sh`: Exit-Code 0 (Browser separat).
- 40/40 Node-Doubles/PWA-Tests, darunter vier neue Tests (Admin-Rollen/Pagination/Audit, Erstupload-Modus, Migration/Wiederaufnahme, verspätete Löschreste). Bestehende Tests für Tokeninventur/Widerruf erweitert. Kein installiertes Firebase-SDK, keine echte Emulation dieser Operationen.
- Kotlin-JVM-Smokes betreffen isolierte Hilfsfunktionen (Clientzustand, Design, Export, Borderless, Medienpolitik); keine Kompilierung der gesamten Android-App oder nativen Dealer-UI.
- 11 × 14 neue Übersetzungseinträge (154), zusammen mit den bereits geprüften 448 Einträgen = 602 Einträge der erweiterten Prüfsätze; nicht die Gesamtzahl aller UI-Texte.
- 8/8 lokale Chromium-Browser-Smoke-Skripte bestanden: Swipe, Speicherzustand, Datenschutz, Fotosortierung, Fotoersetzung, neue Foto-/Admin-Oberfläche, Design (vier Grössen, 14 Sprachen), Chat/Borderless/Preisalarme. Tests verwenden lokale Offline-/Mock-Inhalte. HTTP-basierte Tests (`web_pwa.py`, `qa_regression.py`, `web_mvp.py`, `web_security.py`) durch `ERR_BLOCKED_BY_ADMINISTRATOR` blockiert. Kein Umgehen der Browser-Richtlinie.
- Web-Staging, Katalog, Suchfilter, Syntax, JSON/XML, CI-Freigabeguards und YAML-Prüfung lokal.

## Buildblocker / weitere Abnahme

Node v22.16.0 und Java vorhanden. Die npm-Registry (`EAI_AGAIN`) und offizieller Gradle-Wrapper-Download (DNS/Downloadfehler) weiterhin nicht erreichbar. `release_preflight.py`: sieben Blocker (zwei Node-Engine-Konflikte, fehlende Admin-/Rules-Test-Abhängigkeiten, offizieller Gradle-Wrapper, Gradle, Android API 35). Lockdatei und Runtime unverändert; kein ungeprüfter Wrapper oder manipulierte Lockdatei. Der vorhandene Release-Recovery-Workflow muss in einer netzfähigen Umgebung ausgeführt werden. Echte Backend-/Emulator-, Android-/Geräte-, PWA-/HTTP-/CSP-, Push- und Lastabnahme bleiben offen.

Verbindliche offene Punkte: [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md). Kein Release, keine APK, kein produktiver Deploy. Alle früheren Dokumente bleiben historisch erhalten.
