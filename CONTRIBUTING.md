# Mitentwickeln

Fehlermeldungen, Wünsche und Pull Requests sind willkommen. Bei Fehlern helfen Browser, Betriebssystem, Version (steht unten im Tool) und die Schritte zum Nachstellen. Beiträge werden unter der [MIT-Lizenz](LICENSE) veröffentlicht.

*Issues and pull requests in English are welcome too.*

## Aufbau

| Datei | Inhalt |
|---|---|
| `CueKiste.html` | Das gesamte Tool: HTML, CSS und JavaScript, ohne Build-Schritt und ohne Abhängigkeiten |
| `index.html` | Leitet die GitHub-Pages-Adresse auf `CueKiste.html` weiter |
| `tests/run.mjs` | Browsertests |
| `tests/browser.mjs` | Startet Chrome und steuert ihn über das DevTools-Protokoll |
| `tests/testfiles.mjs` | Erzeugt die Testtöne |
| `tests/webkit.mjs` | Führt dieselben Tests über Playwright in WebKit aus |

Abschnitte im Skript von `CueKiste.html`:

1. **Einstellungen und Sprachen:** allgemeine Einstellungen unter `cuekiste:prefs`, pro Datei unter `cuekiste:v1:<Ordner>/<Datei>` in `localStorage`; alle Texte in `TEXT.de` und `TEXT.en`
2. **Wiedergabe:** Web Audio. Jeder laufende Ton ist ein Eintrag in `voices` mit dem Zustand `playing`, `paused` oder `stopping`. Signalweg: Quelle → Einblenden → Ausblenden am Ende → Ausblenden beim Stoppen → Lautstärke mal Master → Ausgang. Pausieren stoppt die Quelle, Fortsetzen startet eine neue an derselben Stelle.
3. **Ordner laden:** Ordner-Dialog, Dateiauswahl als Ersatz, Hineinziehen; die gemerkten Ordner liegen in IndexedDB
4. **Oberfläche:** Startseite, Liste, Bühnenmodus, Master. Die sichtbare Seite ergibt sich immer aus der Markierung (`selected`).
5. **PC wach halten:** Screen Wake Lock API
6. **Tastatur**

## Grundsätze

- Eine einzelne Datei, die offline funktioniert. Keine externen Skripte, Schriften oder Netzwerkzugriffe.
- Kein Zugriff auf Mikrofon oder Kamera. Das Ausgabegerät wählt man im System.
- Im Zweifel zählt die Sicherheit in der Vorstellung: nichts soll versehentlich starten, stoppen oder doppelt laufen.
- Die Oberfläche ist deutsch und englisch. Jeder neue Text gehört in beide Sprachen (statisch über `data-i18n`, sonst über `tr()`). Code-Kommentare sind deutsch.
- Wer das Speicherformat der Einstellungen ändert, muss vorhandene Werte weiter lesen können.

## Testen

Benötigt Node ab 22 und Google Chrome. Ausgeführt wurden die Tests bisher nur unter macOS.

```sh
node tests/run.mjs
```

Dieselben Tests laufen auch in WebKit, der Engine von Safari. Dafür wird einmalig Playwright gebraucht:

```sh
npm install --no-save playwright && npx playwright install webkit
BROWSER=webkit node tests/run.mjs
```

| Umgebungsvariable | Wirkung |
|---|---|
| `CHROME` | Pfad zu Chrome, falls er nicht am üblichen Ort liegt |
| `BROWSER` | `webkit` testet in WebKit statt in Chrome |
| `PLAYWRIGHT` | Pfad zur `index.mjs` von Playwright, falls das Paket außerhalb des Projekts liegt |
| `SCREENSHOT` | Speichert ein Bildschirmfoto der Liste, z. B. `SCREENSHOT=docs/screenshot.png` |
| `SCREENSHOT_STAGE` | Dasselbe für den Bühnenmodus, z. B. `SCREENSHOT_STAGE=docs/stage.png` |

Für die gemerkten Ordner starten die Tests kurz einen Server auf `127.0.0.1`.

Die Tests greifen direkt auf Variablen und Funktionen im Skript zu (`tracks`, `voices`, `selected`). Wer sie umbenennt, passt die Tests mit an.

Von Hand zu prüfen, weil nicht abgedeckt: Ordner-Dialog, Hineinziehen, Leseerlaubnis für gemerkte Ordner, echte MP3-Dateien, hörbarer Klang von Blenden und Loops und das Wachbleiben des Rechners.

## Veröffentlichen

> **Achtung:** GitHub Pages wird direkt aus `main` gebaut. Jeder Push auf `main` ändert die Online-Version sofort, auch ohne neues Release. Unfertige Änderungen gehören in einen eigenen Branch.

Versionen folgen [Semantic Versioning](https://semver.org/lang/de/). Reine Dokumentationsänderungen brauchen kein Release.

1. `VERSION` in `CueKiste.html` erhöhen
2. `CHANGELOG.md` ergänzen
3. Tests ausführen
4. Committen und taggen: `git tag -a vX.Y.Z -m "CueKiste X.Y.Z"`
5. Hochladen: `git push origin main vX.Y.Z`
6. Release erstellen: `gh release create vX.Y.Z CueKiste.html --title "CueKiste X.Y.Z" --notes "…" --verify-tag`

## KI-Unterstützung

Das Projekt wurde mit Hilfe von KI entwickelt (siehe [README](README.md)). Dieser Hinweis bleibt in README, Tool und Release-Notizen erhalten. Wer mit KI beiträgt, nennt das bitte im Pull Request.
