# Limba Auto 3.0 – Phase 2 / Arbeitsblock 2.9: vorläufiger Abnahmebericht

### 2.9 – Explizite lokale Fotoentwürfe (Entwicklung)

- `draftPhotoLocalEnabled` (fehlend/false): optionales Speichern/Wiederherstellen/Löschen von bis zu sechs neu kodierten JPEGs, lokal je Konto und Entwurf-ID, maximal sieben Tage nutzbar. Web/PWA IndexedDB (origin-sandbox, nicht als kryptografische Verschlüsselung zugesichert); Android app-private noBackupFilesDir/AtomicFile, temporäre private Vorschaukopien. Keine Original-Dateinamen, EXIF/GPS, Cloud-Uploads, Downloadtokens oder Bildbeschreibungen gespeichert. Keine automatische Speicherung; klare Warnung für gemeinsame Geräte. Auswahländerungen verwerfen gespeicherte Kopie. Veröffentlichung, Verwerfen, Kontowechsel und Löschantrag bereinigen lokale Kopien; Ablaufbereinigung bei App-/Browser-Nutzung, nicht garantiert während das Gerät offline ausgeschaltet ist. Wiederherstellung nur bei gleicher Entwurf-ID und leerer Auswahl. Geräte-/Browser-Export dieser lokalen Binärkopien separat offen, keine falsche Vollständigkeit des Cloud-Exports. 5 Texte x 14 Sprachen. Kein produktiver Schalter, keine APK, keine Versionserhöhung. Neue QA erforderlich.

### 2.9 – Sichere Upload-Wiederaufnahme auf Fotoebene

- Neue getrennte Freigabe `listingUploadResumeEnabled` (fehlend/false): bestehende sichere Reservierung akzeptiert optional einen 64-stelligen SHA-256-Schlüssel und das geordnete SHA-256-Manifest von 1–6 bereits JPEG-aufbereiteten Fotos. Server-ID wird aus Konto und Schlüssel abgeleitet. Atomare Reservierung, dieselbe gültige ungenutzte Reservierung belastet das Kontingent nicht erneut; abweichende Manifeste, Fremdkonten, abgelaufene/verbrauchte Grants und abweichende Foto-Bytes werden abgelehnt. Existierende Upload-/Publikations-/Storage-Regeln unverändert.
- Web/PWA und Android berechnen den Schlüssel aus Entwurf-ID, Revision, geordnetem Foto-Manifest und Stundenfenster; bereits bestätigte Slots werden beim Wiederholungsversuch übersprungen. Vollständig bestätigte Fotos können ohne erneute Übertragung veröffentlicht werden. Text-/Fotoänderung oder neues Stundenfenster erzeugt bewusst eine neue Reservierung; keine Byte-Teilübertragung. Der ursprüngliche atomare Entwurfsabschluss und Prüfung bei unklarer Publikation bleiben bestehen. Bestehende 1h-Gültigkeit, Quoten und Bereinigung bleiben. Kein neues privates Cloud-Fotoarchiv; persistente lokale Fotoentwürfe gesondert. Keine zusätzliche API, kein Deploy, keine Versionserhöhung, keine APK. Emulator-Regression ergänzt; Abschluss-QA erforderlich.

### 2.9 – Radar-Sammel-Push (Entwicklung)

- Ausgangs-QA `7792980` (Android 49618589797, Web 49618589677, Firebase 49618589849) und `8b9f56a` (Android 49619057496, Web 49619057340, Firebase 49619057362) vollständig grün. Codespaces-Prebuilds 49619054189, 49618588999, 49617848642, 49617059822, 49616864020 beim Abruf noch bei Template-Erstellung/-Upload, kein konkreter Fehler bestätigt.
- Neue separate Freigabe `radarDigestPushEnabled` (fehlend/false): pro Posteingangsgruppe und Einwilligungskategorie höchstens ein generischer Android-Push je Installation; gemischte Gruppe höchstens zwei (Suchtreffer und Preisreduktionen getrennt). Keine Inserats-ID, Preise, Titel oder Radarname im Payload. Tap öffnet kontogebunden den Posteingang. Bestehende Geräte-Opt-ins und Rollout-Schalter werden unmittelbar vor Versand erneut geprüft; Preis-Push benötigt zusätzlich priceAlertPushEnabled und radarPriceDropsEnabled. Bei ungültigem oder gelesenem repräsentativem Treffer wird der Push bewusst nicht nachgeholt. Bestehende Lease-/Receipt-/TTL- und Client-Dedup-Logik, keine neue Collection. Tests mit Fake-FCM und Emulator ergänzt; keine echte Gerätezustellung oder Live-Aktivierung. Ältere Android-Clients ignorieren den unbekannten Typ; neue Client-Version vor Aktivierung nötig. Rückfall false stoppt neue Markierungen und Versand. Kosten: zusätzliche Lesezugriffe und maximal zwei FCM-Ereignisse pro Gruppe/Installation; tatsächliche Kosten nicht gemessen. Keine APK, Versionserhöhung oder Deploy.

### 2.9 – Radar-Härtung und Abnahmegrenzen

- Backend-Ausgangscommit `e0baee6`: Android 49617848867, Web 49617848803, Firebase 49617848703 erfolgreich; 45/45 Functions-Tests ohne Skip, inkl. atomarem Radarwechsel und Digest mit Moderationsausschluss. Clientcommit `7792980`: Android 49618589797, Web 49618589677, Firebase 49618589849 bei diesem Abruf noch nicht abschliessend bestätigt.
- Digest-Flush bündelt eindeutige Firestore-Lesezugriffe transaktional (keine 100 seriellen getAll-Runden je Profil); einzelne fehlgeschlagene Profile verhindern nicht die Verarbeitung anderer Profile. Web-Posteingang auf maximal 100 letzte Zeilen wie Android angeglichen; historische Pagination bleibt offen. Zusätzliche Rules-/Emulatorregressionen: fremder Zugriff, clientseitige Queue-Manipulation, Batch-Metadaten, Pause, Preis-Opt-out, bestehende Favoritenmeldung und Flag-Rollback. Abschluss-QA auf neuem Commit erforderlich.
- Nicht freigegeben: echte Geräte, FCM (Sammelzustellung bewusst nur im Posteingang), Live-Index und Last-/Kostenmessung. Grenzen: bis 100 vorgemerkte Ereignisse/Profil, bis 10 fällige Profile/Schedulerlauf, maximal 100 angezeigte letzte Meldungen; bei Überlast oder abgelaufenen Ereignissen keine Vollständigkeitsgarantie. Keine APK, kein Deploy, keine Versionserhöhung, Phase 3 nicht begonnen.

### 2.9 – Radar-Clients, 14 Sprachen und Datenschutz

- Ausgangs-QA `91c750f`: Android 49616865367, Web 49616865370, Firebase 49616865362; `2c03228`: Android 49617065340, Web 49617065400, Firebase 49617065241; `e0baee6`: Android 49617848867, Web 49617848803, Firebase 49617848703 – alle erfolgreich bestätigt.
- Android/Web/PWA: Radar-Bearbeitung übernimmt ausdrücklich angezeigte aktuelle Suchfilter und optional einen neuen Namen, bestätigt per Callable; bestehende gespeicherte Suchen bleiben unabhängig. Kontowechsel- und Altbackend-Guards, Feature-Flag-Leseprüfung, 8 neue Texte x 14 Sprachen. Sammelzustellung nach Batch-ID gruppiert; Legacy-Häufigkeitstexte bei ausgeschaltetem Flag. Keine Einzel-Pushs für Sammelmeldungen. Geräte-/Live-/Staging-Abnahme und neue QA offen.
- Radar-Queue wird auch bei ausgeschaltetem Flag zum Fälligkeitstermin bereinigt. Neue Indexkonfiguration muss vor späterer Backend-Freigabe bereitstehen; zusätzliche begrenzte Abfragen und bis zu 100 Ereignisse je Profil. Keine gemessenen Live-Kosten. Keine APK, kein Deploy, keine Versionserhöhung oder Flag-Aktivierung.

### 2.9 – Radar: atomare Bearbeitung und Sammelzustellung (Backend)

- `setSavedSearchAlert` unterstützt mit `replaceFrom` einen atomaren Wechsel eines bestehenden eigenen Radarprofils zu validierten neuen Kriterien. Kein zweites aktives Profil, kein zusätzlicher Kontingentplatz; Konflikte mit vorhandenem Ziel werden abgelehnt. Pausenstatus, Intervall, Match-Modus und explizite Preis-Einwilligung bleiben; neuer Zeitstempel verhindert rückwirkende Ereignisse. `radarEditingEnabled` standardmässig aus.
- `radarDigestEnabled` standardmässig aus: stündliche/tägliche UTC-Fenster für nicht-sofortige Radarprofile; pro Profil bis 100 Ereignisse in serververwalteten Feldern im bestehenden `searchAlerts`-Dokument. Kürzestes passendes Intervall gewinnt, sofortige Meldungen haben Vorrang. Bestehende Ereignis-ID verhindert Dubletten mit Favoriten und Wiederholungen. Bei Ablauf erneute Prüfung von Konto, Moderation, Sichtbarkeit, Kriterien, Einwilligung, Preis und Ereignisalter; gemeinsamer Zustellzeitpunkt, einzelne Posteingangszeilen statt Push-Flut. Bei Pause, Intervallwechsel oder Bearbeitung wird die alte Warteschlange verworfen. Obergrenze und 24h-Preisfenster können Treffer verwerfen; kein garantierter Digest-Push. Neue Collection-Group-Indexkonfiguration, keine produktive Regel-/Flag-/Indexänderung. Export und Löschung bestehender Alarmdokumente erfassen die Felder.
- Neue Emulatorregressionen; Android/Web-Bedienung und Abschluss-QA folgen. Keine APK, kein Deploy, keine Versionserhöhung, keine neue bezahlte API. Phase 3 nicht begonnen.

Stand 15.12.2026. **Teilweise implementiert und geprüft; vollständige Abnahme blockiert.** Grundlage: ursprünglicher Masterprompt Schreiben.txt, Abschnitte 2.1–2.9 und verbindliches Berichtsformat. Automatisierte Abschluss-QA 2.8 auf 91c750f und 2c03228 erfolgreich; vollständige Geräte-/Live-Freigabe bleibt offen.

## 1–3. Version und Referenz
- Ausgangs- und Entwicklungsversion 2.0.3 / Build 28 unverändert; Zielversion 2.2.0 nicht gesetzt.
- Vollständig grüne Ausgangs-QA: `f9d88542bc797c080a443c5bae060079d853425d`.
- Letzter fachlicher Commit: `91c750f7b8935a105751e046eee1c16eef889234`; QA beim Abruf laufend. Ausschliesslich main.

## 4–6. Funktionsinventur und offene Masterprompt-Kriterien
| Block | Nachgewiesener Umfang / Status | Verbleibende Lücke |
| --- | --- | --- |
| 2.1 Suche | Implementiert, Emulator-/Client-Regression: Pagination über 300, Filtervertrag, Synonyme, Tippfehler, stabile Cursor | Vollständiger Motorisierungskatalog, Live-Index, Last-/Kostenmessung, keine Snapshot-Garantie bei gleichzeitiger Änderung |
| 2.2 Filter | Implementiert und automatisiert geprüft: 23 Felder, Bereiche, Zähler, Speicherung, Navigation | Geräte-/Live-Abnahme, globale Trefferzahl nur bei erschöpfter Pagination |
| 2.3 Radar | Implementiert, Abschluss-QA ausstehend: deduplizierte Ereignisse, Pausieren, atomarer Kriterien-/Namenswechsel und stündliche/tägliche Posteingangsgruppen hinter separaten Flags | Geräte-/FCM-/Last-/Staging-Abnahme; Sammel-Push nicht implementiert; nur 100 letzte Meldungen sichtbar, historische Pagination offen |
| 2.4 Preisalarme | Implementiert, Emulator-/Client-Regression: Zielpreis, Prozent, Verlauf, Wiederverfügbarkeit derselben ID, separates Push-Opt-in | Reale FCM-Zustellung, Browser-Hintergrundpush und Staging |
| 2.5 Value | Implementiert, kontrollierte Stichprobentests dokumentiert: echte EUR-Angebotspreise, Quartile, Ausschlüsse, Quota | Keine Verkaufspreise, keine automatische Kartenbewertung, separate Antriebsdaten fehlen; Live-Daten-/Kostenprüfung |
| 2.6 Vergleich | Implementiert, Browser-Test mit vier Fahrzeugen, fehlenden Werten, Filtern, Kostenszenario und Kontotrennung | Geräteprüfung, manuelle Import-/Unterhaltsannahmen, Garantie nur Verkäuferangabe |
| 2.7 AI | Teilweise implementiert: begrenzter Parser, belegte Fakten, Motorvergleich, Definitionen, Entwürfe, simulierte Provider-/Quota-Tests | Kein freier Dialog; echte Provider-/Sprach-/Datenschutzprüfung, keine externe Freigabe |
| 2.8 Drive | Implementiert und automatisiert geprüft (91c750f und 2c03228): Einwilligung, Ranking, Modellpräferenz, Gründe, Swipe/Undo/Reset, lokale Kontotrennung | Reale Gerätegesten, nur geladene Inserate; Undo nicht für Favoriten-Servermutation; keine bezahlten Empfehlungen |

Korrigierte Befunde in dieser Fortsetzung: zeitabhängiger Händlerstatistik-Test (43/43 Functions-Tests danach); fehlende explizite Modellpräferenz im Drive-Ranking, JS/Kotlin-Duplikatparität und Mengen-basierte Deck-Berechnung. Keine Sicherheitsgrenze gelockert.

## 7–12. Dateien, Firebase, Sicherheit und Übersetzungen
Fachlicher Folgecommit: limba-client-state.js, LimbaClientState.kt, MainActivity.kt, tests/client_state.test.mjs, LimbaClientStateTest.kt sowie README.md, CHANGELOG.md, android/README.md, docs/RELEASE_CHECKLIST.md, docs/LIMBA_3_DRIVE.md. Dieser Bericht neu; keine Dateien bewusst entfernt. Keine produktiven Firebase-Regeln, IAM, Daten, Flags oder Provider-Konfiguration verändert. Bestehende 14 Sprachen und Original-Assets unverändert; vorhandene Gründe wiederverwendet. Keine neue Datenstruktur. Keine vollständige manuelle Sprachabnahme behauptet.

## 13–15. Testnachweise
| QA | Ausgangscommit f9d8854 | Fachlicher Folgecommit 91c750f (Abrufstatus) |
| --- | --- | --- |
| Android | [49616365332](https://github.com/raiirajet/Luma/actions/runs/49616365332) erfolgreich, Kompilierung, Unit-Tests, Lint, Release-Guard ohne APK | [49616865367](https://github.com/raiirajet/Luma/actions/runs/49616865367) laufend |
| Web/PWA | [49616365246](https://github.com/raiirajet/Luma/actions/runs/49616365246) erfolgreich, 54/54 CJS-Tests plus separate Node-/Browser-Suites, Drive/Comparison/Privacy, PWA-Registrierung, Offline-Recovery, CSP | [49616865370](https://github.com/raiirajet/Luma/actions/runs/49616865370) laufend |
| Firebase | [49616365297](https://github.com/raiirajet/Luma/actions/runs/49616365297) erfolgreich, 43/43 Functions-Tests, Sechs-Foto-Pfade, Firestore/Storage-Regeln, >300 Suchdatensätze | [49616865362](https://github.com/raiirajet/Luma/actions/runs/49616865362) laufend |

## 16–17. Performance und Abnahmeblocker
Keine repräsentative Latenz-, Speicher-, Akku-, Kosten- oder Lastmessung durchgeführt. Kotlin-Deck vermeidet wiederholte lineare Mitgliedschaftsprüfungen, kein gemessener Geschwindigkeitsgewinn behauptet. Weiterhin offen: oben genannte Funktionslücken; Phase-1-Restpunkte (private Fotoentwürfe über Neustart, Teilupload-Resume, freie Ausschnittwahl, sichere Remote-Fotoeditierung); reale Android-/PWA-Geräte, TalkBack/WCAG, native Metadatenprüfung, Live-Firebase/Storage/IAM/Index, Codespaces, Staging, FCM, Provider und manuelle visuelle Abnahme. Die Phase ist nicht vollständig freigabefähig.

## 18–20. Entscheidungen, Kosten und nächster Schritt
Drive berücksichtigt nur freiwillig freigegebene exakte Marke/Modell/Karosserie/Kraftstoff/Land, keine Behauptung vollständiger Suchfilterübereinstimmung. Erste gültige ID gewinnt plattformübergreifend. Kein neuer Anbieter, keine neuen festen Gebühren; bestehende CI-Minuten sowie Firestore-/Functions-Kosten bei späterer Freigabe möglich, nicht gemessen. Nächster Schritt: neue QA abschliessend prüfen, technisch lösbare Restlücken 2.8/2.9 abarbeiten; Phase 3 erst nach gesonderter Freigabe. Keine APK, keine Versionserhöhung, kein Deploy, kein kostenpflichtiger KI-Aufruf.
