# Limba 3.0 – Experience – Arbeitsblock 1.2

### 17.12.2026 – Limba Premium: plattformübergreifende Designpolitur (3.8)

- Web/PWA: neutrale Premium-Oberflächen statt bunter Schnellzugriffskacheln, abgestufte Schatten, 28px Fahrzeug-/Hauptkarten, verfeinerte Typografie, profil- und dashboardübergreifende Gradientflächen, Formular-/Detail-/Filter-/Dialograhmen, Primärbuttons und bestehende Floating-Navigation mit 16px Blur (solider Fallback), reduzierte Bewegung und Forced-Colors-Fallback. Native Android: passende Gradient-Endpunkte, gemeinsame Button-Ripples, Toolbar, Floating-Navigation, Fahrzeugkarten, Suchformular, Dashboard, Profil und Detailabschnitte; keine native Echtzeit-Unschärfe, stattdessen solide verlaufende Fläche. 16 Premium-Vektor-Icons aus vorherigem Commit und Original-PNGs unverändert. Keine Änderung an Routen, Datenzugriff, Firebase, Sprachdateien, Version 2.0.3/Build 28 oder Offline-Cache-Strategie.
- Basis 0835677: Android-QA 49994740072, Web-QA 49994740032, Firebase-QA 49994740087 erfolgreich. Prebuilds 49994739394 und 49993814331 zuletzt laufend. Kontraste der neuen Farb-Endpunkte vor Commit rechnerisch geprüft; Browser- und JUnit-Regressionen ergänzt. Neue CI, visuelle Vollabnahme aller Unterseiten und reale Android-Geräteprüfung offen. Keine APK, kein Deploy, kein neuer Branch, Phase 4 nicht begonnen. Phase 3.8 nicht abgenommen.

Stand 2026-12-15. Quellcode-Implementierung; vollständige Abnahme ausstehend.

## Änderungen
Basis Arbeitsblock 1.1: da29e3798ec5d420d6aefcbd7febae2ce951c09d; Implementierungsstand c9e09ff4812424f18b48b0ffd0a1ecf1635fcbec. Version 2.0.3 / Build 28 bleibt bis zur Phasenabnahme unverändert.
- Web: vorhandene Limba-Air-Palette für System-Light auch auf Hero, Performance, Footer, Schnellkacheln und Promo anwenden; Dark-Selection, Eingabeflächen, Fokus und Fehlermeldungen harmonisiert. Gemeinsame 16px Kontrollradien, 24px Kartenradius, 48px Mindesthöhe ausgewählter zentraler Controls und 16px Kartenpadding. Floating-Navigation mit optionalem Blur und solidem Fallback; bestehende Routen und Original-3D-Icons erhalten.
- Theme-Bootstrap: gespeicherte Light/Dark/System-Auswahl vor der Darstellung beachten; ungültige/fehlende Einstellung führt zu Light; Browser-Chrome früh setzen.
- PWA: Manifest-Startfarben und generische Offline-Seite anpassen. Offline-Fallback verwendet Betriebssystemmodus, liest keine Kontodaten oder gespeicherten Einstellungen. Cache-Version erhöht, weiterhin ausschliesslich offline.html und offline.css im Cache; keine Änderung an Netzwerkstrategie oder privaten Daten.
- Android: zentrale Radien, Textgrössen, Touchgrössen, Eingaberahmen und Eingabeflächen. Gemeinsame Buttons, Icons, Spinner und Felder anpassen, Fokusrahmen und labelFor-Verknüpfung für editField ergänzen. System-Modus nur bei entsprechender Auswahl, unbekannte Einstellung Light. Bestehende Navigation, Rastergrafiken und Backendpfade unverändert.
- Keine Änderungen an Firebase, Sicherheitsregeln, Produktionsdaten, Übersetzungen, App-ID, Signatur, Original-Assets oder Logo-Dateien. Keine neuen Dienste/Kosten. Keine APK, kein Deploy, kein Merge.

## Prüfung
- Lokal Node 22.16.0: node --test tests/limba_air_theme.test.cjs — 4/4 bestanden. Dateien limba-theme.js, manifest.webmanifest und Testdatei per git hash-object gegen die GitHub-Blob-SHAs verifiziert (d8ceb6d, f555d38, 8081501).
- Lokal Kotlin/JVM 1.9.0: LimbaDesign.kt (Git-Blob eb1dc10) separat kompiliert; unabhängiger Prüfcode für Text-/Hintergrundkontraste in beiden Modi, Button-/Kontrollrahmenkontrast, Touch- und Radiuswerte erfolgreich. Kein vollständiger Android-Build und kein JUnit-Gesamtlauf lokal.
- Automatisierte JUnit-Tests LimbaAirTokensTest und erweiterte Playwright-Prüfungen in web_design_smoke.py für System-/Light-/Dark-Parität, Touchflächen und bestehende 14-Sprachen-Layouts eingecheckt.
- Web-QA für Web-Test-Commit: https://github.com/raiirajet/Luma/actions/runs/49516828827. Android-QA für Android-Test-Commit: https://github.com/raiirajet/Luma/actions/runs/49516836919. Beide Läufe abgeschlossen, Ergebnis success. Web: Syntax, Katalog-/Such-/Erlebnis-Tests, Preview, Playwright Chromium und Desktop-/Mobile-Regression erfolgreich. Android: Wrapper, Kotlin-Kompilierung, Unit-Tests, Lint ohne Packaging, Release-Guards erfolgreich. Dokumentations-only QA nachfolgender Commits ist separat zu betrachten.
- Vollständiger lokaler Checkout durch fehlenden Netzwerkzugriff blockiert. Keine tatsächlichen Screenshots oder Gerätetests in diesem Block; bestehende CI wird nicht umgangen.

## Offene Abnahme
Noch nicht alle Legacy-Stile und Komponenten inventarisiert. Neue 3D-Icon-Bibliothek, komplette Hauptnavigation, sämtliche Ansichten, Dialog-/Erfolgsmeldungsvarianten, vollständige WCAG-/Geräteprüfung und reale Screenshots bleiben weitere Arbeitsblöcke. CSS-Kontrasttests der Token sind keine vollständige visuelle Abnahme. Keine neuen Funktionen oder simulierten Daten eingeführt. Die Wahl eines dezenten Web-Blur mit solidem Fallback, die generische Offline-Systemdarstellung und die Beibehaltung der Versionsnummer sind technische Entscheidungen dieses Arbeitsblocks.
