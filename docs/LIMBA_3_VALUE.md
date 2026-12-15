# Limba 3.0 – Arbeitsblock 2.5 Limba Value

Stand 15.12.2026. Ausgangs- und Entwicklungsversion 2.0.3 / Build 28. Basis 86ea94c0a91fcf139c31de65747e1d5020f0e043. Masterprompt Schreiben.txt, 2.5; nächster Block 2.6 Fahrzeugvergleich 2.0.

## Methode und Daten
- Nur reale aktive Limba-Fahrzeuginserate. Query exakt nach Land/Marke/Modell, Status/Kategorie, neueste 80 Kandidaten (81. Treffer zeigt Begrenzung); keine externen APIs oder erfundenen Preise. Angebotspreise in kanonischer EUR-Währung, keine tatsächlichen Verkaufspreise. Vergleichszeitraum maximal 90 Tage anhand erfasster Inseraterstellung.
- Fahrzeugdaten müssen valide sein: Motorisierung, Zustand, Unfallstatus, Baujahr, Laufleistung, Leistung, Kraftstoff, Getriebe, Karosserie, Verkäuferart. Gleiche Kernmerkmale, Baujahr +/-1, Kilometer max. 10'000 km oder 20 %, Leistung max. 5 oder 8 %, Hubraum max. 100 cm3, bei Elektrofahrzeugen Batterie max. 5 kWh; bekannte Ausstattung mit mindestens 50 % Token-Überlappung. Fehlende Angaben begrenzen Aussagekraft. Separates Antriebsfeld ist nicht im validierten Inseratschema vorhanden: keine Ableitung aus Freitext. 
- Ein Angebot je Verkäufer, neuestes geeignetes; Verkäufer des Ausgangsinserats, Demo-/Preview-, inaktive, moderierte, gesperrte und zwischenzeitlich geänderte Angebote ausschliessen. Vergleich regional bei mindestens 6 geeigneten Verkäufern innerhalb 150 km bzw. gleicher Stadt, sonst landesweit. Keine Schätzung bei weniger als 6, unzureichendem Ausgangsinserat oder zu grosser Streuung (IQR/Median >0.8).
- Beobachtete nearest-rank Quartile und Median, Einordnung unter/in/über mittlerem Angebotsbereich, keine prognostischen Verkaufspreise. Qualität begrenzt oder moderat (>=12, regional, bekannte Ausstattung, nicht abgeschnitten, relative IQR <=0.3); keine behauptete statistische Konfidenz. Anzahl, Erstellungszeitraum, Berechnungszeitpunkt, Stichprobenbegrenzung und Quellenhinweis. Kein Ergebnis wird als Garantie dargestellt.
- Android, Website und PWA: Bewertungsfunktion auf explizite Anfrage im Fahrzeugdetail. 19 neue Texte je 14 Sprachen; Validierung der Antwort, kontogebundene Rückmeldungen, Lade-, Fehler- und unzureichende-Daten-Zustände. Kein automatischer Abruf pro Fahrzeugkarte.

## Firebase, Datenschutz, Freigabe
- getLimbaValue Callable (bestehende Region europe-west1 und Account-Guard), maxInstances 3, concurrency 3, timeout 20 s. Verifiziertes Konto, serverseitige ID-Validierung, keine willkürlichen Filter-/Preisparameter. Aggregierte Antwort ohne Rohdaten, Verkäufer-ID, Kontakt oder Nutzerstandort. Region nur aus Inseratdaten. Recheck von Freigabe, Moderation, Restriktion und unverändertem Ausgangsinserat; Kandidaten samt Restriktionen erneut gelesen. Keine neue Sammlung für Bewertungen und kein Cache.
- users/{uid}/data/valueQuota: servergeschriebener Stundenbucket {window,count}, maximal 5 Anfragen/Stunde. Vorhandener Eigentümer-Lesezugriff auf data, keine Client-Writes für diese ID. Bestehender Export/Löschung umfasst data; kein automatisches TTL, ein überschriebenes Dokument je Nutzer. Kein zusätzliches personenbezogenes Feld.
- Neuer zusammengesetzter Firestore-Index für status/category/make/model/country/createdAt. Keine Rules-Lockerung; Index erst vor expliziter Staging-Freigabe bereitstellen. Manuelle Backend-Funktionsliste aktualisiert, kein Deploy.
- Feature Flag marketplaceRelease/v1_9.limbaValueEnabled: fehlend/false standardmässig deaktiviert, Client-Freigabe nur bei Serverabfrage; Backend prüft erneut. Abhängigkeiten: neuer Index, Callable und aktuelle Clients, vorhandene App-Check-Konfiguration und verifiziertes Konto. Rückfall: false, keine neue Bewertung; keine Migration von Bestandsdaten. Keine produktive Aktivierung.
- Zusätzliche Kosten: maximal 81 Kandidatenreads, bis zu 3 weitere Reads pro geeignetem Kandidaten, einige Flag-/Account-/Ausgangsinserat- und Quota-Reads sowie ein Quota-Write pro Anfrage. Keine neue kostenpflichtige API oder feste Gebühr. Live-Last und tatsächliche Kosten nicht gemessen.

## QA
- Vorherige 2.4 Abschluss-CI 49592712363, 49592712286, 49592712379 erfolgreich.
- Initiale parallel gespeicherte Value-Implementierung 0fb16b4, danach Sicherheitscommit 03dc0ff, UI 8f5d88d. Erster eigener Schreibversuch wurde wegen geändertem Branch-Head nicht angewendet; vorhandene Änderungen erhalten, kein Force-Push.
- Firebase 49593394148 grün; [Firebase 49593635497](https://github.com/raiirajet/Luma/actions/runs/49593635497) 34/34 ohne Skip, inkl. Value-Quoten, Opt-in, unzureichenden Daten und Ausschluss ungeeigneter Vergleichsangebote. 
- [Android 49593937446](https://github.com/raiirajet/Luma/actions/runs/49593937446), [Web 49593937837](https://github.com/raiirajet/Luma/actions/runs/49593937837) beim Abruf laufend. Keine endgültige Freigabe oder Live-Bewertung behauptet.

## Grenzen und Altblocker
- Kein separat validiertes Antriebsmerkmal, noch keine Kartenbewertung oder unabhängige tatsächliche Verkaufspreisdaten. Externe Datenquellen erst nach rechtlicher und fachlicher Freigabe. Regionale/nationale Marktpreise sind nur Limba-Stichproben; keine vollständige Marktdeckung.
- Radar-Sammelzustellung, direkte Kriterienbearbeitung, Browser-Push, Fotoentwürfe/Upload-Wiederaufnahme, freie Ausschnittwahl, Remote-Fotoeditierung, Motorisierungskatalog, Geräte-/FCM-/TalkBack-/WCAG-/Live-/Kosten-/Performance-Abnahme bleiben offen. Altblocker 2.4: Abschluss-CI bestätigt, Wiederverfügbarkeitsprüfung präzisiert. Keine Dateien entfernt, keine Original-Assets verändert. Keine APK, kein Merge, kein Deploy, keine Versionserhöhung.

## Ergänzende Prüfungen
- Parallele Branch-Änderungen erkannt und ohne Force-Push oder Überschreiben übernommen. Zusätzliche Plausibilitätsprüfung: Antwortklassifikation muss zu Preis/Quartilen passen, Datenalter maximal 90 Tage, unterstütztes Land; Land sichtbar, Web-Datum lokalisiert. Ungeeignete Länder und abweichende Modifikationshinweise werden serverseitig ausgeschlossen. Zusätzliche Regression für regionale/nationale Stichprobe, Streuung und Klassifikation. Abschluss-CI erforderlich. Exakte Erstzulassung und Antriebsart sind im vorhandenen Schema weiterhin nicht separat erfasst; keine Ableitung.
- Altblocker Preisalarm: Wiederverfügbarkeitsjob verlangt zusätzlich unveränderten Preis. Reale FCM-Prüfung offen.

- Zwischenstand 8f5d88d: Android 49593937446 und Web 49593937837 erfolgreich bestätigt. Ergänzende Prüfung c0abe8d: Firebase 49594431232, Android 49594431119, Web 49594431129 erfolgreich bestätigt; Android 49594630298 ebenfalls grün. Keine Produktions- oder Gerätefreigabe.

- Seit 15.12.2026 ist main die einzige Entwicklungsbasis; vollständige Historie übernommen. Nächster Arbeitsblock 2.6 auf main. Neue main-QA separat bestätigen.
