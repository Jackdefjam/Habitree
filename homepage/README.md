# Startseite fürs NAS (Homepage)

Eine fertige [Homepage](https://gethomepage.dev)-Startseite für dein Ugreen-NAS: deine Apps mit Live-Zahlen, ein grüner Punkt für jeden laufenden Container, NAS-Auslastung, Suche und Lesezeichen. Optisch passt sie zum Papier-Look von Habitree.

![Startseite](../docs/homepage.jpg)

**Was drauf ist**

- **Habitree** – Bäume, längste Serie, wie viele Bäume Pflege brauchen, Erfolge. Diskret: Die Namen deiner Gewohnheiten tauchen nirgends auf.
- **discbox** – Alben, Titel, Alben mit Cover und wann zuletzt gescannt wurde.
- **UGOS Pro** und **Jellyfin** mit Erreichbarkeitspunkt.
- Kopfzeile mit CPU, Arbeitsspeicher und Speicherplatz des NAS, Datum und Suche.
- Lesezeichen für deine Projekte, Schule und Hilfe – zum Anpassen gedacht.
- **Schnellstart:** Einfach auf der Seite lostippen – Homepage sucht in Apps und Lesezeichen.

## Einrichten auf dem Ugreen-NAS (UGOS Pro)

1. **Dateien hochladen.** In UGOS die App **Dateien** öffnen, im Ordner `docker` einen Ordner `homepage` anlegen und den Ordner **`config`** aus diesem Paket hineinladen. Einfacher geht's mit der ZIP-Datei: hochladen, Rechtsklick → Entpacken. Danach liegt alles unter `docker/homepage/config/`.
2. **Projekt anlegen.** **Docker → Projekt → Erstellen**, Name `homepage`, Speicherort `docker/homepage`. Den Inhalt von [`docker-compose.yml`](docker-compose.yml) einfügen.
3. **IP eintragen.** In der Compose-Konfiguration `192.168.1.10` an den **zwei markierten Stellen** durch die IP deines NAS ersetzen. Die IP ist dieselbe, mit der du UGOS aufrufst (zum Beispiel `http://192.168.178.40:9999` → `192.168.178.40`).
4. **Bereitstellen** und im Browser öffnen: **`http://<NAS-IP>:6600`**. Am besten gleich als Startseite im Browser eintragen.

Habitree und discbox müssen dafür nichts ändern – die Startseite holt sich die Zahlen über die bekannten Ports 6620 und 6619.

### Wenn Habitree oder discbox ein Passwort haben

- **Habitree mit `APP_PASSWORD`:** In Habitrees Compose zusätzlich `WIDGET_KEY` setzen (ein beliebiges langes Wort) und denselben Wert hier bei `HOMEPAGE_VAR_HABITREE_KEY` eintragen.
- **discbox mit `DISCBOX_PASSWORD`:** Das Passwort bei `HOMEPAGE_VAR_DISCBOX_PASSWORD` eintragen und in `config/services.yaml` bei discbox die Rauten vor `username` und `password` entfernen.

## Anpassen

Alle Einstellungen liegen als Textdateien in `docker/homepage/config/`. Zum Bearbeiten herunterladen, im Editor ändern, wieder hochladen.

| Datei | Was drin steht |
|---|---|
| `services.yaml` | Deine Apps mit Symbol, Link und Widget. Unten stehen **fertige Vorlagen** für ntfy, Immich, Paperless-ngx, Home Assistant, Audiobookshelf, Navidrome, AdGuard Home und Uptime Kuma. |
| `bookmarks.yaml` | Die Lesezeichen. |
| `widgets.yaml` | Die Kopfzeile. Auch ein Wetter-Widget steckt hier – Ort eintragen, Rauten entfernen. |
| `settings.yaml` | Titel, Farben, Spalten pro Gruppe. |
| `custom.css` | Der Papier-Look. Leere Datei = normales Homepage-Design. |

**Neue App hinzufügen:** Vorlage aus `services.yaml` unter „Meine Apps“ einfügen, Port anpassen, speichern. Apps und Lesezeichen erscheinen nach einem Neuladen der Seite. Nach Änderungen an `settings.yaml` oder `widgets.yaml` den Container einmal neu starten. Symbole findest du auf [dashboardicons.com](https://dashboardicons.com): Der Name dort plus `.png` (zum Beispiel `immich.png`) genügt.

**Ohne Port aufrufen:** Ist Port 80 auf deinem NAS frei, in der Compose-Konfiguration `"80:3000"` statt `"6600:3000"` eintragen und bei `HOMEPAGE_ALLOWED_HOSTS` nur die IP ohne `:6600`. Dann reicht `http://<NAS-IP>`.

## Wenn etwas nicht klappt

| Meldung | Lösung |
|---|---|
| **Host validation failed** | `HOMEPAGE_ALLOWED_HOSTS` muss genau zu der Adresse passen, die im Browser steht – inklusive `:6600`. Rufst du das NAS auch über einen Namen auf (z. B. `mein-nas.local:6600`), diesen mit Komma ohne Leerzeichen anhängen. Danach das Projekt **neu bereitstellen**; ein Neustart allein übernimmt geänderte Umgebungsvariablen nicht. |
| **API-Fehler** im Habitree-Kästchen | Läuft Habitree unter `http://<NAS-IP>:6620`? Hat Habitree ein Passwort, fehlt der `WIDGET_KEY` (siehe oben). |
| **Roter Punkt** bei Habitree oder discbox | Der Container läuft nicht – oder heißt anders. Der Name muss bei `container:` stehen (in den mitgelieferten Compose-Dateien: `habitree` und `discbox`). |
| **Fehler beim Speicherplatz** in der Kopfzeile | Die Zeile `disk: /app/config` in `widgets.yaml` zeigt das Volume, auf dem der config-Ordner liegt. Klappt das auf deinem NAS nicht, die Zeile einfach löschen. |
| **Symbole fehlen** | Die Symbole kommen aus dem Internet (cdn.jsdelivr.net). Ohne Internet bleiben nur die von Habitree und discbox. |
| **Jellyfin zeigt einen roten Punkt** | Läuft bei dir kein Jellyfin auf Port 8096, den Jellyfin-Block in `services.yaml` löschen oder den Port anpassen. |
