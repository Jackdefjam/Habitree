# Habitree in Lab Dash

[Lab Dash](https://github.com/AnthonyGress/lab-dash) zeigt eigene Icons, die du hochlädst. Hier liegt das Habitree-Logo fertig dafür:

- `habitree.png` – 512 × 512 Pixel, mit transparenten Ecken
- `habitree.svg` – dasselbe Logo als Vektorgrafik

## Kachel anlegen

1. In Lab Dash das Menü oben rechts öffnen → **Edit Dashboard**, dann **Add Item**.
2. Als Typ **Shortcut** wählen.
3. **Shortcut Name:** `Habitree` · **URL:** `http://<NAS-IP>:6620`
4. Beim Icon auf **Select Custom Icon** klicken und `habitree.png` aus diesem Ordner wählen. Danach findest du es in der Icon-Suche unter „habitree“, auch für weitere Kacheln.
5. **Health Check Type:** HTTP Request · **Health Check URL:** `http://<NAS-IP>:6620/api/health`
   Der Punkt an der Kachel ist grün, solange Habitree läuft. Das klappt auch mit Passwortschutz: Diese Adresse braucht keine Anmeldung und verrät nichts über deinen Garten.
6. Speichern.

`<NAS-IP>` ist dieselbe Adresse, mit der du UGOS aufrufst (zum Beispiel `http://192.168.178.40:9999` → `192.168.178.40`).

## Ohne Hochladen

Du kannst `habitree.png` auch mit der UGOS-App **Dateien** direkt in den Upload-Ordner von Lab Dash legen: in den Unterordner **`app-icons`** des Ordners, der im Container als `/app/public/uploads` eingebunden ist (in der Standard-Compose-Datei `…/lab-dash/uploads/app-icons/`). Lab Dash liest diesen Ordner selbst, das Icon taucht ohne Neustart in der Icon-Suche auf.

## Gut zu wissen

Lab Dash hat keine Kachel für Zahlen aus anderen Apps. Bäume, Serien und Erfolge wie auf der [Homepage-Startseite](../homepage/) zeigt es deshalb nicht, sondern Logo, Link und den Online-Punkt.
