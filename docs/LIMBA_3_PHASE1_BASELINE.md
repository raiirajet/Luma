# Limba 3.0 – Phase 1: Experience – Arbeitsblock 1.1
Stand: 2026-12-15. Bestandsaufnahme und Strukturentwurf, keine Implementierungs- oder Release-Abnahme.

## Verifizierte Ausgangsbasis
- main: 03f1ec8705869bbfa6f5667d7e933f8db81c5f16; Entwicklungsbranch: feature/limba-3-experience.
- Android: Kotlin, ch.luma.auto, versionName 2.0.3, versionCode 28, SDK 35, Java 17, Gradle 8.9 mit festgelegter Distributionsprüfsumme.
- Firebase: .firebaserc limba-auto; firebase.json Node.js 22, Firestore/Storage-Regeln und Hosting dist/web; Functions package.json Node 22 und database-compat Override 2.1.7.
- README dokumentiert 14 Sprachen, bestehendes Limba Air, Dark-/System-Modus, Original-Logo und 3D-Assets. Keine Live-Konfiguration oder Produktivdaten geprüft.
- Tatsächlich eingesehene Dateien: README.md, CHANGELOG.md, android/README.md, docs/RELEASE_CHECKLIST.md, .firebaserc, firebase.json, functions/package.json, android/app/build.gradle.kts, android/gradle/wrapper/gradle-wrapper.properties, index.html (Ausschnitt), styles.css (Ausschnitt), app.js (Imports und Konstanten), android/app/src/main/java/ch/luma/auto/LimbaDesign.kt, .github/workflows/web-qa.yml und firebase-production.yml (Ausschnitte).

## CI-Nachweise
- Android QA, aktueller Commit: https://github.com/raiirajet/Luma/actions/runs/49501026536 – validate erfolgreich; Wrapper, compile/unit/lint ohne Packaging und Release-Guards erfolgreich.
- Web QA, aktueller Commit: https://github.com/raiirajet/Luma/actions/runs/49501027019 – web erfolgreich; Syntax, Katalog/Suche, Playwright Chromium und Desktop-/Mobile-Regression.
- Firebase QA, früherer Code-Commit 327b5be: https://github.com/raiirajet/Luma/actions/runs/49370209044 – Emulatorprüfung erfolgreich. Kein neuer Push-Emulatorlauf für den aktuellen Commit in der abgerufenen Liste. Nicht als erneute Abnahme werten.
- Keine neuen Tests ausgelöst. Keine APK, kein Deploy, kein Merge.

## Vorläufige Inventur und Arbeitsplan
| Masterprompt | Ausgangsbefund | Nächster Prüf-/Entwicklungsschritt |
|---|---|---|
| 1.1 Designsystem | LimbaDesign.kt enthält bereits Limba-Air-Text-, Flächen- und Pastellfarben, Radius 24, Touch 48; styles.css enthält ältere Basisregeln und weitere Ebenen | Vollständige CSS-Kaskade, Themes, Kontrast, Tokens und Komponenten abgleichen; vorhandene Logik erhalten |
| 1.2 Icons | Original-Wordmark/App-Icon im HTML; SVG-Sprite und bestehendes Icon-Modul; Original-3D-Assets laut README | Assetinventar und Rollen der Icons prüfen, fehlende Icons ergänzen, keine Ersetzung ohne Freigabe |
| 1.3 Navigation | Floating-Navigation laut README | Alle Routen, Backstack, Filter-/Scrollzustand, Badges und Safe Areas testen; Home/Suche/Inserieren/Chats/Profil |
| 1.4 Home | Such-/Kategoriestruktur und vorhandene Experience-Module | Neutraler Gastzustand; bestehende Module verwenden, personalisierte Module nur bei Daten und Zustimmung; zukünftige Features nicht vortäuschen |
| 1.5–1.6 Karten/Details | CSS-Karten und Detailstrukturen, Marketplace-Modul, Foto-Helper | Galerie, Preis, Vergleich, Datenfelder und Zugänglichkeit auf beiden Clients abgleichen |
| 1.7 Dashboard | Dealer-/Privacy-UI-Module und dokumentierte Admin-Konsole | Bestehende Bereiche als einklappbare Kategorien; Rollen und Zugriff bewahren |
| 1.8 Assistent | mountListingWizard importiert | Vorhandene Entwurfs-/Wizard-Implementierung prüfen, zehn Schritte und Wiederaufnahme ergänzen, keine neue parallele Datenstruktur |
| 1.9 Fotos | Rule-Photo-Reader und Marketplace-Helper; bestehender sicherer Upload laut Dokumentation | Reorder, Titelbild, Bearbeiten, Fortschritt, Metadaten und serverseitige Validierung prüfen; kein Produktionswechsel |
| 1.10–1.11 QA | Bestehende Browser-/Android-QA erfolgreich | 14 Sprachen, Theme, Touch, Tastatur, reduzierte Bewegung, Screenshots, Regression und Geräteprüfung |

## Strukturvorschau (Konzept, kein Screenshot)
- Home: Original-Logo und Konto/Benachrichtigungen; zentrale Suche; gespeicherte Suchen/zuletzt gesehen falls verfügbar; kompakte Kacheln Showroom, Drive, Garage, Performance, Borderless; echte Fahrzeugkarten; Floating-Navigation.
- Suche: Suchleiste, Filter, aktive Filterchips, Ergebnisliste; Rückkehr mit erhaltenem Filter-/Scrollzustand.
- Detail: Galerie, Preis und Titel, technische Daten, Zustand/Historie, Verkäufer; erreichbare Aktionsleiste für bereits implementierte Aktionen.
- Profil: Konto, Inserate, Favoriten, Suchen, Nachrichten und berechtigte Händler-/Admin-Funktionen; gruppierte Einstellungen.
- Inserieren: bestehender Wizard, sichtbarer Fortschritt, sichere Entwürfe und Vorschau vor Veröffentlichung.
- Dark Mode erhalten; keine erfundenen Trust-/Value-/Radar-Daten. Original-Logo unverändert.
- Farbpaarprüfung nach relativer sRGB-Luminanz: Text #17263E, sekundär #52617A, Akzent #B74410 gegen Weiss, Hintergrund #F5F6FB, Peach, Ice Blue, Mint, Lavendel: 18/18 >=4.5:1, Minimum 4.53:1 (Akzent/Peach). Reale Komponenten, Fokus, Transparenzen und Dark Mode separat testen.

## Offene Punkte
Vollständige Quellcode-/Assetinventur, aktuelle Firebase-Abnahme, Geräte-/FCM-/Staging-Abnahme und tatsächliche Screenshots stehen aus. Ältere Dokumentationsabschnitte zur Buildkette widersprechen der neueren dokumentierten CI-Stabilisierung; bei Änderungen gezielt bereinigen. Dokumentiertes Musterfahrzeug muss klar als Beispiel getrennt bleiben; tatsächliche Sichtbarkeit im Produktionsmodus prüfen. Keine Versionserhöhung, keine Änderungen an App-Quellcode, Firebase oder Produktionsdaten. Weitere Kosten: keine Dienste aktiviert. Die Branchwahl und Gliederung in Arbeitsblöcke wurden als vorsichtige Umsetzung des Masterprompts festgelegt.
