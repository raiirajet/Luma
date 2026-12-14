# Limba Auto 2.0.2 / Build 27 – Release-Prüfbericht

Stand: 14.12.2026. Entwicklungsstand, **nicht zur Veröffentlichung freigegeben**. Grundlage: vollständiges Quellarchiv 2.0.1. App-ID `ch.luma.auto` unverändert. Keine APK, kein Deployment, keine produktiven Datenoperationen.

## Änderungen

- Native rollenbasierte Administrationsoberfläche für Benutzerkonten, Kontosuche, Meldungen, Sperren, Händlerentscheidungen, Löschanträge, Audit und Paketverwaltung. Konto- und Dialogwechsel berücksichtigt. Die vollständige native Kompilierung und Gerätetests stehen aus.
- Händlerwiderruf: zwei unabhängige aktuell berechtigte Administratoren, frische Authentifizierung, Vorschlags-ID und 24 Stunden Gültigkeit, Schutz vor Selbstwiderruf und privilegierten Zielkonten, Audit. In einer Transaktion werden bis zu 100 aktive Händler-Inserate pausiert und die Paketzuordnung entfernt. Bei grösseren Beständen wird die ganze Transaktion abgelehnt, nicht teilweise ausgeführt. Keine automatische Reaktivierung; private und fremde Inserate werden nicht geändert. Suchindex, Cache und alte Foto-Token müssen separat abgenommen werden.
- Händlerpakete: manueller Katalog, Stilllegung, befristete Zuweisung (1–365 Tage), Entzug, Audit, Prüfung des aktuellen Händlerstatus und Ablaufzeit. Als konkreter Zusatznutzen sind individuelle Statistikzeiträume von 1–30 Tagen vorgesehen; die bestehenden 7-/30-Tage-Statistiken bleiben erhalten. Es sind keine Preise, Zahlungen, automatische Verlängerungen oder Vertragsbedingungen definiert. Die gewählte Leistungsdefinition ist ein technischer Vorschlag, nicht ein freigegebenes Geschäftsmodell.
- Datenschutz: Paketzuordnungen im persönlichen Export und in der Demo-Löschung berücksichtigt. Löschkaskade kontrolliert zusätzlich eigene verwaiste Chatnachrichten und Root-Unterkollektionen auch bei fehlendem Elterndokument, prüft den Demo-Bucket und setzt relevante Checkpoints bei Restdaten zurück. Fremde Nachrichten bleiben erhalten. Auth-Löschung folgt erst nach erfolgreicher Restdatenprüfung. Neuer Collection-Group-Index vorbereitet. Kein produktiver Löschweg; asynchrone Schreiber, Backups, Aufbewahrung und Suchindex bleiben offen.
- Foto-Migration: tatsächlicher CLI-Startfehler durch undefinierte Cursor-Variable korrigiert; Argumente, Dry-run, Fortsetzung und Seitenlimit validiert. Bestehende transaktionale Referenz- und Generationsprüfungen erhalten. Nur Demo-Betrieb; keine reale Migration ausgeführt.
- 27 neue explizite Sprachschlüssel (17 Administration, 10 Pakete) je 14 Sprachen, 378 zusätzliche Einträge. Die geprüften ergänzenden Sprachsätze umfassen jetzt 980 Einträge. Keine Behauptung vollständiger Übersetzung aller Bestandstexte; insbesondere Rechts- und Fehlermeldungen bleiben fachlich zu prüfen.
- Neue Backend-Endpunkte in der manuellen Freigabeliste, Regeln und Emulatorprüfungen ergänzt. Keine Freigabeschalter produktiv geändert.

## Tatsächlich ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Node-Backend-/PWA-Tests mit Doubles | 46/46 bestanden |
| Web-Staging-Build, JS-Syntax | bestanden |
| Python-Syntax (AST-Prüfung separat) | bestanden |
| 8 JS-Einzeltests (Katalog, Experiences, Filtersprachen, Client-State, Suchpagination, Borderless, i18n, Foto-URLs) | bestanden |
| Kotlin-JVM-Hilfstests (Client-State, Kontrast, Exportgrenzen, Borderless, Medien-URL-Policy) | bestanden; keine vollständige Android-Kompilierung |
| Lokale Chromium-Smoketest-Skripte | 8/8 bestanden, mit synthetischen Daten und simulierten Serverantworten, u.a. Widerrufs-/Paketabläufe Mobil/Desktop |
| Versions-, JSON/XML-, Manifest- und Allowlist-Prüfungen | bestanden |
| Workflow-YAML | 7/7 bestanden |
| Kombinierter Offline-Lauf | Werkzeugzeitlimit während Python-Syntax; kein Gesamt-Exitcode, verbleibende Schritte separat geprüft |
| Echte HTTP-Tests (PWA, QA-Regression, Web-MVP, Security) | 4 blockiert: ERR_BLOCKED_BY_ADMINISTRATOR |
| npm ci --offline --engine-strict | EBADENGINE, Node 22.16.0 vs @firebase/database 1.1.6 >=24.12.0 |
| Echte Firebase-Emulatorprüfungen, Android-Gesamtkompilierung, Gerätetests | nicht ausführbar, keine Abnahme |

Die Tests mit Doubles beweisen keine echte Firebase-Transaktions-, Index-, Storage- oder Rollenabnahme. Der kombinierte Prüflauf wird nicht als insgesamt erfolgreich deklariert.

## Build und offene Freigaben

Die npm-Registry und Gradle-Downloads waren durch DNS-Fehler nicht erreichbar. Preflight: zwei inkompatible Firebase-Abhängigkeiten (`@firebase/database` und `@firebase/database-compat`), fehlende Admin-SDK- und Rules-Testing-Abhängigkeiten, fehlender offizieller Wrapper, fehlendes Gradle sowie Android SDK 35. Kein ungeprüftes Lockfile oder inoffizieller Wrapper. Der bestehende manuelle Recovery-Workflow und die isolierte Kandidatenprüfung bleiben erhalten. Die echte Node-22-Reparatur benötigt Netzwerkzugang und einen erfolgreichen Installations-/Emulatorlauf. Danach offiziellen Gradle-8.9-Wrapper verifizieren, JDK/SDK vorbereiten und Kompilierung, Unit Tests und Lint ohne APK ausführen.

Vor Freigabe: sämtliche P0-Punkte in RELEASE_CHECKLIST.md, insbesondere echte Firebase-Regeln, parallele Händleraktionen und grosse Bestände, sichere Staging-Fotomigration einschliesslich Suchindex/Cache und Tokenwiderruf, Löschung einschliesslich asynchroner Schreiber und rechtlich definierter Aufbewahrung, Android-Geräteprüfung, HTTP/CSP/PWA, Backups/Restore, Monitoring und Lasttests. Paketpreise/Vertragsbedingungen/Zahlungsabwicklung nur nach gesonderter fachlicher Definition. Keine produktive Aktivierung oder endgültige Löschung durch diesen Entwicklungsstand.
