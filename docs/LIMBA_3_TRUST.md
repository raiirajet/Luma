# Limba Trust – Arbeitsblock 3.1

Private status overview, not a public certification. Phase 3 has been explicitly authorized, but Phase 2 remains open for outstanding acceptance blockers.


### 3.1 – Limba Trust: privater Verifizierungsstatus (16.12.2026)
- Nutzer hat Phase 3 ausdrücklich freigegeben; ursprünglicher Masterprompt Schreiben.txt aus Dateibibliothek wiedergefunden: Phase 3 Limba Trust, 3.1 mehrstufige Verifizierung. AGENTS.md aktualisiert. Ausgangs-HEAD b3bbe5e: Android 49777071535, Firebase 49777071525, Web/PWA 49777071473 erfolgreich (Foto-Order-Regression korrigiert). 0 queued und zwei Codespaces-Prebuilds in_progress (49777071005, 49775488996) beim Abruf. Phase 2 fachlich nicht vollständig abgenommen: amtlicher EEA-Datenimport, vollständige AI-Unterhaltung, Währungsumrechnung, echte Kontolöschung, Live-/Geräte-/FCM-/Provider-/WCAG-/Last-/Kostenabnahme weiterhin offen. Keine erneute externe Datenabfrage oder vollständige historische Logprüfung in diesem Block.
- Neue kontoeigene read-only Übersicht Limba Trust in Datenschutzbereich (Web/PWA und Android), sieben getrennte Kategorien, sieben Statuswerte, 15 neue lokalisierte Texte x 14 Sprachen. E-Mail aus aktuellem Firebase-Auth-Datensatz, Telefon nur bei konsistent verknüpftem Phone-Provider, Händlerberechtigung aus bestehender Freigabe mit unabhängigem Reviewer. Keine Behauptung amtlicher Identitäts-, Unternehmens-, Eigentums- oder Dokumentenprüfung; diese bleiben nicht geprüft. Kein öffentlicher Badge, kein Beweis für Betrugsfreiheit. Auth-Verknüpfung ist kein Beweis der aktuellen Kontrolle einer Rufnummer. Bestehende Auth-/Händler-Daten nicht verändern.
- Callable getLimbaTrustStatus in europe-west6: aktuelle Anmeldung (max. 600 s), kein fremdes Zielkonto, Live-Auth, Sperr-/Lösch-/Feature-Flag-Prüfung vor und nach Auth-Lesevorgang, Rückgabe ausschliesslich Statuswerte ohne E-Mail/Telefon/Reviewer. Keine neue Datenbankstruktur, kein Dokumentupload, keine neue Storage-/Firestore-Regel. Flag marketplaceRelease/v1_9.limbaTrustEnabled standardmässig aus (nur true aktiviert); keine produktive Aktivierung. UI-Einstieg sichtbar, bei deaktiviertem Flag oder Fehler keine Prüfaussage, nur nicht verfügbar. Keine zusätzlichen gespeicherten Daten; Datenschutzexport und Löschung der Quelldaten unverändert. Maximal acht Firestore-Dokumentlesevorgänge und ein Auth-Aufruf je explizitem Aufruf; maxInstances 3, keine externen Provider oder automatische Abfragen. Kosten nicht live gemessen. Rückfall: Flag aus, vorhandene Funktionen bleiben.
- Neue Unit-Regressionen für Status, Kontoisolation, Flag, späte Löschung und Redaction; Übersetzungsparität ergänzt. Neue QA und manuelle Client-/Geräteprüfung ausstehend. Nächste Schritte: echte Prüfprozesse, Aufbewahrung, Widerruf/Verfall und Fahrzeugbezug in späteren Blöcken, keine Vorwegnahme von 3.2. Version 2.0.3/28 unverändert, keine APK/AAB, kein Deploy, keine neuen Branches, keine kostenpflichtige KI, keine Live-Flags.

## Abnahme

- [ ] Neue Android-, Web/PWA- und Firebase-QA erfolgreich.
- [ ] Manuelle Prüfung mit tatsächlichen Auth- und Händlerkonten; keine echten Dokumente hochladen.
- [ ] 14 Sprachen manuell prüfen, Fehler-/Ladezustand, Kontowechsel und Sitzung abgelaufen.
- [ ] 3.2: rechtliche Prüfung, sichere Uploads, Prüferrollen, Audit, Vier-Augen-Prinzip, Aufbewahrung, Widerruf/Verfall, Export/Löschung.
