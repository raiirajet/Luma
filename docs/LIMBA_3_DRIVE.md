# Limba Drive – Arbeitsblock 2.8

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


- Web-Zwischenläufe 49609117620 (doppelte Testvariable) und 49609612058 (IDs als Objekte behandelt) korrigiert; Deck nutzt direkt IDs, Duplikate und entfernte Inserate ausgeschlossen. Android/Firebase des Kernstands 568ecce grün. Kontowechsel schliesst Drive-Einstellungen; Undo stellt nur den betroffenen Historieneintrag wieder her. Abschluss-QA ausstehend.

### Nachtrag 2.8 – KI und Regression

Limba AI erkennt zusätzlich ausdrückliche Leistungs-, Hubraum-, Batterie- und Verbrauchsgrenzen mit Einheiten sowie erkannte Allrad-Begriffe ausschliesslich als Verkäufer-Ausstattungstextfilter (kein verifiziertes Antriebsfeld). Mehrsprachige Alias-/Negationsbehandlung ergänzt; keine freie Interpretation oder externe Aktivierung. Explizite Filter dürfen durch das externe Modell nicht stillschweigend entfernt werden. Drive-UI-Browserfixture und Datenschutzexport/-Löschantrag-Regression ergänzt. Empfehlungen aus geladenen Daten, keine vollständige Marktabdeckung; bezahlte Platzierungen nicht implementiert/aktiviert. Abschluss-CI gesondert prüfen.

### Ergänzung Limba AI und QA

Motorisierungsvergleich von 2–4 zuvor ausgewählten eindeutigen Inseraten: serverseitige Autorisierungs-, Status- und Moderationsprüfung, nur vorhandene Motor-/Ausstattungsfakten, keine erfundenen Daten, kein externer Aufruf. Lokalisierte allgemeine Begriffsdefinitionen (PS, kWh, Verbrauch, Allrad) als getrennte generische Wissensquelle in 14 Sprachen. Acht neue Übersetzungsschlüssel. Falsche Cabrio-/Coupé-Aliaszuordnung entfernt; PS-Grenzen nicht als HP-Grenzen interpretiert. Drive-Browserfixture verwendet echten isolierten Browser-Origin; lokaler Storage-Zugriff abgesichert. Zwischen-CI 2e11730: Android 49609966446, Web 49609966506, Firebase 49609966438 bestanden. Abschluss-CI und echte Geräte-/Provider-/Staging-Abnahme offen. Keine APK/Versionserhöhung/Live-Flag/Deploy.

- Firebase 49610347171: Syntaxfehler nicht quotierter numerisch beginnender Allrad-Aliasschlüssel korrigiert; NFKC-Hubraum-Einheit cm³/ cm3 vereinheitlicht und Tests ergänzt. Web 49610347107 und Android 49610347023 grün. Neue Abschluss-CI erforderlich.
