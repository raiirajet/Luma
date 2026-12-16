# Limba Auto · Autoverkaufsportal für Südosteuropa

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


## Limba 3.0 – Arbeitsblock 2.7 Limba AI (Entwicklung)

- 2.6 Android 49604583817 und Web 49604583889 grün; Firestore-Ausdruckslimit nach Garantiefeld in a514ea6 bearbeitet, neue Prüfung erforderlich.
- Android, Website/PWA: optionaler faktenbasierter Assistent, Vorschlagsfilter (begrenzter Wortschatz, explizite Preis-/km-Grenzen), echte begrenzte Inseratstichprobe, Fahrzeugdaten, Ausstattungs-/Motordaten, lokalisierter faktischer Entwurf, Besichtigungs-/Verkäufer- und Kaufkosten-Prüfpunkte. 29 neue Texte in 14 Sprachen. Filter und Entwürfe bewusst prüfen; keine automatische Veröffentlichung.
- Verifizierte Konten, Restriktions-/Moderations-/Händlerkontrolle, 6 Anfragen/Stunde, 20/Tag/Konto, 500/Tag global, max. 100 externe Anfragen/Tag. Keine Speicherung von Rohprompt oder Antwort; beide Flags standardmässig aus. Optionaler OpenAI-Responses-Adapter nur separat provisioniert, serverseitiges Secret, ausdrückliche Zustimmung, ausschliesslich erkannte Filterkandidaten, strikt validierte Auswahl, keine privaten Inhalte an Provider.
- Grenzen: kein freier KI-Chat, optionale Übersetzung/Überarbeitung eigener explizit bestätigter Inserattexte vorbereitet; keine beliebigen privaten Texte, keine vollständige Sprachinterpretation. Entwurf aus strukturierten Inseratsfakten. Echte Provider-, Geräte-, Staging- und Abschluss-CI offen. Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy. [Bericht](docs/LIMBA_3_AI.md).


## Limba 3.0 – 2.7 Backend-Zwischenstand

2.6 Web 49604583889 und Android 49604583817 grün. Firebase 49604583823 meldete Ausdruckslimit der Firestore-Regeln; Foto-URL-Validierung ohne Lockerung auf vorhandene Hilfsfunktion umgestellt, neue Prüfung erforderlich. Neuer begrenzter Assistenz-Callable in europe-west6, serverseitiges optionales Modell mit expliziter Einwilligung und getrennter Freigabe, 6 Anfragen/Stunde, 20/Tag/Konto, 500/Tag global, 100 externe/Tag, keine Rohprompts/UIDs an Provider. UI und Abschluss-QA noch offen. Keine APK, kein Deploy, Version 2.0.3 / Build 28.


### Nachtrag 2.6 vor Arbeitsblock 2.7

Android 49603109935 und Firebase 49603110007 erfolgreich. Web 49603109969: beschädigtes Python-Testskript durch fehlerhafte Ersetzungssequenz korrigiert; erneute QA erforderlich. Neues optionales Verkäufer-Garantiefeld (ja/nein/unbekannt) in Android/Web/PWA, Vergleich, Detail, Entwurf, Firestore-Validierung und Tests; Schreiboberfläche nur mit explizitem `warrantyEnabled`-Schalter. Keine nachträgliche Behauptung einer verifizierten Garantie. Kein Deploy, keine APK, Version 2.0.3 / Build 28.


## Limba 3.0 – Arbeitsblock 2.6 Fahrzeugvergleich (Entwicklung)

- main-Basis 6172cb0: alle sechs fachlichen QA-Läufe nach Branch-Übernahme grün; finale Ausgangsläufe [Android 49598113392](https://github.com/raiirajet/Luma/actions/runs/49598113392), [Web 49598113431](https://github.com/raiirajet/Luma/actions/runs/49598113431), [Firebase 49598113398](https://github.com/raiirajet/Luma/actions/runs/49598113398). Codespaces- und produktive Abnahme bleiben getrennt.
- Vergleich 2–4 Fahrzeuge, technische Daten, Verkäuferart/Standort, Zustandsdaten, Ausstattung, Verbrauch, Reichweite und Batterie; strukturierte Tabelle, bekannte Unterschiede und Wertebalken, unbekannte Daten nicht als Null anzeigen. Garantie im aktuellen freigegebenen Inseratschema nicht erfasst; keine erfundenen Daten.
- Kontogebunden auf dem Gerät speicherbare Vergleichs-IDs (keine Cloud-Synchronisation, keine gespeicherten Fahrzeugdetails); erneuter Serverabruf, kein Vergleich inaktiver Angebote im Onlinebetrieb. Explizite Kostenannahmen (bei bekanntem Verbrauch auch Jahresdistanz × Verbrauch × eigener Energiepreis / 100 + übrige eigene Jahreskosten), ungefähres Alter aus Baujahr, bestehender Borderless-Rechner und freigabegesteuerte Limba-Value-Abfrage. Native Value- und Importergebnisse jetzt direkt in horizontal vergleichbaren Kostenkarten; Vergleichs-IDs in Datenschutzexport und lokaler Löschanforderung berücksichtigt. 19 zusätzliche Texte in 14 Sprachen.
- CI-Zwischenfehler: Android 49602150865 fehlender ProgressBar-Import korrigiert; Web 49602525557 alte Erwartung zweier unabhängiger Auswahlen auf gemeinsame Markt-/Garage-Auswahl aktualisiert und deren Zurücksetzen zusätzlich getestet. Firebase 49602150737 und 49602525517 sowie Web 49602150925 grün. Neue Abschluss-CI separat bestätigen.

- Neue QA inklusive nativer Vergleichs-Unit-Tests und reale Geräte-/Live-/Barrierefreiheits-/Performance-Abnahme ausstehend. Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy. [Bericht](docs/LIMBA_3_COMPARISON.md).

## Entwicklungsbasis ab 15.12.2026: main

- Alle 410 Commits (84 geänderte Dateien) aus `feature/limba-3-experience` wurden per Fast-Forward ohne Force-Push vollständig nach `main` übernommen. Der alte Branch bleibt als historischer Stand erhalten. Sicherung des früheren main: `backup/main-before-limba-3-2026-12-15` (03f1ec8); übernommener Stand: a2dfa52.
- Ab sofort ausschliesslich `main` für alle Entwicklungsarbeiten verwenden; keine neuen Entwicklungsbranches ohne ausdrückliche Freigabe. Vor jedem Arbeitsblock aktuellen Remote-Stand prüfen und parallele Änderungen erhalten.
- Android-, Web/PWA- und Firebase-Emulator-QA laufen bei jedem Push auf main; APK, produktiver Deploy und Versionsanhebung nur nach ausdrücklicher Freigabe. Version 2.0.3 / Build 28 bleibt unverändert. Original-Logo, Assets, 14 Sprachen und Sicherheits-/Datenschutzregeln erhalten.
- Letzte Phase-2.5-Quellcode-QA vor Übernahme: [Android](https://github.com/raiirajet/Luma/actions/runs/49594431119), [Web](https://github.com/raiirajet/Luma/actions/runs/49594431129), [Firebase](https://github.com/raiirajet/Luma/actions/runs/49594431232) erfolgreich; zusätzlicher [Android-Lauf](https://github.com/raiirajet/Luma/actions/runs/49594630298) grün. Neue main-QA separat prüfen; keine Produktions- oder Gerätefreigabe daraus ableiten.
- Offene Produktionsabweichung: [Regelvergleich 49514692239](https://github.com/raiirajet/Luma/actions/runs/49514692239) meldet abweichende Storage-Regeln; frühere OIDC-Authentifizierung fehlgeschlagen ([49514390545](https://github.com/raiirajet/Luma/actions/runs/49514390545)). Kein Eingriff in produktive Regeln/IAM. Codespaces-Prebuild 49501026352 scheiterte bei der Template-Erstellung; separater Infrastrukturblocker. Nächster fachlicher Arbeitsblock: 2.6 Fahrzeugvergleich 2.0.

## Limba 3.0 – Phase 2.5 Limba Value (Entwicklung)

Nachvollziehbare Bewertung ausschliesslich anhand tatsächlicher Limba-Angebotspreise: mindestens 6 verschiedene Verkäufer, max. 90 Tage alte Inserate, regional (bis 150 km bzw. gleiche Stadt) bevorzugt, sonst Landesmarkt, beobachtete Quartile und Median, Stichprobenumfang und Unsicherheit. Keine Schätzung bei fehlenden Daten, keine Verkaufsgarantie. Firebase-Callable getLimbaValue, Flag limbaValueEnabled standardmässig aus, 5 Anfragen je Konto/Stunde, max. 80 geprüfte Kandidaten; Moderation, Verkäuferrestriktionen und Aktualität erneut geprüft. Android/Web/PWA Fahrzeugdetail auf ausdrückliche Anfrage, 19 Texte in 14 Sprachen. Kein Antrieb aus Freitext abgeleitet; separates Antriebsfeld und Kartenintegration noch offen. 2.4 Abschluss-CI 49592712363/49592712286/49592712379 grün, neue Firebase-QA 49593635497 34/34 grün; Android 49593937446 und Web 49593937837 erfolgreich. Ergänzende Quellcode-Prüfungen c0abe8d: Firebase 49594431232, Android 49594431119, Web 49594431129 erfolgreich bestätigt. Version 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy. [Arbeitsblockbericht](docs/LIMBA_3_VALUE.md).

## Limba 3.0 – Phase 2.4 Preisalarme 2.0 (Entwicklung)

Gemäss Masterprompt: fahrzeugbezogene Preisalarm-Einstellungen (Zielpreis EUR, Mindestsenkung %, optional Wiederverfügbarkeit) in vorhandenen Favoriten; serverseitige Validierung und separate globale/Geräte-Einwilligung. Web/PWA und Android mit realem zeitbasiertem Preisverlaufsdiagramm (bis zu 50 tatsächliche Ereignisse, keine erfundenen Preise), 13 neue Texte in 14 Sprachen inkl. Radar-Pause/Fortsetzung. Bestehende Suchprofil-Preisalarme und Push-Flags erhalten. Neue Freigabe priceAlertsV2Enabled standardmässig aus; keine Flag-Aktivierung. 2.3 Abschluss-CI Web 49577537217, Android 49577537182, Firebase 49577537163 grün. Erste 2.4 Firebase-QA 49591604679 grün (31/31). Web/Android-Freigabelistenfehler korrigiert; Abschluss-CI 49592712363/49592712286/49592712379 erfolgreich bestätigt. Version 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy. [Arbeitsblockbericht](docs/LIMBA_3_PRICE_ALERTS.md).

## Limba 3.0 – Phase 2.3 Limba Radar (Entwicklung)

Fortsetzung 2.3: Pro aktivem Radarprofil sofort oder höchstens eine Meldung pro Stunde/Tag (übersprungene Meldungen werden nicht nachträglich gesammelt; Fahrzeuge bleiben suchbar). Separate kontogebundene Android-Geräte-Einwilligung für Preis-Push, eigener Kanal und standardmässig deaktivierter Server-Schalter priceAlertPushEnabled; Web/PWA weiterhin Posteingang, kein Browser-Hintergrundpush. 14 Sprachen, serverseitige Intervall-/Opt-in-Prüfungen und native JPEG-Metadatenprüfung ergänzt. Abschluss-CI 49577537163/49577537182/49577537217 nachträglich erfolgreich bestätigt. 

Bestehende Suchprofile und neue Inserat-Alarme erweitert um explizite Preisreduktions-Einwilligung pro aktivem Suchprofil. Web/PWA und Android, fünf neue Texte in 14 Sprachen, gemeinsame Ereignis-ID mit Favoriten-Preisalarmen, serverseitige erneute Prüfung von Freigabe, Einwilligung, Preis, Sichtbarkeit und Konto. Ursprünglicher Zwischenstand: Preisreduktionsmeldungen nur im Posteingang; jetzt optionale native Push-Einwilligung ergänzt. Separater Radar-Release-Schalter standardmässig aus; bestehender Favoriten-Preisalarm-Schalter bleibt unverändert. Erste Firebase-Emulator-QA 49574942519 erfolgreich (27/27 Functions-Tests). Zwischenstand 64ae984: Web 49575567711, Android 49575567725, Firebase 49575567546 erfolgreich (Web-Node 51/51, Functions 27/27). Abschluss-CI nach separatem Radar-Freigabeschalter: Web 49576019080, Android 49576019047, Firebase 49576019408 beim Abruf noch laufend; Geräte-/Live-Abnahme offen. [Arbeitsblockbericht](docs/LIMBA_3_RADAR.md). Version 2.0.3 / Build 28 unverändert. Keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 2.2 Filterverwaltung

Einklappbare Filterkategorien, aktive Filteranzahl, Länder-/Radius-Kacheln, vollständiger Reset, gültige Zahlenbereiche, ehrliche Teiltrefferanzeige und kontogetrennte gespeicherte Suchen auf Web/PWA und Android. Neue Smart-Alarme übernehmen bei aktiviertem Firestore-Suchdienst dessen Textsemantik; bestehende Alarm-IDs bleiben erhalten. Abschlussläufe 2.1 grün; 2.2 Web 49566840158, Android 49566661200 und Firebase 49567066404 erfolgreich. Abschliessende Web-QA 49568136007, Android-QA 49567942200 und Android-Kontrolllauf 49568249744 ebenfalls erfolgreich bestätigt. Offene manuelle Abnahme und Phase-1-Punkte siehe [Bericht](docs/LIMBA_3_FILTER_MANAGEMENT.md). Version 2.0.3 / Build 28 unverändert, keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 2.1 Intelligente Fahrzeugsuche

Firestore-Suche mit Tippfehlertoleranz, Synonymen, Cursor-Pagination ohne globales 300er-Limit, Vorschlägen und kontobezogener lokaler Suchhistorie auf Android/Web/PWA erweitert. Optionale Verkäuferangaben und fünf Technikfilter (Ausstattung, Verbrauch, Stromverbrauch, Batterie, Reichweite) vorbereitet; Live-Schalter standardmässig aus. Firebase-Emulator 49554986500, Web 49554219249 und Android 49554437685 erfolgreich; erweiterte Abschlussläufe siehe [Arbeitsblockbericht](docs/LIMBA_3_SMART_SEARCH.md). Phase-1-Restabnahme und vollständiger Motorisierungskatalog offen. Version 2.0.3 / Build 28; keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 1.11 Abnahme

Version 2.0.3 / Build 28 bleibt unverändert. Aktuelle Firebase-Emulator-QA 49550650566 und erweiterte Web-QA 49550571119 bestanden; neue echte Offline-Browser-Screenshots für Smartphone/Desktop, beide Themes, 14-Sprachen-Layoutmatrix und Performance-Messdatei. Kamera-/Galerie- und Web-Editor-Kontowechsel-Guards ergänzt. Abschliessende Android-QA 49550847487 und Web-QA 49550932618 erfolgreich; vollständige Geräte-/WCAG-/Live-Firebase-/Fotoentwurfsabnahme offen. [Phasenbericht](docs/LIMBA_3_PHASE1_ACCEPTANCE.md) · [Screenshot-Artefakt](https://github.com/raiirajet/Luma/actions/runs/49550932618/artifacts/16884621740). Keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.10)

Animationen und Barrierefreiheit: bewegungsarme Seiten-/Dialogübergänge, Systemreduktion, native Haptik, Skeleton-/Ladestatus, Fokus-/Tastaturbedienung, verknüpfte Labels, skalierbare Eingabefelder und bestätigte Uploadfortschrittsbalken. Native Vorschau aller Fotos; bestehende sichere Veröffentlichung erhalten. Aktuelle Android-QA 49549461417 und erste erweiterte Web-QA 49549104212 bestanden; abschliessende Web-QA 49549482029 erfolgreich. [Bericht](docs/LIMBA_3_ACCESSIBILITY_MOTION.md). Keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.9)

Fotoverwaltung 2.0: lokale Fotoauswahl, Ersetzen/Entfernen, Reihenfolge und Titelbild, Beschreibungserhalt, 90°-Drehung, mittiger 4:3-Zuschnitt, Auflösungshinweise, Web-Datei-Drop und bestätigter Uploadfortschritt. Neu kodierte JPEGs ohne kopierte EXIF/GPS-Daten; bestehende Pipeline und Sicherheitsregeln erhalten. Aktuelle Android-QA 49547440780 und abschliessende Web-QA 49547460838 erfolgreich abgeschlossen; reale Geräte-/Live-Abnahme offen. [Bericht](docs/LIMBA_3_PHOTO_MANAGEMENT.md). Keine APK, kein Deploy, kein Merge.

## Limba 3.0 – Experience (Arbeitsblock 1.8)

Zehn-Schritte-Inseratassistent für Android/Web/PWA mit Fortschrittsanzeige, Pflichtfeldprüfungen, Textentwurf, lokaler Schritt-Wiederaufnahme, Vorschau und transaktional abgesicherter Veröffentlichung. Fotos nach Neustart erneut auswählen; bestehende sichere Foto-/Firebase-Funktionen erhalten. Aktuelle Web-QA 49544428341 und Android-QA 49544443151 grün; Geräte-/Live-Abnahme offen. [Assistent-Bericht](docs/LIMBA_3_LISTING_WIZARD.md). Version 2.0.3 / Build 28; keine APK, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.7)

Persönliches Dashboard für Web/PWA und Android mit tatsächlichen Auth-/Händlerdaten, kontobezogenen geladenen Einträgen, separaten Nachricht-/Benachrichtigungszählern und 13 einklappbaren Einstellungskategorien. Bestehende Design-, Sprach-, Länder-, Währungs-, Push-, Datenschutz-, Händler- und Adminfunktionen verbunden; Administration serverrollenbasiert. 18 neue Texte in 14 Sprachen. Android-QA 49535317816 bestanden; neue Web-Profiltests bestanden; abschliessende Web-QA 49535636849 bestanden; Geräteabnahme offen. [Dashboard-Bericht](docs/LIMBA_3_PERSONAL_DASHBOARD.md). Version 2.0.3 / Build 28, keine APK, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.6)

Fahrzeugdetailansicht 2.0 für Android/Web/PWA: getrennte Übersicht, technische Daten, Zustand/Historie, Vehicle Pass, Verkäuferprofil und Borderless, Galerie und feste Aktionen. Vorhandene Daten, validierte Händlerlogos, keine erfundenen technischen Werte oder nicht verfügbaren Angebote/Termine. Erste Android-QA bestanden; Web-QA 49531238093 und Android-QA 49531265227 bestanden; Geräteabnahme offen. [Detail-Bericht](docs/LIMBA_3_VEHICLE_DETAILS.md). Version 2.0.3 / Build 28, keine APK, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.5)

Fahrzeugkarten 2.0 mit grösserer Galerie, Fotowischen und Position, schwebenden Favoriten, Schnellvergleich, tatsächlichen technischen Daten, serverseitig abrufbarer Händlerfreigabe, belegten Preisreduktionen und zeitbasiertem Neu-Inserat-Hinweis. Drive-Fahrzeuggesten erhalten; bestehende Fotosicherheit und Assets unverändert. Aktuelle Web-QA 49524334422 und Android-QA 49524346312 bestanden; Geräteabnahme offen. [Fahrzeugkarten-Bericht](docs/LIMBA_3_VEHICLE_CARDS.md). Version 2.0.3 / Build 28, keine APK, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.4)

Separate Startseite für Web/PWA und Android, neutrale Gastansicht, freiwillige lokale Personalisierung, Suchleiste, gespeicherte Suchen, Sitzungsverlauf, aktive Fahrzeugdaten, belegte Preisreduktionen und bestehende Limba-Funktionskacheln. Acht neue Texte in 14 Sprachen; kein neuer Backenddienst. Aktuelle Web-QA 49522296867 und Android-QA 49522305634 bestanden; Geräteabnahme offen. [Home-Bericht](docs/LIMBA_3_PERSONAL_HOME.md). Version 2.0.3 / Build 28, keine APK, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.3)

Fünf mobile Haupttabs, zentraler Inserieren-Button, getrennte kontobezogene Chat-/Benachrichtigungszähler, 16 neue skalierbare Icon-Konzepte und 14-Sprachen-Navigationsbeschriftungen. Original-Assets und Firebase-Sicherheitsregeln unverändert. Aktuelle Web-QA 49518808930 und Android-QA 49518822009 bestanden; Geräteabnahme offen. [Navigations- und Icon-Bericht](docs/LIMBA_3_NAVIGATION_ICONS.md). Version 2.0.3 / Build 28, keine APK, kein Deploy.

## Limba 3.0 – Experience (Arbeitsblock 1.2)

Limba-Air-Designsystem in Web/PWA und nativen Android-Kontrollkomponenten erweitert; System-Light-Parität, Fokusrahmen, Theme-Startfarben und Offline-Design. Vier lokale Node-Tests und Kotlin/JVM-Tokenprüfung bestanden; Web-QA (49516828827) und Android-QA (49516836919) bestanden; Geräteabnahme ausstehend. [Design- und Prüfbericht](docs/LIMBA_3_DESIGN_SYSTEM.md). Version 2.0.3 / Build 28 bleibt unverändert.

## Limba 3.0 – Experience (in Vorbereitung)

Arbeitsblock 1.1: GitHub-Basis, CI und erste Design-/Strukturplanung dokumentiert. [Bestandsaufnahme und offene Punkte](docs/LIMBA_3_PHASE1_BASELINE.md). Noch keine App-Funktionsänderungen; Version 2.0.3 / Build 28 unverändert. Keine APK, kein Deploy, kein Merge.

## Version 2.0.3 · Build 28
Limba Air: helle Standardansicht mit Pastellflächen, Orange-Akzenten, schwebender Navigation, bestehenden originalen 3D-Icons und unverändertem Logo. Web und native Android-App; Dark-/System-Modus bleiben wählbar. Keine Firebase- oder Funktionsänderungen. Geräte- und CI-Abnahme ausstehend.

Der [Firebase-Rollout für 2.0.2](docs/FIREBASE_ROLLOUT_202.md) dokumentiert den getrennten Web-Quellstand und die ausstehenden Produktionsschritte.

## CI-Stabilisierung (14.12.2026)

**Alle drei QA-Workflows für den Code-Commit `327b5be` bestanden.** [Android-QA](https://github.com/raiirajet/Luma/actions/runs/49370209092) · [Web-QA](https://github.com/raiirajet/Luma/actions/runs/49370209251) · [Firebase-Emulator-QA](https://github.com/raiirajet/Luma/actions/runs/49370209044). Unveröffentlichter Stand, Build 27; keine APK, kein produktiver Deploy.

- Node 22 bleibt erhalten: npm-generierter und SHA256-verifizierter Lockfile, Override `@firebase/database-compat: 2.1.7`, Database 1.1.5. Reguläres `npm ci --engine-strict` und echte Firestore-/Storage-Emulatorprüfung erfolgreich.
- Android: offizieller, SHA256-verifizierter Gradle-8.9-Wrapper eingecheckt (inkl. ausführbarem `android/gradlew`). Java 17, API 35, Kotlin-Kompilierung, Unit-Tests und Lint bestanden, ohne Paketierung.
- Web: Ubuntu 24.04 statt `ubuntu-latest` (Ubuntu 26.04 war inkompatibel mit Playwright 1.57); 46/46 automatisierte Tests und 12/12 Browser-Skripte bestanden. PWA-Test nutzt Funktionsauswertung statt CSP-verbotenem String-eval. CSP unverändert; tatsächliche Service-Worker-Registrierung, Offline-Fallback, Inserat-Lebenszyklus und CSP-Test bestanden. Alle Browser-Skripte werden auch bei Einzelfehlern ausgeführt.
- Firebase: Ausdruckslimit bei atomarer Inseratveröffentlichung behoben. Legacy-URL- und Metadatenvalidierung erhalten; bei serverseitig vorbereiteten Uploads wird die exakte vertrauenswürdige Grant-Bildliste mit Eigentum, Ablauf und atomarer Einlösung geprüft. Die echten Regeltests für klassische und vorbereitete Sechs-Foto-Inserate, Entwurf/Uploadgrant-Batch, Zugriffsgrenzen und Storage bestehen. 23/23 Backendtests, 0 übersprungen.
- Die früheren Offline-Berichte sind historische Prüfstände. Geräte-/FCM-Tests, produktive Migration/Löschkaskade, App-Check-/Staging-Abnahme, Lasttests und vollständige fachliche/linguistische Freigabe bleiben offen. Keine Änderung am Design oder an produktiven Daten.


## Limba 2.0.2 · Native Administration und Händlerpakete (Android-Buildnummer 27)

Unveröffentlichter Entwicklungsstand. Native Admin-Konsole (rollenbasierte Kontoliste, UID-Suche, Sperren, Meldungen, Löschanträge, Händler, Audit, Paketverwaltung). Händlerwiderruf erfordert zwei verschiedene aktuell berechtigte Händleradministratoren, einen expliziten Vorschlagsbezug und eine Begründung; pausiert atomar bis zu 100 aktive Händler-Inserate, entfernt die Paketzuordnung und verbirgt Firmenprofil/Medien über die vorhandenen Regeln. Grössere Bestände müssen separat geprüft werden. Händlerpakete: manuell angelegter Katalog, befristete Zuordnung (1–365 Tage), Entfernung und Stilllegung; ein konkreter Zusatznutzen ist der individuell wählbare Statistikzeitraum 1–30 Tage (7/30 bleiben ohne Paket). Keine vorgegebenen Preise, automatische Zahlungen oder Abos. Demo-Löschung prüft zusätzlich eigene verwaiste Chatnachrichten und Root-Unterkollektionen; Demo-Fotomigration hat reparierte CLI-Pagination. Produktive Löschung/Migration weiterhin nicht freigegeben. Siehe [Release-Bericht](docs/RELEASE_202.md) und [Abnahmecheckliste](docs/RELEASE_CHECKLIST.md).

## Limba 2.0.1 · Administration und Medien (Android-Buildnummer 26)

Unveröffentlichter Entwicklungsstand. Web-Fotoverwaltung umfasst Ersetzen, Hinzufügen und Entfernen. Erstupload-Sitzungen fixieren die freigabegesteuerte tokenfreie Abrufart. Administration: paginierte Benutzerliste, Konto-ID-Suche, Sperrübersicht, Händlerentscheidung mit Begründung und rollengetrenntes Auditprotokoll. Alte Direktfreigaben bleiben bis zum gesonderten Schalter `auditedDealerReviewsEnabled` möglich. Lokale Demo-Migration `functions/ops/migrate-demo-photo-urls.cjs` schreibt gültige Inseratreferenzen vor Tokenwiderruf um; Dry-run standardmässig, nur Loopback-Demo-Projekte, Clients/Worker stoppen. Demo-Kontolöschung prüft direkte Datenreste vor Auth-Löschung. Kein produktiver Zugriff. Siehe [Release-Bericht](docs/RELEASE_201.md) und [Abnahmecheckliste](docs/RELEASE_CHECKLIST.md).

### Vorheriger Stand: Limba 2.0.0 · Medienintegration (Android-Buildnummer 25)

Siehe [Release-Bericht 2.0.0](docs/RELEASE_200.md). Nicht zur Veröffentlichung freigegeben.

Basis: 1.9.8/23. Web-Fotoersetzung mit separater Freigabe, unveränderliche Objekte und Bereinigungsjobs; Händlerlogo und zwei Firmenfotos im Web, serverseitig begrenzt und ohne Storage-Downloadtoken; erweiterte Web-Inseratvorschau; Demo-Tokenwiderruf und wiederaufnehmbare Demo-Löschung. Siehe [Prüfbericht](docs/RELEASE_199.md) und [Abnahmecheckliste](docs/RELEASE_CHECKLIST.md). **Keine Release-Freigabe.**

### Vorheriger Stand: Limba 1.9.8 · Release-Stabilisierung (Android-Buildnummer 23)

Basis: 1.9.7/22. Siehe [Release-Stabilisierung](docs/RELEASE_STABILIZATION.md). **Keine Release-Freigabe.** Siehe [Phase-6-Prüfbericht](docs/PHASE6_QA.md) und [Abnahmecheckliste](docs/RELEASE_CHECKLIST.md).

Phase 6 ergänzt eine freiwillige Preisalarm-Einstellung im Postfach (Web/Android), eine standardmässig deaktivierte serverseitige Verarbeitung, zusätzliche Suchalarm- und Fotoschutzprüfungen sowie 23 explizite Übersetzungen je Sprache. Preisalarme werden nur bei aktiver globaler Freigabe und vorherigem persönlichem Opt-in erstellt; keine FCM-Preisalarme. `python3 scripts/release_preflight.py` zeigt lokale Buildblocker ohne Installation oder Deployment.

Phase 5 erweitert die Händler-Tagesstatistiken, verhindert Eigenfreigaben, ergänzt serverseitige Chat-Lesebestätigungen und das Nachladen älterer Nachrichten (Web/Android), stabilisiert Push-Einstellungen und bringt den manuellen Borderless-Rechner zurück. Showroom, Garage und Drive wurden gezielt erweitert. Alle neuen Backendfunktionen sind lokal entwickelt, nicht ausgerollt. Siehe [Phase-5-Prüfbericht](docs/PHASE5_QA.md) für Prüfungen und verbleibende Abnahmeblocker.

Phase 4 erweitert das native und webbasierte Designsystem, die Barrierefreiheit und die installierbare PWA. Offline wird ausschliesslich eine generische Seite angeboten; keine Kontodaten, Chats, Inserate oder Firebase-Antworten werden im Service-Worker-Cache gespeichert. Siehe [Phase-4-Prüfbericht](docs/PHASE4_QA.md).

**Produktionsprojekt:** Website und Android sind mit Firebase `limba-auto` verbunden. Authentication, Firestore und Cloud Storage sind eingerichtet; die Website wird unter [limba-auto.web.app](https://limba-auto.web.app) veröffentlicht. Der genaue Betriebsstand steht in [FIREBASE_LIMBA_SETUP.md](FIREBASE_LIMBA_SETUP.md).

- **Anmeldung:** Die produktive Website und die Release-APK verwenden E-Mail und Passwort über Firebase. Die herunterladbare Browser-Vorschau unterstützt eigene lokale Testkonten.
- **Firebase mit Konfiguration:** gemeinsames Auth-System mit E-Mail-Verifizierung und Passwort-Reset; synchronisierte öffentliche Fahrzeuge und Favoriten; Eigentümeransicht für aktive, pausierte und verkaufte Inserate.
- **Native Android-App:** echte Firebase-SDKs, Kamera-/Galerie-Auswahl über das Android-Dokument-Auswahlsystem, Upload bis 6 Bilder, Bearbeiten, Statuswechsel, Löschen und Fahrzeugmeldungen.
- **Web:** Bearbeiten, Verkauft/Pausiert/Reaktivieren, separater Kontospeicher und Meldungen. Kontakt-E-Mails werden nicht öffentlich gespeichert.
- **Sicherheit:** gehärtete Firestore-/Storage-Regeln mit Eigentümer-, Verifizierungs-, Schema-, Größen- und Bildpfadprüfung; erweiterte Emulator-Angriffstests und Web-/APK-CI.
- **GitHub Actions:** Die öffentlichen Firebase-Clientwerte sind reproduzierbar im Quellcode enthalten. Eine Release-APK wird nur mit den vier privaten Keystore-Secrets veröffentlicht; ohne sie entsteht ausschließlich ein Debug-Testartefakt.
- **Sprachen & Marken:** 14 Sprachversionen und die bestehende Markenliste bleiben erhalten.

**Wichtige Betriebsgrenzen (historisch dokumentierter Produktionsstand; nicht in Phase 1 neu verifiziert):** Der Blaze-Tarif und Cloud Storage in Zürich sind aktiv; Eigentümer-Upload, öffentliches Lesen, Fremdzugriffsschutz und Löschung wurden live mit zwei temporären Konten geprüft. Vor öffentlicher Veröffentlichung bleiben ein realer Website-/Android-Gerätetest, Datenschutz-/Rechtsprüfung und Anti-Spam-Maßnahmen erforderlich. Die alte Firestore-Client-Suche lädt maximal 300 aktive Inserate. Phase 3 ergänzt eine optionale serverseitige Firestore-Suche mit Cursor-Pagination ohne diese Gesamtgrenze; Elasticsearch bleibt als alternative Suchinfrastruktur erhalten. Aktivierung, Indizes und Skalierung sind separat abzunehmen. Ein vollständiges Moderator-Dashboard bleibt geplant.


Luma wurde von einem allgemeinen Kleinanzeigenmarkt in einen **reinen Personenwagen-Marktplatz** umgestaltet. Das Design ist eigenständig und orientiert sich bei den Suchabläufen an gängigen Fahrzeugbörsen, ohne Branding oder Gestaltung eines konkreten Wettbewerbers zu kopieren.

## Funktionen

- Responsive Auto-Startseite mit **Marke, Modell, Preis, Erstzulassung, Kilometer, Kraftstoff, Getriebe, Karosserie, Verkäuferart**.
- **435 kuratierte Automarken** (aktiv, historisch, regional, Luxus, Elektro und Kleinserien) in einem **durchsuchbaren Vorschlagsverzeichnis** (`car-brands.js`), inklusive türkischer und südosteuropäischer Hersteller. Modellvorschläge für häufige Marken; fehlende Marken und Modelle können frei eingegeben werden. Unterschiedliche Schreibweisen/Akzente werden beim Suchen normalisiert (z. B. Skoda → Škoda, VW → Volkswagen beim Inserieren). Die Liste erhebt keinen Anspruch auf jede jemals verwendete Marke; sie ist erweiterbar und benötigt keine Fremd-API.
- 12 Suchländer im Nutzer-Dashboard (lokal für Gäste; Firebase-Profil für eingeloggte Nutzer).
- 14 Sprachen: Deutsch, Englisch, Albanisch, Türkisch, Griechisch, Serbisch Latein/Kyrillisch, Slowenisch, Kroatisch, Mazedonisch, Bosnisch, Montenegrinisch, Bulgarisch, Rumänisch.
- EUR-Preise, Filter, Sortierung, gespeicherte Suchen, Favoriten, Detailansicht mit technischen Daten und Bildernavigation.
- Vollbild-Fahrzeug-Swipe mit Home oben rechts, Favorit unten rechts und einmaliger Einführung.
- Firebase Email/Password und Bestätigungs-E-Mail, Fahrzeug-Inserate und Fotouploads, Verwaltung und Löschung eigener Inserate. Funktionen sind gesperrt, solange Firebase nicht eingerichtet ist.
- **Ein einziges Musterfahrzeug:** schwarzer **Nissan GT-R R35 Black Edition (Beispieljahr 2013)** mit einer ausführlichen, in allen 14 Sprachen übersetzten Beschreibung und einer echten, passenden Fahrzeugaufnahme. **Preis, Kilometerstand, Ort und Zustand sind erfundene Testangaben**, kein Angebot und kein Verkäufer. Echte Nutzerfahrzeuge bleiben erhalten, falls Firebase aktiviert wird.
- **Rücknavigation:** Swipe → Hoch-/Rechtswischen → Fahrzeugdetails → «Zurück zum Swipe», Schliessen oder Browser-Zurück. Die Swipe-Infohilfe verfügt über «Zurück zum Fahrzeug». **Home** oben rechts verlässt Swipe; das **Herz** unten rechts speichert Favoriten. Bei nur einem Treffer werden links/abwärts keine endlosen Wiederholungen mehr ausgelöst.
- Die Gestenerkennung verhindert unbeabsichtigte Browser-Scroll-Abbrüche bei vertikalen Swipes. Tastaturpfeile sind zusätzlich als Alternative verfügbar.
- Eine angemeldete Person kann nach Bestätigung der E-Mail-Adresse im Kontodialog den Verifizierungsstatus erneut laden, damit der Inserat-Upload anschliessend möglich wird.

## Privat und Händler

Käufer können nach privaten Inseraten oder Händlerangeboten filtern. Wer sich als Händler registriert, gibt den Firmennamen an und bestätigt die E-Mail-Adresse. Bestehende Konten können die Händlerfreigabe im Kontomenü beantragen.

Unter **Konto → Freigabe Händler** können Administratoren offene Anträge freigeben oder ablehnen. Erst freigegebene Konten erhalten beim Inserieren die Händleroption. Die Anträge selbst sind privat.

## Firebase aktivieren

1. Firebase-Projekt `limba-auto`, Web-App und Android-App sind bereits angelegt; die **öffentliche** Client-Konfiguration ist eingecheckt. Keine Service-Account-Schlüssel einchecken.
2. Firebase Authentication mit E-Mail/Passwort und Firestore `(default)` in Zürich sind bereits aktiviert.
3. Cloud Storage ist im Blaze-Tarif regional in Zürich provisioniert; `storage.rules` sind produktiv deployt.
4. **Wichtig:** Firestore-Regeln schränken neue Anzeigen auf Kategorie `vehicles` und Fahrzeugdaten ein. Bestehende Nicht-Auto-Anzeigen aus älteren Luma-Versionen werden in der neuen Oberfläche ausgefiltert. Daten werden nicht gelöscht.
5. Erst nach Moderation, Rechts- und Datenschutzprüfung sowie Schutz gegen Betrug öffentlich zum Handel freigeben.

Der [Limba-Betriebsleitfaden](docs/LIMBA_SECURITY_OPERATIONS.md) beschreibt Regelvergleich, App Check und die Reihenfolge für Firebase-Deployments. Die separate GitHub-Pages-Veröffentlichung ist ausschliesslich manuell auf `main` möglich. Die APK-Erstellung ist ebenfalls manuell; reguläre QA-Workflows erzeugen keine APK.

## Phase 1 – Entwicklung und Freigabe

Der Quellstand basiert auf `44507087f1ad025523a3faf5afbaf4dc4dd5bf29` (1.9.1/16). Version 1.9.8/23 baut auf 1.9.7/22 und 1.9.6/21 sowie Phase 4 (1.9.5/20), Phase 3 (1.9.4/19), Phase 2 (1.9.3/18) und Phase 1 (1.9.2/17) auf und ist ein **unveröffentlichter Entwicklungsstand**, keine abgenommene APK. Backend-Paketversion und Firebase-Release-Flags sind eigenständige Verträge und unverändert.

- [CHANGELOG](CHANGELOG.md) und [Phase-1-Prüfbericht](docs/PHASE1_QA.md) dokumentieren Änderungen, Testergebnisse und Blocker.
- `bash scripts/test_phase1.sh` führt die lokale statische und Offline-QA aus. Mit `LIMBA_RUN_BROWSER_QA=1` werden alle Browserprüfungen zusätzlich ausgeführt; optional `LIMBA_CHROMIUM_EXECUTABLE=/pfad/zu/chromium` setzen.
- Android: Java 17, Gradle 8.9, SDK 35. `gradle --no-daemon :app:compileDebugKotlin :app:testDebugUnitTest :app:lintDebug` im Verzeichnis `android` prüft ohne APK-Erzeugung. Der offizielle Wrapper ist im Ausgangsarchiv nicht enthalten; `scripts/generate_gradle_wrapper.sh` erzeugt ihn in einer vorbereiteten Umgebung mit offiziell veröffentlichtem Distributions- und Wrapper-JAR-Checksum. Bis dahin benutzt CI fest Gradle 8.9.
- Backend: `npm ci --prefix functions` nutzt die bestehende Lockdatei. Achtung: Die Lockdatei enthält zwei transitive Firebase-Pakete mit Node-24.12-Mindestversion, obwohl Functions Node 22 konfiguriert. Vor einer Backend-Freigabe müssen kompatible Abhängigkeiten mit neu erzeugter Lockdatei und Emulator-Tests bestätigt werden.
- Der manuelle Workflow **Limba release recovery (no APK, no deploy)** erzeugt getrennte Kandidaten für Node 22 und den verifizierten Gradle-Wrapper. Kandidaten werden nicht automatisch eingecheckt. Der Workflow ist noch nicht in GitHub ausgeführt.
- Die Firebase-QA verwendet ausschliesslich `demo-limba`-Emulatoren. Ein produktiver Deploy, App-Check-Umschaltung und APK-Build bedürfen einer separaten Freigabe.

## Lokal starten

```bash
python3 -m http.server 8080
# http://localhost:8080/
```

Diese Web-App verwendet ES-Module und benötigt daher einen lokalen HTTP-Server. Die separate `preview.html` ist als einzelne Datei auch direkt im Browser aufrufbar. Sie kann mit `python3 build_preview.py` aus den aktuellen Quelldateien neu erzeugt werden.

## Regressionstests

Die Skripte `qa_regression.py` und `test_swipe_pointer.py` prüfen die lokalen Oberflächen mit Playwright/Chromium bei 1440 px und 390 px. Geprüft wurden unter anderem:

- genau ein Demoauto und dessen ausführliche Beschreibung in allen 14 Sprachen
- Marke/Modell/Preisfilter, Reset, Suchländer, gespeicherte Suchen, Merkliste
- Swipe-Einführung, Infohilfe mit Zurück, Gesten in alle vier Richtungen, Klick auf Favorit, Home
- Zurück aus Detailansichten mit Button, Escape und Browser-Verlauf
- Gast-Authentifizierungsdialog (Firebase noch nicht eingerichtet) und JavaScript-Laufzeitfehler

Tests laufen ohne Zugriff auf externe Bilder; Bilddarstellung und echte Firebase-Backend-Interaktionen müssen zusätzlich nach dem produktiven Einrichten geprüft werden.

```bash
python3 build_preview.py
python3 qa_regression.py
python3 test_swipe_pointer.py
```

## Bild und Datenherkunft

Die Beispielaufnahme zeigt einen echten schwarzen GT-R: [Joshua Spence / Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Nissan_GT-R_R35_Black_Edition.JPG), **CC BY-SA 4.0**. Die Urheberangabe und die Lizenz sind aus der Fahrzeugdetailansicht verlinkt. Angaben zum Modellantrieb, V6-Biturbo und zur Black Edition sind mit dem [2013 Nissan GT-R Press Kit](https://usa.nissannews.com/en-US/releases/2013-nissan-gt-r-press-kit) gegengeprüft; die Verkaufsdaten sind ausdrücklich fiktiv.

## Grenzen

- Registrierung, Firestore und Cloud Storage sind produktiv konfiguriert; Foto-Uploads sind für verifizierte Eigentümer freigeschaltet.
- Keine echte Händlerprüfung, Finanzierung, Zahlungsabwicklung, Fahrzeughistorie oder automatische Angebotsübersetzung. Für diese Funktionen sind Dienste und Rechtsprüfung notwendig.
- Suche basiert aktuell auf den geladenen Inseraten (bis 300 Firestore-Dokumente); für Produktion werden serverseitige Pagination, Suche und Anti-Spam-Moderation benötigt.
- Originaltexte von Nutzern sind bewusst unverändert; ein Übersetzungsdienst wäre eine zukünftige Option.

## Markenverzeichnis aktualisieren

`car-brands.js` enthält die lokalen Marken- und Modellvorschläge. Eine Automarke wird nicht blockiert, nur weil sie noch nicht auf der Liste steht: Marken können bei der Inseratserstellung unter Beachtung der Länge/Zeichenvalidierung selbst eingetragen werden. Suchen akzeptieren Teilnamen und Akzentvarianten. Für verlässliche Datenqualität sind künftig Moderation und Marken-Alias-Prüfungen sinnvoll.

## Limba Designsystem (November 2026)

Das Markendesign verwendet die 18 vom Betreiber gelieferten transparenten 3D-PNG-Funktionsicons plus Wortmarke, Symbol und App-Icon. Text- und Bedienoberflächen tragen den Namen **Limba**. Die GitHub-Repository-URL und die Android-App-ID `ch.luma.auto` bleiben bewusst bestehen, damit die bestehende Installation / Web-URL erhalten bleiben; ohne hinterlegte Release-Signing-Secrets bleibt die APK eine debug-signierte Vorabversion.

## Floating Plus und Fahrzeug-Steckbrief

- Dezent sichtbarer Floating-Plus-Button für die Fahrzeuginserierung auf Desktop/Mobilgeräten; Swipe bleibt ungestört.
- Lokale Testkonten lassen sich in der Browser-Vorschau registrieren und mit PBKDF2-SHA256-Prüfwert wieder anmelden; die Daten bleiben **nur im Browser**. Es werden keine Klartextpasswörter gespeichert. Diese Konten funktionieren in der eigenständigen Browser-Vorschau.
- Echte E-Mail-Registrierung, Verifizierungs-E-Mail, Passwort-Zurücksetzen, Inseratserstellung und Fotoupload sind produktiv mit Firebase `limba-auto` verbunden. Die öffentlichen Client-Konfigurationen sind eingecheckt; Administrator- und Signing-Schlüssel bleiben außerhalb des Repositorys.
- Die eigenständige Browser-Vorschau kann lokale Testinserate und ein kleines Foto im Browser speichern.
- Das Formular zeigt einen strukturierten Fahrzeug-Steckbrief mit Unfallfahrzeug (Ja/Nein/Keine Angabe), kurzer Zustandsnotiz, freier Beschreibung und technischen Daten.
- Das vorgeschlagene Backend-Schema `firestore.rules` wurde um `accidentStatus` und `conditionNote` erweitert, die Regeln müssen **gesondert getestet und deployed** werden. Neue Datensätze nach diesen Regeln müssen beide Felder liefern; bisherige veröffentlichte Fahrzeuge bleiben lesbar.
- Alle neuen UI-Texte sind über `feature-i18n.js` in sämtlichen 14 UI-Sprachen hinterlegt. Die Android-Version enthält dieselben übersetzten Strings in `android/app/src/main/assets/i18n.json`.

## Phase 2: Sicherheit und Datenschutz (Entwicklungsstand)

Die neue Kontoseite bietet einen paginierten JSON-Datenexport, Löschanträge mit Status und Vier-Augen-Freigabe sowie getrennte Moderations- und Datenschutzrollen. Eine ausschliesslich auf lokale Demo-Emulatoren begrenzte Löschkaskade mit standardmässigem Dry Run ist enthalten. Android kann Anträge einreichen und abfragen; Export und Administration erfolgen im Web. Keine automatische endgültige Löschung, kein produktiver Deploy. Rollen werden nur serverseitig durch den Betreiber vergeben; keine Selbstvergabe. Details, Datenumfang, Aufbewahrungsvorschlag, App-Check-/Storage-Rollout und offene Abnahme: [Phase 2](docs/PHASE2_QA.md).

## Phase 3 – Marktplatz und Suche

- Neue optionale Firestore-Suche mit Cursor-Pagination (24 Treffer pro Seite, maximal 96 gelesene Kandidaten pro Aufruf); `marketplaceRelease/v1_9.firestoreSearchEnabled` erst nach Staging-Abnahme aktivieren. Elasticsearch hat Vorrang, wenn `searchEnabled` aktiv ist.
- Fotosortierung und Titelbild über eigentümergeprüften Server-Endpunkt, ohne neue URLs oder Änderungen an Bilddateien.
- Serverabruf für Detailansicht und Favoriten beim erneuten Öffnen; leere Zwischenseiten in der paginierten Suche können weitergeladen werden.
- [Phase-3-Prüfbericht](docs/PHASE3_QA.md). Keine APK, kein Deploy, keine Änderung produktiver Flags.

- Firebase-Zwischenlauf 49605668140: Legacy-Sechs-Foto-Update weiterhin über Ausdrucksbudget. Metadaten-Update verlangt unveränderte Bildliste und Titelbild, vollständige Metadaten-/Foto-Detail-/Batterievalidierung und gültige Bildform; URL-Regex bleibt bei Ersterstellung, Fotoänderungen nur über bisher abgesicherten Serverpfad. Keine neue Bild-URL durch Client-Update zulässig. Bestehende unveränderte Legacy-URLs werden nicht erneut regex-geprüft. Sicherheitsregression für sechs Fotos und ungültige Änderungen erweitert. Abschluss-CI ausstehend.

### Ergänzende optionale KI-Textfunktion

Eigene Inseratbeschreibung übersetzen oder sprachlich überarbeiten: separate Freigabe `limbaAiTextEnabled` (standardmässig aus), Konto muss Eigentümer sein, exakter servergeprüfter Quelltext (15–1500 Zeichen) vor Versand sichtbar, ausdrückliche Einwilligung je Anfrage, keine automatischen Chat-/Dokumentzugriffe. Heuristischer Kontakt-/Identifikatorfilter, Nutzer bestätigt keine persönlichen/vertraulichen Angaben; keine Garantie vollständiger PII-Erkennung. Ausschliesslich dieser bestätigte Text, Zielsprachcode und Aufgabe werden an den separat provisionierten Provider geschickt; keine UID, IDs oder andere Daten. Strukturierte Antwort, max. 700 Ausgabetokens, 12s Timeout, Zahlensignatur muss unverändert bleiben; semantische Faktentreue nicht automatisch beweisbar, daher ausschliesslich als manuell zu prüfender Entwurf, niemals automatisch veröffentlicht. Gemeinsam genutzte paid-Quota. Vier neue Texte in 14 Sprachen (insgesamt 27). Kein Live-Provider-Aufruf, keine Keys, kein Deploy. Vor Freigabe Datenschutz-/Vertragsprüfung, Quellen-/Sprachqualität und echte Geräte-/Provider-Tests erforderlich.

### Ergänzende Prüfung

Zwischen-CI dbca277: Android 49606276689 und Web 49606276094 grün; Firebase 49606275933 bestätigte Legacy-Sechs-Foto-Erstellung und -Änderung, aber Ausdruckslimit bei atomarer vorbereiteter Sechs-Foto-Erstellung. Doppelte Grant-Existenz-/Feldzugriffe vereinfacht; identische Besitz-, Ablauf-, Verbrauchs- und exakte URL-Listenbedingungen bleiben. Maximalkonfigurations-Test enthält jetzt zusätzlich Garantie. Neue QA erforderlich. Fahrzeugfragen wählen belegte Inseratfelder über begrenzten mehrsprachigen Wortschatz; unbekannte Fragen/fehlende Werte werden nicht beantwortet. Zwei weitere Texte (29 insgesamt) in 14 Sprachen; Parser-Regressionen ergänzt. Keine APK, kein Deploy.

### Nachtrag 2.8 – KI und Regression

Limba AI erkennt zusätzlich ausdrückliche Leistungs-, Hubraum-, Batterie- und Verbrauchsgrenzen mit Einheiten sowie erkannte Allrad-Begriffe ausschliesslich als Verkäufer-Ausstattungstextfilter (kein verifiziertes Antriebsfeld). Mehrsprachige Alias-/Negationsbehandlung ergänzt; keine freie Interpretation oder externe Aktivierung. Explizite Filter dürfen durch das externe Modell nicht stillschweigend entfernt werden. Drive-UI-Browserfixture und Datenschutzexport/-Löschantrag-Regression ergänzt. Empfehlungen aus geladenen Daten, keine vollständige Marktabdeckung; bezahlte Platzierungen nicht implementiert/aktiviert. Abschluss-CI gesondert prüfen.

### Ergänzung Limba AI und QA

Motorisierungsvergleich von 2–4 zuvor ausgewählten eindeutigen Inseraten: serverseitige Autorisierungs-, Status- und Moderationsprüfung, nur vorhandene Motor-/Ausstattungsfakten, keine erfundenen Daten, kein externer Aufruf. Lokalisierte allgemeine Begriffsdefinitionen (PS, kWh, Verbrauch, Allrad) als getrennte generische Wissensquelle in 14 Sprachen. Acht neue Übersetzungsschlüssel. Falsche Cabrio-/Coupé-Aliaszuordnung entfernt; PS-Grenzen nicht als HP-Grenzen interpretiert. Drive-Browserfixture verwendet echten isolierten Browser-Origin; lokaler Storage-Zugriff abgesichert. Zwischen-CI 2e11730: Android 49609966446, Web 49609966506, Firebase 49609966438 bestanden. Abschluss-CI und echte Geräte-/Provider-/Staging-Abnahme offen. Keine APK/Versionserhöhung/Live-Flag/Deploy.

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
