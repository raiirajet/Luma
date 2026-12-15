# Limba 3.0 – Arbeitsblock 2.3 Limba Radar

Stand 15.12.2026; Basis 1cf3bb88d21868b629da1843f36ecd2e37019434. Version 2.0.3 / Build 28 unverändert.

## Umfang
- Bestehende kontogetrennte Suchprofile, Suchfilter, Länder, Radius und neue Inserat-Alarme weiterverwendet. Explizite Preisreduktions-Einwilligung je aktivem Suchalarm auf Web/PWA und Android. Fünf zusätzliche Texte in 14 Sprachen; Altbackend ohne explizite Bestätigung wird nicht als Erfolg angezeigt.
- Bestehende Alert-ID und Legacy-/Smart-Match-Modus erhalten. Optional priceDrops und priceDropsSince serverseitig in bereits geschütztem searchAlerts-Pfad. Aktivierung benötigt verifizierten Account und eigenen, standardmässig deaktivierten radarPriceDropsEnabled-Release-Schalter; keine Flag-Aktivierung vorgenommen. Web und Android zeigen die Verfügbarkeit an, Opt-out bleibt möglich. Preis-only-Anfragen benötigen einen noch existierenden Suchalarm und legen gelöschte Alarme nicht neu an. Opt-out löscht Zeitstempel; keine rückwirkende Einwilligung. Export/Löschpfade erfassen bestehende Collection.
- Neue Preisreduktionsjobs verwenden bestehende listingSearchJobs-Queue mit begrenzter Pagination und Laufanzahl, maximal 24 Stunden alte Ereignisse. Transaktionale Prüfung aktueller Sichtbarkeit, Eigentümer, Moderation, Sperre, Preis, Flag und aktiver vorheriger Einwilligung; gemeinsame Benachrichtigungs-ID mit Favoriten-Preisalarmen verhindert Doppelmeldungen auch bei mehreren Profilen. Bestehende Preisalarm-UI zeigt alten und neuen Preis. Preisreduktionsmeldungen bleiben in-app ohne FCM, bestehende Push-Einwilligung für neue Inserate unverändert.
- Android: Konto-Guards bei verspäteten Suchalarm-Snapshots und Callback; Web: vorhandener Generationenschutz und Busy-Keys. PWA behält generischen Offline-Cache ohne private Daten.

## QA
- Abschlussläufe 2.2 erneut geprüft: 49574132464, 49574125439 und 49574113407 erfolgreich.
- [Firebase 49574942519](https://github.com/raiirajet/Luma/actions/runs/49574942519) erfolgreich; 27/27 Functions-Tests, kein Skip. Neuer Radar-Emulatortest mit fehlendem Flag, Opt-in/out, verspäteter Einwilligung, Fremdland, eigenem Inserat, Mehrfachprofilen, Favoriten-Dedup, nur Radar, Moderationssperre und Ereigniswiederholung.
- Weitere Regressionen: Sprachparität und Web-Altbackend/Kontowechsel; letzte CI noch zu bestätigen.

## Grenzen und Entscheidungen
- Keine automatische Aktivierung, kein neues externes System, keine neue Push-Art oder E-Mail/Digest-Intervalle. Preisalarme für Suchprofile nur bei explizit aktiviertem radarPriceDropsEnabled-Release-Schalter (unabhängig von Favoriten); individuelle Zustellintervalle und gesonderte Radar-Push-Einwilligung fehlen. Die zusätzliche globale paginierte Suche pro Preisereignis kann zusätzliche Firestore-Lesekosten und Warteschlangenlatenz verursachen; Last-/Kostenmessung und Staging-Freigabe erforderlich.
- Phase-1-Restpunkte bleiben offen: persistente private Fotoentwürfe, Teilupload-Wiederaufnahme, freie Zuschnitte, Remote-Fotoeditierung, native EXIF-Prüfung, vollständiger Motorisierungskatalog, Geräte-/TalkBack-/WCAG-/PWA-/Live-Firebase-/Performance-Abnahme. Keine vollständige Abnahme behauptet.
- Keine APK, kein Merge, kein Deploy, keine Versionserhöhung, Original-Logo/Assets und Firebase-Regeln nicht geändert.
