### 17.12.2026 – Icon-QA: native Lambda-Rücksprunglabels

- Android-QA 50147144040 auf 35b6753 scheiterte an vier impliziten return@btn-Labels nach Umstellung auf actionButton. Labels korrigiert, Schutzbedingungen unverändert; Firebase 50147143972 erfolgreich. Neue Android- und Web-QA erforderlich. Keine APK, Deploy oder Versionserhöhung.

### 17.12.2026 – Icon-QA: Korrektur der Web-Dialogvorlagen

- Web-QA 50147143971 auf 35b6753 meldete einen Syntaxfehler: Template-Interpolation in alten verketteten HTML-Strings. Korrektur mit expliziter Verkettung und ohne doppelte Dashboard-Icons; Meine Inserate im Web-Dashboard auf MyCar vereinheitlicht. Neue QA erforderlich, keine APK/Veröffentlichung/Versionserhöhung. Die erste Icon-Korrektur bb94c86 bleibt nachweislich grün.

### 17.12.2026 – Erweiterte 3D-Icon-Bibliothek und Aktionsabdeckung

- 14 zusätzliche deterministisch erzeugte, transparent gerenderte 192×192 PNGs (Händler, Admin, Vehicle Pass, Vergleich, Connect, MyCar, AI, Sprache, Export, Löschen, Bearbeiten, Teilen, Bestätigen, Rückgängig); bytegleich Android/Web/PWA. Blau-schwarze Tiefenplatte und beleuchtete Glyphen; keine Änderung an Original-Logo oder bisherigen 27 Rastergrafiken. Generator scripts/generate-extra-icons.mjs. Unkomprimierte PNGs je ca. 148 kB, zusätzliche ca. 2.1 MB je Plattform; spätere Optimierung möglich. Keine Geräte-Sichtabnahme. Vorhandene Vektoren als Fallback erhalten. 51 weitere native Aktionsaufrufe und 52 Web-Aktionen in Dashboard, Inserat, Händler, Datenschutz und Chat ergänzt; keine Änderung an Rollen, Flags, Daten, Firebase oder 14 Sprachen. Neue PNG-Inventar-/PWA-Decodierungs-/APK-Ressourcenprüfungen; neue QA offen. Vorheriger Icon-Korrekturcommit bb94c86: Android 50145681388, Web 50145681384 und Firebase 50145681537 erfolgreich. Keine APK, Deploy, Versionserhöhung, Phase 4. Nicht jede untergeordnete Schaltfläche oder Systemdialog wurde visuell geprüft.

### 17.12.2026 – Icon-Abdeckung Konto und Einstellungen (Android/Web/PWA)

- Sichtbare Lücken im Konto-Dashboard und in Einstellungsrubriken geschlossen: vorhandene ungetönte Original-3D- und Premium-PNGs über stabile Aktionsschlüssel bzw. direktes HTML zugeordnet; dynamischer Kontobutton aktualisiert nur sein Textlabel. Native semantisch passende Aktionen auch ausserhalb des Dashboards ergänzt. Keine neuen Rastergrafiken; vorhandene Originalgrafiken, alle 14 Sprachen, Rollen, Daten und Feature-Flags unverändert. Vektor-Katalog für AI im Web erhalten. Statische Zuordnungsregression ergänzt; neue QA und vollständige Geräte-/Unterseiten-Sichtprüfung offen. Basis ef3172a: Android 50139444158, Web 50139443897, Firebase 50139443879 erfolgreich. Keine APK, kein Deploy, keine Versionserhöhung, keine Phase 4.

# Limba 3.0 – Experience – Arbeitsblock 1.3: Icon-System und Navigation

### 17.12.2026 – Branded Icons: Marktplatz, statische PWA und APK-Paketprüfung (3.8)

- Nutzer meldete alte Icons in installierter APK/PWA. Nachweisbare Lücke: renderHome verwendete noch alte PNGs für Drive/Garage/Performance; Web-Header und Profil teilweise ebenfalls. Native Marktplatz-Schnellzugriffe und Showroom-Header auf freigegebene 3D-Grafiken umgestellt, Bildtönung für alle neun Ressourcen ausgeschlossen, Profilaktionen angepasst. Web/PWA: fünf Dashboard-Icons direkt im HTML statt erst per JS, Marktplatz-Header, Desktop-/Mobile-Header, Profil-/Kontomenü und Radar/Scan/Trust-Einstiege ergänzt. Original-Logo, allgemeine Navigation, Assets, Sprachen und Sicherheits-/Feature-Flags unverändert.
- Staged PWA-Test lädt/dekodiert neun PNGs und prüft sichtbares Dashboard und Marktplatz; native Quellcode-Regression ergänzt. Manueller APK-Workflow prüft Ressourcen im gepackten APK mit aapt2, legt source-commit.txt dem Download bei. Keine Versionserhöhung (2.0.3/28), kein produktiver Deploy, keine Phase 4. APK muss neu gebaut werden; PWA benötigt separate Hosting-Veröffentlichung.
- Basis eb6feec: Android-QA 50004220153, Web-QA 50004220221, Firebase-QA 50004220078 erfolgreich; Codespaces 50004219697 zuletzt in Create Template. Neue CI und echte Geräteprüfung offen; installierten APK-Commit nicht nachweisbar.


### 17.12.2026 – Limba Logo-inspirierte Premium-Startseitenicons (3.8)

- Neun ausdrücklich freigegebene 3D-Grafiken (Showroom, Drive, Garage, Performance, Borderless, Radar, Value, Scan, Trust), optimiert als transparente 192x192-PNGs; identische Bytes in Web/PWA und Android drawable-nodpi, keine Tönung. Original-Logo und 18 Bestands-PNGs unverändert, sieben weitere Vektorglyphen unverändert; bestehende Sichtbarkeit, Aktionen, Übersetzungen und Feature-Flags bleiben erhalten. 64px/dp Dashboard-Symbole; Radar/Value/Scan auch an vorhandenen nativen Aktionsbuttons. Trust-Bild im nativen Katalog verfügbar, keine neue Startseitenfunktion freigeschaltet.
- Prüftest für PNG-Signatur, Dimensionen, bytegleiche Plattform-Assets und Ressourcenabbildung; lokale Git-Blob-SHAs stimmen mit hochgeladenen Bild-Bytes überein. Basis 90224b8 Android-QA 49996393265, Firebase-QA 49996393111 und Codespaces 49996394132 erfolgreich; Web-QA 49996393167 weiterhin instabil nach Fotoausschnitt. Hover-Translation der Primärbuttons entfernt, zusätzlicher Hover-Test; Bestätigung der Korrektur durch neue CI offen.
- Version 2.0.3/28 unverändert. Keine produktive Veröffentlichung oder Phase 4; APK ausdrücklich angefragt, noch nicht erstellt. Neue QA und Geräte-Sichtprüfung offen.


### 17.12.2026 – Limba Premium-Icon-Politur (Phase 3.8, Designkorrektur)

- 16 vorhandene skalierbare Experience-Icons erhalten eine gemeinsame neutral-perlweisse/silberne Tiefenplatte, dezente Kante, navyfarbene 1.8er-Strichstärke und plattformgleiche Vektorgeometrie. 11 Symbolgeometrien überarbeitet, insbesondere Admin (Schloss) vs. Trust (Haken), Radar, Vergleich und Fahrzeugpass. SVG-Verlaufs-IDs pro Instanz; Android Canvas mit LinearGradient. Keine neuen Routen, Statusaussagen oder Funktionen. Die 18 Original-PNGs, Logo, Navigation, 14 Sprachen, Version 2.0.3/Build 28 und Firebase bleiben unverändert. Keine APK, kein Deploy, keine Phase 4.
- Geometrieparität und Wertebereich vor Commit statisch geprüft; Web-Regression für Verlaufs-ID-Eindeutigkeit, Farbparität und Admin/Trust-Unterscheidung ergänzt. Basis 77c68ee: Web-QA 49993814413, Android-QA 49993814518 und Firebase-QA 49993814425 erfolgreich; Codespaces-Prebuild 49993814331 zuletzt laufend. Neue CI und echte Light-/Dark-/Geräte-Sichtabnahme ausstehend. Keine vollständige Phasenabnahme.

Stand 2026-12-15. Implementierungsstand 2fa98bfd950f17937a155c833a4e6338645b78a4; Basis d99fa9038680da59522aee48d3a6292545774f97. Version 2.0.3 / Build 28 unverändert, bis Phase 1 abgenommen ist.

## Umsetzung
- Mobile Web/PWA: fünf Tabs Home, Suche, Inserieren, Nachrichten und Konto; mittlere orange Hauptaktion, ausgewählter Tab mit Indikator und dezenter Icon-Bewegung, reduzierte Bewegung durch bestehende CSS-Regel. Home und Suche teilen weiterhin die vorhandene Marktplatzansicht; Suche fokussiert das Suchfeld und der Tabzustand wird in der Browser-History mitgeführt. Bestehende Suchfilter und Ergebnis-Anker bleiben erhalten. Drive und Performance bleiben im Header und Konto erreichbar.
- Desktop: bisherige Navigation, bestehende Kontomenüs und Inserataktion erhalten, direkte Chat- und Benachrichtigungsbuttons ab 1100px; schmalere Desktop-Ansichten verwenden weiterhin das bestehende Kontomenü. Keine neue separate Desktop-Routing-Architektur.
- Android: fünf Tabs Home (vorhandene Discover-Ansicht um Suche/Garage ergänzt), Suche (bisherige Marktansicht), Inserieren, Nachrichten und Konto. Zentraler Inserieren-Button, Auswahlindikator und separater Benachrichtigungsbutton. Bestehende Startansicht bleibt Markt/Suche, bis die personalisierte Startseite in Block 1.4 entwickelt wird. NavigationHistory auf 50 Einträge begrenzt, Scrollposition vor Routenwechsel gesichert. IME-/Systemleisten-Insetbehandlung ab API 30; ältere Geräte behalten bestehendes Resize-Verhalten. Web-Floating-Navigation bei erkennbarer Bildschirmtastatur ausgeblendet. Native Auswahlanimation noch nicht ergänzt (statische Indikatoren).
- Nachrichten: separate Echtzeit-Zähler für ungelesene Threads und Benachrichtigungen auf Basis der bestehenden Firebase-Abfragen. Web/Android je maximal 50 aktuelle Threads; Benachrichtigungen Web 50, Android 100 (bestehende Query-Limits). Kein globaler exakter Gesamtzähler, kein erfundener Wert. Generation-/UID-Schutz, Abmelden entfernt Listener und setzt Werte zurück; native Activity entfernt Listener bei onDestroy. Zusätzliche lesende Chat-/Benachrichtigungsabfragen können Firestore-Reads erhöhen, abhängig von Nutzung und Updates; kein neuer Dienst, keine zusätzliche Schreiboperation, keine produktiven Tests.
- Originale 18 Web-PNG-Icons einzeln per GitHub nachgewiesen; native Home-PNG hat identische Blob-SHA. Keine Originalgrafiken oder Logo-Dateien geändert. Neue Vektor-Kataloge in icons.js und LimbaExperienceIcons.kt: 16 Konzepte (Showroom, Drive, Performance, Garage, Borderless, Händler, Admin, Vehicle Pass, Vergleich, Radar, Value, Scan, Trust, Connect, MyCar, AI Assistant), gleiche Liniengeometrie, Tiefenplatte und heller Tile-Stil. Neue Vektoren sind skalierbare 3D-inspirierte Entwürfe, keine fotorealistischen 3D-Rastergrafiken. Erste neue Schnellzugriffe verwenden sie; vorhandene Hauptnavigation benutzt weiter originale PNGs. Zukünftige Funktionen nicht freigeschaltet. Designfreigabe/Screenshots noch erforderlich.
- homeNav in allen 14 Sprachen Web/Android ergänzt. Keine weiteren Texte oder bestehenden Übersetzungen entfernt.

## QA
- Vorheriger Block 1.2: Android-Dokumentationscommit 2349c6e, QA 49517279132 erfolgreich.
- Web-QA 49517903636 (Commit 3a998be): fehlgeschlagen, neuer Chat-Listener benötigte where() im vorhandenen Firebase-Testdouble. Testdouble um Query- und Badge-/Logout-/stale Callback-Prüfungen erweitert; keine Tests deaktiviert.
- Web-QA 49518122948 (Commit b8b5f58): erfolgreich nach Korrektur, inklusive bestehender Browser- und PWA-Regressionen.
- Android-QA 49517840707 (Commit 1f4069d): erfolgreich für erste native Navigation und Badges.
- Neu: Vektorgeometrie-/PNG-Inventar-/Sprachparität in lux_experiences.test.mjs, bestehende Drive/Performance-Browserregressionen auf tatsächliche neue Schnellzugriffe umgestellt, Navigation/Tabstatus/Gast-Badges in web_design_smoke.py erweitert.
- Web-QA 49518638062 (Commit 0c45081) erfolgreich inklusive Original-PNG-Inventar, 16 Vektor-Geometrien, Sprachparität und Browser-/PWA-Regressionen. Android-QA 49518586150 (Commit 3d3b054) erfolgreich inklusive Vektor-Renderer und native Integration.
- Aktuellste Android-QA 49518822009 (Commit 2fa98bf) erfolgreich: Kotlin, Unit-Tests, Lint, Release-Guards ohne APK. Web-QA 49518808930 (Commit 2c8518a): Syntax, Release-Guards, Node-/Katalogtests und Preview erfolgreich, Browserregression ebenfalls erfolgreich. Gesamter Web-QA-Lauf abgeschlossen (success).
- Firebase-Regeln, Indizes und Cloud Functions nicht geändert. Neue Zähler verwenden bestehende lesende Queries; Live-Konto-/Gerätetests und erneute Firebase-Abnahme offen.

## Offene Punkte und Freigabe
Personalisierte Home-Ansicht Block 1.4, vollständige native Geräteprüfung (IME, Android-Versionen, Navigation und TalkBack), tatsächliche Screenshots, vollständige visuelle Icon-/Animationsabnahme und Last-/Kostenprüfung der Badge-Listener. Version/Build unverändert; keine APK, kein Merge, kein Deploy, keine Produktionsdatenänderung. Entscheidungen: Home und Suche im Web nutzen denselben bestehenden View, Android Home nutzt Discover-Hub, Desktop behält seine vorhandenen Routen; 16 neue Vektorentwürfe statt Austausch originaler Raster-Assets.
