# Limba Auto 2.0.0 – Build 25 (unveröffentlicht)

## Implementiert
- Android: Meine Inserate → Fahrzeugfotos → Ersetzen/Hinzufügen/Entfernen; neue serverseitige Freigabeprüfung, serverfrische Bilder, Dateiauswahl, JPEG-Konvertierung auf Hintergrundthread, UID-/Dialogprüfung und erneutes Laden nach Erfolg. Letztes Foto darf nicht entfernt werden, maximal sechs Bilder. Bestehendes Umsortieren bleibt erhalten. Bei Activity-Neuerstellung muss Auswahl erneut begonnen werden.
- Android: Kontobereich freigegebener Händler → Firmenbilder. Logo und zwei Bilder anzeigen, ersetzen, einzeln entfernen. Öffentliche Profilanzeige nutzt dieselben Firestore-Regeln; keine dauerhaften Storage-Downloadtokens für Firmenmedien. Native UI muss noch kompiliert/abgenommen werden.
- Backend: `replaceListingPhoto` nimmt optional `operation` (`replace` Standard, `add`, `remove`) an. Eigentümer, Sperre, Moderation, Quota, exakter alter Bildstand werden transaktional geprüft. Fotoanzahl 1–6, Titelbild und Fotoangaben konsistent; alte Dateien verzögert und generationsgeschützt bereinigt. Kein In-place-Overwrite. Alte Clients ohne `operation` bleiben kompatibel. Web-UI weiterhin nur Ersetzung/Umsortierung.
- Firmenmedia-Callable akzeptiert optional `expectedUid` zur Abwehr von Kontowechseln beim Upload.
- Neuer kanonischer URL-Typ `https://firebasestorage.googleapis.com/v0/b/<bucket>/o/<encoded-path>?alt=media` ohne Token. Web/Android lesen solche URLs via Firebase Storage SDK (max. 5 MiB); Web-Blob-URLs auf Kontowechsel/Entfernen widerrufen, Android Glide-Disk-/Memory-Cache dafür deaktiviert. Legacy-URLs unverändert. Neuer optionaler Schalter `marketplaceRelease/v1_9.rulePhotoWritesEnabled` für bearbeitete Bilder, standardmässig aus. Objektmarker `limbaRulePhoto` erzwingt bei öffentlichem Regelabruf exakte Referenz im aktiven Inserat; alte Token-URLs bleiben davon unberührt. Kein produktiver Freigabeschalter verändert.
- Moderation darf eine Lösch-Tombstone-Sperre nicht über das normale Vier-Augen-Sperrverfahren aufheben. Vorhandene Demo-Kaskade bleibt unverändert demo-beschränkt.
- Drei neue Medien-Schlüssel in 14 Sprachen, 42 neue Einträge. Keine Behauptung einer vollständigen Sprachabnahme.

## Prüfstatus
- Kombinierter Offline-Lauf: 35/35 Node-Doubles/PWA erfolgreich (vor zusätzlichem Tombstone-Test). Alle JS-/Python-Syntaxprüfungen, Web-Staging, 18 Suchfelder, Katalog, Übersetzungsabgleich und tokenfreie URL-Validierung erfolgreich. Werkzeugzeitlimit beim Kotlin-Schritt; kein gesicherter Gesamt-Exitcode.
- Danach gesamtes Node-Double-/PWA-Testset erneut erfolgreich: **36/36**. Darin 17/17 gezielte Datenschutz-/Medien-Tests einschliesslich neuem Tombstone-Test. Kotlin-Medien-Hilfsfunktionen separat kompiliert und ausgeführt. Workflow-YAML geprüft.
- Browser-Smoke-Tests für Ersetzung und Sortierung gestartet, beide vor Testausführung blockiert: Playwright-Chromium-Binary fehlt. Keine Browser-Abnahme behauptet.
- Firebase-Regeltest für referenzierte/nicht referenzierte tokenfreie Bilder ergänzt; nicht ausgeführt. Keine echte Firebase-, Android- oder Produktionsabnahme.
- `release_preflight.py`: sieben bekannte Blocker reproduziert (zwei Node-Engine-Konflikte, fehlende SDK-/Rules-Abhängigkeiten, Wrapper, Gradle, Android API 35). npm-Registry DNS-Auflösung fehlgeschlagen. Lockfile unverändert.

## Offene kritische Punkte
- Neue tokenfreie Fotos ausschliesslich in separatem Staging aktivieren, erst nach echten Storage-Regel-/SDK-/CORS-/App-Check-Tests auf Web und Android. Neue bearbeitete Bilder unterstützen tokenfreie Schreibweise; Erstupload und Altbestände müssen noch migriert werden. Keine automatische Tokenrevokation im produktiven Projekt. Downloadtoken bleiben bis Migration ein Risiko. Browser-Blob-Anzeige und native Bilder können naturgemäss nicht rückwirkend aus bereits angezeigtem Inhalt entfernt werden.
- Vollständige Android-Kompilierung, reale Geräte-/Picker-/Authentifizierungstests und UI-Regressionsabnahme.
- Produktive wiederaufnehmbare Kontolöschung und Aufbewahrung/Backup-Konzept, vollständige Admin-Konsole, Händlerpakete, vollständige Übersetzungen, weiterer Motorenkatalog, Web-Hinzufügen/-Entfernen. Keine Produktionsfreigabe.
- Bestehende `RELEASE_CHECKLIST.md` ist massgebend; alle noch offenen Punkte bleiben explizit offen. Keine APK, kein Deployment, keine produktiven Daten verändert.
