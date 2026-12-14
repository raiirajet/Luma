# Limba Auto – Phase 3: Fahrzeugmarktplatz und Suche

**Stand:** 2026-12-14 · Entwicklung 1.9.4 / Android Build 19, unveröffentlicht. Basis: `Limba_Auto_1.9.3_Phase2_Quellcode.zip`. Keine APK, kein Deployment, keine produktiven Daten-/Flag-Änderungen. Die Phase ist teilweise implementiert und noch nicht vollständig abgenommen.

## 1. Phase 1 und 2: erneute Prüfung

- `npm ci --prefix functions --offline --ignore-scripts --no-audit --no-fund --engine-strict` scheitert reproduzierbar an `@firebase/database@1.1.6` (Node >=24.12.0 statt Node 22.16.0); im Lockfile verlangt auch `@firebase/database-compat@2.1.8` diese Mindestversion. Der direkte Registry-Aufruf scheitert mit EAI_AGAIN. Keine ungeprüfte Änderung an Runtime, Paketmanifest oder Lockfile. Firebase-Regel-/Backend-CI benutzt jetzt ebenfalls `--engine-strict`; der Guard macht den bestehenden Fehler sichtbar, beseitigt ihn nicht.
- Kein Gradle, kein Android SDK oder offizieller Wrapper in der Umgebung. Vorhandener Generator und Gradle-8.9-CI bleiben erhalten; kein APK-Build. JVM-Smoke ist keine Android-Kompilierung.
- Datenschutz: zusätzliche transaktionale Prüfung der Schreibsperre des Moderators/Datenschutzadmins bei fünf administrativen Schreibaktionen (`reviewDeletion`, `approveDeletion`, `reviewReport`, `releaseListingHold`, `restrictAccount`). Neue Fotosortierung prüft Eigentümer, Kontosperre und Moderations-Hold in derselben Firestore-Transaktion. Keine Behauptung eines vollständigen transaktionalen Fencings aller bestehenden Callables.
- Bestehende Datenschutz-/Moderationsfunktionen, Export, Löschanträge, Vier-Augen-Freigaben und Demo-only-Löschkaskade erhalten. Endgültige produktive Löschung, native JSON-Exportfunktion, Bildtoken-Migration, Retention/Backups, vollständige Administrationskonsole, App-Check-Erzwingung und übrige Datenschutzübersetzungen bleiben offen. Keine automatische Aktivierung oder produktive Ausführung. Siehe `PHASE2_QA.md` für bestehende Abnahmegrenzen.

## 2. Neue Sucharchitektur

`functions/firestore-listing-search.js` bietet einen optionalen, unabhängigen Callable `searchListingsFirestore`. Ohne Elasticsearch, ohne neue kostenpflichtige Suchdienste und ohne separate Suchdatenbank. **Firestore selbst verursacht weiterhin nutzungsabhängige Kosten.**

- `marketplaceRelease/v1_9.firestoreSearchEnabled` muss explizit gesetzt sein; der neue Callable prüft dies serverseitig bei jeder Anfrage. Bestehendes `searchEnabled` hat in beiden Clients Vorrang für Elasticsearch. Web reagiert auf Release-Snapshot; Android wählt den Endpunkt beim Start. Wenn beide Flags deaktiviert sind, bleibt die bisherige Legacy-Suche (300 aktive Dokumente) erhalten; Web und Android zeigen bei erkanntem Limit eine Warnung. Keine Produktionsflags wurden geändert.
- Gemeinsame bestehende 18 Filter, Länder, Orts-/Radiusvalidierung, Aliasnormalisierung, drei Sortierungen und Card-Projektion. Nur aktive Fahrzeugdokumente werden gelesen; Demo-/Preview- und ungültige Karten werden ausgeschlossen. Keine zusätzliche Preis-/Kontaktdatenfreigabe. `createdAt` bzw. `price` plus Dokument-ID sind Sortierschlüssel; Timestamps bleiben bis zur Nanosekunde erhalten.
- Pro Anfrage maximal 24 Treffer und maximal 96 gelesene Kandidatendokumente (zuzüglich Release-Flag-Lesezugriff und möglicher Index-/Abrechnungskosten); bei breiten Filtern üblicherweise 24 Kandidaten. Keine feste Gesamtgrenze über mehrere Seiten. Selektive Filter können leere Zwischenseiten mit Cursor liefern: Web und Android erlauben weiteres Nachladen. Die drei neuen Composite-Indizes stehen in `firestore.indexes.json`; tatsächlicher Indexaufbau und Firestore-SDK-Verhalten müssen im Staging bestätigt werden.
- Cursor sind begrenzt, typvalidiert und an den Hash der Kriterien gebunden. Sie sind **nicht signiert**, enthalten nur öffentliche Positionswerte und sind kein Berechtigungsnachweis. Ein manipulierter Positionswert kann öffentliche Resultate überspringen; dadurch werden keine privaten Daten freigegeben. Kein Point-in-Time-Snapshot wie bei Elasticsearch: parallele Preis-/Statusänderungen können während der Pagination Treffer verschieben; Clients deduplizieren, eine neue Suche ermittelt den aktuellen Stand. Alte Dokumente mit schemawidrigen Sortierwerten sind vor Aktivierung zu auditieren und zu korrigieren.
- Suchkosten und Missbrauchsschutz: bounded scan, max. 3 Instanzen, concurrency 5, 20 s Callable-Timeout; bestehende App-Check-Einstellung bleibt unverändert. Das ist kein vollständiges anonymes Rate-Limit. Staging-Lastmessung, Quoten-/Kostenalarm und App Check vor öffentlicher Aktivierung prüfen. Elasticsearch bleibt für grosse, selektive Bestände die mögliche effizientere Alternative.
- Web: Schutz vor wiederholten/untypisierten Cursorn und verspäteten Suchantworten. Swipe kann bei leeren Zwischenseiten weiterladen. Android: Nachladen/Retry in Performance und Swipe; bei Swipe-Ende wird eine neue Seite geladen, der nächste Swipe wechselt zum nächsten Fahrzeug. Keine endgültige Android-Geräteprüfung.

## 3. Fahrzeugverwaltung und Preise

- `reorderListingPhotos` (Web und Android: Meine Inserate → Fotos sortieren) erlaubt ausschliesslich die Permutation von 2–6 bereits gespeicherten, eindeutigen Foto-URLs. Erstes Bild = Titelbild. Slot-Metadaten wandern mit. Eigentümer/Verifizierung, Kontosperre, Moderations-Hold und erwartete ursprüngliche Bildreihenfolge werden geprüft. Konflikte werden nicht still überschrieben. Bestehende Firestore-Clientregeln für unveränderliche Bilder bleiben unverändert. Keine Bilddatei, kein Storage-Pfad und kein Token wird verändert. Das Umsortieren ersetzt nicht die noch offene sichere Pipeline für **neue/ausgetauschte Fotos**.
- Frische Serverabfragen für Fahrzeugdetail und Favoriten. Web-Favoritenlistener synchronisiert gespeicherte IDs nach Kontowechsel; gespeicherte Fahrzeuge werden auch ausserhalb der Suchseite über ihre ID geladen. Beim erneuten Öffnen der Garage werden Favoriten neu gelesen. Nicht verfügbare/pausierte Autos werden nicht als aktive Angebote dargestellt; Favoriten-IDs bleiben gespeichert. Bei Netzwerkfehlern können Karten bis zum nächsten Abruf fehlen. Web und Android zeigen Preisverläufe mit bis zu 50 Ereignissen und Änderungsbetrag; frischer Serverabruf statt stiller Cache-Fallback. Automatische Preisänderungsalarme/Push sind nicht neu implementiert.
- Bestehende Fahrzeugkataloge, Ortskatalog, Entwürfe, Vorschau, Suchalarme, Chat, Händler, Borderless und übrige Marktplatzfunktionen erhalten. Kein vollständiger Motor-Katalogausbau, keine neue Entwurfs-/Publikationsvorschau, keine neue Pagination für eigene Inserate (bestehendes 100er-Limit bleibt). Neu hinzugefügte UI-Texte derzeit Deutsch/Englisch mit Englisch als Fallback für übrige Sprachen.

## 4. Verifikation

- `bash scripts/test_phase1.sh`: Exit 0, inklusive 7 Datenschutz-/Moderationstests + 5 Marktplatztests (tatsächliche Handler, Firebase-Doubles), 18-Felder-Vertrag, Katalog, Limba Experiences, 14 Sprachfilter, Kotlin/JVM, statische Syntax, Release-Guards, Web-Staging.
- `tests/phase3_marketplace.test.cjs`: 1'205 synthetische aktive Fahrzeuge plus ausgeschlossene Datensätze, drei Sortierungen, Gleichstände, duplikatfreie vollständige Pagination bei unverändertem Datenbestand, seltene Treffer nach >300 Kandidaten, 24 Treffer/96 Kandidaten pro Aufruf, Cursor- und Foto-/Berechtigungsprüfung. Keine echten Firestore-Latenzen, Kosten, Indizes oder SDK-Rules simuliert.
- `tests/marketplace_search_client.test.mjs`: leere Zwischenseiten, deduplizierte Treffer, wiederholter Cursor, verspätete Antworten; bestanden.
- Offline-Browser mit System-Chromium: Swipe, beschädigter Client-Speicher, Datenschutz-UI und Fotosortierung (jeweils 1440×900 und 390×844) bestanden. Datenschutz und Fotosortierung benutzen simulierte Callable-Antworten. Keine vollständige visuelle Abnahme oder echte Serververbindung.
- Vollständige HTTP-Browserregression (`qa_regression.py`), Inserat-Lebenszyklus (`tests/web_mvp.py`), CSP-Security (`tests/web_security.py`) erneut gestartet: alle durch `net::ERR_BLOCKED_BY_ADMINISTRATOR` für localhost blockiert. Die kombinierte Browser-QA ist deshalb nicht vollständig grün.
- `npm test --prefix functions`: Exit 1, fehlende Firebase-/Sharp-Module; Backend-Tests nicht fachlich ausgeführt. `node tests/firebase_rules.test.mjs`: Exit 1, fehlendes `@firebase/rules-unit-testing`; keine Emulator-Abnahme. YAML aller sechs Workflows erfolgreich geparst. Android-Gesamtkompilierung/Lint/Gerätetest nicht ausgeführt.

## 5. Abnahmekriterien vor Phase 4 bzw. Release

1. Node-Engine-Konflikt mit reproduzierbar neu generierter kompatibler Lockdatei lösen; SDK und offiziellen Gradle-Wrapper installieren. Echte Android-Compile/Lint/Unit-Tests ohne Packaging und echte Firebase-Emulatorprüfungen durchführen.
2. Ausschliesslich in separatem Staging die neuen Firestore-Indizes aufbauen, `searchListingsFirestore` bereitstellen, App Check/Rate Limits und Messung für sparse/dense Suche prüfen. 1'000+ synthetische Fahrzeuge mit echten Query-Cursorn, Kontowechsel, Radius, Status-/Preisänderung, Reaktivierung und Preisverlauf abnehmen. Bestehende Elasticsearch-Integration nicht entfernen; Legacy-300er-Grenze entfällt erst, wenn eine Serversuche freigegeben und aktiv ist.
3. Fotosortierung auf echten Geräten und Firestore-Transaktionen verifizieren. Sichere Foto-Ersetzung inklusive atomarer Zuordnung, Konfliktprüfung, Cleanup, alte Download-Tokens und Statuswechsel separat vervollständigen. Kein unkontrolliertes Überschreiben existierender Bilddateien.
4. Preisänderungsalarme, sichere Fotomigration, vollständige Datenlöschung und Export, Aufbewahrungsregeln, Admin-UI, Übersetzungen, Entwürfe/Katalog und restliche Phase-3-Arbeitspunkte abarbeiten. Kein produktiver Deploy/keine APK ohne explizite Freigabe.

## 6. Lokal ausführbare Prüfungen

```bash
bash scripts/test_phase1.sh
node --test tests/phase3_marketplace.test.cjs
node --experimental-default-type=module tests/marketplace_search_client.test.mjs
python3 build_preview.py
python3 tests/web_photo_order_smoke.py
# Nur in einer Umgebung mit erreichbarem lokalem HTTP-Testserver:
LIMBA_RUN_BROWSER_QA=1 bash scripts/test_phase1.sh
```

**Archivabgleich:** 188 Dateien im Phase-2-Archiv; 19 geändert, 6 ergänzt, 0 entfernt; 50 visuelle Original-Assets byte-identisch. Keine APK/AAB und keine Build-/npm-Caches.
