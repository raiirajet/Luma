# Limba Auto – Phase 2: Sicherheit und Datenschutz

**Stand:** 2026-12-14, unveröffentlichte Entwicklung 1.9.3 / Android Build 18. **Basis:** `Limba_Auto_1.9.2_Phase1_Quellcode.zip`. Keine APK, kein produktiver Deploy, kein Zugriff auf Produktionsdaten. Phase 2 ist **teilweise implementiert, nicht vollständig abgenommen**.

## 1. Phase-1-Blocker

- Node 22.16.0, npm 10.9.2: erneutes `npm ci --prefix functions --offline --ignore-scripts --no-audit --no-fund` meldet EBADENGINE für `@firebase/database@1.1.6` und `@firebase/database-compat@2.1.8` (Node >=24.12.0) und scheitert mit ENOTCACHED (`yallist@4.0.0`). npm-Registry nicht per DNS erreichbar. Kein ungeprüfter Lockfile-Umbau oder Runtime-Wechsel. Der manuelle Firebase-Produktionsworkflow benutzt nun `npm ci --engine-strict`, damit der Konflikt eine spätere Freigabe blockiert. Dieser Guard ist absichtlich kein Fix des Versionskonflikts.
- Gradle/SDK fehlen; Wrapper kann nicht mit der offiziellen Distribution erzeugt werden. Keine fingierte Wrapper-JAR. Vorhandener Generator und Android-QA ohne APK bleiben erhalten. JVM-Smoke des ausgelagerten Kotlin-Moduls ersetzt keine Android-Kompilierung.
- Die ursprünglichen drei HTTP-Browsertests bleiben durch Chromium `ERR_BLOCKED_BY_ADMINISTRATOR` blockiert. Ein alternativer rein lokaler Playwright-Route-Fixture-Versuch war ebenfalls blockiert; dessen Änderungen wurden verworfen. Offline-`set_content`-Smokes laufen weiterhin. Echte Hosting/CSP-Abnahme offen.
- Tiefergehende UI-Modularisierung und umfassende Android-/Backend-Regression sind weiterhin nicht abgenommen. Weitere UI-Extraktionen bewusst nur für das neue Datenschutzmodul, nicht für die alten grossen Screens ohne Android-Build.

## 2. Umgesetzter Umfang

| Funktion | Stand |
|---|---|
| Datenexport | Server: aktuelles Auth-Login (max. 10 Min.), UID ausschliesslich aus Auth, feste Scopes, fünf Dokumente pro Seite, kein fremder UID-Parameter. Web lädt JSON lokal herunter. 25-MiB-Clientgrenze und Abbruch statt falscher Vollständigkeitsmeldung. Keine konsistente transaktionsübergreifende Momentaufnahme. |
| Löschantrag | Web und Android: explizite Bestätigung, idempotenter Antrag, Status. Keine unmittelbare Löschung. |
| Datenschutzfreigabe | Erste und zweite unterschiedliche Datenschutzadmins, kein Selbstreview. Audit in Servertransaktion. |
| Löschkaskade | CLI `functions/ops/account-deletion.cjs`, Dry Run standardmässig, tatsächliche Ausführung ausschliesslich in `demo-*` und drei Loopback-Emulatoren mit `--execute-demo`. Kein produktiver Löschweg. Der echte Durchlauf konnte nicht getestet werden. |
| Rollen | Separate Custom Claims `limbaModerator` und `limbaPrivacyAdmin`, verifizierte E-Mail, aktuelle Anmeldung, Live-Auth-Abgleich. Vorhandenes `limbaAdmin` bleibt Händlerfreigabe, berechtigt nicht automatisch zu Datenschutz-/Moderationsfällen. |
| Administration | Web-Panel: paginierte Löschanträge, Inserat-/Chatmeldungen, Abweisen, Inserat pausieren und Hold setzen, unabhängige Hold-Freigabe, zwei unterschiedliche Moderatoren für Schreibsperre/Aufhebung. Kein universelles Admin-Dashboard, keine beliebige Nutzer-/Chat-Suche. |
| Audit | Serverseitige Ereignisse mit Akteur, Ziel, Aktion, Zeit, gegebenenfalls Begründung. Keine Client-Lese-/Schreibrechte. Grafische Audit-Auswertung noch offen. |
| Schreibsperre | Firestore-Direktwrites + Guards vor bestehenden Account-Mutating-Callables. Leserechte und eigener Datenschutzstatus bleiben bestehen. Keine generelle Auth-Sperre; vorhandene öffentliche Inserate müssen separat moderiert werden. Bereits laufende Callable-Transaktionen können vor einem Sperrwechsel autorisiert worden sein; strengere transaktionale Sperrfencing-Prüfung offen. |
| Betrugsschutz | Selbstmeldungen und Meldungen nicht aktiver Inserate abgelehnt, bestehende Raten-/Deduplizierungsregeln erhalten. Keine automatische Betrugserkennung und keine Zahlungs-/Identitätsprüfung. |
| Fotos | Storage-Regel kontrolliert SDK-Lesezugriff anhand Eigentümer bzw. aktivem Inserat mit übereinstimmendem Eigentümer. Ungeprüfte Cross-Service-Regel benötigt echte Emulator-/Staging-Abnahme und erforderliche IAM-Berechtigung. Alte Download-Token-URLs umgehen Rules; keine Token-Rotation oder Bildmigration durchgeführt. |
| App Check | Bestehende gestaffelte Aktivierung bleibt. Keine eigenmächtige Änderung produktiver Flags. |
| Sprachen | Neue Texte Deutsch/Englisch; andere 12 Sprachen verwenden vorläufig Englisch. Bestehende 14-Sprachen-Funktionen bleiben erhalten. |
| Android | Native Antrags-/Statusoberfläche. JSON-Export und Moderation über Web-Konto; kein nativer Export. Android-Build und Gerätetest fehlen. |

## 3. Export- und Löschumfang

Exportierte Kategorien: Auth-Basisdaten (keine Passwort-Hashes, Tokens oder Claims), eigener Händlerantrag ohne Reviewer-ID und Händlerprofil, eigener Löschstatus, Kontosperrstatus, `users/{uid}`-Unterbereiche `data`, `favorites`, `listingDrafts`, `searchAlerts`, `notifications`, eigene Inserate mit Bildreferenzen, deren Preisverlauf, eigene Meldungen ohne Moderator-ID, eigene Konversationstitel/Zeiten und ausschliesslich selbst verfasste Nachrichten. Kein direkter Export anderer Chatteilnehmer, Push-Tokens, interner Security-Logs, Audit-Einträge, Backup-Daten oder Fotodateien. Die Datei enthält persönliche Daten: nur lokal herunterladen, nicht automatisch teilen oder hochladen. Für umfangreichere/fehlende Daten oder Rechte Dritter muss ein betreuter Exportprozess ergänzt werden. Eine aktive Sitzung allein genügt nicht für Export und Löschantrag; ggf. abmelden und neu anmelden.

Demo-Löschkaskade: Zwei verschiedene berechtigte Datenschutzadmins müssen den Antrag freigeben. Der Worker setzt Schreibschutz, deaktiviert die Test-Auth-Identität, widerruft Refresh-Tokens, löscht eigene Inserate inkl. Unterkollektionen, dazu Suchjobs/Holds, eigene Uploadgrants/Meldungen, Nutzerunterkollektionen, Händler-/Push-/Quota-/Analytics-Roots, bekannte Rate-Limit-Dokumente und den Storage-Prefix `listings/{uid}/`. Andere Chatnachrichten bleiben erhalten; eigene Nachrichten und Teilnehmerreferenz werden entfernt, der Restthread gesperrt, bei Verkäuferlöschung Titel anonymisiert. Auth zuletzt; Zwischenstatus `processing` erlaubt Wiederholung in isolierter Testumgebung. Kein garantierter Race-Schutz bei parallelen Workern; nur einzeln ausführen. Der CLI-Worker ist aus Cloud-Functions-Deployments ausgeschlossen (`functions/ops`).

**Offene Löschabnahme:** echte Emulator-Fixtures mit parallelen/unterbrochenen Writes, verwaiste Preis-/Push-/Search-Trigger-Daten, externe Suchindex-Reconciliation, andere Nutzerbenachrichtigungen/Favoriten, Backups/Storage Soft Delete, lokale Geräte-Caches, auditierte Nachweisaufbewahrung, gehashte Analytics-/Push-Belege. Demo lässt einen geschützten Antrag/Abschlussbeleg und Sperr-Tombstone stehen; kein Nachweis einer vollständigen rechtskonformen Löschung. Produktive Ausführung bleibt blockiert, bis Lösch-/Aufbewahrungsregeln, Wiederherstellung, Rechtsgrundlagen und Ausnahmen geklärt sind.

## 4. Vorgeschlagenes Aufbewahrungs-/Betriebskonzept (nicht aktiviert)

Vor der öffentlichen Freigabe vom Betreiber und Datenschutzfachperson abnehmen lassen: Uploadgrants/Quoten wie bisher kurzlebig; Push-Registrierungen nach bestehender Lebensdauer 60 Tage; Push-Lieferbelege 2 Tage; Händler-Analysebelege nach bestehenden 2-/32-Tage-Fenstern. Vorschlag: Löschanträge mit überprüfbarer Statushistorie, definierte Frist für geschlossene Fälle, separate minimale und zugriffsbeschränkte Aufbewahrung von Betrugsnachweisen, kein unbegrenztes Audit, Backups gemäss dokumentiertem Altbetrieb (14 Tage Firestore, 7 Tage Storage Soft Delete) und tatsächliche Löschung nach Ablauf. Diese Zeiträume wurden nicht live verifiziert; neue TTL-Policies nicht automatisch eingerichtet. Für Wiederherstellung müssen gelöschte Konten erneut gesperrt/bereinigt werden, bevor eine Sicherung produktiv genutzt wird. Vor Freigabe Dateninventar, Rechtsgrundlagen, Betroffenenrechte, verantwortliche Stelle, Kontakt und rechtliche Texte für die tatsächlich bedienten Länder bestätigen. Keine Aussage zur Rechtskonformität.

## 5. Staging/Release-Abnahme

- Zuerst Node-Engine-Konflikt reproduzierbar auflösen, offizielle Lockdatei neu generieren, `npm ci --engine-strict` und reale Backendtests. Gradle 8.9, SDK 35 und Wrapper bereitstellen.
- `demo-limba`-Emulatoren verwenden; keine Produktionskonten. Für echtes Staging separates Firebase-Projekt, eigene öffentliche Clientkonfiguration, eigenen Bucket und separate Auth-Konten. Keine produktiven Service-Account-Schlüssel in der ZIP. Kein neuer Staging-Dienst provisioniert.
- Moderationsrollen ausschliesslich durch autorisierten Betreiber setzen, bestehende Custom Claims erhalten. Für den Demo-Worker zwei unabhängige Datenschutzadmins und normales Zielkonto im Auth-Emulator anlegen, Antrag über Callable und beide Reviews testen. CLI zuerst ohne `--execute-demo` ausführen. Alle drei Emulatorhostvariablen müssen `127.0.0.1:PORT` sein; `GCLOUD_PROJECT=demo-limba`. Kein Produktionstest.
- Storage: SDK-Lesezugriffe, fehlendes Inserat und falschen Eigentümer prüfen. Bearer-Token-Migration mit Rückwärtskompatibilität, Statuswechsel und Reaktivierung separat entwickeln. Bestehende Foto-URLs werden nicht blind invalidiert.
- App Check: Registrierung Web und Android, Testtoken-/Play-Integrity-Verfügbarkeit, gültige/ungültige Tokens in Staging prüfen; erst danach Dienst für Dienst erzwingen. `ENFORCE_MARKETPLACE_APP_CHECK` bleibt im Quellcode standardmässig false. Aktueller Produktionsstand und alte Registrierungslimit-Ausnahme nicht verifiziert.
- Vor produktiver Freigabe Audit- und Rechtsprüfung, echte Android-/Web-/Emulator-Gesamtabnahme, vollständige Lösch-/Export- und Wiederherstellungsprüfung. Bestehende IAM-CLI für Marktplatzmoderation bleibt Betreiber-Werkzeug und kann die App-Rollenprüfung umgehen; Zugriff streng begrenzen. Legacy-Holds ohne Akteur können nur vom Betreiber geprüft und freigegeben werden. Die manuelle Firebase-Deploy-Allowlist enthält die neuen Callables, jedoch wurde kein Workflow ausgelöst.

## 6. Prüfungen

- `node --test tests/phase2_privacy.test.cjs`: 7/7 erfolgreich. Firebase-Module und Transaktionen werden durch In-Memory-Doubles simuliert; Tests prüfen tatsächliche Handler, nicht Firebase Rules oder SDK. Abdeckung: Login-Frische, UID-Scope und Pagination, Nachrichtenisolation, Löschbestätigung und zwei Rollen, Hold/Freigabe, Vier-Augen-Schreibsperre, Demo-Umgebungs-/Freigabeschranken und Dry Run.
- `tests/web_privacy_smoke.py`: Desktop 1440×900 und Mobil 390×844 erfolgreich, tatsächlicher JSON-Download und Antragsoberfläche mit simulierten Callable-Antworten; keine JavaScript-Fehler. Keine Firebase-Anbindung oder CSP-Prüfung.
- Bestehende Offline-Prüfkette, Syntax, Katalog, Suchfilter, Kotlin-JVM, Preview, Swipe und Storage-Smoke erneut geprüft (siehe finale Prüfprotokollzeile unten).
- Reale HTTP-Regression, MVP-Lebenszyklus, CSP: BLOCKIERT, lokaler HTTP-Zugriff durch Chromium-Policy.
- `npm test --prefix functions`: 5 Testdateien konnten wegen fehlender Firebase-/Sharp-Abhängigkeiten nicht starten. Nicht als fachliche Regression oder Erfolg gewertet.
- `node tests/firebase_rules.test.mjs`: BLOCKIERT, `ERR_MODULE_NOT_FOUND`, fehlende `@firebase/rules-unit-testing`-Abhängigkeit. Neue Regeln/Emulatorfälle unbestätigt.
- Android-Gesamtbuild, Lint, Gerätetests und echte Demo-Löschkaskade: nicht ausgeführt, SDK/Gradle bzw. Firebase-Emulatoren fehlen.

## 7. Lokal ausführen

```bash
bash scripts/test_phase1.sh
node --test tests/phase2_privacy.test.cjs
python3 build_preview.py
python3 tests/web_privacy_smoke.py
# Mit echter QA-Umgebung: LIMBA_RUN_BROWSER_QA=1 bash scripts/test_phase1.sh
```

Kein automatischer produktiver Deploy, keine APK. Nächster Arbeitsblock: echte Phase-1-/Phase-2-Abnahme und Fertigstellung der produktionsreifen Lösch-/Export-/Foto- und Retention-Funktionen, bevor Phase 3 freigegeben wird.

**Finale Offline-QA:** `scripts/test_phase1.sh` Exit 0; Katalog-/Filter-/Client-/Kotlin-Tests bestanden; Swipe und beschädigter Speicher je 2 Viewports bestanden; Datenschutz-Browser-Smoke je 2 Viewports bestanden; Workflow-YAML parsebar.

**Archivabgleich:** 182 ursprüngliche Dateien, 19 geändert, 6 ergänzt, 0 entfernt. 50 visuelle Original-Assets byte-identisch. Keine APK, keine Build-/npm-Caches.
