# Limba Auto – P0 Backup- und Wiederherstellungskonzept (Entwurf / keine Ausführung)

Stand 17.12.2026. Gilt für Arbeitsblock 3.7/3.8; keine Phase-7-Freigabe. Keine produktiven Daten gelesen, kopiert, gelöscht oder wiederhergestellt.

## Inventar und Zuständigkeiten

| Bereich | Zu sichern / zu rekonstruieren | Wiederherstellungsprüfung |
|---|---|---|
| Firebase Auth | Konten, Rollen, zulässige Auth-Metadaten; keine Klartextpasswörter | UID-Bindung, gesperrte/gelöschte Konten bleiben gesperrt, Tokenwiderruf |
| Firestore | Listings, Nutzer-Unterkollektionen, Chat, Trust-/Pass-Nachweise, Bewertungen, Händler, Quoten, Jobs, Löschanträge und Tombstones | Eigentum, Revision, Referenzen, private Pfade, TTL, Indizes |
| Storage | Zulässige Objektversionen und Metadaten, Original-/Ersatz-/Uploadzustände | Hash/Grösse/Generation, kein Wiederherstellen alter Downloadtokens, Orphan-Prüfung |
| Konfiguration | Git-Commit, Regeln, Indizes, Functions-Runtime, Flagzustand, IAM-Inventar | Flags aus, Rollentrennung, keine Secrets im Repository |
| Abgeleitete Daten | Suchindexgenerationen, Facetten, Queues, Analytics | Aus autorisierten Primärdaten neu aufbauen, Zähler und Dubletten prüfen |

## Voraussetzungen und Freigaben

- Datenschutz-/Aufbewahrungsentscheid, verschlüsselte Ablage, getrennte Berechtigungen, Schlüsselverwaltung, dokumentiertes Lösch-/Backupfenster, Audit und Vier-Augen-Freigabe.
- RPO/RTO und Kosten durch Betreiber festlegen; keine erfundenen Garantiewerte. Backup-/Restore-Rechte getrennt vom App-Dienst. Kein produktiver Trigger oder automatischer Export ohne Freigabe.
- Ein Manifest je Sicherung: Projekt, Zeitpunkt/Zeitzone, Quellcommit, Umfang, Konsistenzgrenze, Objekt-/Datensatzanzahlen, Hashes, Verschlüsselungs-/Schlüsselreferenz (kein Schlüssel), Retention, verantwortliche Prüfer. Auth/Firestore/Storage sind keine gemeinsame atomare Momentaufnahme.
- Vor Restore: isolierte freigegebene Umgebung, getrennte Identitäten, keine produktiven Credentials, keine externen Push-/Zahlungs-/KI-Dienste; nur synthetische Daten für die aktuelle Demo.

## Wiederherstellungsablauf

1. Umfang und Sicherungsintegrität prüfen, Restore-Projekt und Netzwerkgrenzen verifizieren; produktive Umgebung niemals als Testziel.
2. Schreibzugriffe/Jobs/Benachrichtigungen im Restore-Ziel gesperrt halten. Regeln und Indizes aus verifiziertem Commit einrichten.
3. Lösch-/Sperrjournal und Widerrufe seit Backup-Zeitpunkt getrennt abgleichen. Nicht wiederbelebte Konten und Dokumente als harte Abnahmebedingung; kein Wiederherstellen abgelaufener Freigaben, privater Downloadtokens oder gelöschter Inhalte.
4. Primärdaten und erlaubte Objektversionen wiederherstellen, UID-/Referenz-/Generationenkonsistenz prüfen; verwaiste Objekte/Jobs isolieren statt pauschal löschen. Auth-Rollen und Sitzungen erneut verifizieren.
5. Abgeleitete Indizes in neuer isolierter Generation rekonstruieren; keine alten Zähler übernehmen. Vollständigkeit und unabhängige Stichproben prüfen.
6. Emulator-/Staging-Sicherheits-, Datenschutz-, Export-/Lösch-, Manipulations- und Regressionstests durchführen; negative Zugriffe explizit belegen.
7. Abnahmebericht mit tatsächlich gemessener Dauer, Datenverlustfenster, Prüfsummen, Fehlern und Kosten erstellen. Bei Abweichung Ziel isolieren, keine Umschaltung. Produktive Wiederherstellung nur nach eigenständiger Freigabe.

## Noch offen

Synthetische integrierte Restore-Übung über Auth/Firestore/Storage, tatsächliches Backup/Restore-Manifest, revisionssicheres Löschjournal ausserhalb des zurückgespielten Datenstands, rechtliche Retention, IAM-/Schlüssel-/Kostenprüfung und Betreiberfreigabe. Dieses Konzept ist kein ausgeführtes Backup und kein Wiederherstellungsnachweis. Externe Blocker B04/B05 im Masterplan bleiben bestehen.

## Synthetische CI-Übung (Nachweis ausstehend)

`functions/test/backup-restore.test.js` verwendet zwei lokale Demo-Projekte mit Auth, Firestore und Storage, ein begrenztes In-Memory-Manifest und den bestehenden Demo-Löschprozess. Prüft Löschjournal, Objekt-Hash, nicht wiederbelebte Konten, deaktivierte wiederhergestellte Identität, neue Indexgeneration und Exportverweigerung. Kein allgemeines Restore-Verfahren, kein produktiver Backup-/Restore-Nachweis. CI-Ergebnis noch offen; RPO/RTO, vollständiges Manifest, echte Retention und IAM bleiben offen.


### Synthetischer Nachweis 17.12.2026
Firebase-QA 50090814230 (Validate 154436187942) und 50091048712 (Validate 154437018490) erfolgreich; beide Logs je 96 Tests, 96 bestanden, 0 Fehler, 0 übersprungen. Restore-Übung Subtest 31 tatsächlich ausgeführt. Begrenzte synthetische Übung bestanden; keine produktive Sicherung oder Wiederherstellung, vollständiges Manifest/RPO/RTO/Retention/IAM offen.
