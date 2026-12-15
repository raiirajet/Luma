# Limba 3.0 – Fahrzeugvergleich 2.0

### Nachtrag 2.6 vor Arbeitsblock 2.7

Android 49603109935 und Firebase 49603110007 erfolgreich. Web 49603109969: beschädigtes Python-Testskript durch fehlerhafte Ersetzungssequenz korrigiert; erneute QA erforderlich. Neues optionales Verkäufer-Garantiefeld (ja/nein/unbekannt) in Android/Web/PWA, Vergleich, Detail, Entwurf, Firestore-Validierung und Tests; Schreiboberfläche nur mit explizitem `warrantyEnabled`-Schalter. Keine nachträgliche Behauptung einer verifizierten Garantie. Kein Deploy, keine APK, Version 2.0.3 / Build 28.


Stand 15.12.2026; main; Version 2.0.3 / Build 28.

## Limba 3.0 – Arbeitsblock 2.6 Fahrzeugvergleich (Entwicklung)

- main-Basis 6172cb0: alle sechs fachlichen QA-Läufe nach Branch-Übernahme grün; finale Ausgangsläufe [Android 49598113392](https://github.com/raiirajet/Luma/actions/runs/49598113392), [Web 49598113431](https://github.com/raiirajet/Luma/actions/runs/49598113431), [Firebase 49598113398](https://github.com/raiirajet/Luma/actions/runs/49598113398). Codespaces- und produktive Abnahme bleiben getrennt.
- Vergleich 2–4 Fahrzeuge, technische Daten, Verkäuferart/Standort, Zustandsdaten, Ausstattung, Verbrauch, Reichweite und Batterie; strukturierte Tabelle, bekannte Unterschiede und Wertebalken, unbekannte Daten nicht als Null anzeigen. Garantie im aktuellen freigegebenen Inseratschema nicht erfasst; keine erfundenen Daten.
- Kontogebunden auf dem Gerät speicherbare Vergleichs-IDs (keine Cloud-Synchronisation, keine gespeicherten Fahrzeugdetails); erneuter Serverabruf, kein Vergleich inaktiver Angebote im Onlinebetrieb. Explizite Kostenannahmen, bestehender Borderless-Rechner und freigabegesteuerte Limba-Value-Abfrage. Native Value- und Importergebnisse in horizontal vergleichbaren Kostenkarten. 19 zusätzliche Texte in 14 Sprachen.
- Neue QA und reale Geräte-/Live-/Barrierefreiheits-/Performance-Abnahme ausstehend. Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy. 


- CI-Zwischenfehler: Android 49602150865 fehlender ProgressBar-Import korrigiert; Web 49602525557 alte Erwartung zweier unabhängiger Auswahlen auf gemeinsame Markt-/Garage-Auswahl aktualisiert und deren Zurücksetzen zusätzlich getestet. Firebase 49602150737 und 49602525517 sowie Web 49602150925 grün. Neue Abschluss-CI separat bestätigen.

## Abnahmegrenzen
- Unterhaltskosten entweder Summe ausdrücklich eingegebener Jahreskosten oder Verbrauch × Jahreskilometer × eigener Energiepreis / 100 + eigene sonstige Jahreskosten. Kraftstoff und Strom als getrennte Szenarien, keine Addition ohne Nutzungsanteile. Keine automatische Marktprognose. Borderless ist ein manuell eingegebenes Szenario und keine länderspezifische Steuerberechnung. Die Eingaben werden nicht gespeichert.
- Die Geräteablage enthält nur IDs; neuer Serverabruf prüft Zugriffsrechte und aktiven Status. Kein produktiver Zugriff auf zusätzliche Collections und keine Rules-Lockerung. Löschen des lokalen Vergleichs möglich; IDs im expliziten Datenschutzexport enthalten, nach bestätigtem Löschantrag auf diesem Gerät entfernt. Andere Geräte bleiben lokal und müssen separat bereinigt werden.
- Keine Garantieangabe im bestehenden validierten Schema, keine Ableitung aus Freitext. Exaktes Erstzulassungsdatum nicht gespeichert, Baujahr und daraus angenähertes Alter werden gezeigt. Native Value- und Importdetails direkt in horizontal vergleichbaren Kostenkarten; echte Geräte-/Staging-Abnahme bleibt offen.
- Weitere Arbeit nach erfolgreicher 2.6-Abnahme: 2.7 Limba AI gemäss Schreiben.txt.

- Firebase-Zwischenlauf 49605668140: Legacy-Sechs-Foto-Update weiterhin über Ausdrucksbudget. Metadaten-Update verlangt unveränderte Bildliste und Titelbild, vollständige Metadaten-/Foto-Detail-/Batterievalidierung und gültige Bildform; URL-Regex bleibt bei Ersterstellung, Fotoänderungen nur über bisher abgesicherten Serverpfad. Keine neue Bild-URL durch Client-Update zulässig. Bestehende unveränderte Legacy-URLs werden nicht erneut regex-geprüft. Sicherheitsregression für sechs Fotos und ungültige Änderungen erweitert. Abschluss-CI ausstehend.

### Ergänzende Prüfung

Zwischen-CI dbca277: Android 49606276689 und Web 49606276094 grün; Firebase 49606275933 bestätigte Legacy-Sechs-Foto-Erstellung und -Änderung, aber Ausdruckslimit bei atomarer vorbereiteter Sechs-Foto-Erstellung. Doppelte Grant-Existenz-/Feldzugriffe vereinfacht; identische Besitz-, Ablauf-, Verbrauchs- und exakte URL-Listenbedingungen bleiben. Maximalkonfigurations-Test enthält jetzt zusätzlich Garantie. Neue QA erforderlich. Fahrzeugfragen wählen belegte Inseratfelder über begrenzten mehrsprachigen Wortschatz; unbekannte Fragen/fehlende Werte werden nicht beantwortet. Zwei weitere Texte (29 insgesamt) in 14 Sprachen; Parser-Regressionen ergänzt. Keine APK, kein Deploy.
