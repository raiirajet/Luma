# Limba Android 2.0.3 (unveröffentlichter Entwicklungsstand, Build 28)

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
- Grenzen: kein freier KI-Chat, optionale Übersetzung/Überarbeitung eigener explizit bestätigter Inserattexte vorbereitet; keine beliebigen privaten Texte, keine vollständige Sprachinterpretation. Entwurf aus strukturierten Inseratsfakten. Echte Provider-, Geräte-, Staging- und Abschluss-CI offen. Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy. [Bericht](../docs/LIMBA_3_AI.md).


## Limba 3.0 – 2.7 Backend-Zwischenstand

2.6 Web 49604583889 und Android 49604583817 grün. Firebase 49604583823 meldete Ausdruckslimit der Firestore-Regeln; Foto-URL-Validierung ohne Lockerung auf vorhandene Hilfsfunktion umgestellt, neue Prüfung erforderlich. Neuer begrenzter Assistenz-Callable in europe-west6, serverseitiges optionales Modell mit expliziter Einwilligung und getrennter Freigabe, 6 Anfragen/Stunde, 20/Tag/Konto, 500/Tag global, 100 externe/Tag, keine Rohprompts/UIDs an Provider. UI und Abschluss-QA noch offen. Keine APK, kein Deploy, Version 2.0.3 / Build 28.


### Nachtrag 2.6 vor Arbeitsblock 2.7

Android 49603109935 und Firebase 49603110007 erfolgreich. Web 49603109969: beschädigtes Python-Testskript durch fehlerhafte Ersetzungssequenz korrigiert; erneute QA erforderlich. Neues optionales Verkäufer-Garantiefeld (ja/nein/unbekannt) in Android/Web/PWA, Vergleich, Detail, Entwurf, Firestore-Validierung und Tests; Schreiboberfläche nur mit explizitem `warrantyEnabled`-Schalter. Keine nachträgliche Behauptung einer verifizierten Garantie. Kein Deploy, keine APK, Version 2.0.3 / Build 28.


## Limba 3.0 – Arbeitsblock 2.6 Fahrzeugvergleich (Entwicklung)

- main-Basis 6172cb0: alle sechs fachlichen QA-Läufe nach Branch-Übernahme grün; finale Ausgangsläufe [Android 49598113392](https://github.com/raiirajet/Luma/actions/runs/49598113392), [Web 49598113431](https://github.com/raiirajet/Luma/actions/runs/49598113431), [Firebase 49598113398](https://github.com/raiirajet/Luma/actions/runs/49598113398). Codespaces- und produktive Abnahme bleiben getrennt.
- Vergleich 2–4 Fahrzeuge, technische Daten, Verkäuferart/Standort, Zustandsdaten, Ausstattung, Verbrauch, Reichweite und Batterie; strukturierte Tabelle, bekannte Unterschiede und Wertebalken, unbekannte Daten nicht als Null anzeigen. Garantie im aktuellen freigegebenen Inseratschema nicht erfasst; keine erfundenen Daten.
- Kontogebunden auf dem Gerät speicherbare Vergleichs-IDs (keine Cloud-Synchronisation, keine gespeicherten Fahrzeugdetails); erneuter Serverabruf, kein Vergleich inaktiver Angebote im Onlinebetrieb. Explizite Kostenannahmen (bei bekanntem Verbrauch auch Jahresdistanz × Verbrauch × eigener Energiepreis / 100 + übrige eigene Jahreskosten), ungefähres Alter aus Baujahr, bestehender Borderless-Rechner und freigabegesteuerte Limba-Value-Abfrage. Native Value- und Importergebnisse jetzt direkt in horizontal vergleichbaren Kostenkarten; Vergleichs-IDs in Datenschutzexport und lokaler Löschanforderung berücksichtigt. 19 zusätzliche Texte in 14 Sprachen.
- CI-Zwischenfehler: Android 49602150865 fehlender ProgressBar-Import korrigiert; Web 49602525557 alte Erwartung zweier unabhängiger Auswahlen auf gemeinsame Markt-/Garage-Auswahl aktualisiert und deren Zurücksetzen zusätzlich getestet. Firebase 49602150737 und 49602525517 sowie Web 49602150925 grün. Neue Abschluss-CI separat bestätigen.

- Neue QA inklusive nativer Vergleichs-Unit-Tests und reale Geräte-/Live-/Barrierefreiheits-/Performance-Abnahme ausstehend. Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy. [Bericht](../docs/LIMBA_3_COMPARISON.md).

## Entwicklungsbasis ab 15.12.2026: main

- Alle 410 Commits (84 geänderte Dateien) aus `feature/limba-3-experience` wurden per Fast-Forward ohne Force-Push vollständig nach `main` übernommen. Der alte Branch bleibt als historischer Stand erhalten. Sicherung des früheren main: `backup/main-before-limba-3-2026-12-15` (03f1ec8); übernommener Stand: a2dfa52.
- Ab sofort ausschliesslich `main` für alle Entwicklungsarbeiten verwenden; keine neuen Entwicklungsbranches ohne ausdrückliche Freigabe. Vor jedem Arbeitsblock aktuellen Remote-Stand prüfen und parallele Änderungen erhalten.
- Android-, Web/PWA- und Firebase-Emulator-QA laufen bei jedem Push auf main; APK, produktiver Deploy und Versionsanhebung nur nach ausdrücklicher Freigabe. Version 2.0.3 / Build 28 bleibt unverändert. Original-Logo, Assets, 14 Sprachen und Sicherheits-/Datenschutzregeln erhalten.
- Letzte Phase-2.5-Quellcode-QA vor Übernahme: [Android](https://github.com/raiirajet/Luma/actions/runs/49594431119), [Web](https://github.com/raiirajet/Luma/actions/runs/49594431129), [Firebase](https://github.com/raiirajet/Luma/actions/runs/49594431232) erfolgreich; zusätzlicher [Android-Lauf](https://github.com/raiirajet/Luma/actions/runs/49594630298) grün. Neue main-QA separat prüfen; keine Produktions- oder Gerätefreigabe daraus ableiten.
- Offene Produktionsabweichung: [Regelvergleich 49514692239](https://github.com/raiirajet/Luma/actions/runs/49514692239) meldet abweichende Storage-Regeln; frühere OIDC-Authentifizierung fehlgeschlagen ([49514390545](https://github.com/raiirajet/Luma/actions/runs/49514390545)). Kein Eingriff in produktive Regeln/IAM. Codespaces-Prebuild 49501026352 scheiterte bei der Template-Erstellung; separater Infrastrukturblocker. Nächster fachlicher Arbeitsblock: 2.6 Fahrzeugvergleich 2.0.

## Limba 3.0 – Phase 2.5 Limba Value (Entwicklung)

Nachvollziehbare Bewertung ausschliesslich anhand tatsächlicher Limba-Angebotspreise: mindestens 6 verschiedene Verkäufer, max. 90 Tage alte Inserate, regional (bis 150 km bzw. gleiche Stadt) bevorzugt, sonst Landesmarkt, beobachtete Quartile und Median, Stichprobenumfang und Unsicherheit. Keine Schätzung bei fehlenden Daten, keine Verkaufsgarantie. Firebase-Callable getLimbaValue, Flag limbaValueEnabled standardmässig aus, 5 Anfragen je Konto/Stunde, max. 80 geprüfte Kandidaten; Moderation, Verkäuferrestriktionen und Aktualität erneut geprüft. Android/Web/PWA Fahrzeugdetail auf ausdrückliche Anfrage, 19 Texte in 14 Sprachen. Kein Antrieb aus Freitext abgeleitet; separates Antriebsfeld und Kartenintegration noch offen. 2.4 Abschluss-CI 49592712363/49592712286/49592712379 grün, neue Firebase-QA 49593635497 34/34 grün; Android 49593937446 und Web 49593937837 erfolgreich. Ergänzende Quellcode-Prüfungen c0abe8d: Firebase 49594431232, Android 49594431119, Web 49594431129 erfolgreich bestätigt. Version 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy. [Arbeitsblockbericht](../docs/LIMBA_3_VALUE.md).

## Limba 3.0 – Phase 2.4 Preisalarme 2.0 (Entwicklung)

Gemäss Masterprompt: fahrzeugbezogene Preisalarm-Einstellungen (Zielpreis EUR, Mindestsenkung %, optional Wiederverfügbarkeit) in vorhandenen Favoriten; serverseitige Validierung und separate globale/Geräte-Einwilligung. Web/PWA und Android mit realem zeitbasiertem Preisverlaufsdiagramm (bis zu 50 tatsächliche Ereignisse, keine erfundenen Preise), 13 neue Texte in 14 Sprachen inkl. Radar-Pause/Fortsetzung. Bestehende Suchprofil-Preisalarme und Push-Flags erhalten. Neue Freigabe priceAlertsV2Enabled standardmässig aus; keine Flag-Aktivierung. 2.3 Abschluss-CI Web 49577537217, Android 49577537182, Firebase 49577537163 grün. Erste 2.4 Firebase-QA 49591604679 grün (31/31). Web/Android-Freigabelistenfehler korrigiert; Abschluss-CI 49592712363/49592712286/49592712379 erfolgreich bestätigt. Version 2.0.3 / Build 28 unverändert; keine APK, kein Merge, kein Deploy. [Arbeitsblockbericht](../docs/LIMBA_3_PRICE_ALERTS.md).

## Limba 3.0 – Phase 2.3 Limba Radar (Entwicklung)

Fortsetzung 2.3: Pro aktivem Radarprofil sofort oder höchstens eine Meldung pro Stunde/Tag (übersprungene Meldungen werden nicht nachträglich gesammelt; Fahrzeuge bleiben suchbar). Separate kontogebundene Android-Geräte-Einwilligung für Preis-Push, eigener Kanal und standardmässig deaktivierter Server-Schalter priceAlertPushEnabled; Web/PWA weiterhin Posteingang, kein Browser-Hintergrundpush. 14 Sprachen, serverseitige Intervall-/Opt-in-Prüfungen und native JPEG-Metadatenprüfung ergänzt. Abschluss-CI 49577537163/49577537182/49577537217 nachträglich erfolgreich bestätigt. 

Bestehende Suchprofile und neue Inserat-Alarme erweitert um explizite Preisreduktions-Einwilligung pro aktivem Suchprofil. Web/PWA und Android, fünf neue Texte in 14 Sprachen, gemeinsame Ereignis-ID mit Favoriten-Preisalarmen, serverseitige erneute Prüfung von Freigabe, Einwilligung, Preis, Sichtbarkeit und Konto. Ursprünglicher Zwischenstand: Preisreduktionsmeldungen nur im Posteingang; jetzt optionale native Push-Einwilligung ergänzt. Separater Radar-Release-Schalter standardmässig aus; bestehender Favoriten-Preisalarm-Schalter bleibt unverändert. Erste Firebase-Emulator-QA 49574942519 erfolgreich (27/27 Functions-Tests). Zwischenstand 64ae984: Web 49575567711, Android 49575567725, Firebase 49575567546 erfolgreich (Web-Node 51/51, Functions 27/27). Abschluss-CI nach separatem Radar-Freigabeschalter: Web 49576019080, Android 49576019047, Firebase 49576019408 beim Abruf noch laufend; Geräte-/Live-Abnahme offen. [Arbeitsblockbericht](../docs/LIMBA_3_RADAR.md). Version 2.0.3 / Build 28 unverändert. Keine APK, kein Merge, kein Deploy.

## Limba 3.0 – Phase 2.2 Filterverwaltung

Aufklappbare native Filtergruppen, aktive Filteranzahl und Länder-Kacheln, vollständiger Reset, Bereichsprüfung und sofortige Suchzustandsspeicherung. Kontogetrennte lokale Suchkombinationen mit maximal 20 Einträgen, transaktionale Löschung, explizite Alarmverwaltung. Alte globale lokale Suchdaten werden keinem Konto automatisch zugeordnet. Android 49566661200 und 49567348103 erfolgreich; unscharfe native Suchvorschläge ergänzt, abschliessende QA 49567942200 und Kontrolllauf 49568249744 erfolgreich bestätigt; siehe [Bericht](../docs/LIMBA_3_FILTER_MANAGEMENT.md). Geräte-/Fotoabnahme offen. Keine APK.

## Limba 3.0 – Phase 2.1 Intelligente Fahrzeugsuche

Native verzögerte Suche (300 ms), kontobezogene lokale Historie (12 Begriffe), Katalog-/Motorisierungsvorschläge, 23 Filterfelder, optionale Verkäufer-Technikdaten und Cursor-/Generationsschutz. Live-Technikfelder standardmässig aus, unbekannte Werte ausgeschlossen. Android-QA 49554437685 erfolgreich; abschliessende QA 49555271747 ebenfalls erfolgreich bestätigt; siehe [Bericht](../docs/LIMBA_3_SMART_SEARCH.md). Geräte-, TalkBack-, Fotoentwurfs- und Live-Abnahme offen. Version 2.0.3 / Build 28, keine APK.

## Limba 3.0 – Phase 1.11 Abnahme

Version 2.0.3 / Build 28. Kamera-, Galerie- und Berechtigungsrückmeldungen an den ursprünglichen Inseratassistenten und Account gebunden. 1.10 Android-QA 49549461417 erfolgreich; aktuelle Android-QA 49550847487 erfolgreich. Reale Geräte-, TalkBack-, Fotoentwurfs-/Neustart- und Live-Firebase-Abnahme offen. Keine APK oder Installation zur Screenshot-Erstellung. [Phasenbericht](../docs/LIMBA_3_PHASE1_ACCEPTANCE.md).

## Limba 3.0 – Experience (Arbeitsblock 1.10)

Native Systemanimationen, 160-ms-Ansichtswechsel, haptische Rückmeldung gemäss System, Skeleton-Lebenszyklus, Screenreader-Status und Überschriften, skalierbare Katalog-/Formularfelder, verknüpfte Labels und 48dp zentrale Touchflächen. Vollständige Fotovorschau und bestätigter Uploadfortschritt. Aktuelle Android-QA 49549461417 erfolgreich abgeschlossen. Reale TalkBack-/Geräteabnahme offen. [Bericht](../docs/LIMBA_3_ACCESSIBILITY_MOTION.md).

## Limba 3.0 – Experience (Arbeitsblock 1.9)

Native Fotoauswahl mit Ersatz, Entfernung, Reihenfolge, Titelbild, Beschriftungserhalt, 90°-Drehung, mittigem 4:3-Zuschnitt, Auflösungshinweis und bestätigtem Foto-Uploadfortschritt. Begrenzte JPEG-Neukodierung mit EXIF-Ausrichtung ohne kopierte EXIF/GPS-Metadaten. Private temporäre Bearbeitungsdateien im vorhandenen Kamera-Cache; keine persistente Fotoentwurfsbibliothek. Aktuelle Android-QA 49547440780 erfolgreich abgeschlossen. [Bericht](../docs/LIMBA_3_PHOTO_MANAGEMENT.md).

## Limba 3.0 – Experience (Arbeitsblock 1.8)

Nativer Zehn-Schritte-Assistent, Fortschritt, Pflichtfeld-/Zahlenprüfungen, private Textentwürfe mit lokaler Schrittposition, Vorschau und transaktional abgesicherte Veröffentlichung. Fotos sitzungsgebunden; bestehende Bearbeitung und Upload-Sicherheit erhalten. Aktuelle QA 49544443151 bestanden; Geräteprüfung offen. [Bericht](../docs/LIMBA_3_LISTING_WIZARD.md).

## Limba 3.0 – Experience (Arbeitsblock 1.7)

Persönliches Dashboard, tatsächliche Kontodaten und 13 native einklappbare Einstellungskategorien (Händler/Admin bedingt), bestehende Auth-, Länder-, Währungs-, Design-, Push-, Datenschutz- und Händlerfunktionen, rollenbasierter Adminzugriff sowie BuildConfig-Version/Changelog. Android-QA 49535317816 inklusive neuer JUnit-Tests bestanden; Geräteprüfung offen. [Bericht](../docs/LIMBA_3_PERSONAL_DASHBOARD.md).

## Limba 3.0 – Experience (Arbeitsblock 1.6)

Native Fahrzeugdetails mit strukturierten Bereichen und Sprungnavigation, vergrösserter Galerie mit Wisch-/Pfeilnavigation, tatsächlichen Daten, Vehicle Pass, Batteriebericht, Händlerlogo/-bestand und unten fixierten Nachricht-/Favoriten-/Vergleichsaktionen. Fehlende Angaben werden nicht aus dem Fahrzeugmodell abgeleitet. Erste QA 49530839200 erfolgreich; QA 49531265227 ebenfalls bestanden; Geräteprüfung offen. [Bericht](../docs/LIMBA_3_VEHICLE_DETAILS.md).

## Limba 3.0 – Experience (Arbeitsblock 1.5)

Gemeinsame Fahrzeugkarten mit 236dp Galerie, Swipe/Pfeilen, Bildzähler, schwebendem Favoriten, Schnellvergleich, technischen Angaben und belegten Statusinformationen. Drive-Foto-Pfeile trennen Fotowechsel von Fahrzeuggesten; regelbasierte Fotoabrufe ohne permanenten Downloadtoken unverändert. Aktuelle Android-QA 49524346312 mit Kotlin-Kompilierung, JUnit-Tests, Lint und Release-Guards bestanden; Geräteprüfung offen. [Bericht](../docs/LIMBA_3_VEHICLE_CARDS.md).

## Limba 3.0 – Experience (Arbeitsblock 1.4)

Neue Discover/Home-Startseite mit Suche, vorhandenen Limba-Kacheln, optionaler lokaler Personalisierung pro UID, Sitzungsverlauf, Suchpräferenzen und tatsächlichen Preisreduktionsmeldungen. Kein neuer Firebase-Dienst; Profil-Icon statt zusätzlichem Fotoabruf. Aktuelle Android-QA 49522305634 inklusive Kompilierung, Unit-Tests und Lint bestanden; Geräteprüfung offen. [Bericht](../docs/LIMBA_3_PERSONAL_HOME.md).

## Limba 3.0 – Experience (Arbeitsblock 1.3)

Fünf mobile Haupttabs (Home/Discover, Suche/Markt, Inserieren, Nachrichten, Konto), zentrale Aktion, getrennte kontobezogene Zähler, neue gemeinsame Vektor-Icon-Konzepte, NavigationHistory/Scroll und IME-Insetbehandlung. Aktuelle native QA (49518822009) inklusive Kotlin-Kompilierung, Unit-Tests und Lint bestanden; Geräteprüfung offen. [Bericht](../docs/LIMBA_3_NAVIGATION_ICONS.md).

## Limba 3.0 – Experience (Arbeitsblock 1.2)

Gemeinsame native Kontrollradien, Touchgrössen, Textgrössen, Eingabeflächen und Fokusrahmen ergänzt. Feldbeschriftung über labelFor verknüpft; gespeicherter Light/Dark/System-Modus bleibt erhalten. Lokale Kotlin/JVM-Tokenprüfung bestanden; Android-QA (49516836919) inklusive Kompilierung, Unit-Tests und Lint bestanden; Geräteabnahme offen. [Designbericht](../docs/LIMBA_3_DESIGN_SYSTEM.md).

## Limba 3.0 – Experience (Vorbereitung)

Aktueller Ausgangsstand 2.0.3 / Build 28. [Arbeitsblock 1.1](../docs/LIMBA_3_PHASE1_BASELINE.md) dokumentiert die erfolgreiche Android-QA am Ausgangscommit und offene Design-/Geräteprüfungen. Noch keine native Codeänderung und keine APK.

Limba Air: helle Standardansicht mit Pastellflächen, Orange-Akzenten, schwebender Navigation, bestehenden originalen 3D-Icons und unverändertem Logo. Web und native Android-App; Dark-/System-Modus bleiben wählbar. Keine Firebase- oder Funktionsänderungen. Geräte- und CI-Abnahme ausstehend.

Neu: rollenbasierte native Administration unter Datenschutz; Händlerwiderruf und manuelle Paketverwaltung mit befristetem Statistikzusatznutzen. Kotlin-Kompilierung, Unit-Tests und Lint in GitHub-CI bestanden; Geräteabnahme offen. Siehe `../docs/RELEASE_202.md`.

Händlerentscheidungen laufen über den abgesicherten Callable `reviewDealer` mit Begründung und Audit. Dafür muss der neue Backendstand in Staging verfügbar sein. Native Kompilierung in CI bestanden; Staging-Gerätetest weiterhin erforderlich.

Phase 6: Preisalarm-Einstellung und Anzeige im Postfach, 23 synchronisierte Übersetzungen. Vollständige Android-Kompilierung in CI bestanden; Gerätetest noch offen. `python3 ../scripts/release_preflight.py` aus dem Android-Verzeichnis zeigt Umgebungsblocker.

Phase 5: Eingabefeldfehler aus Phase 4 korrigiert, Chat-Historie mit 50er-Seiten und Lesebestätigungen, Händler-Tagesstatistik, Borderless-Rechner, Showroom und Push-Synchronisierung. Android-Gesamtkompilierung in CI bestanden; End-to-End-Gerätetests sind noch offen. Kein APK-Build. Siehe `../docs/PHASE5_QA.md`.

- Paketname `ch.luma.auto`, Buildnummer 28.
- Dieselbe Firebase-Produktionskonfiguration wie die Website (`limba-auto`).
- E-Mail-/Passwort-Anmeldung, Registrierung, E-Mail-Verifizierung und Passwort-Reset. Bei der Registrierung stehen Privat und Händler zur Auswahl. Nach der E-Mail-Bestätigung prüft die Administration Händleranträge unter **Konto → Freigabe Händler**.
- Synchronisierte Inserate, Favoriten, Eigentümeransicht, Meldungen und Statuswechsel.
- Auswahl, Komprimierung und produktiver Upload von 1 bis 6 Bildern über Cloud Storage in `europe-west6` (Zürich).
- Galerieauswahl über den Android-Fotowähler. Die App fragt Kamerazugriff erst beim Aufnehmen eines Inseratsfotos ab.
- Gerätebenachrichtigungen für neue Treffer gespeicherter Suchen können bei der Aktivierung einer Suchbenachrichtigung oder im Benachrichtigungsbereich erlaubt werden. Die App empfängt sie, solange sie im Hintergrund noch läuft.
- Verkäufer-E-Mail-Adressen werden nicht öffentlich im Inserat gespeichert.
- Debug-APKs sind Testartefakte. Ein GitHub Release wird nur mit dem dauerhaft gesicherten privaten Release-Keystore erzeugt.

Die öffentliche Firebase-Clientkonfiguration liegt in `app/src/main/assets/firebase-config.json`. Sie enthält keine Administrator- oder Service-Account-Zugangsdaten.

Der dauerhafte Release-Schlüssel ist im Secret Manager des Projekts `limba-auto` unter `limba-android-release-signing` gesichert. Geräte mit einer älteren Debug-APK müssen beim ersten Wechsel zur Release-Signatur die Debug-APK deinstallieren.

## Entwicklungsprüfung ohne APK

Java 17 und SDK 35 installieren. Der offizielle Gradle-8.9-Wrapper liegt SHA256-geprüft im Repository. Im Android-Ordner `./gradlew --no-daemon :app:compileDebugKotlin :app:testDebugUnitTest :app:lintDebug` ausführen. [GitHub-QA bestanden](https://github.com/raiirajet/Luma/actions/runs/49370209092). APK-Erstellung nur über den separaten manuellen Workflow. Siehe [Phase-1-Prüfbericht](../docs/PHASE1_QA.md).

- Datenschutz: Löschantrag und Status nativ; JSON-Export und Moderation über die Website. Noch keine produktive Freigabe. Siehe [Phase 2](../docs/PHASE2_QA.md).

- Phase 3: optional paginierte Firestore-Suche und Fotosortierung mit Titelbild; Kompilierung in CI bestanden; Geräteabnahme offen. Siehe [Phase 3](../docs/PHASE3_QA.md).

## Phase 4 – Darstellung und Datenschutz

`LimbaDesign.kt` definiert die mit der Website abgestimmte Palette. Markt-Karten werden auf breiten Bildschirmen zweispaltig, Formulare und Detailkacheln passen sich an Schriftgrösse und Breite an. Der native JSON-Export nutzt `exportPersonalData` und den Android-Dokumentdialog; kein persistenter Zwischenexport. Bei Prozessende ist ein laufender Export zu wiederholen. Android-Gesamtkompilierung in CI bestanden; echte geräteübergreifende Firebase-Exportprüfung noch offen.

Version 2.0.0: native Foto- und Firmenmedien-Editoren integriert; Kompilierung in CI bestanden, Geräteabnahme ausstehend.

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
