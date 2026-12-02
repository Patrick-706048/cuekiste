# CueKiste

Tondateien im Theater abfeuern: ein Soundboard für die Show in einer einzigen HTML-Datei. Keine Installation, kein Konto, offline nutzbar.

*CueKiste is a single-file, offline sound cue player for theatre shows. Load a folder, fire sounds with the number keys, play/pause with space. The user interface is in German.*

![CueKiste mit geladenem Ordner](docs/screenshot.png)

## Loslegen

**Online ausprobieren:** https://patrick-706048.github.io/cuekiste/ (die Tondateien bleiben auf deinem Rechner und werden nicht hochgeladen).

**Offline für die Vorstellung:**

1. `CueKiste.html` aus dem [neuesten Release](https://github.com/Patrick-706048/cuekiste/releases/latest) herunterladen.
2. Mit Google Chrome öffnen.
3. „Ordner öffnen“ klicken oder den Ordner mit den Tondateien ins Fenster ziehen.
4. Warten, bis oben „Bildschirm bleibt wach“ in Grün steht.

Die Zeilen sind nach Dateinamen sortiert, Nummern wie `01_`, `02_` bestimmen also die Reihenfolge. Die Taste richtet sich nach der Zeile, nicht nach der Nummer im Namen.

## Bedienung

| Taste | Aktion |
|---|---|
| `1`–`9` | Zeile 1–9 starten, zusätzlich zu laufenden Tönen |
| `⇧` + `1`–`9` | Nur diese Zeile ausblenden und stoppen |
| `Leertaste` | Alles pausieren oder fortsetzen. Läuft nichts, startet die markierte Datei |
| `↑` `↓`, `Enter` | Markieren, markierte Datei starten |
| `Esc` | Alles ausblenden, zweimal drücken stoppt sofort |
| `⌘O` / `Strg+O` | Ordner öffnen |

Lautstärke sowie Ein- und Ausblenden (in Sekunden, `0` = aus) werden pro Datei eingestellt. Die Einstellungen bleiben im Browser gespeichert, zugeordnet über Ordner- und Dateiname.

## Vor der Vorstellung

- Das CueKiste-Fenster sichtbar und aktiv lassen. Sonst kann der Rechner einschlafen, und die Tasten wirken nicht.
- Netzteil anschließen, Deckel offen lassen, Benachrichtigungen ausschalten.
- Einen Probelauf mit den echten Dateien über die Tonanlage machen.

## Browser und Formate

Automatisch getestet ist CueKiste mit Google Chrome unter macOS und mit WAV-Dateien. Andere Browser und Windows sind noch nicht getestet. Welche Formate abspielbar sind (MP3, WAV, M4A, OGG, FLAC und weitere), hängt vom Browser ab. Nicht abspielbare Dateien werden rot markiert.

## Entwicklung

Der gesamte Code steckt in `CueKiste.html`, ohne Build-Schritt und ohne Abhängigkeiten.

```sh
node tests/run.mjs   # braucht Node ab 22 und Google Chrome
```

Neue Version: `VERSION` in `CueKiste.html` und `CHANGELOG.md` anpassen, Tag `vX.Y.Z` setzen und ein Release mit `CueKiste.html` als Anhang erstellen.

Fehler und Wünsche gern als Issue melden.

## Lizenz

[MIT](LICENSE)
