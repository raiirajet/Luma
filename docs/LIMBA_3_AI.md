# Limba AI – Arbeitsblock 2.7

## Limba 3.0 – Arbeitsblock 2.7 Limba AI (Entwicklung)

- 2.6 Android 49604583817 und Web 49604583889 grün; Firestore-Ausdruckslimit nach Garantiefeld in a514ea6 bearbeitet, neue Prüfung erforderlich.
- Android, Website/PWA: optionaler faktenbasierter Assistent, Vorschlagsfilter (begrenzter Wortschatz, explizite Preis-/km-Grenzen), echte begrenzte Inseratstichprobe, Fahrzeugdaten, Ausstattungs-/Motordaten, lokalisierter faktischer Entwurf, Besichtigungs-/Verkäufer- und Kaufkosten-Prüfpunkte. 23 neue Texte in 14 Sprachen. Filter und Entwürfe bewusst prüfen; keine automatische Veröffentlichung.
- Verifizierte Konten, Restriktions-/Moderations-/Händlerkontrolle, 6 Anfragen/Stunde, 20/Tag/Konto, 500/Tag global, max. 100 externe Anfragen/Tag. Keine Speicherung von Rohprompt oder Antwort; beide Flags standardmässig aus. Optionaler OpenAI-Responses-Adapter nur separat provisioniert, serverseitiges Secret, ausdrückliche Zustimmung, ausschliesslich erkannte Filterkandidaten, strikt validierte Auswahl, keine privaten Inhalte an Provider.
- Grenzen: kein freier KI-Chat, keine freie Übersetzung oder Überarbeitung beliebiger Inseratbeschreibungen, keine vollständige Sprachinterpretation. Entwurf aus strukturierten Inseratsfakten. Echte Provider-, Geräte-, Staging- und Abschluss-CI offen. Version 2.0.3 / Build 28 unverändert; keine APK, kein Deploy. [Bericht](docs/LIMBA_3_AI.md).


## Freigabe (nicht ausgeführt)
- Regulärer Callable limbaAiAssist: europe-west6; erst mit Backend-/Staging-Freigabe und marketplaceRelease/v1_9.limbaAiEnabled=true sichtbar.
- Externe Option limbaAiModel nur bei serverseitig gesetztem LIMBA_AI_PROVIDER_ENABLED=true in der Functions-Discovery und gesonderter Bereitstellung; Secret LIMBA_OPENAI_API_KEY in Secret Manager, nicht im Repository. Danach separate Freigabe limbaAiModelEnabled=true. Der normale Produktionsworkflow provisioniert den kostenpflichtigen Adapter nicht. Vor Aktivierung Modellverfügbarkeit, Datenschutzvertrag, Aufbewahrung, Regionen, App Check, Anbieterbudget und Missbrauchsschutz prüfen. Nur erkannte Filterwerte; weder Rohprompt noch UID, private Nachrichten, Dokumente, Inseratsfreitext oder sonstige Nutzerdaten werden an den Provider übermittelt. store:false ist keine Garantie vollständiger Anbieter-Nichtaufbewahrung.
- Eine Anfrage je Modellaufruf, max_output_tokens=200, Timeout 10s, keine Retries. Keine tatsächliche Kostenfreigabe; Anbieterbudget zusätzlich nötig. Kontingent in bestehendem users/{uid}/data-Pfad, globaler Zähler ohne UID. Keine automatische Veröffentlichung, Preis- oder Kaufgarantie.
- Fakten/Entwurfsfunktionen sind bewusst auf sichtbare strukturierte Fahrzeugdaten und lokalisierte Prüfpunkte begrenzt. Freie Übersetzungen und Textüberarbeitung fehlen. Suchparser unterstützt einen begrenzten mehrsprachigen Wortschatz, nicht vollständiges Sprachverständnis; alle Vorschläge sind zu prüfen. Echte Provider- und 14-Sprachen-Abnahme offen.
