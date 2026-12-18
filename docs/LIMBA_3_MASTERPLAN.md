# Limba Auto 3.0 – verbindlicher Masterplan und Restaufgabenregister

Stand 18.12.2026. Ursprüngliche Basis `7b186c9f5e3cb6d367a6b68c6ddd76214021425b` auf `raiirajet/Luma main`. Quelle: Original Schreiben.txt, 2'165 Zeilen, Version vom 15.12.2026, und AGENTS.md; [Phase 1](LIMBA_3_PHASE1_ACCEPTANCE.md), [Phase 2](LIMBA_3_PHASE2_ACCEPTANCE.md), [Phase 3](LIMBA_3_PHASE3_ACCEPTANCE.md), [Release-Checkliste](RELEASE_CHECKLIST.md). Dieses Register konkretisiert, ersetzt aber nicht die Originalanforderungen. Alle 65 IDs genau einmal. Keine Fortschrittsprozente.

## Status und Priorität

- **V** = vollständig implementiert und mit vollständiger Abnahme nachgewiesen. Derzeit kein gesamter Arbeitsblock entsprechend belegt.
- **I** = dokumentierter Kern implementiert, vollständige Abnahme ausstehend; mögliche Restfunktionen bei Detailinventur nicht ausgeschlossen.
- **T** = teilweise implementiert, konkrete funktionale oder technische Restarbeiten.
- **N** = vollständige geforderte Funktion/Abnahme nicht implementiert bzw. nicht nachgewiesen; bei späteren Phasen vorhandene Altmodule erst inventarisieren, nicht als gelöscht oder sicher abwesend behaupten.
- **B** = externer Blocker oder gesonderte Freigabe erforderlich (zusätzlich zu I/T/N). **G** = Phase nicht freigegeben, nicht beginnen. Status bezieht sich auf gesamten Arbeitsblock, nicht Einzeltest.
- **P0** Sicherheits-/Datenschutzrisiken, **P1** Kernfunktion/Datenkonsistenz, **P2** UX/Qualität. G bleibt gesperrt. P0 vor P1 vor P2; externe Blocker parallel separat dokumentieren statt die gleiche Arbeit zu wiederholen.

## QA-Basis

Android [50071159000](https://github.com/raiirajet/Luma/actions/runs/50071159000), Web [50071159063](https://github.com/raiirajet/Luma/actions/runs/50071159063), Firebase [50071158935](https://github.com/raiirajet/Luma/actions/runs/50071158935) erfolgreich auf Basiscommit. Alle drei auch für Einspruchs-UI 67327d7 und Backend 033a360 erfolgreich. Prebuild 50069578031 erfolgreich; fünf einzeln sichtbare laufende Prebuilds (50071158416, 50070660719, 50070474958, 50069772666, 50069353282); API meldet sechs, einer ohne Details. Keine queued. Keine vollständige historische Loganalyse. Neue Commits brauchen eigene QA.

## Arbeitsblöcke

### Phase 1 – Limba Experience

| ID / Arbeitsblock | Status | Vorhandener Stand | Konkrete Restaufgaben | Abnahmekriterium / Blocker | Priorität |
|---|---|---|---|---|---|
| 1.1 Globales Limba-Air-Designsystem | T | Gemeinsame Tokens, Light/Dark/System, Kontraste | Legacy-Ansichten vereinheitlichen; Typografie, Abstände, Dialoge und alle Zustände vergleichen | Designmatrix, tatsächliche Screenshots, Kontrast und Gerätefreigabe | P2 |
| 1.2 Vollständiges Icon-System | T | Originalassets und Icon-Zuordnungen, Premium-Icons | Inventar aller 24 im Masterprompt benannten Ziele; fehlende 3D-Assets ergänzen, Dateigrössen und Plattformparität prüfen | Icon-Matrix und visuelle Freigabe; spätere Feature-Icons an deren Phase koppeln | P2 |
| 1.3 Floating-Navigation 2.0 | I | Fünf Hauptziele, Badges, Filter-/Scrollzustand | Zurück, IME, Gesten, Systemleisten und Desktop in realen Clients prüfen | Geräte-/Browser-Matrix | P2 |
| 1.4 Personalisierte Startseite | T | Gastmodus, Opt-out, verfügbare Module | Profilbild, tatsächliche Radar-/Preis-/Empfehlungsdaten und Leerzustände inventarisieren; spätere Module nicht vortäuschen | Gast/Konto/Opt-out, echte Daten, keine Platzhalter | P2 |
| 1.5 Fahrzeugkarten 2.0 | T | Galerie, Favoriten, Vergleich, Preis-/Neu-Hinweise | Value-/Trust-Anzeige und vollständige Spezifikationen gegen vorhandene Daten prüfen | Kartenmatrix für private/Händler/fehlende Daten, Geräteprüfung | P2 |
| 1.6 Fahrzeugdetailansicht 2.0 | T | Struktur, Galerie, Verkäufer, Pass, Bewertungen | Technik-/Historien-/Garantieangaben und Verkäuferlinks auf Vollständigkeit prüfen; Angebote/Termine erst Phase 4 | Datenherkunft, Rollen, Aktionen und Responsive-Tests | P2 |
| 1.7 Persönliches Dashboard | T | 13 Kategorien, Konto, Rollen, Datenschutz | Private Profilbilder und Währungseinstellungen prüfen; Termine/MyCar in Phase 4/6 | Eigentum/Upload/Löschung, Konto-/Sprachwechsel | P2 |
| 1.8 Neuer Inseratassistent | I | 10 Schritte, Entwürfe, atomarer Abschluss, lokale Fotoentwürfe | Reale Neustart-, Netzwerk-, Konflikt- und Pflichtfeldtests; vorhandene Entwurfsfunktionen nicht erneut entwickeln | Keine Dubletten bei Wiederholung; Android/Web/PWA-Gerätenachweis | P1 |
| 1.9 Fotoverwaltung 2.0 | I | Fotoersatz, Sortierung, Zuschnitt, Drehung, Byte-Wiederaufnahme und lokale Entwürfe | Metadaten, grosse Dateien, Speicher, konkurrierende Bearbeitung und sichere Wiederaufnahme unter realen Bedingungen | Medien-/EXIF-/GPS-/Netzwerk- und Stagingtests | P1 |
| 1.10 Animationen und Barrierefreiheit | T | Reduced motion, Fokus, Labels, Haptik | WCAG 2.2 AA vollständig, 48dp, TalkBack, Reflow, Tastatur, schwache Geräte | Automatisierte und manuelle A11y-Matrix | P2 |
| 1.11 Abnahme Phase 1 | T+B | Browser-Screenshots, Theme-/Sprachmatrix, QA | Offene 1.1–1.10 prüfen, reale Android-Aufnahmen und PWA-Installation | Geräte und ausdrückliche Freigabe; keine APK in aktuellem Auftrag | P1 |

### Phase 2 – Limba Smart

| ID / Arbeitsblock | Status | Vorhandener Stand | Konkrete Restaufgaben | Abnahmekriterium / Blocker | Priorität |
|---|---|---|---|---|---|
| 2.1 Intelligente Fahrzeugsuche | T+B | Serversuche, Filter, Kataloggrundlage und bestandsbasierter Index | Offiziellen EEA-Import, Motorisierungen, Suchvollständigkeit/Indexgenerationen, Trefferzahlen und sämtliche Filter prüfen | Herkunft/Hash/Zeilenbeleg, >300 synthetische Inserate, Last/Kosten; EEA-Quelle extern | P1 |
| 2.2 Filterverwaltung | I | Kategorien, Kacheln, Reset, gespeicherte Filter und Suchzustand | Trefferzahl-/Bestandsindex-Konsistenz und Rücknavigation mit Radar prüfen | Kombinations-, Race- und Paginationstests | P2 |
| 2.3 Limba Radar | T | Bearbeitung, Pause, Digest und Einwilligungen | Historische Pagination, lückenlose begrenzte Queue/Überlast, reale FCM-Zustellung | Duplikat-, Grenz-, Opt-out- und Geräte-/Scheduler-Tests | P1 |
| 2.4 Preisalarme 2.0 | T+B | Preisalarme, Verlauf, Push-Grundlage | Ziel-/Prozent-/Wiederverfügbarkeitsfälle inventarisieren und reale Zustellung testen | Keine Meldung ohne Opt-in; FCM-Gerät/Staging | P1 |
| 2.5 Limba Value | T | Schätzung aus tatsächlichen Inseratpreisen mit Stichprobe/Unsicherheit | Antrieb/vergleichbare Ausstattung, repräsentative Vergleichsdaten, Kosten und regionale Genauigkeit | Keine Werte bei unzureichender Stichprobe; kontrollierte und reale Daten | P2 |
| 2.6 Fahrzeugvergleich 2.0 | T | Bis vier Fahrzeuge, technische Daten/Garantie und Szenarien | Währungsumrechnung, belastbare Unterhalts-/Importkosten, Differenzfilter und gespeicherte Vergleiche prüfen | Quellen-/Datums-/Rundungs- und Vergleichsmatrix; keine erfundenen Kosten | P1 |
| 2.7 Limba AI | T+B | Optionale strukturierte Suche, regelbasierte Hilfe, Text-/Fragefunktionen | Freie Unterhaltung und Anbieteradapter, Quellenbindung, Kostenbudget, Prompt-Injection, sämtliche verlangten Assistenzfälle | Mock-Provider/Schema/Quoten; echter Anbieter nur nach Datenschutz-/Kostenfreigabe | P1 |
| 2.8 Intelligente Empfehlungen und Limba Drive | I | Freiwillige Präferenzen, Favoriten/Swipe, Opt-out | Erklärbarkeit, Undo/Reset, Vielfalt und reale Empfehlungsgüte prüfen; keine bezahlten Empfehlungen als neutral | Kontowechsel/Opt-out, echte Bestandsdaten, Last/Kosten | P2 |
| 2.9 Abnahme Phase 2 | T+B | Automatisierte Regressionen, Foto-/Radar-Härtung | Alle 2.1–2.8 Reste, echte FCM-, EEA-, AI-, Währungs-, Geräte- und Kostenabnahme | Nachweise statt grünem Build allein; externe Quelle/Anbieter/Geräte/Freigabe | P1 |

### Phase 3 – Limba Trust

| ID / Arbeitsblock | Status | Vorhandener Stand | Konkrete Restaufgaben | Abnahmekriterium / Blocker | Priorität |
|---|---|---|---|---|---|
| 3.1 Limba Trust | T+B | Status, geschützte Nachweise, Vier-Augen, Widerruf, Neuzuweisung | Telefon-/Identitäts-/Unternehmens-/Besitz-/Dokumentverifizierung getrennt nach realer Prüfaussage inventarisieren | Unabhängiger amtlicher Nachweis und Rollen-/Ablauftests; keine erfundene Bestätigung | P0 |
| 3.2 Identitäts- und Händlerprüfung | T+B | Private JPEG-Nachweise, Prüferrollen, Audit, Ablauf, Neuzuweisung; isolierte PDF-QA grün | PDF-Produktintegration, Mehrseiten, Paket-Pinning/Angriffskorpus, unabhängige Prüfung und Retention | Staging-IAM, private Zugriffe, echte Nachweise und Rechtsfreigabe | P0 |
| 3.3 Limba Vehicle Pass+ | T+B | Private VIN/Notizen, zeitgebundene Freigaben, Eigentümer-Recheck, Ablauf/Widerruf | Sichere PDF-Nachweise und unabhängige amtliche Historie; Herkunft je Feld und sämtliche Dokumenttypen prüfen | Grant-/Generations-/Rollen-/Gerätetest; externe Datenquelle erforderlich | P0 |
| 3.4 Limba Scan | T | Lokale Qualität, Duplikate, Rotation und Belichtung, manuelle Perspektiven | Automatische Perspektiven, sichtbare Auffälligkeiten/Manipulationen, repräsentative Kalibrierung | Kein Diagnose-/Sicherheitsversprechen; Offline- und Gerätematrix | P1 |
| 3.5 Betrugsschutz | T | Preis-/Chat-/Uploadhinweise, exakte Bildbytes, Einspruch gegen Schreibsperre | Begrenzte serverseitige visuelle Ähnlichkeit implementiert (Android/Web/Firebase-QA grün); Kalibrierung, Linkreputation, Spam/Bots/Mehrkonten, Inserat-/Auth-Einsprüche | Berechtigungen und Erklärbarkeit, Fehlalarm-/Lasttests, keine automatische irreversible Sanktion | P0 |
| 3.6 Verkäuferbewertungen | T | Kommunikationsbewertung, Antwort, Meldung, Moderation, Rückzug, Käufer-Einspruch | Antwort-Einspruch implementiert (Android/Web/Firebase-QA grün); verifizierter Kauf nur bei echtem Nachweis, Datenschutz und Moderationslast | Unabhängigkeit, Revision, keine Mehrfachbewertung, keine öffentliche private Historie | P0 |
| 3.7 Sichere Daten- und Fotoarchitektur | T+B | Tokenfreier Erstupload/Ersatz, Demo-Migration, Export, wiederaufnehmbare Demo-Löschung mit Restprüfung | Race-/Generationsschutz, Demo-Indexbeiträge bekannter Inserate implementiert (Android/Web/Firebase-QA grün), alte nicht zuordenbare Indexrestbestände, Staging-Inventur, produktive Migration/Löschung und Backup/Retention | Negative Zugriffstests, Wiederaufnahme, Backup/Rollback; produktive Ausführung separat freigeben | P0 |
| 3.8 Abnahme Phase 3 | T+B | QA inklusive PDF-Sandbox, Neuzuweisung, Vehicle Pass, Scan, Bewertungen/Einsprüche | Alle 3.1–3.7 und Altblocker 1–2; Manipulations-/Rollen-/Export-/Audit-/Geräteprüfung | Keine Vollabnahme ohne Nachweise; Phase 4 nur auf ausdrückliche Freigabe | P0 |

### Phase 4 – Limba Connect

Am 18.12.2026 zum Start freigegeben. Begonnen mit 4.1. Die offenen P0-Kriterien aus Phase 1–3 bleiben bestehen. Für 4.2–4.7 liegt noch keine Abnahme vor.

| ID / Arbeitsblock | Status | Vorhandener Stand | Konkrete Restaufgaben | Abnahmekriterium / Blocker | Priorität |
|---|---|---|---|---|---|
| 4.1 Chat 2.0 | T | Bestehender Textchat, Meldung/Blockierung, Status, Pagination, zwei Schnellantworten und lokale Suche in geladenen Nachrichten | Sichere Bilder/Dokumente/Audio, Schreibindikator, Archiv, Stumm, erweiterte Vorlagen und Suche über den geladenen Verlauf hinaus prüfen | Servervalidierung, keine öffentlichen privaten Tokens, Beteiligten-/Race-Tests | P1 |
| 4.2 Automatische Chat-Übersetzung | N+B | Keine vollständige Phase-4-Implementierung nachgewiesen | Originaltext, optionale automatische Übersetzung, 14 Sprachen, Präferenz je Chat, Fehlerzustände | Datenschutz-/Anbieterfreigabe; Opt-in und Original erhalten | P1 |
| 4.3 Limba Connect – Termine | N | Keine vollständige Phase-4-Implementierung nachgewiesen | Besichtigung/Probefahrt, Vorschlag/Gegenvorschlag, Bestätigung/Verschieben/Absage, Kalender, Verfügbarkeit, Erinnerungen | Transaktionen gegen Doppelbuchung, Zeitzonen, Teilnehmerrechte | P1 |
| 4.4 Kaufangebote und Preisverhandlungen | N+B | Keine vollständige Phase-4-Implementierung nachgewiesen | Angebot/Gegenangebot, Bedingungen, Fristen, Annahme/Ablehnung/Rückzug/Ablauf | Beteiligtenrechte, Revision, rechtliche Wirkung vor Livebetrieb | P1 |
| 4.5 Fahrzeugreservierungen | N+B | Keine vollständige Phase-4-Implementierung nachgewiesen | Anfrage, Entscheidung, Beendigung, Ablauf und Historie | Konfliktschutz; Anzahlungen/Zahlung separat freigeben | P1 |
| 4.6 Benachrichtigungszentrale 2.0 | T | Bestehender Posteingang, Radar/Preis-Push-Grundlage | Alle neun Kategorien, gelesen/entfernen einzeln/gesamt, Einstellungen, Zähler und Deep Links | Keine Auditlöschung, keine Duplikate; FCM-Gerätetest | P1 |
| 4.7 Abnahme Phase 4 | N | Nicht begonnen | Chatmedien, Pagination, Termine, Angebote, Reservierungen, Zeit/Zeitzonen, blockierte Nutzer, Übersetzung/Datenschutz | Vollständige Regression und Freigabe | P1 |

### Phase 5 – Limba Business

| ID / Arbeitsblock | Status | Vorhandener Stand | Konkrete Restaufgaben | Abnahmekriterium / Blocker | Priorität |
|---|---|---|---|---|---|
| 5.1 Händlerdashboard 2.0 | T+G | Bestehende Händlerverwaltung/Statistikgrundlage | Alle 14 Kennzahlen, Diagramme, Statuskacheln, Zeiträume und tatsächliche Ereignisse | Reproduzierbare Statistiken, Rollen, keine erfundenen Werte | G |
| 5.2 Händlerprofil und Showroom | T+G | Firmenprofile, Logos/Fotos, Showroom-Grundlage | Titelbild, Öffnungszeiten, Standorte, Kontakte, Dienste, Bestand, Bewertungen und öffentliche Seite | Profil-/Medienrechte und visuelle Abnahme | G |
| 5.3 Mitarbeiterverwaltung | N+G | Phase-5-Rollenmodell nicht nachgewiesen | Sieben Rollen, Einladung, Entzug/Deaktivierung, sicherer Inhaberwechsel, Audit | Mandantentrennung, keine Rollenerweiterung | G |
| 5.4 Professionelle Fahrzeugbestandsverwaltung | N+G | Vorhandene Einzelinseratverwaltung | Sammelaktionen, Duplikate, Bestandsnummern/Notizen, CSV-Import/Export, Vorschau/Validierung/Wiederaufnahme | Teilfehler, Idempotenz, Mandantentrennung | G |
| 5.5 Händlerpakete | T+B+G | Bestehende Paketberechtigungen/Entzug | Standard/Pro/Business, Laufzeiten, Wechsel, Kündigung, Kontingente und Audit | Produktstruktur/Preise freigeben, serverseitige Rechte | G |
| 5.6 Zahlungs- und Abonnementsystem | N+B+G | Keine vollständige sichere Zahlungsintegration nachgewiesen | Adapter, Serverpreise, signierte idempotente Webhooks, Rechnungen, Rückerstattung, Kündigung | Anbieter/Preise/Store-Regeln freigeben, Testmodus, keine Kartendaten | G |
| 5.7 Hervorgehobene Inserate | N+G | Phase-5-Werbesystem nicht nachgewiesen | Buchung, zeitliche Sichtbarkeit, Statistik, Ablauf und Kennzeichnung | Berechtigung, Werbung von Empfehlungen trennen | G |
| 5.8 Admin-Konsole 2.0 | T+G | Bestehende Admin-/Trust-/Händler-/Auditfunktionen | Gesamtübersicht, Mitarbeiter, Flags, Systemzustand; Händlerwiderruf >100 wiederaufnehmbar | Vier-Augen, Rollen, Teilfehler bei grossen Beständen | G |
| 5.9 Abnahme Phase 5 | N+G | Nicht begonnen | Alle 5.1–5.8 inkl. Import, Pakete, Statistik, Zahlungen im Testmodus | Mandantentrennung, keine Eigenfreigabe, vollständige QA | G |

### Phase 6 – Limba Mobility

| ID / Arbeitsblock | Status | Vorhandener Stand | Konkrete Restaufgaben | Abnahmekriterium / Blocker | Priorität |
|---|---|---|---|---|---|
| 6.1 Limba MyCar | N+G | Garage für gespeicherte Fahrzeuge ist kein MyCar | Privater eigener Bestand mit technischen Daten, Kennzeichen, Kauf, Fotos, Dokumenten/Service | Eigentum, private Voreinstellung, Export/Löschung | G |
| 6.2 Wartungs- und Serviceverwaltung | N+G | Phase-6-Funktion nicht nachgewiesen | Service, Öl/Reifen/Bremsen, Prüfung, Versicherung/Garantie, Reparaturen, Kalender und Kilometererinnerung | Keine verbindlichen Herstellerangaben ohne Quelle; Zustellung | G |
| 6.3 Fahrzeugkosten | N+G | Phase-6-Funktion nicht nachgewiesen | Alle zehn Kostenkategorien, Monats-/Jahres-/km-Werte, Verlauf und Fahrzeugvergleich | Tatsächlich vs. geschätzt; Währungen und Rechenfälle | G |
| 6.4 Limba Value – Wertentwicklung eigener Fahrzeuge | N+G | Value für Inserate ist Grundlage | MyCar mit Kaufpreis, Marktwert, Historie, Verlust, Vergleich, Unsicherheit, Inseratübernahme | Keine erfundenen Werte, Datenberechtigungen | G |
| 6.5 Limba Borderless+ | T+B+G | Bestehender Importkostenrechner als Grundlage | Währungen, Transport, Zoll/MwSt/Abgaben, Zulassung, Prüfungen, Quellen/Datum/Version, unbekannte Kosten | Amtliche landesspezifische Sätze, Referenzfälle, keine Garantie | G |
| 6.6 Transportangebote | N+B+G | Keine vollständige Vermittlung nachgewiesen | Abhol-/Zielort, Zeitraum, Anfrage, Angebote, Anbieter, Status/Kommunikation | Reale Anbieter nur nach Freigabe; keine erfundenen Angebote | G |
| 6.7 Internationale Fahrzeugvergleiche | T+B+G | Vergleich und internationale Suche vorhanden | Wechselkurse, Import/Transport/Zulassung, regionale Preise, Historie und Verifizierung, Gesamtkaufkosten | Belegte Quellen und Referenzrechnungen | G |
| 6.8 Update-System | T+B+G | Versions-/Changelog-Grundlage; vollständiger Updatepfad nicht nachgewiesen | Installierte/verfügbare Version, Hinweise, vertrauenswürdiger Store, Signatur/Integrität, Datenerhalt | Monotoner VersionCode, reale Update-/Signaturprüfung nach Freigabe | G |
| 6.9 Abnahme Phase 6 | N+G | Nicht begonnen | MyCar, Wartung/Kosten, Erinnerungen, Währungen/Import, Transport und Update | Privatheit und Datenerhalt, Referenzfälle und Geräte-QA | G |

### Phase 7 – Limba Final

| ID / Arbeitsblock | Status | Vorhandener Stand | Konkrete Restaufgaben | Abnahmekriterium / Blocker | Priorität |
|---|---|---|---|---|---|
| 7.1 Vollständige Quellcodeprüfung | T+G | Laufende Teilprüfungen und CI | Alle Quell-/Ressourcen-/Konfigurations-/Test-/Dokudateien; Fehler, Abhängigkeiten, Race, Kosten, Speicher | Vollständiges Inventar und Befundregister | G |
| 7.2 Vollständige Firebase-Abnahme | T+B+G | Emulator-QA und bestehende Auth/Firestore/Storage/Functions/FCM | Alle Dienste inkl. App Check/Play Integrity, IAM, Indizes, Tokens, Allowlist, Kosten, reale Pushes | Staging und schrittweise Freigabe; keine vorzeitige Erzwingung | G |
| 7.3 Datenschutz und vollständige Kontolöschung | T+B+G | Demo-Löschung, Export und Restdatenprüfung | Produktionsfencing, verwaiste Daten, Indizes, MyCar/KI/Händler/Chat/Jobs, Backups, Aufbewahrung | Recht/Backup/Restore und separat genehmigte Ausführung | G |
| 7.4 Sicherheitsprüfung | T+B+G | Automatisierte Teilprüfungen | IDOR, Rollen, Upload, Angebote/Zahlungen/Webhooks, KI, Rate Limits, XSS/CSP, Links, Geheimnisse/IAM | Keine ungeklärten hohen/kritischen Befunde; unabhängige Prüfung | G |
| 7.5 Performanceoptimierung | T+B+G | Pagination, Caching, Offline-QA als Grundlage | Start/Lade-/Scrollzeiten, RAM/Netz/Akku, Functions/Kosten; 1k/10k und ggf. 100k Fahrzeuge | Messberichte, 100k und kostenrelevante Tests nur freigegeben | G |
| 7.6 Vollständige Übersetzungsabnahme | T+B+G | 14 Sprachen, automatisierte Parität | Sämtliche UI-/Push-/Rechts-/KI-/Admintexte, Formate/Plural, Layout und sprachliche Stichproben | Keine sichtbaren Keys/Clipping; rechtliche Fachprüfung | G |
| 7.7 Vollständige Android-Abnahme | T+B+G | Kompilierung, Lint, Unit-Tests, Gradle-QA | Instrumentation, Rechte, Kamera/GPS/FCM, Offline, Neustart/Sitzung, Display/OS, Update | Echte Geräte, Signatur/ID erhalten, APK nur nach Freigabe | G |
| 7.8 Vollständige Web- und PWA-Abnahme | T+B+G | Browser-/Responsive-/Offline-QA | Chromium/Firefox/Safari, Tablet/Mobil/Desktop, Deep Links, Installation, SW/Cache/CSP/CORS/A11y, Screenshots | Browser-/Geräte-/Staging-Matrix | G |
| 7.9 GitHub-CI und Buildkette | T+B+G | Automatische QA und getrennte manuelle Workflows | Vollständige historische Workflow-/Logprüfung, Recovery, APK/Hosting/Firebase-Workflows prüfen ohne Produktion | Keine continue-on-error-Umgehung; manuelle Freigabe | G |
| 7.10 Vollständige End-to-End-Testfälle | T+G | Teilweise automatisierte Benutzerabläufe | Alle 40 Originalabläufe inkl. späterer Module, positive/negative Rechte, Unterbrechung/Wiederaufnahme | Einzeln belegte Ergebnisse je Client | G |
| 7.11 Dokumentation | T+G | README/CHANGELOG/Android/Release und Fachberichte; Masterplan in diesem Commit | Architektur, Firebase, Security, Admin, Händler, KI, Datenschutz, Backup, Migration, Deploy, Test-/Releaseberichte vervollständigen | Alle sieben Pflichtdokumente und aktuelle Nachweise | G |
| 7.12 Release-Freigabe | N+B+G | Keine finale Freigabe oder 3.0.0-Release | Alle Kriterien erfüllen, Backup/Rollback, Freigaben; erst danach APK, Signatur, Version, Update, SHA-256 und ZIP | Ausdrückliche separate APK-/Deploy-/Veröffentlichungsfreigaben | G |

## Aktive Abarbeitung Phase 1–3

- [ ] P0: 3.2/3.3 PDF-Angriffskorpus, isolierte Pipeline, Nachweiszugriff und Retention; amtliche Prüfung separat blockiert.
- [ ] P0: 3.5/3.6 Betrugs-/Bewertungsrechte, unabhängige Moderation, Bildabgleich und Revisionsschutz; keine automatischen Sanktionen.
- [ ] P0: 3.7 Export-/Löschabdeckung, späte Schreibvorgänge, Suchindexgenerationen, Tokenmigration ausschliesslich Demo/Staging, Backup/Restore.
- [ ] P1: 2.1/2.6/2.7 EEA-Provenienz, Währungsreferenz und KI-Adapter mit synthetischen Tests; externe Freigaben getrennt.
- [ ] P1: 2.3/2.4 Radar-Historie/Preisalarm, FCM- und Suchindex-Konsistenz; reale Geräte separat.
- [ ] P1/P2: 1.1–1.10, 2.2/2.5/2.8, 3.4 funktionale Lücken, A11y und UI-/Sprachparität; tatsächliche Geräteabnahme getrennt.
- [ ] P0: 3.8 sowie 1.11/2.9 Abschlussbericht, vollständige Nachweise und ausdrückliche nächste Phasenfreigabe.

### Externe Blocker und Freigaben

| ID | Hindernis | Nächster belegbarer Schritt |
|---|---|---|
| B01 | EEA-Export nicht vollständig verfügbar, historische HTTP/DNS-Fehler | Offiziellen vollständigen Export mit Lizenz, Abrufzeit, Zeilenanzahl, Original-/Projektionshash und unabhängiger Quellenprüfung beschaffen; keine erfundenen Daten |
| B02 | Amtliche Identitäts-, Besitz-, Fahrzeughistorien- und Kaufnachweise | Rechtmässige Quelle/Prüfprozess und Freigabe dokumentieren; Status nicht behaupten |
| B03 | KI/Übersetzung/Wechselkurs/Transport/Payment externe Anbieter | Kosten, Rechte, Datenschutz, aktuelle Quellen und separaten Anbieterentscheid dokumentieren; Offline-Adapter ohne Livekosten |
| B04 | Reale Geräte, FCM, Browser-/Sprach-/WCAG- und Stagingprüfung | Testmatrix, Geräte/zugelassene Staging-Umgebung und reproduzierbare Nachweise; keine APK oder produktive Änderungen ohne Freigabe |
| B05 | Produktive Migration, Löschung, Retention, Backup, IAM, Rechtsabnahme | Demo-/Staging-Test und Restore, schriftlicher Freigabeentscheid vor Produktion |
| B06 | Phase 4–7 und Release | Ausdrückliche Freigabe je Phase; APK/Deploy/Veröffentlichung separat |

## Verbindliche Pflege und Querschnittsanforderungen

Bei jedem Arbeitsblock ID, Änderung, Commit, konkrete Testfälle/Run-IDs und offene Kriterien ergänzen. Historische Berichte nicht stillschweigend umdeuten. Erhalten: Android/Kotlin, Web/PWA, Original-Logo/Assets, 14 Sprachen, Firebase-Regeln und echte Daten. Neue Datenmodelle nur mit Eigentum, Regeln, Validierung, Indizes, Retention, Löschung, Export, Migration und Kosten. Flags standardmässig aus, dokumentierte Abhängigkeiten, Rollback und Client-Kompatibilität. Alle Lade-/Leer-/Fehler-/Sitzungs-/Race-/Retry-/Abbruch-/Resume-Zustände prüfen. Keine Branches, APK/AAB, Versionserhöhung (2.0.3/28), produktiver Deploy, Migration, Live-Flag oder kostenpflichtige KI. AGENTS.md gilt bei Abweichungen der historischen Branchstrategie. Originalanforderungen an 40 E2E-Fälle, sieben Pflichtdokumente und 20 Berichtspunkte bleiben verbindlich.

## Änderungsjournal

- 17.12.2026: initiales Register aus Schreiben.txt und vorhandenen Abnahmeberichten. Status ist konservative dokumentationsgestützte Inventur, keine erneute Zeile-für-Zeile-Prüfung des gesamten Quellcodes. 28 begonnene Arbeitsblöcke, 37 noch nicht freigegebene spätere Blöcke, 0 vollständig abgenommene Phasen. Kein produktiver Eingriff.

### 17.12.2026 – Masterplan P0: PDF-Struktur und Bildgenerationsschutz

- 3.2/3.3: isolierte QA-Sandbox weist zusätzlich Annotationen, URI-/Action-Strukturen und weitere konservativ gesperrte Namen ab. qpdf-Seitenanzahl muss mit pdfinfo und Raster-Ausgabe übereinstimmen; Symlink-Ausgaben abgelehnt. Drei neue synthetische Negativfälle (escaped Name, Link, eingebettete Datei). Keine echten Dokumente, keine Produktionsintegration; auch harmlose annotierte Dokumente können abgelehnt werden.
- 3.5/3.7: exakter Fotoabgleich prüft Generation, Metageneration, Grösse und erlaubte Metadaten nach jedem Stream und für beide passenden Objekte vor Ausgabe erneut. Bei Änderung/Entfernung kein veralteter Treffer; zusätzliche Storage-Metadatenabfragen, keine atomare Cross-Service-Garantie, keine gemessenen Betriebskosten. Bestehende Zugriffsgrenzen und Streamlimits unverändert. Regressionen für Generation, Metageneration, Token und Ersatz während Vergleich. Keine neue Abhängigkeit, kein Live-Flag, keine Änderung an Übersetzungen/Assets/Firebase-Regeln. Neue QA erforderlich, keine lokale Docker/Gesamtsuite. P0 bleibt offen; keine APK, Versionserhöhung, Branches, Deploy, Migration, bezahlte KI oder Phase 4.

### 17.12.2026 – Masterplan P0 / 3.6: Einspruch gegen Verkäuferantwort

- Basis 663788a: Android [50075351295](https://github.com/raiirajet/Luma/actions/runs/50075351295), Web [50075351187](https://github.com/raiirajet/Luma/actions/runs/50075351187), Firebase [50075351540](https://github.com/raiirajet/Luma/actions/runs/50075351540) erfolgreich; auch Masterplan e744819 alle drei QA grün. PDF-Struktur und Foto-Generationsschutz automatisiert geprüft. Prebuilds 50075350171 und 50074955514 laufend, keine queued; keine vollständige historische Loganalyse.
- 3.6: Verkäufer kann moderativ ausgeblendete eigene Antwort einmalig mit Pflichtbegründung anfechten. Separates replyAppeal, Rollen-/Revisions-/Quoten-/Flag-Prüfung, anderer Moderator ohne Parteistellung oder eigene Meldung. Nur veröffentlichte Elternbewertung, kein Wiederaufleben nach Rückzug. Android/Web/PWA verwenden bestehende 14-sprachige Labels. Eigener Export enthält Antwort-Einspruch, Käufer und Öffentlichkeit nicht; bestehender Löschpfad. Emulator-Regressionen für fremde Rolle, Revision, Befangenheit, Export, Wiederveröffentlichung und Rückzug. Neue QA erforderlich, keine lokale Gesamtsuite/Live-Geräteprüfung. Kein Nachweis bestätigter Käufe, keine umfassende Moderations-/Rechtsabnahme. 3.6 bleibt T/P0; andere P0-Blocker bleiben offen. Keine APK, Versionserhöhung, Branches, Deploy, Migration, kostenpflichtige KI oder Phase 4.

### 17.12.2026 – Masterplan P0 / 3.7: Suchindexgenerationen in Demo-Löschung

- 3.7: Vor und nach Löschung eines nachweislich eigenen Inserats werden dessen Beiträge in allen auffindbaren Generationen von inventoryIndexJobs transaktional entfernt; Facettenzähler korrekt dekrementiert, andere Beiträge erhalten. Ein einzelner persistenter Inserat-ID-Checkpoint übersteht Abbruch auch nach Entfernung des Inserats. Ungültige IDs, Zähler oder Fremdeigentum blockieren den Abschluss; kein globales Löschen/Neubauen des Indexes. Ausschliesslich bestehendes Demo-Verfahren mit drei lokalen Emulatoren, gestoppten Clients/Workern und einem Operator. Keine produktive Ausführung. Historische verwaiste Beiträge ohne zuordenbare Inserat-ID bleiben separat zu inventarisieren; kein vollständiges Produktionsfencing, keine Garantie gegen spätere Writes. Zusätzliche Lesezugriffe je Generation, keine gemessenen Kosten. Emulator-Test für zwei Generationen, anderen Verkäufer, fehlerhaften Zähler, Wiederaufnahme und Idempotenz. Neue QA erforderlich. 3.7 bleibt T+B/P0. Keine APK, neue Branches, Versionserhöhung, Deploy, Migration, kostenpflichtige KI oder Phase 4.
- Vorheriger Antwort-Einspruch: Commit 63ad88d42060694dfcba4fd2dd9d89c3d8b7725a, Android 50078530708, Web 50078530547, Firebase 50078530731 und Prebuild 50078528233 beim Abruf laufend; noch nicht als bestanden markieren. PDF-Sandbox und Validate auf 663788a bestätigt (Jobs 154381442239 und 154381442888).

### 17.12.2026 – P0 Nachweisregister (letzter Abruf vor Dokumentationscommit)

| Teilaufgabe | Implementierungscommit | Automatisierte QA / Status | Restgrenze |
|---|---|---|---|
| 3.7 Demo-Bestandsindex-Bereinigung | `3481f711c53e83228fd7ad60df7e8c509c2bc0e7` | [50078963925](https://github.com/raiirajet/Luma/actions/runs/50078963925) in_progress; [50078963942](https://github.com/raiirajet/Luma/actions/runs/50078963942) in_progress; [50078964053](https://github.com/raiirajet/Luma/actions/runs/50078964053) in_progress; [50078962694](https://github.com/raiirajet/Luma/actions/runs/50078962694) in_progress | Historisch nicht zuordenbare Restbeiträge, Produktionsfencing, Retention, Backup, Staging |
| 3.6 Antwort-Einspruch | `63ad88d42060694dfcba4fd2dd9d89c3d8b7725a` | [50078528233](https://github.com/raiirajet/Luma/actions/runs/50078528233) in_progress; [50078530731](https://github.com/raiirajet/Luma/actions/runs/50078530731) success; [50078530547](https://github.com/raiirajet/Luma/actions/runs/50078530547) success; [50078530708](https://github.com/raiirajet/Luma/actions/runs/50078530708) success | Verifizierte Käufe, Moderations-/Geräte-/Rechtsabnahme |
| 3.2/3.3 PDF-Struktur und 3.5/3.7 Foto-Generationsschutz | `663788aea7959edb4b50c925faf182376affa0b2` | [50075350171](https://github.com/raiirajet/Luma/actions/runs/50075350171) in_progress; [50075351540](https://github.com/raiirajet/Luma/actions/runs/50075351540) success; [50075351187](https://github.com/raiirajet/Luma/actions/runs/50075351187) success; [50075351295](https://github.com/raiirajet/Luma/actions/runs/50075351295) success | Produkt-PDF, amtliche Quellen, visuelle serverseitige Ähnlichkeit und Staging |

PDF-Job 154381442239 und Validate 154381442888 auf 663788a erfolgreich. Keine komplette historische Loganalyse. Keine P0-Sammelaufgabe als vollständig abgeschlossen markieren. P1/P2 nicht begonnen in diesem Durchgang; externe B01–B06 unverändert, keine erneute externe Beschaffung oder Freigabe. Dokumentationscommit benötigt eigene QA; keine Funktionsänderung, keine APK/Versionserhöhung/Branches/Deploy/Migration/KI-Aktivierung/Phase 4.

### 17.12.2026 – P0 / 3.5: begrenzte serverseitige visuelle Ähnlichkeit

- Basis fcf2c21: Android 50079152701, Web 50079152257, Firebase 50079152345 grün. Index-Löschcommit 3481f71 Android 50078963942, Web 50078963925, Firebase 50078964053 grün. Vier Prebuilds 50079151432, 50078962694, 50078528233, 50075350171 laufend, keine queued. Keine vollständige historische Loganalyse.
- Neuer optionaler manueller Risiko-Hinweis riskVisualPhoto. Nur vorhandene kanonische tokenfreie JPEG-Objekte, begrenzte Stichprobe (max. zwölf Streams je 2 MiB), vorhandenes sharp, maximal 4 Mio. Eingabepixel, 32x32 RGB, Kontrast-/Seitenverhältnis-/Farb-/Rotations-/Belichtungsgrenzen. Kein dauerhaft gespeicherter Fingerabdruck, kein externer Anbieter, keine Gesichtserkennung, keine Sanktion. Zusätzlicher Flag limbaFraudVisualEnabled muss explizit true sein, bestehende Fraud-Flags/Rollen/Quoten bleiben erforderlich; keine produktive Aktivierung. Prüfung von Listing-/Objektgeneration, Metadaten und Flags vor Ausgabe. Nicht atomar über Dienste. Bestehender exakter Vergleich bleibt ohne neuen Flag. Synthetische JPEG-/Rotations-/Flächen-/Fremdbild-/Flag-/Zugriffstests; neue QA erforderlich. 14 lokalisierte Textwerte Web/native auf Parität geprüft. Keine repräsentative Kalibrierung, tatsächliche Kosten/Last/Fehlalarmrate unbekannt; keine Betrugsfeststellung. 3.5 bleibt T/P0. Keine APK, Versionserhöhung, neue Branches, Deploy, Migration, kostenpflichtige KI, P1/P2 oder Phase 4.

### 17.12.2026 – P0 / 3.3, 3.7: Nachweisexport und Restore-Konzept

- Private Vehicle-Pass-Evidence-Exportseiten lesen Nachweis und Eltern-Eintrag transaktional, prüfen Eigentümer, Dokument-ID, Pass-/Inseratbindung, Ablauf und JPEG-Integrität. Fehlende/inkonsistente Eltern liefern keine automatischen Bildbytes; Metadaten bleiben für Auskunft, manuelle Klärung verwaister Daten erforderlich. Keine aktuelle Inseratfreigabe vorausgesetzt (eigene Auskunft unabhängig von Veröffentlichung). Erneute Live-Identität vor Rückgabe; keine atomare Auth-/Firestore-Garantie. Emulator-Tests für fremden Eltern-Eigentümer, falsche Generation, Ablauf, fehlenden Eltern-Eintrag und deaktiviertes Konto. Neue QA erforderlich; keine Änderung an Clients oder Firebase-Regeln.
- [Backup-/Restore-Konzept](https://github.com/raiirajet/Luma/blob/main/docs/LIMBA_BACKUP_RESTORE.md) mit Dateninventar, Manifest, Löschjournal-Abgleich, gesperrtem Restore-Ziel, Index-Neuaufbau und Freigabekriterien erstellt. Keine tatsächliche Sicherung/Wiederherstellung, keine produktive Ausführung. Synthetische integrierte Restore-Übung und Betreiber-/Retention-/IAM-Abnahme bleiben offen. 3.3/3.7 bleiben T+B/P0. Keine APK, Versionserhöhung, Branches, Deploy, Migration, kostenpflichtige KI oder P1/P2/Phase 4.
- Bildähnlichkeitscommit 9136b2e5589d4a85be259bda0638bbfda60c6d29: Android 50080393786, Web 50080393567, Firebase 50080393547, Prebuild 50080391815 beim Abruf laufend. Keine vollständige Abnahme.

### 17.12.2026 – P0 Nachweisregister: Fotoähnlichkeit und Datenschutzexport

| Teilaufgabe | Implementierungscommit | QA / Prebuild beim Abruf | Offene Kriterien |
|---|---|---|---|
| 3.5 Visueller Bildabgleich | `9136b2e5589d4a85be259bda0638bbfda60c6d29` | [50080391815](https://github.com/raiirajet/Luma/actions/runs/50080391815) in_progress; [50080393786](https://github.com/raiirajet/Luma/actions/runs/50080393786) success; [50080393547](https://github.com/raiirajet/Luma/actions/runs/50080393547) success; [50080393567](https://github.com/raiirajet/Luma/actions/runs/50080393567) success | Repräsentative Kalibrierung, Staging, Last/Kosten, Linkreputation/Bots, separate Flag-Freigabe |
| 3.3/3.7 Nachweisexport und Restore-Konzept | `4af223728c5e0b39dda8186471db406725681384` | [50080759784](https://github.com/raiirajet/Luma/actions/runs/50080759784) in_progress; [50080759662](https://github.com/raiirajet/Luma/actions/runs/50080759662) in_progress; [50080759504](https://github.com/raiirajet/Luma/actions/runs/50080759504) in_progress; [50080757854](https://github.com/raiirajet/Luma/actions/runs/50080757854) in_progress | Manuelle Auskunft verwaister Nachweise, vollständige Export-/Restore-/Retention-/IAM-Abnahme |

3.7 Index-Löschcommit 3481f71: Android 50078963942, Web 50078963925, Firebase 50078964053 erfolgreich. P0 bleibt offen; PDF weiterhin QA-only, amtliche Prüfung separat blockiert, keine produktive Sicherung/Restore oder Migration. Keine P1/P2, Phase 4, APK, Versionserhöhung, neuen Branches, Deploy oder kostenpflichtige KI. Neue Dokumentations-QA erforderlich. Keine vollständige historische Loganalyse; Statusabfragen können während Workflow-Übergängen abweichen.


### 17.12.2026 – P0 / 3.7: synthetische Restore-Übung und Export-Sitzung

- Firebase-QA startet Auth zusätzlich zu Firestore/Storage; neuer synthetischer Test verwendet zwei zufällige Demo-Projekte, lokale Emulatoren und vorhandene Lösch-/Index-/Exportpfade. Er prüft ein begrenztes In-Memory-Manifest, SHA-256, Löschjournal nach Snapshot, fehlende gelöschte Konten/Objekte/Beiträge, deaktivierte wiederhergestellte Auth-Identität, neue Indexgeneration und Exportverweigerung. Kein allgemeines Restore-Werkzeug, keine tatsächliche Sicherung, keine echte Kundendaten, keine produktive Ausführung; CI-Nachweis ausstehend.
- Alle Exportscopes prüfen live Auth erneut vor Ausgabe; kein atomarer Auth-/Firestore-Snapshot, keine vollständige Dateninventur. Zusätzlicher Test für deaktiviertes Konto während Seitenabruf. Keine Client-/Sprach-/Regeländerung.
- Ausgangscommit dc9e439: Android 50081014764, Web 50081014776, Firebase 50081014775, Prebuild 50081013141 erfolgreich. Frühere Prebuild-Störung 50080757854, Job 154400559279: GenerateManifest/UploadPrebuildTemplate fehlgeschlagen, Nachfolgelauf erfolgreich; keine nachgewiesene Quellcodeursache. Abfrage in_progress meldete total_count=1 ohne Run-Eintrag; nicht abschliessend verifiziert. Keine vollständige historische Loganalyse.
- P0 offen: vollständiger Datenschutzexport/Restdateninventar, vollständiges Restore-Manifest, echte Retention/IAM/Betreiberabnahme, Produkt-PDF, unabhängige amtliche Prüfung, Bots/Mehrkonten/Linkreputation. Schreiben.txt im Repository nicht auffindbar (404); bestehender Masterplan und AGENTS.md als Grundlage. Keine APK, Versionserhöhung, neuen Branches, produktiver Deploy/Migration, kostenpflichtige KI, P1/P2 oder Phase 4.


### 17.12.2026 – P0 Nachweisregister: Restore und Export-Sitzung

Implementierungscommit [`cc949b754444d58a8d649b4678c8b2e0cac8593a`](https://github.com/raiirajet/Luma/commit/cc949b754444d58a8d649b4678c8b2e0cac8593a), Remote-HEAD bestätigt. Android [50090814115](https://github.com/raiirajet/Luma/actions/runs/50090814115), Web [50090814103](https://github.com/raiirajet/Luma/actions/runs/50090814103), Firebase [50090814230](https://github.com/raiirajet/Luma/actions/runs/50090814230), Prebuild [50090813376](https://github.com/raiirajet/Luma/actions/runs/50090813376): jeweils in_progress beim Abruf. Keine bestandene neue QA behaupten. Original Schreiben.txt nachträglich in der ChatGPT-Dateibibliothek gefunden (15.12.2026, 54'029 Bytes); Abschnitte 3.2 und 3.7 bestätigen geschützte Prüfprozesse, Datenschutzexport, Löschkaskade/Restdatenprüfung und separate Staging-Freigabe. Im Git-Repository weiterhin nicht vorhanden. P0-Teilumfang umgesetzt, Gesamtabschluss offen; integrierte Ausführung und übrige Kriterien nachweisen. Kein P1/P2 oder Phase 4.


### 17.12.2026 – P0 / 3.5: begrenzte Aktivitäts- und Linkreputationshinweise

- Neue Hinweise riskListingBurst (mindestens zwei weitere eigene Inserate im bestehenden Modell-/Land-Sample innerhalb +/-60 Sekunden zur Erstellungszeit), riskCrossAccountDuplicate (strenge vorhandene Dublettenkriterien bei einem anderen Konto) und riskListedDomain (exakter Host auf gültiger, manuell geprüfter Liste). Keine Identitätsverknüpfung, keine Bot-Feststellung, keine Sanktion, keine Persistenz von Risikoresultaten, keine IP-/Gerätefingerabdrücke. Kein flächendeckender Account-Scan. Zusätzliche Flags limbaFraudActivityEnabled / limbaFraudLinkReputationEnabled explizit true plus vorhandene Moderator-/Quoten-/Lösch-/Sperrgrenzen; keine Aktivierung. Aktivitätsstichprobe erneut lesen, max. 30 Kandidaten, nicht atomar über die gesamte Antwort.
- Private server-only Konfiguration fraudLinkReputation/current, höchstens 100 exakte kanonische ASCII-Hosts mit Quellbezeichnung, reviewedAt/expiresAt in Unix-ms, max. 30 Tage Gültigkeit. Kein Netzwerk/DNS/Redirect, keine Übermittlung von Nachrichten oder URLs, keine automatische Reputation unbekannter Hosts. Liste leer/fehlend/abgelaufen = kein Zusatzhinweis, nicht sicher. Nur synthetische Testdaten; echte Quelle, Pflegeprozess, rechtliche Abnahme, Kalibrierung und Lastkosten bleiben offen. Rollen-/Flag-/Zeit-/Host-/Regeltests und drei Texte je 14 Sprachen für Android/Web/PWA, keine Regelaufweichung.
- Vorherige Restore- und Export-Session-Implementierung cc949b7: Android 50090814115, Web 50090814103, Firebase 50090814230 erfolgreich; Dokumentationscommit 39a6714 Android 50091048739, Web 50091048722, Firebase 50091048712 erfolgreich. Logs Validate 154436187942 und 154437018490: je 96 Tests bestanden, null Fehler/Skips, Restore-Test 31 und Export-Test 84 tatsächlich ausgeführt; PDF-Jobs 154436188791 und 154437017658 erfolgreich. Prebuilds 50090813376 und 50091041988 beim Abruf laufend. Neue QA ausstehend. P0 nicht abgeschlossen; Produkt-PDF, unabhängige amtliche Prüfung, vollständiger Export/Restdateninventar, echte Backup-/Retention-/IAM-Abnahme offen. Keine APK, Versionserhöhung, Branches, Deploy, Migration, bezahlte KI, P1/P2 oder Phase 4.


### 17.12.2026 – P0 / 3.2, 3.3: PDF-Empfängergrenze (synthetische Integration)

- Isolierter Python-Worker liefert versioniertes Ergebnis und SHA-256 der Eingabebytes. Neuer interner Node-Empfänger prüft begrenztes JSON, exakte Felder, Eingabehash, 1–3 kanonische Base64-JPEGs, Einzelgrenzen 400 KiB/1400px, unabhängiges sharp-Decoding und frische JPEG-Kodierung ohne übernommene Metadaten. Fehler oder unvollständige Seite verwirft alle Ergebnisse; temporäre Bytepuffer werden soweit möglich überschrieben. Keine Herkunftsauthentifizierung allein durch Hash, kein Malware-/Echtheitsnachweis.
- PDF-CI führt mit synthetischen Ein-/Dreiseiten-PDFs den tatsächlichen Docker-Worker und Node-Empfänger nacheinander aus; falscher Eingabehash muss abgelehnt werden. Zusätzliche Unit-Tests für manipulierte Antwort, falsches Format, Limits, ungültiges JPEG und Metadaten. Keine Parser-/Containeranbindung in Cloud Functions, keine Netzwerk-/IAM-/Mandantentrennung oder echte Dokumente, bestehende Callable-PDF-Ablehnung unverändert. Produkttransport, sicherer Runtime- und Supply-Chain-Nachweis, Mehrseiten-Datenmodell, Freigaben/Retention und UI-Abnahme offen. Keine produktive Aktivierung.
- Ergänzender Emulator-Test für aktivierte/deaktivierte Aktivitätshinweise mit Sperr- und Löschgrenzen. Vorheriger Betrugsschutzcommit cd8052af2f1aee2e81b42765edb0b8614cfebdcf: Android 50092630469, Web 50092630482, Firebase 50092630506, Prebuild 50092625202 beim Abruf laufend; neue QA erforderlich. P0 bleibt offen, unabhängige amtliche Fahrzeugprüfung, vollständige Export-/Restdatenabdeckung und echte Reputationsquelle separat. Keine APK, Versionserhöhung, neue Branches, produktiver Deploy/Migration, kostenpflichtige KI, P1/P2 oder Phase 4.


### 17.12.2026 – P0 / 3.7: Fotoaustausch-Export und historische Chat-Restdaten

- Neuer owner-scoped, paginierter Exportbereich photoReplacementJobs für Android/Web/PWA: ausschliesslich validierte Inserat-ID, Jobstatus, Timestamp der Bereinigung und binaryIncluded=false; keine Pfade, Tokens, Rohbytes oder beliebigen Legacy-Felder. Erneute Live-Auth-Prüfung bleibt über gemeinsamen Exportpfad. Emulator-Test für fremde UID, Pagination und manipulierte Felder, Browser-Mock-Test. Keine sichtbaren neuen Übersetzungstexte, keine neuen Schreibrechte.
- Demo-Löschkaskade sucht Chat-UID zusätzlich in buyerUid/sellerUid/lastSenderUid/blockedBy. Verifizierter Beteiligter: Unterhaltung geschlossen, eigene Nachrichten entfernt, fremde Nachrichten auch bei leerer Teilnehmerliste behalten; fremde Unterhaltung mit veraltetem Alias: nur betroffene eigene Vorschau/Sperr-ID entfernen. Fehlerhafte Teilnehmerliste blockiert automatische Bereinigung. Dieselben fünf Abfragen in Restdatenprüfung vor/nach Auth-Löschung. Kein Produktionsfencing, keine produktive Löschung, zusätzliche Reads, vollständiges historisches Inventar und rechtliche Aufbewahrung weiterhin offen. Test für Legacy-Alias, fremde Nachrichten und fremde Unterhaltung. Neue CI erforderlich.
- PDF-Empfängercommit 6f70aa2fd3b6ea6c5d9c2952c73ec5af996a0d53: Android 50093171465, Web 50093171403, Firebase 50093171546 laufend; Prebuild 50093173948 queued beim Abruf. Betrugsschutz cd8052a Web 50092630482/Firebase 50092630506 erfolgreich, Android 50092630469/Prebuild 50092625202 laufend. P0 noch offen. Keine APK, Branches, Versionserhöhung, produktive Migration/Deploy, KI-Aktivierung, P1/P2 oder Phase 4.


### 17.12.2026 – P0 Nachweisregister (aktueller CI-Abruf)

| Implementierungscommit | Android QA | Web QA | Firebase QA | Codespaces |
|---|---|---|---|---|
| `cd8052af2f1aee2e81b42765edb0b8614cfebdcf` Aktivität/Linkreputation | [50092630469](https://github.com/raiirajet/Luma/actions/runs/50092630469) success | [50092630482](https://github.com/raiirajet/Luma/actions/runs/50092630482) success | [50092630506](https://github.com/raiirajet/Luma/actions/runs/50092630506) success | [50092625202](https://github.com/raiirajet/Luma/actions/runs/50092625202) in_progress |
| `6f70aa2fd3b6ea6c5d9c2952c73ec5af996a0d53` PDF-Empfänger | [50093171465](https://github.com/raiirajet/Luma/actions/runs/50093171465) success | [50093171403](https://github.com/raiirajet/Luma/actions/runs/50093171403) success | [50093171546](https://github.com/raiirajet/Luma/actions/runs/50093171546) success | [50093173948](https://github.com/raiirajet/Luma/actions/runs/50093173948) in_progress |
| `b4afcbd5f866e265f7ba0d174eb8b09cb7d91f4f` Export/Chat-Restdaten | [50093731367](https://github.com/raiirajet/Luma/actions/runs/50093731367) in_progress | [50093731347](https://github.com/raiirajet/Luma/actions/runs/50093731347) in_progress | [50093731271](https://github.com/raiirajet/Luma/actions/runs/50093731271) in_progress | [50093730565](https://github.com/raiirajet/Luma/actions/runs/50093730565) in_progress |

Validate 154442619492: 98/98 bestanden, 0 Fehler/Skips; Aktivitäts- und Host-Unit-Tests 32/33, Moderatoren-Test 41, private Reputation-Regeln PASS. Validate 154444560061: 100/100 bestanden, 0 Fehler/Skips; zusätzlich Aktivitäts-Emulatortest 42 und PDF-Empfänger-Test 75. PDF-Sandbox 154444560384: fünf Tests, erfolgreich inkl. tatsächlichem Python/Node-Übergang. Frühere Prebuilds 50090813376 und 50091041988 weiter laufend beim letzten Abruf; Statuslisten bei Workflow-Übergängen nicht immer konsistent. Neue Dokumentations-QA erforderlich. Kein vollständiger historischer Logaudit (944 Runs zum ersten Abruf dieses Zwischenstands). Keine neue fehlgeschlagene QA beobachtet; laufende Runs nicht abgenommen.

P0 verbleibt offen: tatsächliche sichere PDF-Produktanbindung und Mehrseitenmodell, Fahrzeugbezug unabhängiger Dokumentprüfung, echte autorisierte Datenquelle, breitere Bot-/Mehrkonten-Kalibrierung, Reputationsquellen/Pflegeprozess, vollständige Export-/Restdateninventur (insb. historische/verwaiste Daten, Aufbewahrung), produktives Fencing, Staging-/Rechts-/IAM-/Backup-Freigabe. Keine automatischen Sanktionen, keine externen Dienste aktiviert. 14 Sprachen/Assets/Version unverändert bis auf ergänzte lokalisierte Hinweise. Schreiben.txt Abschnitte 3.2/3.3/3.5/3.7 aus Bibliothek und AGENTS.md berücksichtigt. P1/P2 und Phase 4 nicht begonnen. Keine APK, Branches, Versionserhöhung, produktiver Deploy/Migration, kostenpflichtige KI.


### 17.12.2026 – P0 / 3.3: fahrzeugbezogener manueller Dokumentprüfpfad

- Neuer serverseitiger, standardmässig deaktivierter Callable limbaVehicleDocumentReview (limbaVehiclePassEnabled und limbaVehicleDocumentReviewEnabled erforderlich; keine Aktivierung). Eigentümer beantragt explizit je bestehendem privatem Vehicle-Pass-Nachweis. Fall bindet Inseratgeneration, Eigentümer, Eintragsfelder, JPEG-Inhalt und Nachweisablauf; maximal sieben Tage Gültigkeit, kein amtlicher Echtheitsnachweis. Rollen-/Live-Auth-/Sperr-/Lösch-/Quotenprüfung, keine Selbstprüfung, unabhängige Zweitentscheidung nach eigenem dokumentiertem Zugriff, gleiche Entscheidung und explizite Checkbestätigung bei positiver Prüfung; erster Prüfer muss weiterhin berechtigt sein. Widerruf bzw. Eigentümer-Rückzug möglich, neuer Antrag nach Ende. Kein öffentliches Badge, keine Freigabe von Rohdaten an Käufer. Review liegt im bestehenden privaten Eintrag; Audit im bestehenden vehiclePassAudit. Eigentümerexport um redigierten historischen Prüfstatus erweitert, bestehende Löschkaskade erfasst den Eintrag. Kein neues Client-Schreibrecht; keine UI oder lokalisierte Prüfoberfläche, Client-/Geräteintegration bleibt offen. Auch Queue-/Auth-/Firestore-Race-Härtung, Neuzuweisung bei Rollenverlust, Aufbewahrung, amtliche Quellen und produktive Abnahme offen. Neue synthetische Emulatorregression und QA erforderlich.
- Basis b4afcbd/8db672c: Firebase 50093731271 (Job 154446542534) / 50094071243 (154447760989): je 101/101, 0 Fehler/Skips, Fotoaustausch-Export Test 89 bestanden; beide PDF-Jobs erfolgreich. b4afcbd Android 50093731367/Web 50093731347 erfolgreich, 8db672c Web 50094071313 erfolgreich, Android 50094071244 beim ersten Abruf laufend. Sechs Prebuilds laufend, Statuslisten zeitweise unvollständig. Kein vollständiger historischer Logaudit. P0 bleibt offen. Keine APK, Versionserhöhung, Branches, Deploy, Migration, bezahlte KI, P1/P2 oder Phase 4.


### 17.12.2026 – P0: Dokumentprüfung Android/Web/PWA und erneute Ausgabekontrolle
- 560eb86 nach vorherigem unbekanntem Übertragungsfehler ohne Force-Push auf main integriert. Alle vier Vorgänger cd8052a/6f70aa2/b4afcbd/8db672c Android/Web/Firebase/Codespaces grün. Prebuilds 50090813376/50091041988: Template-Erstellung erfolgreich, UploadPrebuildTemplate fehlgeschlagen (Jobs 154436197060/154437014534); vier Nachfolgeläufe erfolgreich, keine Quellcodeursache belegt.
- Eigentümerstatus/Antrag/Rückzug aus Vehicle Pass+, separate Prüferwarteschlange über Limba Trust (Android/Web/PWA), Anzeige des privaten Nachweises mit begrenztem Fahrzeugkontext, manuelle begründete Entscheidung, Widerruf und ausdrücklicher Hinweis keine amtliche Echtheitsbestätigung. Vier Texte x 14 Sprachen, Paritätstest. Kein öffentlicher Prüfstatus. Zweite Auth-/Firestore-Prüfung vor Nachweisausgabe, Audit-Anforderung vor und dokumentierter Zugriff bei Ausgabe; Auth/Firestore nicht atomar. Neue UI-/Rollen-/Geräteabnahme und Neuzuweisung, sichere PDF-/Mehrseitenintegration, Quellen, Retention und tatsächliche Datenschutzvollständigkeit offen. Keine Live-Aktivierung. Neue QA erforderlich. Keine APK, Versionserhöhung, neue Branches, produktiver Deploy/Migration, kostenpflichtige KI, P1/P2 oder Phase 4.


### P0 CI-Korrektur – 17.12.2026
- 560eb86fb5da9ea66717becbfdfa505271ff3df7: Firebase 50137033200 success; Web 50137033063 (Job 154599226799) und Android 50137033120 (Job 154599227338) failure aufgrund des unveränderten Release-Guard-Vertrags: Manual backend allowlist drift: missing limbaVehicleDocumentReview. Bestehende manuelle Funktionsallowlist im Quellcode um den neuen standardmässig deaktivierten Callable ergänzt; Guard nicht gelockert, kein Workflow-Dispatch, kein produktiver Deploy, keine Flag-Aktivierung. Neue CI erforderlich.
- Client-/Zugriffskontrollcommit 8df26ede7e9e13455e9f05c2dc8814f153c459c4: Android 50137775407, Web 50137775334, Firebase 50137775140, Prebuild 50137774463 beim Abruf laufend. 560eb86 Prebuild 50137032032 laufend. P0 nicht vollständig abgenommen; Mehrseitenmodell/PDF-Transport, Neuzuweisung, erweiterte Betrugserkennung und vollständige Datenschutzinventur bleiben offen. Version 2.0.3/28 unverändert; keine APK, neuen Branches, produktive Migration, kostenpflichtige KI oder Phase 4.


### P0: Mehrseiten-Nachweismodell und interner PDF-Adapter
- Vehicle Pass Evidence v2: 1–3 geordnete JPEG-Seiten, max. 400 KiB je Seite, 768 KiB aggregiert unter Firestore-Dokumentlimit, exklusiv gegenüber altem bytes-Feld; keine Indexierung der Seiten. Bestehende JPEGs kompatibel, kein Migrationslauf. Hash bindet jede Seite in Reihenfolge; Review-Zugriffsbeleg bindet Digest, alte Belege müssen erneut ansehen. Eigentümerexport liefert vollständige validierte Seiten, bei inkonsistentem Eltern-Eintrag keine Bytes. Alte Clients erhalten keine unvollständige Mehrseitenansicht: explizites acceptMultiPage und zusätzliches PDF-Flag erforderlich. Löschung/TTL wie bestehender Nachweis.
- Interner serverseitig injizierbarer PDF-Adapter mit Vorab-Quote, SHA-256-/Rasterantwortprüfung, erneuter Flag-/Generations-/Auth-Kontrolle vor Speicherung, temporäre Puffer überschrieben. Standard-Cloud-Functions-Instanz besitzt keinen Provider; echte PDF-Annahme bleibt selbst bei versehentlichem Flag aus technischer Sicht gesperrt. Synthetischer Emulator-Test nutzt feste JPEG-Antwort, nicht reale PDF-Authentifizierung oder Transport. Kein Produktivdienst, kein URL-Input, keine produktive Migration. Native/Web/PWA-Mehrseitenansicht und echte isolierte Dienstbindung noch offen; keine Aktivierung. Neue QA nötig.


### P0: Mehrseitenanzeige und Prüfer-Neuzuweisung
- Android/Web/PWA fordern Mehrseiten explizit an; bestehende JPEG-Ansicht bleibt kompatibel. Alle gelieferten Seiten werden geordnet und innerhalb begrenzter Anzahl/Grösse decodiert, bei ungültiger Seite keine partielle Anzeige oder neue Prüfaktion. Native geschütztes Fenster und Bitmap-Freigabe; Web keine zusätzliche persistente Kopie. Kein PDF-Dateiauswahldialog und kein echter Transport: Produkt-PDF bleibt gesperrt. Keine neuen sichtbaren Übersetzungsschlüssel.
- Neuzuweisung bei nachgewiesenem Rollenverlust, deaktiviertem/fehlendem Erstprüfer oder Sperre/Löschstatus durch anderen berechtigten Prüfer; neue Fallgeneration, alte Zugriffsbelege und erste Entscheidung werden ungültig. Audit ohne automatische Bestätigung. Oberflächen nutzen bestehende lokalisierte Neuzuweisung, Serverprüfung bleibt massgeblich. Neue Emulatorassertionen für noch berechtigten Prüfer, Rollenentzug, veraltete Generation und fehlenden neuen Zugriff. Geräte-/UI-Abnahme und produktiver PDF-Transport offen.
- CI-Korrektur 709223032a8a05b8323efd97083e993fcb2fce60 Android 50138031547, Web 50138031633, Firebase 50138031488 erfolgreich; Prebuild 50138029153 laufend. Mehrseitencommit c45016838b9893209b2fb810ea67181c2423239a Android 50138614447, Web 50138614296, Firebase 50138614443, Prebuild 50138614899 laufend beim Abruf. Keine APK/Deploy/Versionserhöhung/Migration/paid AI/Phase 4. P0 bleibt offen.


### 17.12.2026 – Nachweisregister Fahrzeugdokumentprüfung / Mehrseiten

- `560eb86fb5da9ea66717becbfdfa505271ff3df7` erfolgreich per Fast-Forward auf main integriert; Firebase 50137033200 (Job 154599227058) 102/102, 0 Fehler/Skips. Web 50137033063 und Android 50137033120 roter Release-Guard, fehlende manuelle Allowlist. `8df26ede7e9e13455e9f05c2dc8814f153c459c4` Clientintegration, Firebase 50137775140 success, Web 50137775334/Android 50137775407 failure. Fehler im Web-Job 154601838008 gleicher Guard. `709223032a8a05b8323efd97083e993fcb2fce60` Korrektur: Android 50138031547, Web 50138031633, Firebase 50138031488 (154602734816, 102/102, null Fehler/Skips) success. Kein Deployment ausgelöst.
- `c45016838b9893209b2fb810ea67181c2423239a`: Firebase 50138614443 / Validate 154604814862 104/104, null Fehler/Skips; Tests 103 (Format) und 104 (synthetischer Adapter, vollständige Review/Export/Löschung) tatsächlich ausgeführt. PDF-Sandbox 154604815790 fünf Tests success. Android 50138614447 success.
- `f944b8546ba0a686a7aae4fbfeacd1b6c1a7f493`: Mehrseitenanzeige/Neuzuweisung. Neuer Browser-Mock-Test für separate Dokumentprüfung, Reassign, zwei vollständig angezeigte synthetische Seiten und keine Bestätigung ohne Checkbox. Noch keine echte Geräte-/Live-QA.
- Letzter Abfragezustand (Run-ID, Status):
  - [50139091836](https://github.com/raiirajet/Luma/actions/runs/50139091836): f944b85 [main]: feat(trust): render complete document pages and reassign invalid revi… in_progress
  - [50139092114](https://github.com/raiirajet/Luma/actions/runs/50139092114): f944b85 Limba web QA in_progress
  - [50139092096](https://github.com/raiirajet/Luma/actions/runs/50139092096): f944b85 Limba Android QA (no APK) in_progress
  - [50139092162](https://github.com/raiirajet/Luma/actions/runs/50139092162): f944b85 Limba Firebase rules validation success
  - [50138614899](https://github.com/raiirajet/Luma/actions/runs/50138614899): c450168 [main]: feat(trust): prepare bounded multipage evidence and gated PDF intake in_progress
  - [50138614447](https://github.com/raiirajet/Luma/actions/runs/50138614447): c450168 Limba Android QA (no APK) success
  - [50138614443](https://github.com/raiirajet/Luma/actions/runs/50138614443): c450168 Limba Firebase rules validation success
  - [50138614296](https://github.com/raiirajet/Luma/actions/runs/50138614296): c450168 Limba web QA success
  - [50138029153](https://github.com/raiirajet/Luma/actions/runs/50138029153): 7092230 [main]: fix(ci): align manual backend manifest with gated document review in_progress
  - [50138031488](https://github.com/raiirajet/Luma/actions/runs/50138031488): 7092230 Limba Firebase rules validation success
  - [50138031633](https://github.com/raiirajet/Luma/actions/runs/50138031633): 7092230 Limba web QA success
  - [50138031547](https://github.com/raiirajet/Luma/actions/runs/50138031547): 7092230 Limba Android QA (no APK) success
  - [50137775140](https://github.com/raiirajet/Luma/actions/runs/50137775140): 8df26ed Limba Firebase rules validation success
  - [50137775407](https://github.com/raiirajet/Luma/actions/runs/50137775407): 8df26ed Limba Android QA (no APK) failure
  - [50137775334](https://github.com/raiirajet/Luma/actions/runs/50137775334): 8df26ed Limba web QA failure
  - [50137774463](https://github.com/raiirajet/Luma/actions/runs/50137774463): 8df26ed [main]: feat(trust): connect vehicle document review to native and web clients in_progress
  - [50137033200](https://github.com/raiirajet/Luma/actions/runs/50137033200): 560eb86 Limba Firebase rules validation success
  - [50137032032](https://github.com/raiirajet/Luma/actions/runs/50137032032): 560eb86 [main]: feat(trust): prepare vehicle-bound independent document review in_progress
- Offene P0-Kriterien: produktiver authentifizierter isolierter PDF-Transport, Dateiauswahl nach Sicherheitsfreigabe, amtliche Quellen, tatsächliche Rollen-/Geräte-/Rechts-/Retention-/IAM-Abnahme, erweiterte Bot-/Mehrkonten-/Linkreputation, vollständige Datenschutz-/Restdateninventur. Keine produktive Aktivierung, keine APK/Versionserhöhung/Branch/Deploy/Migration/paid AI/P1/P2/Phase 4. Keine vollständige historische Loganalyse.

### 18.12.2026 – Beginn von 4.1 Chat 2.0

Inventar für 4.1 ergänzt. Lokale Suche und Schutz des Entwurfs umgesetzt. Node-Prüfungen für 14 Sprachfassungen und Unicode erfolgreich. Browser- und Geräteabnahme offen.

Remote-Basis fa18131. Android 50151470421, Firebase 50151470460 und Prebuild 50151468854 erfolgreich. Web 50151470579 fehlgeschlagen. Lokale Korrektur in c3acfe8, neue CI ausstehend.
