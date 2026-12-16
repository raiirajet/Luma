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

### Phase 2 – Abnahmevorbereitung 2.9

- Vollständige Ausgangs-QA `f9d8854` bestätigt: [Android 49616365332](https://github.com/raiirajet/Luma/actions/runs/49616365332), [Web 49616365246](https://github.com/raiirajet/Luma/actions/runs/49616365246), [Firebase 49616365297](https://github.com/raiirajet/Luma/actions/runs/49616365297) erfolgreich. Modellpräferenzkorrektur `91c750f` mit neuen QA-Läufen [Android 49616865367](https://github.com/raiirajet/Luma/actions/runs/49616865367), [Web 49616865370](https://github.com/raiirajet/Luma/actions/runs/49616865370), [Firebase 49616865362](https://github.com/raiirajet/Luma/actions/runs/49616865362) beim Abruf laufend. Kein vollständiger Abschluss 2.8/2.9 behauptet.
- Vorläufiger [Phase-2-Abnahmebericht](https://github.com/raiirajet/Luma/blob/main/docs/LIMBA_3_PHASE2_ACCEPTANCE.md) erfasst Masterprompt 2.9, bestätigte Regressionen und verbleibende Funktions-/Live-/Geräteblocker. Phase 3 nicht begonnen; keine APK, kein Deploy, keine Versionserhöhung, keine Live-Flags.

### 2.8 – Abschlusskorrektur Modellpräferenzen

- Firebase [49616365297](https://github.com/raiirajet/Luma/actions/runs/49616365297) auf `f9d8854` erfolgreich: 43/43 Functions-Tests, Händlerstatistik, Zugriffsregeln und Sechs-Foto-Pfade bestätigt. Android 49616365332 und Web 49616365246 beim vorherigen Abruf noch laufend.
- Drive berücksichtigt neu auch die explizite Modellpräferenz freiwillig freigegebener gespeicherter Suchen auf Android/Web/PWA. Abweichende oder fehlende Modelle bekommen keinen Suchpräferenz-Bonus. Ranking bleibt auf Marke, Modell, Karosserie, Kraftstoff und Land beschränkt, keine vollständige Filter-/Marktabdeckung. Duplikatparität (erstes gültiges Inserat je ID); Kotlin-Deck verwendet Mengen. JS-/JUnit-Regressionen ergänzt. Keine neue Speicherung oder Freigabe. Abschluss-QA erforderlich. Version 2.0.3 / Build 28 unverändert, keine APK, kein Deploy.

### 2.8 – Wiederaufnahme und Firebase-QA (15.12.2026)

- Stand `00edaa0`: Android [49611140595](https://github.com/raiirajet/Luma/actions/runs/49611140595) und Web [49611140650](https://github.com/raiirajet/Luma/actions/runs/49611140650) bestanden; Firebase [49611140756](https://github.com/raiirajet/Luma/actions/runs/49611140756) 42/43 Functions-Tests. Der Händlerstatistik-Test verglich echte Firestore-Serverzeitstempel mit einer vorab eingefrorenen Uhr (+10 Sekunden); bei langsamen Transaktionswiederholungen kann eine gültige Anfrage als zukünftig erscheinen. Testuhr nach abgeschlossenen Schreibvorgängen synchronisiert; explizite Ablehnung zukünftiger Ereignisse zusätzlich geprüft. Produktive Zugriffsregeln, Zeitgrenzen und Handler unverändert.
- Neue Abschluss-QA erforderlich; Geräte-/Gesten-/Barrierefreiheits-, Live-Firebase-/Provider- und bisherige Abnahmeblocker offen. Keine APK, kein Deploy, keine Live-Flags, keine Versionserhöhung (2.0.3 / Build 28).

## Limba 3.0 – Arbeitsblock 2.8 Limba Drive

- Ausgangsstand 7216ae5: Android 49607178812, Web 49607178778, Firebase 49607178538 grün. Vorheriger Sechs-Foto-Regelblocker behoben.
- Neue lokale, erklärbare Empfehlungen aus bereits geladenen echten aktiven Fahrzeugen, freiwillige getrennte Einwilligungen für Favoriten, gespeicherte Suchkriterien und Swipe-/Ansichtssignale. Keine Änderung normaler Marktplatzfilter, keine externe KI und kein bezahltes Ranking; noch kein Werbe-/Sponsoringmodell vorhanden. Standardmässig aus (`limbaDriveRecommendationsEnabled` und lokale Optionen).
- Ähnlichkeit anhand Marke/Modell/Karosserie/Kraftstoff; nachvollziehbare Begründung, Abwechslung, bereits angesehene Fahrzeuge, stabiler Kartenstapel, Rückgängig für Weiter-/Ähnlich-Aktionen, nicht für Favoriten-Servermutation. Empfehlungen zurücksetzen deaktiviert Quellen und entfernt Drive-Historie; Favoriten/Suchaufträge bleiben. Kontogetrennte lokale Historie max. 100 IDs, 30 Tage bei Nutzung; Export und Löschantrag dieses Geräts ergänzt. Keine Cloud-Synchronisation, keine private Inhaltsanalyse. 17 Texte in 14 Sprachen.
- Neue JS/Kotlin-Vertragstests; Abschluss-CI, echte Gesten-/Geräte-/A11y- und Produktionsabnahme offen. Kein kostenpflichtiger KI-Aufruf, keine APK, kein Deploy, Version 2.0.3 / Build 28.

- [ ] Abschliessende QA und reale Geräte-/Live-Abnahme, externe KI- und übrige Altblocker weiterführen.

## Limba 3.0 – 2.8 Zwischenstand

Basis 7216ae5: Android [49607178812](https://github.com/raiirajet/Luma/actions/runs/49607178812), Web [49607178778](https://github.com/raiirajet/Luma/actions/runs/49607178778), Firebase [49607178538](https://github.com/raiirajet/Luma/actions/runs/49607178538) erfolgreich. Sechs-Foto-Regelpfad bestätigt. Codespaces-/Geräte-/Live-/Providerabnahme weiterhin getrennt. Neue gemeinsame Drive-Rankinglogik und Paritätstests hinzugefügt; UI folgt, keine produktive Freigabe.

## Limba 3.0 – Arbeitsblock 2.7 Limba AI

- [x] Begrenzter Assistenz-Callable und Client-Integration für Android/Web/PWA, echte Fahrzeugdaten, Suchvorschläge, Fakten/Entwurf/Checklisten, 29 Texte in 14 Sprachen.
- [x] Standardmässig deaktivierte Flags, verifizierte Konten, serverseitiges Secret separat, ausdrückliche Zustimmung, minimierte Daten, Kontolimits und globale Tageskontingente; Ausgabevalidierung.
- [x] Parser-, Datenminimierungs-, Kontingent- und simulierte Provider-Tests ergänzt.
- [ ] Abschliessende QA, reale Geräte-/Staging-/Providerprüfung, Datenschutzfreigabe und Anbieterbudget. Freier Fahrzeugdialog, Live-Abnahme der Textfunktion, volle Sprachinterpretation und Quellenwissen noch offen; übrige Altblocker offen.
- [x] Kein APK-Build, keine Versionserhöhung, kein Deploy.

## Limba 3.0 – 2.7 Backend-Zwischenstand

2.6 Web 49604583889 und Android 49604583817 grün. Firebase 49604583823 meldete Ausdruckslimit der Firestore-Regeln; Foto-URL-Validierung ohne Lockerung auf vorhandene Hilfsfunktion umgestellt, neue Prüfung erforderlich. Neuer begrenzter Assistenz-Callable in europe-west6, serverseitiges optionales Modell mit expliziter Einwilligung und getrennter Freigabe, 6 Anfragen/Stunde, 20/Tag/Konto, 500/Tag global, 100 externe/Tag, keine Rohprompts/UIDs an Provider. UI und Abschluss-QA noch offen. Keine APK, kein Deploy, Version 2.0.3 / Build 28.

### Nachtrag 2.6 vor Arbeitsblock 2.7

Android 49603109935 und Firebase 49603110007 erfolgreich. Web 49603109969: beschädigtes Python-Testskript durch fehlerhafte Ersetzungssequenz korrigiert; erneute QA erforderlich. Neues optionales Verkäufer-Garantiefeld (ja/nein/unbekannt) in Android/Web/PWA, Vergleich, Detail, Entwurf, Firestore-Validierung und Tests; Schreiboberfläche nur mit explizitem `warrantyEnabled`-Schalter. Keine nachträgliche Behauptung einer verifizierten Garantie. Kein Deploy, keine APK, Version 2.0.3 / Build 28.

## Limba 3.0 – Arbeitsblock 2.6 Fahrzeugvergleich

- [x] Ausgangs-CI auf main grün; Masterprompt 2.6 geprüft.
- [x] 2–4 Fahrzeuge, strukturierte Vergleichswerte, fehlende Daten, Unterschiede-Filter, Balken und lokale kontogebundene ID-Speicherung im Quellcode umgesetzt.
- [x] Bestehende Firebase-Zugriffsregeln unverändert; Online-Vergleiche erneut abrufen, Limba Value über bestehende Freigabe; keine erfundenen Garantien oder Marktwerte.
- [x] 19 neue Texte für 14 Sprachen; neue Vergleichs-/Übersetzungsregressionen in Web-QA eingebunden.
- [x] Native Vergleichs-Unit-Tests, horizontale Kosten-/Value-Karten, Datenschutzexport und lokale ID-Löschung nach erfolgreichem Löschantrag ergänzt.
- [x] Verbrauchskosten-Szenario aus vorhandenen Verbrauchswerten, expliziter jährlicher Distanz und Energiepreisen; eigene laufende Kosten, getrennte Kraftstoff-/Elektroszenarien. Näherungsalter aus Baujahr. Browser-Regressionssuite für vier Fahrzeuge und Datenschutz ergänzt.
- CI-Zwischenfehler: Android 49602150865 fehlender ProgressBar-Import korrigiert; Web 49602525557 alte Erwartung zweier unabhängiger Auswahlen auf gemeinsame Markt-/Garage-Auswahl aktualisiert und deren Zurücksetzen zusätzlich getestet. Firebase 49602150737 und 49602525517 sowie Web 49602150925 grün. Neue Abschluss-CI separat bestätigen.
- [ ] Neue main-CI abschliessend bestätigen; native UI-/Geräteprüfung, Browser-/PWA-Abnahme, reale Wert-/Import-/Unterhaltskosten-Abnahme. Garantie fehlt im validierten Schema, kontogebundene lokale Speicherung ohne Cloud-Sync.
- [ ] Frühere produktive Storage-/IAM-/Live-Index-, Codespaces- und Geräte-/WCAG-/FCM-Blocker bleiben offen.
- [x] Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy.

## Branch-Umstellung 15.12.2026 – main

- [x] Alter main (03f1ec8) unter `backup/main-before-limba-3-2026-12-15` gesichert.
- [x] 410 Commits / 84 geänderte Dateien vollständig per Fast-Forward übernommen; GitHub-Vergleich unmittelbar nach Übernahme identisch (a2dfa52).
- [x] Sieben eingecheckte Workflows geprüft: APK, Pages und Firebase-Produktion nur manuell; Android-QA ohne APK, Firebase-QA mit demo-limba-Emulator.
- [x] Alle 391 historischen Runs des Entwicklungsbranches sowie 158 main-Runs zum Abrufzeitpunkt (inkl. Codespaces-Prebuild in Arbeit) anhand Status geprüft; historische Fehler bleiben sichtbar, aktuelle fachliche QA vor Übernahme grün.
- [x] Entwicklerregeln in AGENTS.md; alle drei QA-Workflows bei jedem Push auf main, PR- und manuelle QA weiterhin möglich.
- [x] Branch-Umstellungs-QA 6172cb0: Android 49598113392, Web 49598113431, Firebase 49598113398 erfolgreich. Keine APK / kein produktiver Deploy / keine Versionserhöhung.
- [ ] Produktionsabnahme: Abweichende Storage-Regeln, IAM/OIDC und Live-Index erst mit gesonderter Freigabe klären; keine produktive Änderung in diesem Arbeitsblock.
- [ ] Codespaces-Prebuild/Template-Upload separat untersuchen; externe Pages-/Deployment- und Repository-Einstellungen nicht vollständig einsehbar. Geräte-, TalkBack-, WCAG-, Staging-, FCM-, Kosten- und Performance-Abnahme weiterhin offen.

## Limba 3.0 – Phase 2 / Arbeitsblock 2.5 Limba Value

- [x] Masterprompt 2.5 geprüft; serverseitige Bewertung aus echten Angebotspreisen, keine geschätzten Werte ohne hinreichende Vergleichsgrundlage.
- [x] Begrenzte Stichprobe, Ausschluss von Demo-/inaktiven/gesperrten/moderierten/geänderten Inseraten, Eigentümer-Deduplizierung, regionale/nationale Abdeckung, Median/Quartile, Aktualität und Unsicherheit.
- [x] Verifizierter Account, Konto-Quota, serverseitiges Release-Flag standardmässig aus, aggregierte Antwort ohne Verkäuferidentifikatoren, vorhandene Export-/Löschpfade.
- [x] Android/Web/PWA Fahrzeugdetail, 19 Texte in 14 Sprachen, strikte Client-Validierung.
- [x] Abschluss-CI 2.4 und [Firebase 49593635497](https://github.com/raiirajet/Luma/actions/runs/49593635497) grün (34/34 Functions-Tests).
- [x] [Android 49593937446](https://github.com/raiirajet/Luma/actions/runs/49593937446) und [Web 49593937837](https://github.com/raiirajet/Luma/actions/runs/49593937837) erfolgreich.
- [x] Ergänzende Abschluss-CI c0abe8d [Firebase 49594431232](https://github.com/raiirajet/Luma/actions/runs/49594431232), [Android 49594431119](https://github.com/raiirajet/Luma/actions/runs/49594431119), [Web 49594431129](https://github.com/raiirajet/Luma/actions/runs/49594431129) erfolgreich bestätigt.
- [ ] Live-Index, Staging, reale Datenqualität und Geräte-/Kosten-/Performance-Abnahme offen. Separates Antriebsfeld, Bewertung auf Fahrzeugkarten und frühere offene Abnahmeblocker nicht abgeschlossen. [Bericht](LIMBA_3_VALUE.md).
- [x] Version 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 2 / Arbeitsblock 2.4 Preisalarme 2.0

- [x] Masterprompt Abschnitt 2.4 verifiziert; Zielpreise EUR, Mindestpreissenkungen %, explizite fahrzeugbezogene Alarme und Wiederverfügbarkeit (gleiche Inserat-ID) implementiert.
- [x] Web/PWA und Android: historisches Diagramm, 13 neue Texte in 14 Sprachen inkl. Radar-Pause; bestehende Suchprofile und unabhängige native Preis-Push-Einwilligung erhalten.
- [x] Server-only Preisalarm-Konfiguration in bestehendem Favoritenpfad; separate Freigabe standardmässig aus, Export/Löschung unverändert, Client-Überschreibung verhindert, neue Emulator-/Rules-/Web-/JUnit-Tests.
- [x] 2.3 Abschluss-CI 49577537163, 49577537182, 49577537217 erfolgreich; erste 2.4 Firebase-QA 49591604679 31/31 Functions-Tests. Manuelle Funktionsliste nach CI-Fehler aktualisiert, kein Deploy ausgeführt.
- [x] Zwischenstand 2260797: Android 49592272209 und Firebase 49592272346 grün (32/32 Functions-Tests).
- [x] Abschluss-CI 1f55467: [Web 49592712286](https://github.com/raiirajet/Luma/actions/runs/49592712286), [Android 49592712363](https://github.com/raiirajet/Luma/actions/runs/49592712363), [Firebase 49592712379](https://github.com/raiirajet/Luma/actions/runs/49592712379) erfolgreich bestätigt.
- [ ] Reale Geräte-/FCM-/Staging-/Last- und Kostenprüfung; Browser-Hintergrundpush, Radar-Sammelzustellung und übrige Altblocker offen. [Bericht](LIMBA_3_PRICE_ALERTS.md).
- [x] Version 2.0.3 / Build 28 unverändert, keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 2 / Arbeitsblock 2.3

- [x] Fortsetzung: individuelle Meldungshäufigkeit (sofort/max. stündlich/max. täglich), separate native Preis-Push-Einwilligung und Server-Rolloutschalter, 14 Sprachversionen im Quellcode ergänzt. Keine Sammelzustellung; Web/PWA nur Posteingang.
- [x] Native JPEG-Headerprüfung gegen EXIF/XMP/IPTC/Kommentar-Metadaten und JUnit-Grenzfälle ergänzt; Geräteprüfung weiterhin offen.
- [x] Vorherige Abschluss-CI 49576019080, 49576019047, 49576019408 und Dokumentationskontrolle 49576293120 erfolgreich bestätigt.
- [x] Abschluss-CI 49577537163, 49577537182, 49577537217 erfolgreich; Web-Zwischenfehler 49577139918 korrigiert.
- [ ] Reale Geräte-/FCM-/Staging-/Lastabnahme.
- [x] Explizite Radar-Preisreduktions-Einwilligung pro Suchprofil, alte Suchalarm-ID und Opt-in erhalten.
- [x] Web/PWA und Android, 14 Sprachen; Firebase-Zugriffsregeln unverändert.
- [x] Gemeinsame Preisereignis-ID, erneute transaktionale Prüfung, Preisreduktionsmeldungen ohne Push; separater standardmässig deaktivierter Radar-Release-Schalter, Opt-out bei deaktiviertem Flag möglich und keine Wiederanlage gelöschter Alarme durch verspätete Preis-Anfragen.
- [x] Erste [Firebase-Emulator-QA 49574942519](https://github.com/raiirajet/Luma/actions/runs/49574942519): 27/27 Functions-Tests, inkl. Radar.
- [x] Zwischenstand 64ae984: [Web 49575567711](https://github.com/raiirajet/Luma/actions/runs/49575567711) (51/51 Node-Tests, Browserregression, 5 x 14 Sprachlabels), [Android 49575567725](https://github.com/raiirajet/Luma/actions/runs/49575567725) und [Firebase 49575567546](https://github.com/raiirajet/Luma/actions/runs/49575567546) (27/27 Functions-Tests) erfolgreich.
- [ ] Abschluss-CI nach separatem Radar-Schalter: [Web 49576019080](https://github.com/raiirajet/Luma/actions/runs/49576019080), [Android 49576019047](https://github.com/raiirajet/Luma/actions/runs/49576019047), [Firebase 49576019408](https://github.com/raiirajet/Luma/actions/runs/49576019408), beim Abruf laufend. Echte Geräte-/Live-Abnahme, Phase-1-Restabnahme noch offen; Zustellhäufigkeit inzwischen implementiert. [Bericht](LIMBA_3_RADAR.md).
- [x] Version 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 2 / Arbeitsblock 2.2

- [x] Abschluss-CI 2.1: 49555082772, 49555124064 und 49555271747 erfolgreich bestätigt.
- [x] Einklappbare Filtergruppen, aktive Kacheln, Länder-/Radius-Reset, validierte Bereiche, Navigation/Suchzustand, Teiltrefferstatus und gespeicherte Filterkombinationen implementiert.
- [x] Bestehende Alarm-ID und explizites Opt-in erhalten, neue Smart-Alarme bei bestehender Firestore-Freigabe; Emulator-QA [49567066404](https://github.com/raiirajet/Luma/actions/runs/49567066404) erfolgreich.
- [x] Web [49566840158](https://github.com/raiirajet/Luma/actions/runs/49566840158), Android [49566661200](https://github.com/raiirajet/Luma/actions/runs/49566661200) erfolgreich.
- [x] Web 49567331480 und Android 49567348103 erfolgreich; nach korrigierter Testisolierung (49567461067) und nativen Smart-Vorschlägen [Web 49568136007](https://github.com/raiirajet/Luma/actions/runs/49568136007), [Android 49567942200](https://github.com/raiirajet/Luma/actions/runs/49567942200) und [Android-Kontrolllauf 49568249744](https://github.com/raiirajet/Luma/actions/runs/49568249744) direkt geprüft und erfolgreich. [Arbeitsblockbericht](LIMBA_3_FILTER_MANAGEMENT.md).
- [ ] Phase-1-Fotorestpunkte, Motorisierungskatalog, native Vorschläge auf echten Geräten, reale Geräte-/WCAG-/Live-Abnahme und Performance offen.
- [x] Original-Logo/Assets, Regeln, bestehende Flags und Version unverändert. Keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 2 / Arbeitsblock 2.1

- [x] Intelligente Firestore-Suche, Tippfehlertoleranz, Synonyme, kontobezogene lokale Historie und Cursor-Pagination implementiert.
- [x] Emulator-Test über 300 Inserate: [49552893135](https://github.com/raiirajet/Luma/actions/runs/49552893135).
- [x] Fünf optionale Technikfilter, Verkäuferfelder, gemeinsamer Filtervertrag und 14 Sprachlabels implementiert; Live-Flags nicht aktiviert.
- [x] Firebase-Regel-QA nach Ausdruckslimit-Korrektur: [49554986500](https://github.com/raiirajet/Luma/actions/runs/49554986500).
- [x] Android-QA [49554437685](https://github.com/raiirajet/Luma/actions/runs/49554437685), Web-QA [49554219249](https://github.com/raiirajet/Luma/actions/runs/49554219249) erfolgreich.
- [x] Abschliessende erweiterte Firebase-/Web-/Android-Regressionen (49555082772, 49555124064, 49555271747) direkt geprüft und erfolgreich; [Bericht mit Lauf-IDs](LIMBA_3_SMART_SEARCH.md).
- [ ] Vollständiger Motorisierungskatalog, echte Geräte-/PWA-/WCAG-/Live-/Performance-Abnahme, restliche Phase-1-Foto-Blocker. Keine Aktivierung vor Freigabe.
- [x] Original-Logo/Assets erhalten, 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.11

- [x] Arbeitsblöcke 1.1–1.10 anhand Quellcodevergleich, vorhandener Berichte und aktueller automatischer Prüfungen inventarisiert. 19/20 historische Abschluss-QA-Läufe abrufbar und erfolgreich; Web 1.4 ID 49522296817 nicht abrufbar, frühere Web-QA 49521823738 erfolgreich.
- [x] Original-Logo/Assets und Firebase-Regeln/Functions im Branch-Vergleich unverändert.
- [x] Web-QA [49550571119](https://github.com/raiirajet/Luma/actions/runs/49550571119): vier Viewports, 14 Sprachen in beiden Themes, 200%-Basisschrift-Reflow; [echte Offline-Browser-Screenshots](https://github.com/raiirajet/Luma/actions/runs/49550571119/artifacts/16885471300).
- [x] Firebase-Emulator-QA [49550650566](https://github.com/raiirajet/Luma/actions/runs/49550650566): konkurrierende Entwurfsrevisionen und Upload-Freigaben; 23 Functions-Tests ohne Fehler.
- [x] Kamera-/Galerie-/Account-/Editor-Guards ergänzt.
- [x] Abschliessende Android-QA [49550847487](https://github.com/raiirajet/Luma/actions/runs/49550847487) und Web-QA [49550932618](https://github.com/raiirajet/Luma/actions/runs/49550932618) erfolgreich; Wizard-Screenshot-QA 49550686485 erfolgreich. [Aktuelles vollständiges Screenshot-Artefakt](https://github.com/raiirajet/Luma/actions/runs/49550932618/artifacts/16884621740). Manuelle Sichtprüfung bleibt offen.
- [ ] Vollständige visuelle, WCAG-, TalkBack-, Android-/PWA-Geräte-, Fotoentwurfs-, Live-Firebase- und Performance-Abnahme.
- [ ] Zielversion 2.1.0 und Phase 2 erst nach Freigabe; derzeit 2.0.3 / Build 28. Keine APK, kein Merge, kein Deploy. [Phasenbericht](LIMBA_3_PHASE1_ACCEPTANCE.md).

## Limba 3.0 – Phase 1 / Arbeitsblock 1.10

- [x] Bewegungsarme Übergänge, Microinteraktionen, native systemabhängige Haptik, Skeleton-Lebenszyklus, reduzierte Bewegung, Fokus-/Tastaturbedienung, Labels und Statusanzeigen im Quellcode ergänzt.
- [x] Nacharbeiten 1.8/1.9: bestätigter Uploadfortschritt, native vollständige Fotovorschau, Schutz vor doppelter Web-Formularübermittlung und veralteten Editoren.
- [x] Erste Android-QA [49548974830](https://github.com/raiirajet/Luma/actions/runs/49548974830) und erweiterte Web-QA [49549104212](https://github.com/raiirajet/Luma/actions/runs/49549104212) erfolgreich.
- [x] Abschliessende Android-QA [49549461417](https://github.com/raiirajet/Luma/actions/runs/49549461417) erfolgreich.
- [x] Abschliessende Web-QA [49549482029](https://github.com/raiirajet/Luma/actions/runs/49549482029) erfolgreich.
- [ ] Manuelle WCAG-2.2-AA-/TalkBack-/Schriftgrössen-/Tastatur-/Geräte-/visuelle Abnahme und offene sichere Fotoentwurfs-/Live-Firebase-/Uploadprüfungen aus 1.8/1.9.
- [x] Phase 1.11 freigegeben und begonnen. Keine APK, kein Merge, kein Deploy. [Detailbericht](LIMBA_3_ACCESSIBILITY_MOTION.md).

## Experience – Arbeitsblock 1.9: Fotoverwaltung 2.0

- [x] Lokale Fotoauswahl, Ersetzen, Entfernen, Reihenfolge, Titelbild, Beschreibungserhalt, 90°-Drehung, mittiger Zuschnitt, Auflösungshinweise und Uploadfortschritt im Quellcode ergänzt.
- [x] Bestehende Firebase-Regeln/Uploadpipeline, Fotoanzahlgrenze, Logo und Assets unverändert; JPEG-Neukodierung und 14-Sprachen-Texte ergänzt.
- [x] Vorheriger Android-QA-Lauf 49546895940 erfolgreich; ältere Web-Medien-Smokes nach Fehleranalyse mit gültigen Bilddaten korrigiert.
- [x] Aktuelle Android-QA [49547440780](https://github.com/raiirajet/Luma/actions/runs/49547440780) und vorherige korrigierte Web-QA [49547204053](https://github.com/raiirajet/Luma/actions/runs/49547204053) erfolgreich.
- [x] Abschliessende Web-QA [49547460838](https://github.com/raiirajet/Luma/actions/runs/49547460838) erfolgreich abgeschlossen.
- [ ] Reale Geräte-/Live-Firebase-/Parallelitäts-/Upload-/EXIF-Prüfungen aus 1.8/1.9; sichere Pipeline-Konfiguration, Fotoentwurfswiederaufnahme, partielle Uploadfortsetzung, freie Zuschnittwahl und direkte Bearbeitung bestehender Remote-Fotos bleiben offen.
- [x] Phase 1.10 freigegeben und begonnen; keine APK, kein Merge, kein Deploy. [Detailbericht](LIMBA_3_PHOTO_MANAGEMENT.md).

## Limba 3.0 – Phase 1 / Arbeitsblock 1.8

- [x] Zehn-Schritte-Assistent mit Fortschritt, Validierung, Entwurf, Resume, Vorschau und transaktionaler Veröffentlichung implementiert.
- [x] Vorherige [Web-QA 1.7](https://github.com/raiirajet/Luma/actions/runs/49535636849) und korrigierte [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49544139296) bestanden.
- [x] Aktuelle [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49544428341) und [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49544443151) erfolgreich abgeschlossen.
- [ ] Geräte-, Neustart-, Live-Firebase-, Upload-/Parallelitätsabnahme; sichere Pipeline-Freigabe prüfen. Fotos nach Neustart erneut wählen; ein aktueller Entwurf je Konto.
- [Bericht](LIMBA_3_LISTING_WIZARD.md). Version 2.0.3 / Build 28, keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.7

- [x] Persönliches Dashboard und 13 einklappbare Einstellungskategorien für Android/Web/PWA mit vorhandenen Daten/Funktionen und serverrollenbasiertem Adminzugriff implementiert.
- [x] Erste [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49534782955) bestanden; bestehende Web-Regressionen an tatsächlichen Accordion-Bedienablauf angepasst und neue Node-/JUnit-/Browser-/Sprachtests eingecheckt.
- [x] Aktuelle [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49535317816) und neue Web-Profil-/Layout-/PWA-Tests bestanden.
- [x] Abschliessende [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49535636849) nach Korrektur der Accordion-Testnavigation bestanden.
- [ ] Tatsächliche Geräte-/TalkBack-/Push-/Live-Firebase-/Admin-/visuelle Abnahme; persönliche Profilbilder, eigene Fahrzeuge und Termine nicht vortäuschen, später abgesichert entwickeln.
- [Bericht](LIMBA_3_PERSONAL_DASHBOARD.md). Version 2.0.3 / Build 28, keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.6

- [x] Strukturierte Android/Web/PWA-Details, Galerie, vorhandene Fahrzeugdaten, Vehicle Pass, Verkäufer-/Händlerprofil und Aktionsleiste implementiert.
- [x] Erste [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49530839200) erfolgreich; Web-History-Konflikt korrigiert und neue Daten-/Navigations-/Foto-/Aktionsregressionen eingecheckt.
- [x] Aktuelle [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49531238093) und [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49531265227) erfolgreich abgeschlossen.
- [ ] Tatsächliche Geräte-/TalkBack-/Live-Firebase-/visuelle Abnahme. Fehlende technische Felder, Bewertungen, private Profilbilder und eigenständige Angebote/Termine bleiben bis späterer abgesicherter Umsetzung ausgeblendet.
- [Bericht](LIMBA_3_VEHICLE_DETAILS.md). Version 2.0.3 / Build 28, keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.5

- [x] Fahrzeugkarten 2.0, Galerie, Favoriten, Schnellvergleich, tatsächliche Daten, serverseitige Händlerprüfung und evidenzbasierte Preis-/Neu-Hinweise im Quellcode implementiert.
- [x] Erste [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49523399256) und [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49523909571) erfolgreich; neue Node-/JUnit-/Browserprüfungen eingecheckt.
- [x] Erweiterte [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49524021291) und [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49524048633) mit neuen Kartenregressionen bestanden.
- [x] Aktuelle [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49524334422) und [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49524346312) erfolgreich; Node-/Browser-/PWA-/Sicherheitsprüfungen, Kotlin-Kompilierung, JUnit-Tests, Lint und Release-Guards bestanden.
- [ ] Tatsächliche Geräte-/Swipe-/TalkBack-/Bildfehlerprüfung, visuelle Freigabe, Live-Firebase-Abnahme; vollständige Trust-/Value-Bewertung erst in späteren Phasen.
- [Bericht](LIMBA_3_VEHICLE_CARDS.md). Version 2.0.3 / Build 28, keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.4

- [x] Separate Android/Web/PWA-Startseite mit vorhandenen Daten, Gastansicht, lokalem Opt-in, Such-/Limba-Zugriffen und 14-Sprachen-Texten implementiert.
- [x] Erste [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49521823738) bestanden; neue Daten-/Sprach-/Browser-/PWA-Regressionen eingecheckt.
- [x] Aktuelle [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49522296867) und [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49522305634) erfolgreich; Home-Daten-/Sprach-/Browser-/PWA-Tests, Android-Kompilierung, Unit-Tests, Lint und Release-Guards bestanden.
- [ ] Geräte-/Live-Firebase-/visuelle Abnahme; tatsächliche Nutzerprofilbilder und vollständiger Radar in späteren Arbeitsschritten, keine Demo-Daten im Dashboard.
- [Bericht](LIMBA_3_PERSONAL_HOME.md). Version 2.0.3 / Build 28, keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.3

- [x] Mobile Fünf-Tab-Navigation und neue Icon-Kataloge im Quellcode, getrennte kontobezogene Zähler und 14 Navigationsübersetzungen ergänzt.
- [x] Erste [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49518122948) und [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49517840707) für frühere Implementierungscommits bestanden; fehlendes where im Testdouble behoben.
- [x] [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49518638062) inklusive Icon-/Sprach-/Badge- und Browserprüfungen und aktuelle [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49518822009) bestanden.
- [x] Abschliessende [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49518808930) des letzten Web-Commits inklusive Browserregression erfolgreich.
- [ ] Geräte-/IME-/TalkBack-/Live-Firebase-Prüfung, visuelle Icon-Abnahme, native Auswahlanimation und Screenshots.
- [Bericht](LIMBA_3_NAVIGATION_ICONS.md). Version 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.2

- [x] Gemeinsame Design-Tokens, System-Light-Parität, zentrale native Controls, PWA-Farben und generische Offline-Ansicht im Quellcode umgesetzt.
- [x] 4/4 neue Node-Tests lokal bestanden; separate Kotlin/JVM-Tokenprüfung erfolgreich (Git-Blob-Abgleich).
- [x] [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49516836919) und [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49516828827) für die jeweiligen Implementierungs-/Test-Commits erfolgreich; neue JUnit-/Playwright-Tests und PWA-Regressionen in den regulären QA-Abläufen enthalten.
- [ ] Alle Legacy-Ansichten, Icons, Navigation, WCAG, Screenshots und Geräteprüfung im weiteren Phasenverlauf abschliessen.
- [Designbericht](LIMBA_3_DESIGN_SYSTEM.md). Version 2.0.3 / Build 28, keine APK, kein Deploy, kein Merge.

## Limba 3.0 – Phase 1 / Arbeitsblock 1.1

- [x] Ausgangsversion, Android-ID, Firebase-Projekt, Node-Runtime und Gradle-Wrapper-Konfiguration im Repository geprüft.
- [x] Android- und Web-QA für `03f1ec8` erfolgreich nachgewiesen; Firebase-QA für `327b5be` historisch erfolgreich.
- [x] Erste Strukturvorschau und 18 rechnerische Farbkontraste dokumentiert: [Baseline](LIMBA_3_PHASE1_BASELINE.md).
- [ ] Vollständige Quellcode-/Assetinventur und tatsächliche Designimplementierung mit Screenshots.
- [ ] Neue Regressionstests, aktuelle Firebase-/Geräte-/Staging-Abnahme und Freigabe Phase 1.
- Keine APK, kein Deploy, kein Merge; Version 2.0.3 / Build 28 unverändert.

## Design-Abnahme 2.0.3 / Build 28
- [ ] Android-QA und APK-Gerätetest.
- [ ] Web-QA, helle/dunkle Ansicht, 14 Sprachen und Floating-Navigation.
- [ ] Original-Logo und bestehende 3D-Assets erhalten.

# Limba Auto 2.0.2 / Build 27 — Abnahmecheckliste Phase 1–6

**Firebase-Rollout:** Die drei zusätzlichen [Suchindizes wurden angelegt](FIREBASE_ROLLOUT_202.md). Die geschützte GitHub-Umgebung, die OIDC-Ausführung, der Backend-Rollout und die Web-Live-Freigabe sind getrennte Abnahmeschritte.

**Freigabe: NICHT ERTEILT.** Stand 14.12.2026. Ein Häkchen bedeutet nur, dass die konkret genannte lokale oder GitHub-CI-Prüfung erfolgreich war. Implementiert oder simuliert ist kein Ersatz für produktionsnahe Abnahme. Vor einem öffentlichen Release sind insbesondere die P0-Blocker zu schliessen. Alle früheren Prüfberichte bleiben Bestandteil des Archivs. Details dieses Stabilisierungslaufs: [RELEASE_STABILIZATION.md](RELEASE_STABILIZATION.md).

**GitHub-CI-Stabilisierung (14.12.2026) – aktueller Prüfstand: Code-Commit `327b5be`**

- [x] Node-22-Lockfile mit strikter Installation, npm-generierten Manifesten und SHA256-Abgleich; Compat 2.1.7 / Database 1.1.5.
- [x] [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49370209092): offizieller eingecheckter Gradle-8.9-Wrapper geprüft, Java 17 / SDK 35, Kotlin-Kompilierung, Unit-Tests, Lint; keine APK.
- [x] [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49370209251): Ubuntu 24.04, Playwright/Chromium, 46/46 automatisierte Tests, 12/12 Browser-Skripte; PWA-Registrierung, Offline-Fallback, Inserat-Lebenszyklus und CSP bestanden.
- [x] [Firebase-QA](https://github.com/raiirajet/Luma/actions/runs/49370209044): strikte npm-Installation, echte Firestore-/Storage-Emulatoren, Zugriffsregelprüfung, klassische und vorbereitete Sechs-Foto-Inserate sowie atomarer Inserat-/Uploadgrant-/Entwurfs-Batch erfolgreich; 23/23 Backendtests, keine übersprungen.
- [ ] Geräte-/FCM-Abnahme, produktive Migration/Löschung, App Check, Staging-/Lasttests und rechtliche/fachliche Freigabe bleiben offen. Keine APK, kein Deploy. Ältere Prüfberichte und untenstehende historische Blocker sind hinsichtlich der jetzt bestandenen CI-Prüfungen überholt.

**Version 2.0.2 – Teilpunkte:**

- [x] 46/46 Node-Backend-/PWA-Tests mit Doubles, 8/8 lokale Browser-Smoketest-Skripte, Kotlin-JVM-Hilfstests sowie separate Syntax-, Versions- und Katalogprüfungen bestanden. Kombinierter Lauf zeitbegrenzt, kein Gesamt-Exitcode.
- [x] Zuvor lokal blockierte HTTP-Browser-, Firebase-Emulator- und Android-Kompilierungsprüfungen in GitHub-CI nachgeholt; Geräte- und Staging-Abnahme bleiben offen.

- [x] Händlerwiderruf mit expliziter Vorschlags-ID, zwei unabhängigen Händleradministratoren, Sperrprüfung, atomarem Pausieren und Audit; Grenze 100 aktive Händler-Inserate, keine Teiländerung bei Überschreitung. Doubles bestanden.
- [x] Manuelle Paketverwaltung mit aktiver Zuordnung, Ablauf, Stilllegung und Entzug; konkreter zusätzlicher Statistikzeitraum 1–30 Tage. Standard 7/30 bleibt. Backend-Doubles und Web-Smoke; keine erfundenen Preise oder Zahlungsverarbeitung.
- [x] Native Admin- und Paketoberfläche im Quellcode eingebunden; Konto-/Dialogwechsel berücksichtigt. Vollständige Android-Kompilierung in CI bestanden; Device-QA offen.
- [x] Demo-Löschung: fremden Bucket ablehnen, eigene verwaiste Nachrichten und Unterkollektionen unter fehlenden Root-Dokumenten prüfen; Restdaten setzen Checkpoints zurück. Doubles bestanden.
- [x] Demo-Migrations-CLI: undefinierten Cursor behoben, Dry-run und gültige Fortsetzung/Seitenlimit per Argumentparser getestet.
- [x] 27 neue Schlüssel in 14 Sprachen (378 Einträge) in Web/Android abgeglichen.
- [ ] P0: Geräte-/Staging-Abnahme, konkurrierende Händleraktionen und Index-/Cache-Latenz, grosse Händlerbestände, produktive Datenmigration und vollständige Löschkaskade einschliesslich asynchroner Schreiber/Backup-Aufbewahrung. Die automatisierte Emulator- und Android-CI ist grün.
- [x] Node-22-Lockfile und offizieller Gradle-Wrapper auf GitHub behoben und getestet; kein APK-/Deploy-Lauf.
- [ ] Vollständige fachliche Paket-/Vertrags-/Zahlungsabwicklung, Übersetzungen aller Bestandstexte und Staging-Abnahme offen.
- Details: [RELEASE_202.md](RELEASE_202.md).

**Version 2.0.1 – neue Teilpunkte:**

- [x] Web-Fotooperationen Ersetzen/Hinzufügen/Entfernen im Quellcode; serverseitige 1–6-Grenzen und Konfliktschutz erhalten. Neue Browser-Smokes auf Mobil und Desktop bestanden.
- [x] Tokenfreier Erstupload hinter `rulePhotoWritesEnabled`: Grant fixiert Abrufmodus; neue und Legacy-Sitzungen mit Doubles geprüft.
- [x] Demo-URL-Migration mit Dry-run, Eigentums-/Bucketprüfung, Generation/Metageneration und Wiederaufnahme nach Metadata-Fehler mit Doubles geprüft. Kein produktiver Abrufwechsel; Inventur erkennt nicht referenzierte Dateien.
- [x] Paginierte Benutzerliste, Kontosuche (exakte UID), Sperrübersicht, Händlerliste und rollengetrennte Auditaktionen rollenbeschränkt; serverseitig auditierte Händlerentscheidungen mit Begründung, Eigenfreigabe- und Sperrprüfung. Backend-Doubles bestanden.
- [x] Demo-Löschung: Restdatenprüfung, betroffene Checkpoints zurücksetzen, Auth erst nach erfolgreicher Prüfung entfernen; mit Doubles geprüft.
- [x] Elf neue Schlüssel je 14 Sprachen (154 Einträge), Web/Android-Abgleich.
- [x] Gesamter Offline-Lauf Exit-Code 0, 40/40 Node-Tests, 8/8 Browser-Smoketest-Skripte; vier HTTP-Tests durch Browser-Richtlinie blockiert.
- [x] Manuelle Backend-Allowlist mit Funktions-Exporten abgeglichen; fehlende Medien- und Admin-Endpunkte ergänzt, kein Deploy.
- [ ] P0: Echte Emulatorprüfung der neuen Regeln, Callables, Uploads/Migration und Händlerentscheidungen; neue Flags erst danach in Staging aktivieren. Legacy-Direktfreigaben erst nach Client-Rollout sperren.
- [ ] P0: Produktive Löschung weiterhin nicht implementiert/freigegeben; umfassende Aufbewahrung, asynchrone Schreiber, Suchindex/Backups und Betriebskontrolle offen. Demo-Single-Worker only.
- [ ] P0: Altbestand/Share/Suchindex/Cache-Migration und Zugriff auf echte Storage-Bilder prüfen; verwaiste Fotos separat inventarisieren/widerrufen.
- [ ] Vollständige Administration (u.a. weitere Händleraktionen, umfassende Native-UI und Betriebsabnahme) und sprachliche Vollständigkeit offen.
- [ ] Node-22-Lockfile und Gradle-Wrapper: Registry bzw. Download-DNS weiterhin blockiert. Android- und Firebase-Gesamtprüfung offen.
- Details: [RELEASE_201.md](RELEASE_201.md).

**Version 2.0.0 – neue Teilpunkte:**

- [x] Serverseitige Fotooperationen Hinzufügen/Entfernen/Ersetzen; Grenzen, Titelbild, Notizen, Konflikte, Bereinigung mit Doubles geprüft.
- [x] Tokenfreie Speicherung bearbeiteter Fotos optional über `rulePhotoWritesEnabled` (standardmässig aus), kanonische URL und keine Token-Metadaten im Double geprüft. URL-Validierung Web/Kotlin separat geprüft.
- [x] Lösch-Tombstone gegen reguläre Moderatoren-Freigabe geschützt; Offline-Test bestanden.
- [x] Neue Medienbeschriftungen: drei Schlüssel in 14 Sprachen (42 Einträge), Web/Android-Abgleich.
- [ ] Native Medieneditoren für Fahrzeuge und Firmenbilder sind im Quellcode integriert; Android-Gesamtkompilierung, Gerätetest, Auth-/Picker-Lebenszyklus und echte Firestore-/Storage-Regeltests offen.
- [ ] Tokenfreier SDK-Abruf Web/Android: CORS, App Check, Gast-/Eigentümerzugriff und Sperren in Staging prüfen. Neuer Storage-Regeltest vorhanden, nicht ausgeführt.
- [ ] Initialupload-Pipeline, Altbestand und alle betroffenen Clients/Index/Share-Metadaten migrieren; Token-Widerruf, Cache und Rollback in Staging prüfen. Kein produktiver Abrufwechsel.
- [ ] Vollständige Admin-Konsole, Händlerpakete, produktive Löschkaskade und Sprachvollständigkeit aller Texte weiterhin offen.
- [x] Node-Double-/PWA-Regression 36/36 bestanden, neue Kotlin-Medien-Hilfsfunktionen separat bestanden.
- [ ] Browser-Smoke-Tests: Chromium-Binary fehlt.
- [ ] Build- und Firebase-Emulator-Blocker weiterhin offen. Vollständiger kombinierter Lauf beim Kotlin-Schritt zeitbegrenzt; siehe [RELEASE_200.md](RELEASE_200.md).

**Version 1.9.9 – neue Teilpunkte (Offline-Doubles):**

- [x] Fotoersetzung: Eigentümer, Sperre, veraltete Bildliste, unveränderlicher Objektpfad, nachgelagerte Bereinigung. Firebase- und native Abnahme offen.
- [x] Firmenlogo und zwei Firmenfotos: Freigabe, erlaubte Slots, Grössenlimit, einzelnes Entfernen; keine Storage-Downloadtokens. Native Implementierung und echte Regeltests offen.
- [x] Demo-Löschung mit Checkpoints; simulierten Storage-Abbruch und Wiederaufnahme geprüft. Keine produktive Löschung.
- [x] Demo-Tokenwiderruf: Dry-run, Produktionsverweigerung, Generation und Metageneration mit Doubles geprüft. Kein produktiver Abrufwechsel.
- [ ] Echte Emulator- und HTTP-Browsertests der neuen Funktionen; sichere Abrufmigration, Android-Foto- und Händler-Medien-UI, vollständige Admin-Konsole und Sprachabnahme.

**Ergänzte, lokal geprüfte Teilpunkte (1.9.8):**

- [x] Transaktionale Sperrprüfung bei Uploadreservierung, Fotoabschluss und Meldung durch statische Prüfung; Verweigerung vor Upload/Quota/Meldung mit Doubles getestet.
- [x] Demo-Foto-Tokeninventur: Risikoklassifikation, Pagination, Produktionsverweigerung und keine Tokenwerte in der Ausgabe mit Doubles geprüft. Keine Migration.
- [x] Offizielle Gradle-8.9-Checksums ermittelt; Kandidaten-Workflow und Shell-Syntax geprüft. Tatsächliche Wrapper-Erzeugung bleibt blockiert.
- [x] Vollständige lokale Offline-Regressionskette und sechs Browser-Smoketests bestanden. Vier HTTP-Browsertests blockiert.

## Phase 1 — Technische Stabilisierung

- [x] Quellarchiv und Versionsmetadaten prüfen; bestehende Funktionen/Dateien übernommen.
- [x] Web-Staging-Build, JavaScript-/Python-Syntax, JSON/XML und Katalogkonsistenz lokal prüfen.
- [x] Gemeinsame 18 Suchfelder (Web/Android/Server) und Suchnormalisierung offline testen.
- [x] Kotlin-JVM-Hilfsfunktionen, Datenexportgrenzen und Designkontraste testen.
- [x] Lokale Web-Speicherfehler und Suchantwort-Rennen mit Offline-Tests prüfen.
- [x] Keine automatischen APK-/Deployment-Trigger; Dokumentation/Changelog aktuell.
- [ ] P0: Node-22-kompatiblen Lockfile mit `npm ci --engine-strict` und Backendtests reproduzieren. Registry-Zugriff erforderlich; isolierter Kandidatenlauf vorhanden, hier mit EAI_AGAIN abgebrochen.
- [ ] P0: Offiziellen Gradle-8.9-Wrapper mit verifiziertem Distributionschecksum erzeugen und einchecken; keine Attrappe. SHA-256-Werte im Erzeugungsskript vorhanden; JAR fehlt weiterhin.
- [ ] P0: Android API 35 und JDK 17/Gradle 8.9: `:app:compileDebugKotlin :app:testDebugUnitTest :app:lintDebug` erfolgreich durchführen (kein Packaging).
- [ ] Fehlerbehandlung, Lebenszyklus, Kontowechsel, Navigation und tiefergehende Modularisierung auf echten Geräten abnehmen; MainActivity und app.js noch gross.

## Phase 2 — Sicherheit und Datenschutz

- [x] Offline-Tests für Eigentümertrennung, re-auth, Exportgrenzen, Rollen und Vier-Augen-Verfahren.
- [x] Schutz vor Händler-Eigenfreigaben im Quellcode erhalten; zusätzlicher Preisalarm-Opt-in und Moderationsschutz im Quellcode.
- [ ] P0: Firestore-/Storage-Regeln, neue Preisalarmregeln, App Check und alle serverseitigen Funktionen in `demo-limba`-Emulatoren vollständig ausführen. Aktive Produktionsregeln später separat und nur nach Freigabe vergleichen.
- [ ] P0: Staging mit getrenntem Projekt, Testkonten und App-Check-Providern konfigurieren; gestufte Aktivierung auf beiden Clients abnehmen.
- [ ] P0: Löschkaskade, wiederholbare Wiederaufnahme, Sperrung sämtlicher Schreibwege, Freigabe durch zwei unabhängige Administratoren, Aufbewahrung, Backups und Drittbetroffenheit prüfen. Produktionslöschung weiterhin nicht aktiviert; Demo-Skript bleibt lokal beschränkt.
- [ ] Persönlichen Datenexport Web/Android mit realen Testdaten und grosser Datenmenge prüfen, einschliesslich neuer Preisalarm-Einstellung; Datenvollständigkeit und Speicherort prüfen.
- [ ] P0: Alte Foto-Downloadtokens inventarisieren, private/pausierte/moderierte Bilder auch bei direkt bekannten URLs sperren, clientkompatible Token-/Abrufmigration und Cache-Rückstände prüfen. Regeländerungen allein lösen Token-Zugriff nicht. Demo-Inventur und Demo-Widerruf vorhanden; produktive Migration und Abrufumstellung fehlen.
- [ ] Rollenbasierte Adminoberfläche, Benutzer-/Händler-/Meldungsverwaltung, Sperren, vollständige Protokollierung und Missbrauchsschutz end-to-end abnehmen. Admin-Konsole teilweise implementiert.
- [ ] P0: Datenschutztexte, Aufbewahrungs-/Löschkonzept und gesetzliche Anforderungen rechtlich prüfen; Übersetzungen fachlich freigeben.

## Phase 3 — Fahrzeugmarktplatz und Suche

- [x] 1'205 synthetische Fahrzeuge, drei Sortierungen, Cursor und seltene Treffer in Offline-Tests prüfen; 18 Filterfelder konsistent.
- [x] Bestehende Fotosortierung und Titelbildwechsel mit Browser-/Backend-Doubles prüfen.
- [x] Preisverlauf erhalten; neue freiwillige Preisalarm-Pagination, Duplikatschutz, Opt-in/Opt-out, Sperr-/Moderations-/Preisprüfungen mit Doubles testen.
- [ ] P0: Firestore-Server- und alternative Elasticsearch-Suche in Staging mit Indizes, Cursor/Filtergrenzen, Kosten- und Lastmessung prüfen. Legacy-Suche bleibt bis Freigabe auf 300 begrenzt.
- [ ] Preisalarme in echten Emulatoren, Opt-out unter Parallelität und mehr als 100 Favoriten testen. Collection-Group-Scan ist begrenzt, aber für grosse Datenmengen noch nicht skalierungsabgenommen; global standardmässig deaktiviert.
- [ ] Separaten FCM-Preisalarm mit eigener Zustimmung nur bei gewünschter Freigabe implementieren (derzeit nur Postfach).
- [ ] Neue Bilddateien sicher austauschen/hinzufügen/entfernen (keine In-place-Überschreibung, Generation/Transaktionsschutz, sichere Aufräumung), Foto-Tokenmigration und Speicherabrechnung testen. Ersetzen in Web/Backend sowie Hinzufügen/Entfernen im Backend und native Android-UI implementiert; globale Freigabe aus; Web-Hinzufügen/Entfernen in 2.0.1 ergänzt; native Geräteabnahme und echte Storage-Abnahme offen.
- [ ] Motorenkatalog vertiefen, Modell-/Varianten- und Motordaten amtlich/inhaltlich verifizieren.
- [ ] Umkreissuche, Inseratentwürfe, Wiederherstellung, Vorschau, Bearbeiten/Löschen/Pausieren/Verkaufen end-to-end prüfen; Web-Vorschau erweitert; native Abnahme offen.
- [ ] Preisalarme, Favoriten auch ausserhalb der ersten Suchseite und Geräte-Sync mit echten Firebase-Daten prüfen.

## Phase 4 — Design und Benutzerfreundlichkeit

- [x] Bestehende visuelle Assets unverändert übernommen; Web-/Android-Farbwerte und Kontraste offline geprüft.
- [x] Web-Layouts 320/390/820/1440 px und 14 Sprachen im Offline-Browser prüfen.
- [x] Bestehende Swipe-, Fokus-/Tastatur-, Datenschutz-, Foto- und Chat-Smoketests prüfen.
- [x] PWA-Manifest, Service-Worker-Simulation, Offline-Seite und datensparsamen Cache offline prüfen.
- [x] 23 neue explizite Texte pro Sprache (322 Einträge) zwischen Web und Android vergleichen; keine stummen Fallbacks für diese Schlüssel.
- [ ] P0: Echter HTTP/CSP-Browserregressionstest und Service-Worker-Registrierung/Installation auf Mobil und Desktop.
- [ ] Native visuelle Prüfung aller Ansichten, Dark/Light/System, Schriftvergrösserung, Tablet, Animationen, Eingabefelder, Fokus und TalkBack.
- [ ] Vollständige Übersetzungsprüfung aller bestehenden und neuen Datenschutz-/Admin-/Fehlertexte inkl. muttersprachlicher und juristischer Kontrolle.
- [ ] Vollständiger Accessibility-Audit und Gerätetests aller Kernabläufe.

## Phase 5 — Händler, Kommunikation und Limba-Funktionen

- [x] Händlerstatistik-Doubles: 7/30 Tage, nur eigene freigegebene Konten, Rückwärtskompatibilität.
- [x] Chat-Doubles: Sequenz, monotone Lesebestätigung, Fremdzugriff, wiederholte Anfragen und ältere Nachrichten.
- [x] Push-Doubles: gelesene Chats und gesperrte Konten; Preisalarme nutzen den Suchtreffer-FCM-Kanal nicht.
- [x] Borderless-Rechenformel und Eingabegrenzen Web/Kotlin; manuell eingegebene Raten, keine verbindlichen Tarife.
- [ ] Händlerfreigabe, Firmenprofile, Fahrzeugbestand, Tagesstatistiken und getrennte Konten real testen. Firmenlogo und zwei Firmenfotos in Web/Backend sowie native Android-UI ergänzt; Android-Kompilierung, Emulator-Abnahme und Händlerpakete weiterhin offen.
- [ ] Zwei Testkonten: kompletter Chatverlauf, Reconnect, parallele Sends, ältere Nachrichten, Lesestatus, Sperren, Reports, Zustellung und Push-Opt-out. Archivnavigation über bisherige Sitzungsgrenze offen.
- [ ] Showroom, Vehicle Pass, Performance, Garage, Drive und Borderless vollständig auf Web und echten Android-Geräten abnehmen. Vehicle Pass bleibt Verkäuferangabe, keine externe Historienprüfung.
- [ ] Borderless länderspezifische Tarife nur nach amtlicher Prüfung und gesonderter fachlicher Freigabe.

## Phase 6 — Release und Betriebsfreigabe

- [x] Lokaler Preflight meldet die Buildblocker statt eine falsche Freigabe zu erzeugen.
- [x] Verfügbare Offline- und Browser-Smoketests erneut ausführen; fehlende Voraussetzungen explizit protokollieren.
- [x] Vollständiges Quellcode-ZIP, README, CHANGELOG und QA-Berichte bereitstellen; keine APK/kein Deploy.
- [ ] P0: Alle nicht ausgeführten bzw. umgebungsbedingt blockierten Tests in sauberer CI grün (Firebase, Backend, Android, HTTP/CSP/PWA).
- [ ] P0: Staging-End-to-End-Tests für Registrierung, Verifizierung, Inserate, Foto-Upload, Moderation, Suche, Chats, Push, Preisalarme, Datenschutz und Händler.
- [ ] Lasttest mit mindestens 1'000 synthetischen Fahrzeugen auf echtem Staging, Messung von p50/p95, Lese-/Speicherkosten, Index- und Job-Backlog, Android-Memory/Startzeit/Frame-Drops.
- [ ] P0: Backup/Restore mit Testdaten, Recovery-/Rollback-Plan, getrennte Rollen und Monitoring/Alarmierung prüfen.
- [ ] P0: Keine kritischen Sicherheitsbefunde, Rechtsprüfung und dokumentierte manuelle Release-Freigabe.
- [ ] APK erst nach ausdrücklichem separatem Auftrag; produktiver Deploy separat freigeben. Keine Freigabe durch blosses Ankreuzen.

- Firebase-Zwischenlauf 49605668140: Legacy-Sechs-Foto-Update weiterhin über Ausdrucksbudget. Metadaten-Update verlangt unveränderte Bildliste und Titelbild, vollständige Metadaten-/Foto-Detail-/Batterievalidierung und gültige Bildform; URL-Regex bleibt bei Ersterstellung, Fotoänderungen nur über bisher abgesicherten Serverpfad. Keine neue Bild-URL durch Client-Update zulässig. Bestehende unveränderte Legacy-URLs werden nicht erneut regex-geprüft. Sicherheitsregression für sechs Fotos und ungültige Änderungen erweitert. Abschluss-CI ausstehend.

### Ergänzende optionale KI-Textfunktion

Eigene Inseratbeschreibung übersetzen oder sprachlich überarbeiten: separate Freigabe `limbaAiTextEnabled` (standardmässig aus), Konto muss Eigentümer sein, exakter servergeprüfter Quelltext (15–1500 Zeichen) vor Versand sichtbar, ausdrückliche Einwilligung je Anfrage, keine automatischen Chat-/Dokumentzugriffe. Heuristischer Kontakt-/Identifikatorfilter, Nutzer bestätigt keine persönlichen/vertraulichen Angaben; keine Garantie vollständiger PII-Erkennung. Ausschliesslich dieser bestätigte Text, Zielsprachcode und Aufgabe werden an den separat provisionierten Provider geschickt; keine UID, IDs oder andere Daten. Strukturierte Antwort, max. 700 Ausgabetokens, 12s Timeout, Zahlensignatur muss unverändert bleiben; semantische Faktentreue nicht automatisch beweisbar, daher ausschliesslich als manuell zu prüfender Entwurf, niemals automatisch veröffentlicht. Gemeinsam genutzte paid-Quota. Vier neue Texte in 14 Sprachen (insgesamt 27). Kein Live-Provider-Aufruf, keine Keys, kein Deploy. Vor Freigabe Datenschutz-/Vertragsprüfung, Quellen-/Sprachqualität und echte Geräte-/Provider-Tests erforderlich.

### Ergänzende Prüfung

Zwischen-CI dbca277: Android 49606276689 und Web 49606276094 grün; Firebase 49606275933 bestätigte Legacy-Sechs-Foto-Erstellung und -Änderung, aber Ausdruckslimit bei atomarer vorbereiteter Sechs-Foto-Erstellung. Doppelte Grant-Existenz-/Feldzugriffe vereinfacht; identische Besitz-, Ablauf-, Verbrauchs- und exakte URL-Listenbedingungen bleiben. Maximalkonfigurations-Test enthält jetzt zusätzlich Garantie. Neue QA erforderlich. Fahrzeugfragen wählen belegte Inseratfelder über begrenzten mehrsprachigen Wortschatz; unbekannte Fragen/fehlende Werte werden nicht beantwortet. Zwei weitere Texte (29 insgesamt) in 14 Sprachen; Parser-Regressionen ergänzt. Keine APK, kein Deploy.

- Web-Zwischenläufe 49609117620 (doppelte Testvariable) und 49609612058 (IDs als Objekte behandelt) korrigiert; Deck nutzt direkt IDs, Duplikate und entfernte Inserate ausgeschlossen. Android/Firebase des Kernstands 568ecce grün. Kontowechsel schliesst Drive-Einstellungen; Undo stellt nur den betroffenen Historieneintrag wieder her. Abschluss-QA ausstehend.

### Nachtrag 2.8 – KI und Regression

Limba AI erkennt zusätzlich ausdrückliche Leistungs-, Hubraum-, Batterie- und Verbrauchsgrenzen mit Einheiten sowie erkannte Allrad-Begriffe ausschliesslich als Verkäufer-Ausstattungstextfilter (kein verifiziertes Antriebsfeld). Mehrsprachige Alias-/Negationsbehandlung ergänzt; keine freie Interpretation oder externe Aktivierung. Explizite Filter dürfen durch das externe Modell nicht stillschweigend entfernt werden. Drive-UI-Browserfixture und Datenschutzexport/-Löschantrag-Regression ergänzt. Empfehlungen aus geladenen Daten, keine vollständige Marktabdeckung; bezahlte Platzierungen nicht implementiert/aktiviert. Abschluss-CI gesondert prüfen.

### Ergänzung Limba AI und QA

Motorisierungsvergleich von 2–4 zuvor ausgewählten eindeutigen Inseraten: serverseitige Autorisierungs-, Status- und Moderationsprüfung, nur vorhandene Motor-/Ausstattungsfakten, keine erfundenen Daten, kein externer Aufruf. Lokalisierte allgemeine Begriffsdefinitionen (PS, kWh, Verbrauch, Allrad) als getrennte generische Wissensquelle in 14 Sprachen. Acht neue Übersetzungsschlüssel. Falsche Cabrio-/Coupé-Aliaszuordnung entfernt; PS-Grenzen nicht als HP-Grenzen interpretiert. Drive-Browserfixture verwendet echten isolierten Browser-Origin; lokaler Storage-Zugriff abgesichert. Zwischen-CI 2e11730: Android 49609966446, Web 49609966506, Firebase 49609966438 bestanden. Abschluss-CI und echte Geräte-/Provider-/Staging-Abnahme offen. Keine APK/Versionserhöhung/Live-Flag/Deploy.

- Firebase 49610347171: Syntaxfehler nicht quotierter numerisch beginnender Allrad-Aliasschlüssel korrigiert; NFKC-Hubraum-Einheit cm³/ cm3 vereinheitlicht und Tests ergänzt. Web 49610347107 und Android 49610347023 grün. Neue Abschluss-CI erforderlich.

### 2.9 – Motorreferenzen und Fotoentwurf-Bereinigung
- Offline-Motorreferenz: 50'242 Quellzeilen, 5'680 exakte Hersteller-/Modellschlüssel und 9'322 aggregierte Motor-/Kraftstoffvarianten (US-Modelljahre 1984–2027), EPA/DOE FuelEconomy.gov, fixierter öffentlicher Datenmirror (b5607b3268ec131e6e3af15acc96e6408b810b3f). Exakte Hersteller-/Modell-/Jahresabfrage in Web/PWA und Android-Inseratsformular; gerundete Liter, Zylinder (falls vorhanden), originale Kraftstoffbezeichnung. Keine automatische Übernahme, keine VIN-/EU-Typzuordnung, keine erfundenen Motorcodes. US-Abdeckung ist ausdrücklich kein vollständiger weltweiter Katalog; fehlende Daten bleiben offen.
- Lokale Fotoentwürfe: Bereinigung beim Verwerfen bzw. bereits veröffentlichten Entwurf mit korrekter Entwurf-ID; IndexedDB-Browsertest für Konto-/Entwurfstrennung, Schreibschutz-Guard und Löschung. Keine zusätzlichen Cloud-Dienste, Flags unverändert aus.
- CI-Nachweis: Radar-Sammel-Push c0e34a0: Android 49621456747, Web 49621456642, Firebase 49621456689 erfolgreich. Upload-Wiederaufnahme 631a1e7: Android 49621953982, Web 49621954025, Firebase 49621953993 erfolgreich. Fotoentwurf c5a8f90: Firebase 49622603506 erfolgreich; weitere Läufe zum Dokumentationszeitpunkt noch nicht abschliessend bewertet. Neue Änderungen benötigen eigene QA.

### 2.9 – Web-Preview-Regressionskorrektur
- Web-QA 49622603242 (c5a8f90) fehlgeschlagen: neuer `export async function` im klassischen Offline-Preview-Skript nicht durch vorhandene Umwandlung erfasst. Export-Transformation um asynchrone Funktionen erweitert, keine Testdeaktivierung. Motorreferenz-UI zusätzlich im Browser-Inseratsablauf geprüft; Android-Zeilenumbrüche korrigiert. Native QA 49622603375 und Firebase 49622603506 desselben Commits erfolgreich. Neue CI-Bestätigung erforderlich.

### 2.9 – Bestätigte QA bei Wiederaufnahme (16.12.2026)
- Geprüfter main-Stand `d1a2402`: Android [49623764603](https://github.com/raiirajet/Luma/actions/runs/49623764603), Web [49623764583](https://github.com/raiirajet/Luma/actions/runs/49623764583) (56/56 Node-Tests und Browserregression), Firebase [49623764446](https://github.com/raiirajet/Luma/actions/runs/49623764446) (48/48 Functions-Tests) erfolgreich; keine Skips in den genannten Testberichten. Historische Web-Fehler 49622603242 und 49623597985 durch nachfolgende grüne QA abgelöst.
- Fünf zuvor offene Codespaces-Prebuilds 49619054189, 49618588999, 49617848642, 49617059822 und 49616864020 erfolgreich abgeschlossen; interaktiver Codespace-Start separat offen.
- [Phase-2-Abnahmebericht](https://github.com/raiirajet/Luma/blob/main/docs/LIMBA_3_PHASE2_ACCEPTANCE.md) aktualisiert; vollständige Funktions-/Geräte-/Live-Abnahme bleibt offen. Dieser Nachtrag ändert nur Dokumentation; neue QA separat prüfen. Version 2.0.3 / Build 28 unverändert. Keine APK, kein Deploy, keine Live-Freigabe, Phase 3 nicht begonnen.

### 2.9 – Radar-Historie, lokaler Fotoexport und Motorreferenz-Vorbereitung (16.12.2026)
- Ausgangscommit `28e692d`: [Android 49730258352](https://github.com/raiirajet/Luma/actions/runs/49730258352), [Web 49730258302](https://github.com/raiirajet/Luma/actions/runs/49730258302) und [Firebase 49730258305](https://github.com/raiirajet/Luma/actions/runs/49730258305) erfolgreich; auch zwölf QA-Läufe der vier davor geprüften Dokumentationscommits erfolgreich.
- Radar-Pagination: Web/PWA und Android zeigen die neuesten 100 Meldungen live, ältere Seiten nur auf ausdrücklichen Abruf (100 sichtbare Dokumente plus ein Lookahead, serverseitig, Firestore-Dokument-Cursor statt Zeitstempel allein). Konto-/Ansichts-/Callback-Guards, Wiederholung bei Fehler, Rückkehr zur Live-Seite. Historische Seiten sind bewusst Momentaufnahmen, keine globale Snapshot-Garantie bei gleichzeitigen Änderungen; Gruppen können über Seiten verteilt sein. Badge bleibt auf den neuesten 100 Meldungen begrenzt. Keine neue Collection, keine Regeln geändert. Zusätzliche Reads nur für Cursor-Lookahead/ausdrücklichen Abruf; nicht live gemessen. Tests für Cursor-Grenze und autoritative Dokument-ID ergänzt. Radar-Basiscommit `784d8df` QA Android 49730887615, Web 49730887589, Firebase 49730887567 erfolgreich; Folgecommit `d8ce1e1` Android 49731022660, Web 49731022698, Firebase 49731022573 ebenfalls erfolgreich.
- Datenschutz: separat auswählbarer Export eines lokal gespeicherten, nicht abgelaufenen Entwurfs-JPEGs über Browser-Download bzw. Android-Dokumentauswahl. Kein Cloud-Upload, keine Originalnamen, keine neue Speicherung. Konto- und Lebenszyklusprüfung vor Ausgabe; neuer Export liest gespeicherten Snapshot erneut, Android verwirft nicht gewählte Bytearrays. Web-JSON enthält lokale Snapshot-Metadaten mit `photosIncluded:false` bzw. Status unavailable, Android-JSON enthält diese Metadaten noch nicht; Fotos separat exportierbar. Kontolöschantrag invalidiert ausstehende lokale Exporte, bereits vom Nutzer gespeicherte Dateien bleiben in seiner Verantwortung. 1 neuer Text × 14 Sprachen, Browser-Isolations-/Lösch-/Export- und Übersetzungsregression ergänzt. Keine echte Geräte-/Downloadabnahme behauptet.
- Limba AI: eindeutige elektrische Reichweitenangabe bei erkannter Elektro-/Hybrid-Kraftstoffart und expliziter Mindestgrenze als `rangeFrom`; mehrdeutige oder nicht unterstützte Reichweitenlimits nicht als Kilometerstand umdeuten. Keine externe KI aktiviert oder aufgerufen; Regression ergänzt. Freier Dialog und reale Anbieter-/Sprachabnahme offen.
- Europa-Katalog: `tools/generate_eea_engine_reference.py` erzeugt separaten EEA-Snapshot aus lokal bezogenem, SHA-256-verifiziertem CSV mit finalen Datensätzen eines angegebenen Zulassungsjahres. Exakte Marke/Modell-Schlüssel, Hubraum cm³, Leistung kW, Quell-Kraftstoff, deterministische Deduplizierung; fehlende Felder bleiben null. Zulassungsjahr ist kein Modelljahr; keine Motorcodes/Zylinder erfunden. Synthetische Testfixture in Web-QA ergänzt (nicht im Fahrzeugbestand). Quelle EEA CO2 passenger cars: https://www.eea.europa.eu/en/datahub/datahubitem-view/fa8b1229-3db6-495d-b18e-9c9b3267c02b/download . **Offen: echter offizieller CSV-Import, EU-Snapshot und Client-Anbindung.** US-Snapshot unverändert.
- Technischer Zwischenstand, keine vollständige Phase-2-Abnahme. Abschluss-QA auf neuem HEAD und übrige Geräte-/Live-FCM-/WCAG-/Staging-/IAM-/Index-/Provider-/Last-/Kostenprüfungen offen, ebenso Byte-Teilupload und weitere im Abnahmebericht genannte Lücken. Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy, keine neuen Branches, keine Live-Flags, Phase 3 nicht begonnen.

### 2.9 – EEA-Integration vorbereitet, native Datenschutz- und Upload-Härtung (16.12.2026)
- Erneute Prüfung der 26 fachlichen/Dokumentations-Zwischencommits seit Arbeitsblock 2.9: keine neue fehlgeschlagene Prüfung beim Abruf festgestellt; ältere Radar-QA und Web-Fotoexport vollständig grün. `cdd29c6`: Android 49731125689, Web 49731125610, Firebase 49731125623 erfolgreich. Nativer JPEG-Export `dd9e7a8`: Android 49731201078, Web 49731201243 erfolgreich, Firebase 49731201164 noch ausstehend. Ausgangs-HEAD `b5f8bdc`: Android 49731676612, Web 49731676523, Firebase 49731676554 beim Abruf queued. Nicht alle Runs abgeschlossen; neue QA separat prüfen.
- EEA: offizieller finaler Zulassungsdatensatz 2024, https://sdi.eea.europa.eu/catalogue/srv/api/records/5018ec17-2348-4c92-8761-6f2377bbd1c0?language=eng ; EEA Discodata dokumentiert Jahr 2024 und Status F in [CO2Emission].[latest].[co2cars]. DNS-/Netzwerkabruf aus Arbeitsumgebung nicht verfügbar, auch direkte API-Abfrage nicht abrufbar. Keine echte CSV oder Quellenprüfsumme erhalten; kein EU-Datensatz installiert. Neue optionale `eea-engine-reference.js` und native Asset-Anbindung, getrennte Quellen-/Zulassungsjahr-Beschriftung, exakter Make/Model/Year-Lookup, keine automatische Übernahme in Inserate. Ohne Snapshot keine EU-Werte. Installationsskript `tools/install_eea_engine_reference.py` erzeugt aus lokal bezogenem CSV mit aufgezeichneter SHA-256 denselben Snapshot auf Web und Android, lehnt stilles Überschreiben ab. Aufruf nach tatsächlichem Download: `python3 tools/install_eea_engine_reference.py /pfad/eea-final.csv --sha256 <tatsaechlicher SHA-256> --registration-year 2024`. Hash allein bestätigt Integrität, nicht die Herkunft; Quelle und Datei unabhängig prüfen. Eine Jahresdatei ist kein vollständiger europäischer Katalog. Datenimport, echte Referenztreffer und manuelle Geräteabnahme bleiben offen. US-Katalog unverändert. Zwei neue Texte je 14 Sprachen; Paritäts-/Lookup-Tests mit synthetischer Fixture (nicht im Fahrzeugbestand).
- Android-Datenschutzexport: lokaler JSON-Feldsatz `localDraftPhotoSnapshot` mit Entwurf-ID, savedAt/expiresAt, Anzahl und photosIncluded:false; kein Foto-Binärinhalt in JSON. Aufbereitung ausserhalb UI-Thread, Kontoschutz, Bytearrays nach Metadatenextraktion überschrieben. Separate JPEG-Ausgabe bleibt vorhanden. Kein vollständiger Geräteexport oder garantierte systemweite Löschung behauptet.
- Native Foto-Uploads: erneute Prüfung des aktuellen Accounts nach Aufbereitung, vor Callable, bei Reservierungsantwort und vor Veröffentlichung; vorbereitete Bytearrays bei Abbruch/Reservierungsfehler/Abschluss überschrieben. Keine Änderung an Serverregeln oder Upload-Grant. Wiederaufnahme weiterhin nur auf Fotoebene; Byte-Teilupload nicht implementiert. Keine Echtgeräte-/Netzunterbrechungsabnahme.
- Limba AI: explizite Reichweitenfragen in km fordern nicht zusätzlich den Kilometerstand an, russisch „пробег“ ohne Reichweitenhinweis als Laufleistung behandelt. Tatsächliche Inseratdaten und bestehende Limits/Flags erhalten, Regression ergänzt. Freier Dialog, vollständige Sprach-/Anbieterprüfung offen, keine kostenpflichtige KI aktiviert.
- Geänderte Fachdateien: MainActivity.kt, LimbaPrivacyExport.kt, LimbaFirebase.kt, app.js, build_preview.py, release-i18n.js, native release-i18n.json, functions/limba-ai.js und Tests. Neue Dateien: eea-engine-reference.js, tools/install_eea_engine_reference.py. Keine Assets gelöscht, keine Versionserhöhung, keine APK/AAB, kein Deploy, keine Live-Flags, keine neuen Branches. Phase 3 nicht begonnen. Phase 2 weiter nicht vollständig abgenommen; Abschluss-QA, echte EEA-Daten, Byte-Teilupload, Geräte-/FCM-/WCAG-/Live-Firebase-/IAM-/Index-/Staging-/Provider-/Last-/Kostenprüfungen bleiben offen.

### 2.9 – Reproduzierbarer EEA-Quellenabruf und Web-Buildkorrektur (16.12.2026)
- Ausgangs-HEAD `92a3e73`: Android 49733314595, Web 49733314599, Firebase 49733314590 beim Abruf queued. Repository-weiter main-Abruf: 129 queued, 20 in_progress (Codespaces), keine als failure gemeldeten Runs vom 16.12.2026. 30 letzte Commits zusätzlich einzeln geprüft; deren gemeldete QA noch queued. Kein Abschlussnachweis, keine Runs abgebrochen.
- Festgestellter Web-Buildblocker: `eea-engine-reference.js` fehlte in `scripts/stage_web.py` PUBLIC_FILES, obwohl app.js und Preview darauf zugreifen. Modul wird jetzt auch im versionierten Assetverzeichnis gestaged; QA prüft beide Pfade. Keine Produktionsworkflow-Änderung.
- EEA-Quellen-QA: `tools/acquire_eea_engine_reference.py` nutzt die dokumentierte Discodata-JSON-API und die offizielle finale 2024-Quelle (https://sdi.eea.europa.eu/catalogue/srv/api/records/5018ec17-2348-4c92-8761-6f2377bbd1c0?language=eng , https://discodata.eea.europa.eu/Help.html). Feste, nur lesende SQL-Projektion der technischen Felder ohne VIN, Status F, Jahr 2024, DISTINCT, deterministische Sortierung, vor/nach Count, Prüfung auf Duplikate, letzte leere Seite, Response-/CSV-/Manifest-Hashes, maximale Zeilen-/Responsegrenzen und begrenzte Retries. Keine unveränderliche Datenbankrevision zugesichert, da latest-View; Rohprojektion und Herkunft für Review sichern.
- Neue QA `.github/workflows/eea-source-qa.yml` läuft nur auf main bei Änderung des Erwerbsskripts/Workflows oder manuell. Nur contents:read, kein persistiertes Checkout-Credential, kein Push, keine Secrets, kein Firebase/Deploy/APK. Nach erfolgreichem Abruf ausschliesslich 7-Tage-Artefakt mit CSV, Herkunftsnachweis und Kandidatensnapshot. Codespaces: `python3 tools/acquire_eea_engine_reference.py --output /tmp/limba-eea-candidate`. Der Direktabruf hier scheiterte erneut an DNS; die QA ist noch nicht gelaufen. Keine echten EU-Daten installiert, keine Prüfsumme erfunden. Eine finale Jahresprojektion ist kein kompletter EU-Fahrzeugkatalog.
- Erst nach Prüfung des realen Artefakts: `python3 tools/install_eea_engine_reference.py /tmp/limba-eea-candidate/eea-final-2024-distinct.csv --sha256 ACTUAL_SHA256 --registration-year 2024 --provenance /tmp/limba-eea-candidate/provenance.json`. Tatsächlichen SHA-256 aus unabhängig überprüftem Artefakt einsetzen; optionaler Herkunftsnachweis wird gegen CSV und Abfrage geprüft und in beiden Assets vermerkt. Review und QA vor Commit, kein automatischer Import in produktiven Bestand. Offline-Regressionen für Seitenvollständigkeit, Duplikate, falsches Jahr, geänderten Count und Hash-Verknüpfung ergänzt (synthetische Testdaten, keine Inserate).
- Limba AI, Fotoverwaltung, Datenschutzexport und bisherige Upload-Wiederaufnahme auf Quellcodeebene überprüft; keine vollständige neue Geräte-/Live-QA verfügbar. Byte-Teilupload, echte EEA-Daten und übrige offene Blocker bleiben bestehen. Alle 14 Sprachen, Original-Assets, Firebase-Regeln und Version 2.0.3 / Build 28 bleiben unverändert. Keine APK, keine Live-Aktivierung, kein Deploy, keine neuen Branches, Phase 3 nicht begonnen. Zusätzliche CI-Minuten/Artefaktspeicher möglich; keine bezahlte KI.

### 2.9 – Wiederaufnahme über Stundenwechsel und Datenschutz-Regression
- Sichere Upload-Wiederaufnahme: zusätzlich zum aktuellen, aus Entwurf-ID, Revision, geordnetem Foto-Manifest und Stunde abgeleiteten Resume-Key optional den vorherigen Stundenschlüssel prüfen. Backend bevorzugt vorhandenen aktuellen Grant; nur noch gültiger, unbenutzter, kontoeigener vorheriger Grant mit exakt gleichem Manifest/Anzahl ist wiederverwendbar. Abgelaufenen vorherigen Grant nicht nutzen, bereits verbrauchten oder abweichenden lebenden Grant ablehnen. Keine Verlängerung der Gültigkeit, keine Änderung von Storage-/Firestore-Regeln, keine Quota bei Wiederverwendung. Maximal ein zusätzlicher transaktionaler Dokumentread je Anfrage mit vorherigem Schlüssel; reale Kosten nicht gemessen. Alte Clients bleiben kompatibel, alte Backends ignorieren den optionalen Schlüssel. Web/PWA und Android angepasst; Emulatorregression für gleiche Reservierung, bestätigten Slot, Quota, abweichende Manifeste und verbrauchte Grants ergänzt.
- Datenschutz-Browserregression erweitert: lokale Entwurfs-Metadaten ohne Binärbilder im JSON, ausdrücklicher Einzeldatei-Download, Bereinigung nach Löschantrag. Synthetische Testbytes, keine echten Nutzerdaten.
- Grenzen: keine Byte-Teilübertragung, keine Zusage identischer Neucodierung nach Neustart, keine Geräte-/Live-Abnahme. Limba AI weiterhin auf belegte Daten und vorhandene Opt-ins/Quotas begrenzt, keine neue KI-Aktivierung. EEA-Review-Workflow 49733963103, Web 49733962953, Android 49733963144, Firebase 49733962965 auf `5e62639` beim Abruf queued; neue QA gesondert prüfen. Keine APK, keine Versionserhöhung, keine neuen Branches, kein Deploy, Phase 3 nicht begonnen.


### 2.9 – EEA-Serverausfall und gezielte Härtung (16.12.2026)
- Ausgangs-HEAD `27f2b46`. Repositoryweiter main-Abruf vom 16.12.2026: 77 queued, 21 in_progress, ein failure; Statusmomentaufnahme vor neuem Commit, keine Laufabbrüche. Zwischenstand `0e72c92`: Android 49731583045, Web 49731583258, Firebase 49731583133 alle erfolgreich; `b5f8bdc`: Android 49731676612 und Web 49731676523 erfolgreich, Firebase beim ersten Abruf queued. Neuester Gesamtstand noch nicht abgenommen.
- EEA-Quellen-QA 49733963103 / Job 153206454012 beendet mit failure. Checkout und alle fünf Offline-Tests erfolgreich. Der offizielle Discodata-Endpunkt lieferte beim ersten COUNT trotz drei Versuchen HTTP 503 Service Temporarily Unavailable; Artefakt-Upload übersprungen, Artefaktliste leer. Kein echter Datensatz, keine Quellenprüfsummen erhalten. Externe Verfügbarkeit nicht durch Quellcode erzwingbar.
- EEA-Abruf: fünf Versuche mit 10/30/60/120 Sekunden Backoff statt drei kurzen Versuchen; Retry-After beachten, bei Aufforderung zu längerer Pause abbrechen, keine Wiederholung permanenter HTTP-Fehler, API-Fehlerantworten ablehnen. Keine Abschwächung der Vollständigkeits-/Herkunftsprüfung. Zwei zusätzliche Offline-Tests für 503, Retry-After und 400. Quellen-QA wird bei Änderung des Abrufskripts auf main erneut ausgelöst. Keine produktive Installation ohne tatsächliches geprüftes Artefakt.
- Limba AI: ausdrückliche, beschriftete Jahresgrenzen in mehreren unterstützten Sprachen erkennen; blosse Jahreszahlen, unzulässige oder widersprüchliche Bereiche nicht interpretieren; vorhandene Negations-, Kosten- und Freigabekontrollen bleiben. Regression ergänzt. Kein externer KI-Aufruf.
- Foto-Upload: beim finalen Grant-Update auch verbrauchte Reservierungen ablehnen, falls der Slot noch nicht bestätigt ist. Bereits bestätigte Slots bleiben idempotent. Keine Änderung der Storage-/Firestore-Regeln. Web-Datenschutz: lokalisierter Fallback bei fehlendem Entwurfsfoto ohne bereitgestellte Übersetzungsfunktion.
- Grenzen: echte EEA-Daten, vollständige AI-/14-Sprachen-/Geräte-/Live-/FCM-/WCAG-/IAM-/Index-/Staging-/Last-/Kostenprüfungen, freie Foto-Ausschnittwahl und Byte-Teilupload bleiben offen. Neue QA erforderlich. Version 2.0.3/Build 28, alle 14 Sprachen und Original-Assets unverändert. Keine APK, kein Deploy, keine neuen Branches, keine bezahlte KI-Aktivierung, Phase 3 nicht begonnen.


### 2.9 – Freie Foto-Ausschnittwahl und EEA-Quellenstatus (16.12.2026)
- Ausgangs-HEAD `7a6ec89`: repositoryweiter main-Abruf 65 queued, 19 in_progress, 4 failure. EEA 49736805684 / Job 153215760014: sieben Offline-Tests erfolgreich, fünf echte Abrufversuche mit HTTP 503, keine Artefakte. EEA 49733963103 gleicher Serverfehler. Web 49732998197 und 49732987208: fehlendes Modul im Staging, bereits in `5e62639` korrigiert; Folge-QA 49733962953 noch nicht abgeschlossen. Keine historischen Ergebnisse umgedeutet.
- Alternative offizielle Bezugswege: EEA Datahub https://www.eea.europa.eu/en/datahub/datahubitem-view/fa8b1229-3db6-495d-b18e-9c9b3267c02b/download und offizieller CSV-Datenviewer https://co2cars.apps.eea.europa.eu/ . Ausschliesslich 2024 final (Status F), vollständigen Export und Quellfelder/Dateiherkunft prüfen; keine 2025-Provisorien als finale Daten übernehmen. Offizieller Katalogdatensatz https://sdi.eea.europa.eu/catalogue/srv/api/records/5018ec17-2348-4c92-8761-6f2377bbd1c0?language=eng . Kein vollständiger tatsächlicher CSV-Datensatz verfügbar; keine Prüfsumme erfunden, keine Daten installiert. Bestehender manueller SHA-256-Installationspfad bleibt.
- Freie Ausschnittwahl für lokal ausgewählte Inseratfotos: vier unabhängig einstellbare Prozent-Ränder, Live-Vorschau, Bestätigung/Abbrechen, mindestens 5% verbleibender Bildbereich je Achse, 1%-Schrittweite. Web/PWA und Android. Orientierung vor Zuschnitt, Ausgabe weiterhin neu kodiertes JPEG, maximale Kante 1600px, bestehende Metadaten-/Grössenprüfungen und Kontowechsel-/Entwurfs-Guards. Kein direkter Remote-Zuschnitt veröffentlichter Fotos, keine Änderung der Serverregeln. Vier neue Texte in allen 14 Sprachen. Native Geometrie-, Web-Bilddekodierungs- und Übersetzungsregressionen ergänzt; Geräte-/Tastatur-/TalkBack-/UI-Abnahme noch offen. Bewusste technische Entscheidung: Prozentregler statt Ziehrahmen, keine zusätzliche Bibliothek.
- Limba AI, Datenschutzexport und Upload-Wiederaufnahme bleiben mit bisherigen Korrekturen erhalten; vollständige freie KI-Unterhaltung, sichere Byte-Teilübertragung, Remote-Fotobearbeitung und weitere Geräte-/Live-/Provider-/Kostenprüfungen offen. Keine APK/AAB, keine Versionserhöhung (2.0.3/28), keine neuen Branches, kein Deploy, keine kostenpflichtige KI-Aktivierung, Phase 3 nicht begonnen. Neueste QA separat prüfen.


### 2.9 – Web-Crop-Regression, offizieller EEA-Tabellenstand und Remote-Fotooperationen (16.12.2026)
- Ausgangs-HEAD `95520dd`: Android 49738216840 und Firebase 49738216666 erfolgreich; Web 49738216645 fehlgeschlagen in tests/web_mvp.py Zeile 139: erwartete alten automatischen 4:3-Zuschnitt statt neuer Regler/Bestätigung. Test aktualisiert: Abbrechen, unveränderte Abmessungen, vier konkrete Ränder, Bestätigung, 420x480 nach Drehung, Beschreibungserhalt. Neue QA offen. Frühere Web-Läufe 49736805786, 49734238915, 49733962953 erfolgreich, Stagingfehler behoben. Repositoryweiter Abruf 0 queued, 1 in_progress (API-Liste leer, Identität nicht verifiziert), 18 historische failures, davon 16 Web und 2 EEA. Die 14 älteren Staging-Fehlerläufe ausser den bereits untersuchten zwei nicht einzeln anhand Logs erneut klassifiziert; kein alter Run umgedeutet.
- EEA: 49736805684 und 49733963103 failure HTTP 503; keine Artefakte. Amtliche Metadaten (DOI 10.2909/5018ec17-2348-4c92-8761-6f2377bbd1c0, publiziert 30.07.2026) nennen explizit [CO2Emission].[latest].[co2cars_2024Fv30]. Erwerbsskript nutzt diese versionsspezifische Tabelle statt jahresübergreifender View, weiterhin nur Status F/Jahr 2024, vollständige Count-/Seitenprüfung. CC-BY-4.0 und DG-CLIMA als Rechteinhaber im Erwerbs-/Installationsnachweis. Kein Datensatz installiert, erneuter read-only EEA-QA-Lauf; Erfolg nicht garantiert, gleicher API-Host. Offizieller CSV-Viewer bleibt alternative manuelle Quelle.
- Remote-Fotos: serverseitige 90-Grad-Drehung und mittiger 4:3-Zuschnitt auf bestehenden, dem Eigentümer zugeordneten Storage-Objekten. Bestehendes replaceListingPhoto-Callable, zusätzliche standardmässig nicht aktive Freigabe photoTransformEnabled, requirePipeline und photoReplacementEnabled bleiben Voraussetzung. Nur kanonischer eigener Pfad aus der erwarteten Bildliste, keine fremden URLs/Client-Binärdaten; Generation-pinned bounded read, MIME-/Grössenprüfung, Sanitizing und JPEG-Neukodierung, neue UUID-Datei, erneute Autorisierung und Bildlisten-Konfliktprüfung im Commit, bestehende Bereinigungsjobs. Slot/Bildbeschreibung bleiben erhalten; Nutzer muss Inhalt nach Bearbeitung prüfen. Web/PWA und Android zeigen Aktionen nur bei Freigabe. Keine neue öffentliche Storage-Regel, kein produktiver Flagwechsel. Neue Tests für Bildgeometrie, Generation, Grenzen, Metadaten, Slot und Konflikt. Keine echte Storage-/Geräteabnahme. Freie Remote-Ränder (im Gegensatz zur lokalen freien Ausschnittwahl) noch nicht verfügbar.
- Limba AI, bisheriger Datenschutzexport und Foto-Slot-Resume unverändert; echte Byte-Teilübertragung erfordert gesondertes abgesichertes Chunk-Protokoll mit Quota, Integritäts-/Bereinigungs- und Wiederaufnahmetests, nicht implementiert. Keine APK/AAB, Version 2.0.3/28 unverändert, keine neuen Branches, kein Deploy, keine kostenpflichtige KI, Phase 3 nicht begonnen. Original-Assets und alle 14 Sprachen erhalten; neue Remote-Aktionen nutzen vorhandene übersetzte Texte. Abschluss-QA und offene Live-/Geräte-/Daten-/Kostenprüfungen ausstehend.


### 2.9 – Byte-Wiederaufnahme für identische vorbereitete JPEGs (16.12.2026)
- Zusätzliche historische Logprüfung: alle 15 älteren roten Web-Staging-Läufe vom 16.12.2026 scheiterten an fehlender eea-engine-reference.js; Fix 5e62639 durch grüne Folge-Web-QA verifiziert. Neuer Remote-Transform-/Crop-Stand 361343d: Firebase 49752908099 erfolgreich, Android 49752907909 und Web 49752907820 bei Abruf laufend, EEA 49752908054 laufend und noch ohne Artefakt.
- Byte-Wiederaufnahme auf festen 512-KiB-Teilstücken innerhalb der bestehenden einstündigen Upload-Reservierung. Neu `listingUploadChunkEnabled` (standardmässig aus), zusätzlich bisherige Resume-Freigabe. Web/PWA und Android berechnen ganze SHA-256-Datei und geordnete Teilstückhashes; Backend validiert Grösse (unter 5 MiB), Anzahl, Slot und Manifest, nutzt kontogebundene Reservierung und bestätigte Teilstück-Indizes. Wiederholung eines bestätigten Teilstücks verursacht keine erneute Teilstück-Quota. Nur noch nicht bestätigte Teilstücke werden gesendet, anschliessend vollständige serverseitige Zusammensetzung, Einzel- und Gesamthashkontrolle sowie unveränderte Bildvalidierung/Neukodierung und transaktionale Veröffentlichung. Alte Reservierungen/Clients behalten Foto-Upload-Pfad. Keine neue Callable-Bereitstellung.
- Temporäre serverseitige Teilstücke liegen unter dem bestehenden eigenen Listing-Storage-Pfad in verschachteltem upload-chunks-Verzeichnis (durch unveränderte Storage-Regeln vollständig gesperrt), ohne Downloadtoken, unveränderlich per Generation-Precondition. Lesepfad prüft Generation, MIME, Grösse und Hash. Zusätzliche kontogebundene Teilstück-Quota 240/Stunde, 1000/Tag; vollständige Foto-Quota bleibt. Bestehende Cleanup-Aufgabe entfernt Chunk-Objekte auch bei erfolgreich veröffentlichter Anzeige nach Ablauf (ca. drei Stunden plus Scheduler/Retry). Keine neue clientseitige Persistenz oder produktive IAM-Änderung. Keine Zusage systemweiter Löschung oder gemessener Betriebskosten.
- Neue Offline-/Emulatorregressionen für Teilstückgrenzen, fremde Konten, Hashfehler, Duplikate, Wiederaufnahme, Flag, fehlende Teilstücke und Cleanup. Echte Cloud-Storage-/Netz-/Geräteprüfung offen. Nur identische vorbereitete JPEG-Bytes und gültige Reservierung wiederverwendbar; nach Neustart/erneuter JPEG-Kodierung können andere Hashes entstehen. Kein beliebiger Byte-Offset, sondern bestätigte 512-KiB-Blöcke. Kein Upgrade alter aktiver Foto-Grants erzwungen. Kein produktiver Flagwechsel, kein Deploy, keine APK, keine neue Version/Branch, keine kostenpflichtige KI-Aktivierung; Phase 3 nicht begonnen.
- Limba AI und bisheriger Datenschutzexport funktional unverändert; deren vollständige Abnahme, EEA-Daten, freie Remote-Ausschnittwahl und übrige echte Geräte-/Live-/Provider-/Kostenprüfungen bleiben offen. Alle 14 Sprachen, Original-Logo und Assets erhalten.


### 2.9 – Freier Remote-Zuschnitt, KI-Modellsuche, Upload-Privatdaten und EEA-CSV-Alternative (16.12.2026)
- Ausgangs-HEAD 1b922a4 vollständig grün: Android 49753573161, Web 49753573338, Firebase 49753572944 (55/55 ohne Skip). 0 queued/0 in_progress beim ersten Abruf, 19 historische Fehler (15 Staging, 1 alte Crop-Regression, 3 EEA HTTP 503). EEA 49752908054 ohne Artefakt. Keine alten Runs umgedeutet.
- Remote-Crop-Commit aaec760: freie vier Prozent-Ränder mit Vorschau für Android, Website und PWA. Authentifizierter bounded Storage-Abruf nur aus dem eigenen Listing-Pfad; Server prüft vier Integer-Ränder, mindestens 5% Rest pro Achse, nutzt generation-gepinnte Quelle, Sanitizing und bestehende transaktionale Eigentümer-/Konflikt-/Cleanup-Prüfungen. Bestehende photoTransformEnabled-Freigabe bleibt aus. Keine zusätzlichen Tokens/Storage-Regeln. Native Vorschaudekodierung begrenzt, Rundungsabweichungen einzelner Pixel gegenüber Server möglich. Backend-Geometrietest ergänzt; Firebase 49765941255 erfolgreich, Web 49765941250 und Android 49765941312 beim ersten Abruf laufend. Keine echte Geräte-/Storage-Abnahme.
- Commit 762c011: Limba AI erkennt unmittelbar nach einer bekannten Marke ausdrücklich genannte Modellnamen aus 2273 bestehenden Modell-Vorschlägen für 22 Marken (abgeleitet aus car-brands.js REGISTRY_CAR_MODELS); keine neue amtliche Datenquelle, keine erfundenen Inserate. Unbekannte Modelle werden nicht als belegte Filter ausgegeben. Widersprüchliche Marken, Kraftstoff-/Getriebe-/Karosseriewünsche und Preis-/Laufleistungsgrenzen werden abgelehnt, ebenso umgekehrte Bereiche. Löschstatus nach Antwortaufbereitung erneut prüfen. Keine neue kostenpflichtige KI-Aktivierung, keine externe Übermittlung freier Eingaben. Vollständige mehrsprachige freie Konversation weiterhin offen. QA 49766275626 (Firebase), 49766275475 (Web), 49766275715 (Android) gestartet.
- Datenschutz: paginierter Scope photoUploads für eigene Upload-Reservierungen inklusive Anzahl Fotos, bestätigte Slots, Teilstückfortschritt, Ablauf-/Cleanup-Status; keine Rohbilder, Hashes oder Token-URLs. Web- und Android-Export integriert; Test für Account-Isolation, Pagination, Redaction, Browserexport. Alte produktive Backend-Version muss vor diesen Clients den neuen Export-Scope unterstützen. Kein produktiver Deploy. Vollständige rechtliche/Live-/Geräteprüfung separat.
- EEA: offizielle Quellen https://co2cars.apps.eea.europa.eu/ und https://sdi.eea.europa.eu/catalogue/srv/api/records/5018ec17-2348-4c92-8761-6f2377bbd1c0?language=eng . Browser-/HTTP-Abruf in der Arbeitsumgebung nicht möglich (DNS nicht auflösbar für Viewer, SDI und Discodata), keine echte CSV verfügbar. Alternative review-only CLI tools/prepare_eea_viewer_export.py: im offiziellen Viewer ausschliesslich Jahr 2024 und Status Final auswählen, keine anderen Filter; vollständigen CSV-Export und angezeigte Zeilenanzahl (nicht Registrierungszahl) dokumentieren, ursprünglichen SHA-256 und Abrufzeit mit Zeitzone festhalten. CLI mit --sha256, --expected-rows, --retrieved-at, --output prüft strikt jede Zeile, Hash vor/nach Verarbeitung, Zählung und erlaubte Felder, projiziert nur Marke/Modell/Kraftstoff/Hubraum/Leistung/Jahr/Status. Keine VIN/Originalzeilen im Kandidaten. Erzeugt geprüfte Kandidat-Dateien mit ursprünglicher und projizierter Prüfsumme; Hash allein beweist keine offizielle Herkunft, manuelle Quellen-/Vollständigkeitsprüfung bleibt zwingend. Installer akzeptiert dazugehörigen Viewer-Provenienztyp. Keine Daten installiert. 3 zusätzliche synthetische Tests; keine Wiederholung des externen SQL-Fehlers für reine Dokumentationsänderungen.
- Beispiel (Platzhalter zwingend durch tatsächliche Werte ersetzen): python3 tools/prepare_eea_viewer_export.py /tmp/eea-final.csv --sha256 RAW_SHA256 --expected-rows ACTUAL_ROW_COUNT --retrieved-at ISO8601_WITH_OFFSET --output /tmp/eea-reviewed-candidate ; anschliessend nach unabhängiger Prüfung python3 tools/install_eea_engine_reference.py /tmp/eea-reviewed-candidate/eea-final-2024-distinct.csv --sha256 PROJECTED_SHA256 --registration-year 2024 --provenance /tmp/eea-reviewed-candidate/provenance.json . Kandidat und generierte Assets prüfen, keine automatische produktive Installation.
- Neue QA erforderlich. Keine APK/AAB, keine Versionserhöhung (2.0.3/28), kein Deploy, keine neuen Branches, keine kostenpflichtige KI, keine produktiven Flags; Phase 3 nicht begonnen. Alle 14 Sprachen, Original-Logo, Assets und Firebase-Regeln erhalten. Live-/Geräte-/Provider-/Kosten-/WCAG- und vollständige Datenschutzabnahme offen.


### 2.9 – EEA-Installationsschutz und QA-Nachweis (16.12.2026)
- Ausgangs-HEAD 40318bd: Android [49766728885](https://github.com/raiirajet/Luma/actions/runs/49766728885), Web [49766728878](https://github.com/raiirajet/Luma/actions/runs/49766728878), Firebase [49766728906](https://github.com/raiirajet/Luma/actions/runs/49766728906) erfolgreich. Auch sämtliche neun QA-Läufe auf 762c011, aaec760 und 1b922a4 erfolgreich (49766275626, 49766275475, 49766275715, 49765941255, 49765941312, 49765941250, 49753573338, 49753573161, 49753572944). Repositoryweiter main-Abruf: 0 queued, 3 Codespaces-Prebuilds in_progress (49766727021, 49766274044, 49765939928); 62 historische failures, nicht alle erneut anhand Logs geprüft. EEA 49752908054 bleibt fehlgeschlagen; keine echten Daten installiert.
- Der EEA-Installer verlangt nun zwingend die Provenienzdatei, Zeitzone, amtliche Lizenz-/Rechteinhaber-Angaben, korrekte Zeilenanzahl; API-Manifest zusätzlich mit vollständigen Seiten-/Count-Hashes und konsistenter Seitenzählung. CSV-Hash nochmals vor Asset-Ausgabe geprüft, Provenienz-Hash aus den tatsächlich gelesenen Bytes. Vier zusätzliche Offline-Regressionen (fehlender Nachweis, ungültige Angaben, unvollständiger API-Nachweis und gültiger Viewer-Kandidat). Synthetische Testdaten, kein Herkunftsbeweis durch Hash allein. Manuelle unabhängige Quellenprüfung bleibt notwendig. Frühere optionale Provenienz-Anweisungen sind dadurch überholt.
- Neue QA erforderlich; keine Live-, Geräte-, FCM-, Provider-, WCAG-, Last- oder Kostenabnahme. Limba AI und Datenschutzexport nicht weiter funktional verändert. Version 2.0.3/28, Original-Logo, Assets, alle 14 Sprachen und Firebase-Regeln unverändert. Keine APK, keine Versionserhöhung, keine neuen Branches, kein Deploy, keine produktiven Flags, keine kostenpflichtige KI; Phase 3 nicht begonnen.


### 2.9 – Widerspruchsprüfung, private Upload-Metadaten und Foto-Regression (16.12.2026)
- Ausgangs-HEAD 4c46d44: Android 49767761742, Web/PWA 49767761612 und Firebase 49767761665 abgeschlossen/erfolgreich. Repositoryweiter main-Abruf: 0 queued, 2 in_progress (Codespaces 49767760031 und 49766727021, jeweils Upload Template); 49766274044 und 49765939928 inzwischen erfolgreich. 62 historische failures weiterhin vorhanden; nicht alle einzeln neu klassifiziert. Keine alten Runs umgedeutet.
- Limba AI lehnt widersprüchliche erkannte technische Grenzwerte, Jahresgrenzen, unterschiedliche erkannte Modelle derselben Marke und mehrere Ausstattungssuchbegriffe ab, statt einzelne erkannte Einschränkungen still zu entfernen. Identische Wiederholungen bleiben zulässig. Bewusst konservative Ablehnung bei mehreren Ausstattungsbegriffen, da kein verlässlicher boolescher Mehrfachfilter besteht. Bestehender begrenzter Parser, tatsächliche Inserate, Quotas, Datenschutz und standardmässig deaktivierte Flags bleiben. Keine kostenpflichtige KI, keine vollständige freie Konversation oder manuelle 14-Sprachen-Abnahme behauptet.
- Datenschutzexport: ausschliesslich kanonische Foto-Slot-Schlüssel 0–5 werden als bestätigte Slots ausgewertet, keine Doppelzählung fehlerhafter Altdaten. Regression mit führenden Nullen, leeren und nichtkanonischen Schlüsseln. Foto-QA ergänzt: ungültige Teilstückindizes/Slots und ungültige Remote-Ausschnittränder (negative, über 100, String). Keine Änderung an Storage-/Firestore-Regeln, Foto-Backend-Operationen oder Client-UI.
- Offizielle EEA-Metadaten 2024 Final und CSV-Viewer erneut recherchiert (https://sdi.eea.europa.eu/catalogue/srv/api/records/5018ec17-2348-4c92-8761-6f2377bbd1c0?language=eng ; https://co2cars.apps.eea.europa.eu/ ). Metadatensuchtreffer verfügbar, direkter Seitenabruf nicht möglich, kein vollständiger verifizierter Export erhalten; letzter Quellen-QA-Fehler bleibt bestehen. Kein Datensatz installiert. Schreiben.txt am Repository-Root weiterhin nicht verfügbar, AGENTS.md und Abnahmebericht verwendet.
- Neue QA erforderlich. Geräte-/Live-FCM-/Cloud-Storage-/Provider-/WCAG-/IAM-/Index-/Staging-/Last-/Kosten- und vollständige Datenschutzabnahme bleiben offen. Version 2.0.3/28, alle 14 Sprachen, Original-Logo und Assets unverändert. Keine APK, kein Deploy, keine neuen Branches, keine produktiven Flags; Phase 3 nicht begonnen.


### 2.9 – Kontolöschungs- und Antwortschutz (16.12.2026)
- Ausgangs-HEAD bc10139: Android 49770804001, Web/PWA 49770804211 und Firebase 49770804450 erfolgreich. Repositoryweiter main-Abruf: 0 queued, 1 in_progress (Codespaces 49770803718, Upload Template); Prebuilds 49767760031 und 49766727021 abgeschlossen/erfolgreich. 62 historische failures, nicht einzeln erneut klassifiziert.
- Limba AI Textentwurf: nach Rückkehr des optionalen Providers erneut prüfen, ob Inserat noch zulässig, Eigentümer unverändert und Quelltext identisch ist; vor Antwort zusätzlich Löschstatus prüfen. Bei Änderung keine Ausgabe; kein neuer Provideraufruf oder Flagwechsel. Fake-Provider-Regression für Quelltext, Eigentümer und Löschstatus. Bereits vor Änderung übertragene Daten lassen sich dadurch nicht zurückholen; manuelle Datenschutz-/Providerabnahme offen.
- Remote-Fotobearbeitung und Ersatz: genehmigte/laufende/abgeschlossene Löschung sperrt Reservierung und finale Bildlistenänderung transaktional. Dekodierte Rohbytes und bereinigte Uploadbytes nach Verwendung überschreiben (kein systemweiter Löschbeweis). Bestehende pending-Cleanup-Jobs bleiben für abgebrochene Uploads zuständig; keine Garantie gegen sämtliche Cloud-/Kontolöschungsrennen. Emulatorregression für Sperre vor Reservierung und bei Save. Datenschutzexport: nur Firestore-Timestamp-Werte bei Ablauf-/Cleanup-Feldern, keine beliebigen verschachtelten historischen Metadaten. Keine Änderung von Firestore-/Storage-Regeln oder UI-Texten.
- EEA: offizieller Viewer https://co2cars.apps.eea.europa.eu/ und API-Dokumentation https://discodata.eea.europa.eu/Help.html lesbar. Direkte COUNT-Abfrage der finalen 2024-Projektion, Katalog- und Datahub-Abruf in der Arbeitsumgebung nicht zugänglich. Kein vollständiger verifizierter CSV-Export, keine Installation und keine erfundene Prüfsumme. Schreiben.txt weiterhin nicht unter geprüftem Pfad vorhanden; AGENTS.md und Abnahmebericht berücksichtigt.
- Neue QA erforderlich; keine Geräte-/Live-/FCM-/Provider-/WCAG-/Staging-/IAM-/Index-/Last-/Kostenabnahme. Version 2.0.3/28, alle 14 Sprachen, Original-Logo, Assets und Firebase-Sicherheitsregeln unverändert. Keine APK, keine Versionserhöhung, keine neuen Branches, kein Deploy, keine produktiven Flags, keine kostenpflichtige KI; Phase 3 nicht begonnen.


### 2.9 – Upload-Löschsperren, Export-Autorisierung und Währungsgrenzen (16.12.2026)
- Ausgangs-HEAD 635bfeb: Android 49774419059, Web/PWA 49774418802 und Firebase 49774418855 erfolgreich. Repositoryweiter main-Abruf 0 queued, 2 in_progress: Codespaces 49774418176 (Create Template/Upload Template) und 49770803718 (Upload Template). 62 historische failures, nicht erneut einzeln klassifiziert.
- Genehmigte, laufende oder abgeschlossene Kontolöschung sperrt nun auch serverseitige Reservierung/Wiederaufnahme, Chunk-Upload/Bestätigung, Foto-Finalisierung sowie Sortierung. Löschstatus in den jeweiligen Firestore-Transaktionen geprüft; bereinigte Bildbytes nach Storage-Save überschrieben. Bestehende Bereinigung bleibt zuständig für bereits übertragene, nicht bestätigte Objekte; keine Garantie vollständiger atomarer Löschung über Firestore/Storage hinweg. Kontolöschungswerkzeug weiterhin ausschliesslich für Demo-Emulatoren, kein produktiver Löschprozess eingerichtet. Emulatorregressionen für Sperren und weiterhin zulässigen Status pending ergänzt.
- Limba AI: explizite Fremdwährungsbudgets (u.a. CHF, USD, GBP) werden konservativ abgelehnt, statt die EUR-Preisgrenze still zu verlieren. Keine Umrechnung ohne verifizierten Kurs; nicht alle Schreibweisen erfasst. Regression ergänzt. Keine externe KI aktiviert.
- Datenschutzexport: Eigentümer der Inserat-Preishistorie bzw. Mitgliedschaft im Chat nach Seitenabruf erneut prüfen; bei Entzug keine Ausgabe. Race-Regression mit simulierten Snapshots. Kein transaktionsübergreifender globaler Snapshot versprochen; eigene Auskunftsrechte und vorhandene Authentifizierung bleiben erhalten.
- EEA: amtliche Metadaten für 2024 Final erneut über Suchindex bestätigt; direkter Abruf der Katalog- und Datahub-Downloadseiten scheitert. Kein vollständiger verifizierter CSV-Export, kein importierter Datensatz. Quellen: https://sdi.eea.europa.eu/catalogue/srv/api/records/5018ec17-2348-4c92-8761-6f2377bbd1c0?language=eng und https://www.eea.europa.eu/en/datahub/datahubitem-view/fa8b1229-3db6-495d-b18e-9c9b3267c02b/download . Manueller Viewer-Pfad bleibt; keine erfundenen Daten. Schreiben.txt am geprüften Pfad fehlt.
- Neue QA erforderlich. Geräte-/Live-/FCM-/Provider-/WCAG-/Staging-/IAM-/Index-/Last-/Kosten- und vollständige Datenschutz-/Kontolöschungsabnahme weiterhin offen. Version 2.0.3/28, 14 Sprachen, Original-Logo, Assets, Firebase-Regeln unverändert. Keine APK, keine neuen Branches, keine Versionserhöhung, kein produktiver Deploy, keine kostenpflichtige KI, keine Live-Flags; Phase 3 nicht begonnen.


### 2.9 – Web-Regressionskorrektur und atomare Löschfreigabe (16.12.2026)
- Ausgangs-HEAD 86cc446: Android 49775489687 und Firebase 49775489679 erfolgreich; Web 49775489580 fehlgeschlagen (55/56, Job 153344930220: bisheriger Foto-Reihenfolge-Mock liefert nur drei statt vier Snapshots). Mock an tatsächlichen Transaktionsvertrag angepasst und alle drei blockierenden Löschstatus getestet. Keine Sicherheitsprüfung entfernt. Browserprüfung war im fehlgeschlagenen Lauf übersprungen; neue QA erforderlich. Repositoryweiter Abruf: 0 queued, 2 Codespaces in_progress (49775488996, 49774418176), 63 historische failures einschliesslich des neuen Web-Fehlers; keine vollständige erneute historische Logprüfung.
- Zweite unabhängige Datenschutzfreigabe setzt nun im selben Firestore-Commit wie approved die bereits vorhandene accountRestrictions-Sperre active/deletion. Ungültige oder fehlende Reviewer bzw. falscher Antrags-UID werden abgelehnt. Bestehende Schreibsperren greifen damit ab Freigabe, nicht erst ab Demo-Löschstart; Auskunft und Status bleiben über die vorhandenen ungesperrten Endpunkte bei gültiger Anmeldung erreichbar. Regressionen für Sperre, Auskunft, Moderationsschutz und fehlerhafte Freigaben. Keine rückwirkende Migration bereits genehmigter Anträge, kein produktiver Löschlauf, kein vollständiger Cloud-Löschbeweis.
- Limba AI akzeptiert explizite EUR-/Euro-/Eurozeichen-Präfixe vor ganzzahligen Budgetbeträgen; bisherige Fremdwährungsablehnung bleibt. Keine Umrechnung, kein gespeicherter Kurs. Amtliche EZB-Referenzkursquelle für einen späteren überprüfbaren Umrechnungspfad: https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.eu.html . Kursstand, Rundung und sichtbarer Umrechnungsnachweis in allen Clients bleiben erforderlich; kein erfundener Kurs. Keine kostenpflichtige KI.
- EEA: finale 2024-Metadaten und Datahub erneut gefunden, direkte Abrufe beider Seiten nicht zugänglich. Kein vollständiger verifizierter Export und keine Installation. Offizieller Viewer https://co2cars.apps.eea.europa.eu/ bleibt manueller Importpfad. Schreiben.txt am geprüften Pfad nicht verfügbar, AGENTS.md und Abnahmebericht berücksichtigt.
- Version 2.0.3/28, 14 Sprachen, Original-Logo, Assets und Firebase-Regeln unverändert. Keine APK/AAB, neue Branches, produktiver Deploy, Live-Flags oder kostenpflichtige KI. Phase 3 nicht begonnen. Geräte-/Live-/FCM-/Provider-/WCAG-/Staging-/IAM-/Index-/Last-/Kosten- und vollständige Datenschutzabnahme weiterhin offen.


### 3.1 – Limba Trust: privater Verifizierungsstatus (16.12.2026)
- Nutzer hat Phase 3 ausdrücklich freigegeben; ursprünglicher Masterprompt Schreiben.txt aus Dateibibliothek wiedergefunden: Phase 3 Limba Trust, 3.1 mehrstufige Verifizierung. AGENTS.md aktualisiert. Ausgangs-HEAD b3bbe5e: Android 49777071535, Firebase 49777071525, Web/PWA 49777071473 erfolgreich (Foto-Order-Regression korrigiert). 0 queued und zwei Codespaces-Prebuilds in_progress (49777071005, 49775488996) beim Abruf. Phase 2 fachlich nicht vollständig abgenommen: amtlicher EEA-Datenimport, vollständige AI-Unterhaltung, Währungsumrechnung, echte Kontolöschung, Live-/Geräte-/FCM-/Provider-/WCAG-/Last-/Kostenabnahme weiterhin offen. Keine erneute externe Datenabfrage oder vollständige historische Logprüfung in diesem Block.
- Neue kontoeigene read-only Übersicht Limba Trust in Datenschutzbereich (Web/PWA und Android), sieben getrennte Kategorien, sieben Statuswerte, 15 neue lokalisierte Texte x 14 Sprachen. E-Mail aus aktuellem Firebase-Auth-Datensatz, Telefon nur bei konsistent verknüpftem Phone-Provider, Händlerberechtigung aus bestehender Freigabe mit unabhängigem Reviewer. Keine Behauptung amtlicher Identitäts-, Unternehmens-, Eigentums- oder Dokumentenprüfung; diese bleiben nicht geprüft. Kein öffentlicher Badge, kein Beweis für Betrugsfreiheit. Auth-Verknüpfung ist kein Beweis der aktuellen Kontrolle einer Rufnummer. Bestehende Auth-/Händler-Daten nicht verändern.
- Callable getLimbaTrustStatus in europe-west6: aktuelle Anmeldung (max. 600 s), kein fremdes Zielkonto, Live-Auth, Sperr-/Lösch-/Feature-Flag-Prüfung vor und nach Auth-Lesevorgang, Rückgabe ausschliesslich Statuswerte ohne E-Mail/Telefon/Reviewer. Keine neue Datenbankstruktur, kein Dokumentupload, keine neue Storage-/Firestore-Regel. Flag marketplaceRelease/v1_9.limbaTrustEnabled standardmässig aus (nur true aktiviert); keine produktive Aktivierung. UI-Einstieg sichtbar, bei deaktiviertem Flag oder Fehler keine Prüfaussage, nur nicht verfügbar. Keine zusätzlichen gespeicherten Daten; Datenschutzexport und Löschung der Quelldaten unverändert. Maximal acht Firestore-Dokumentlesevorgänge und ein Auth-Aufruf je explizitem Aufruf; maxInstances 3, keine externen Provider oder automatische Abfragen. Kosten nicht live gemessen. Rückfall: Flag aus, vorhandene Funktionen bleiben.
- Neue Unit-Regressionen für Status, Kontoisolation, Flag, späte Löschung und Redaction; Übersetzungsparität ergänzt. Neue QA und manuelle Client-/Geräteprüfung ausstehend. Nächste Schritte: echte Prüfprozesse, Aufbewahrung, Widerruf/Verfall und Fahrzeugbezug in späteren Blöcken, keine Vorwegnahme von 3.2. Version 2.0.3/28 unverändert, keine APK/AAB, kein Deploy, keine neuen Branches, keine kostenpflichtige KI, keine Live-Flags.


### 3.2 – Limba Trust: geschützter Prüfprozess (16.12.2026)
- Ausgangs-HEAD a79a693: Firebase 49779633943 erfolgreich; Web 49779633937 und Android 49779633946 fehlgeschlagen (Jobs 153359201576/153359201582, identischer manueller Backend-Allowlist-Drift: getLimbaTrustStatus fehlte). Manuellen Allowlist-Eintrag ergänzt, zusammen mit limbaTrustReview und cleanupTrustEvidence; kein Deploy ausgelöst, Release-Guards unverändert. 0 queued, Codespaces 49779632249 in_progress; 49777071005 erfolgreich. 65 historische failures, keine vollständige erneute Logprüfung.
- 3.1 um private Identitäts- und Unternehmens-Prüfstatus aus echten serverseitigen Fallakten erweitert. Bestehende Händlerberechtigung bleibt unabhängig; keine automatische Händlerfreigabe, öffentliche Badge oder amtliche Identitätsgarantie. Web/PWA und Android: explizite Dateieinreichung und Rückzug. Web: Prüferwarteschlange, Nachweisansicht, Begründung, unabhängige Prüfbestätigung und Widerruf. Native Prüferkonsole noch offen. Alle 14 Sprachen: zehn zusätzliche Texte mit Paritätstest.
- Neue serverseitige, standardmässig deaktivierte Callable limbaTrustReview (europe-west6; 512 MiB, maxInstances 2, concurrency 2, timeout 60 s). Aktuelle Anmeldung max. 600 s, verifizierte E-Mail, Live-Auth, getrennte aktuelle Custom Claim limbaTrustReviewer in Live-Auth und Token, Sperr-/Löschstatus und zwei Flags. Kein Selbstreview. Vor jeder Entscheidung Nachweiszugriff protokolliert; zwei unterschiedliche Prüfer müssen bei Bestätigung/Ablehnung übereinstimmen; Bestätigung benötigt zusätzlich explizite unabhängige Authentizitäts-/Zuordnungs-/Berechtigungsbestätigung beider Prüfer. Abweichende Entscheidungen blockieren Abschluss (Rückzug/Neuantrag nötig); kein automatisches positives Ergebnis. Widerruf erfordert zwei verschiedene Prüfer, bereits Vorschlag verbirgt bestätigten Status. Eigentümer kann Nachweis zurückziehen (auch bei deaktivierter Review-Funktion bei gültiger Identität). Kein kostenpflichtiger Provider.
- Dokumentformat vorläufig genau ein JPEG je Kategorie, Eingang max. 2 MiB, kanonisches Base64, Format-/Signatur-/Pixelprüfung, Dekodierung/Rekodierung mit Sharp ohne EXIF/GPS, mind. 400x250 px, bereinigte Datei max. 400 KiB, keine Rohdatei oder Dateiname gespeichert. PDF/mehrseitige Dokumente, amtliche Echtheitsprüfung, Liveness und institutioneller Prüfnachweis nicht implementiert. Die Bildprüfung bestätigt keine inhaltliche Echtheit. Nur synthetische Dokumente für QA.
- Datenstrukturen (server-only, vorhandene Catch-all-Deny-Regeln bleiben unverändert): trustCases/{stableId(uid,kind)} mit uid, kind, attempt, state, createdAt, updatedAt, expiresAt, purgeAt, first/revocation (privater Reviewer, Entscheidung, Begründung), finaler Begründung; trustEvidence/{caseId} mit uid, attempt, bereinigten JPEG-Bytes und expiresAt; trustReviewAudit/{id} mit Ziel-/Akteur-UID, Fall-/Versuch-ID, Aktion, optional begrenzter Begründung, createdAt/purgeAt. Berechtigungen nur über Callables und geprüfte Server-Operationen, kein direkter Clientzugriff auch für Prüfer, keine Downloadtokens oder Storage-URLs. Audit-Zugriffsmarker plus einzelne Zugriffsereignisse; keine Bildinhalte im Audit. Ein aktiver Antrag pro Kategorie und Konto; keine Datenmigration oder automatische Bestätigung bisheriger Konten. Neuer Versuch ersetzt nur abgelaufene/abgelehnte/widerrufene Akten.
- Aufbewahrungsvorschlag (technische Defaults, rechtliche Freigabe ausstehend): Nachweiszugriff max. sieben Tage; Abschluss/Rückzug löscht Evidence im selben Firestore-Commit; stündlicher begrenzter Cleanup (50 Akten pro Lauf) und Firestore-TTL als zweite Ebene. Bestätigung max. 90 Tage; Status verfällt serverseitig auch ohne Cleanup. Fall-Metadaten 30 Tage nach Ablauf/Entscheid, Audit 90 Tage; technische Bereinigung/Backups können später erfolgen, keine Garantie sofortiger physischer Löschung. Indexe: Evidence-Bytes nicht indexieren, expiresAt aufsteigend für Cleanup, TTL für Evidence und purgeAt bei Fall/Audit; keine produktive Index-/TTL-Aktivierung. Rechte-/Aufbewahrungs-/Backup-/IAM-/Prüferprozesse vor Staging/Live prüfen. Browseransicht nicht persistent, keine Garantie gegen Screenshots oder manuelle Kopien; native Upload nur in Arbeitsspeicher, keine systemweite Löschgarantie.
- Datenschutz: eigene aktuelle Fallmetadaten und noch zugängliche normalisierte JPEG-Nachweise im Account-JSON-Export; paginierte eigene Prüfereignisse ohne Akteur-UID über trustAudit (Web/Android). Demo-Kontolöschkaskade ergänzt um trustCases, trustEvidence, targetUid-gebundenes trustReviewAudit; eingeschränkte Auditdaten für Prüfereignisse anderer Betroffener bleiben bis TTL. Vollständige Auskunfts-/Aufbewahrungsprüfung für Prüfer und produktive Kontolöschung ausstehend. Keine vorhandenen Nutzerdaten verändert.
- Feature Flags: marketplaceRelease/v1_9.limbaTrustEnabled und limbaTrustReviewEnabled müssen beide true sein; Standard false. Keine neue Rolle zugewiesen. Rollout erfordert separat freigegebene kompatible Clients, IAM/TTL/Regeln, App Check, Rechts-/Sicherheits- und Geräteabnahme; Rückfall durch Review-Flag aus, Statusanzeige zeigt neue Bestätigung nicht mehr, bereinigende Aufgaben bleiben separat. Kosten: keine externe API, maximal 2 x 400 KiB Nachweis pro Konto (zzgl. begrenzter Metadaten/Audit und Firestore-Operationen); Submit 2/h und 6/Tag, Review/Queue je 30/h und 150/Tag, stündlicher Cleanup maximal 50 fällige Evidence-Dokumente. Reale Kosten und Skalierungsprüfung ausstehend, keine verbindliche Kostenschätzung ohne Nutzungsprofil. Neue Unit-/Emulator-/Regel- und Web-Mock-Tests, Übersetzungsparität. Ergebnisse neuer QA noch ausstehend.
- Restblocker aus 2.9: EEA-Import, freie KI-Unterhaltung, Währungsumrechnung, produktive Kontolöschung, Live-/FCM-/Provider-/WCAG-/Geräte-/Last-/Kostenabnahme offen; nicht erneut extern versucht. Version 2.0.3/28, 14 Sprachen, Original-Logo, Assets und Firebase-Regeln erhalten. Keine APK/AAB, keine neuen Branches, keine Versionserhöhung, kein Deploy, keine Live-Flags und keine kostenpflichtige KI. Phase 3.3 nicht begonnen.
