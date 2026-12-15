# Firebase-Rollout für Limba Auto 2.0.2

## Produktionszustand und Staging

Der vorgesehene Quellstand für die bestehende Webgestaltung ist `2321fc8f57f5f8fd42d79f3ad5e97fa2a7030e48`. GitHub-`main` enthält 2.0.3 mit Limba Air. Der Backend-Code, seine Regeln und Indexdefinitionen sind in beiden Ständen identisch. Der gehostete Offline-Kanal `limba-202-staging` gehört zu 2.0.2 und verwendet lokale Beispieldaten. Er dient der Web-Sichtung. Die End-to-End-Abnahme mit Apps, Auth und Functions benötigt getrennte Staging-Daten und eigene Dienstkonfigurationen.

Bei der Produktionsinventur waren 21 der 44 vorgesehenen Basis-Functions aktiv. Die aktiven Firestore- und Storage-Regeln weichen vom Quellstand ab. Das Produktionsprojekt läuft im Pipeline-Pilot mit `pipelineEnabled=true` und `requirePipeline=false`. `marketplaceRelease/v1_9` war nicht vorhanden. Die Abrechnungs- und Löschschutz-Einstellungen werden für diese Veröffentlichung nicht geändert.

Am 15. Dezember 2026 wurden die drei zusätzlich benötigten zusammengesetzten Firestore-Indizes für `listings` additiv angelegt. Sie verwenden `status ASC`, `category ASC` und jeweils `createdAt DESC`, `price ASC` oder `price DESC`. Der Firestore-Suchschalter darf erst nach ready-Indizes und Staging-Abnahme gesetzt werden.

## Geschützter GitHub-Rollout

1. Die GitHub-Umgebung `firebase-production` mit einer Freigabeperson und einer Deployment-Regel für `main` einrichten. Die Repository-Integration erhält beim Einrichten der Umgebung und beim Lesen der GitHub-Variablen HTTP 403. Die Einrichtung erfordert Repo-Adminzugriff ausserhalb dieser Integration.
2. Die OIDC-Variablen in dieser Umgebung setzen. `LIMBA_GCP_WORKLOAD_IDENTITY_PROVIDER` verwendet `projects/190623494655/locations/global/workloadIdentityPools/limba-github/providers/github`. `LIMBA_GCP_DEPLOY_SERVICE_ACCOUNT` verwendet `limba-github-deploy@limba-auto.iam.gserviceaccount.com`. Der Provider ist auf Repository-ID `1461110920`, Owner-ID `250725630`, `refs/heads/main`, die geschützte Umgebung und den konkreten Produktionsworkflow beschränkt. Die Google-Seite ist eingerichtet. Die Identität kann über OIDC ein kurzlebiges Token beziehen und Sicherheitsregeln lesen. Die Einrichtung verwendet keine Service-Account-Schlüssel.
3. Zuerst `compare-rules` für den lesenden Abgleich starten. Danach die minimal erforderlichen Deploy-Rechte für Functions, Firestore-Regeln, Indizes, Hosting und konkret benutzte Functions-Laufzeitidentitäten vergeben. Den Basis-Backend-Rollout über `deploy-backend` ausführen, nachdem Rollback-Stände und die Staging-Abnahme dokumentiert sind.
4. Für `deploy-web` die Auswahl `2.0.2` verwenden. Web-QA und der Deploy-Job checken denselben unveränderlichen Commit aus. `main` ist eine separate Auswahl für die aktuell ausgeführte `main`-Revision und schliesst gegebenenfalls das Limba-Air-Design ein.
5. `lock-storage` bleibt eine eigene Operation nach Client-Rollout und erforderlichem Pipeline-Modus. Die anschliessende Altdateibereinigung benötigt eine gesonderte Freigabe und einen nachgewiesenen Wiederherstellungsweg. Der Storage-Deploy aktiviert die Bereinigung nicht automatisch.
