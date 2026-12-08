# Grevenbroichs Haushalt – verständlich, überprüfbar, quelloffen

Eine statische Website, die den Haushalt der Stadt Grevenbroich erklärt. Die Startseite zeigt ihn in Diagrammen zum
Antippen und Vergleichen; zwei spielerische Varianten erzählen dieselben Zahlen als Straße und als Kalenderjahr. Jede
Zahl führt mit einem Klick auf die Seite im Original-PDF der Stadt, aus der sie stammt.

Der Großteil von Code und Text wurde mit KI (Claude Code) geschrieben; wie Fehler trotzdem auffallen, steht in
[`docs/making-of.md`](docs/making-of.md).

Kein Angebot der Stadt Grevenbroich.

## Grundsatz: Jede Zahl wird gegengeprüft, sonst scheitert der Build

```
PDFs der Stadt ──extract──▶ data/budget/*.json ──verify──▶ verification.json ──site-data──▶ src/generated/site.json ──▶ Seiten
   (SHA-256 gepinnt)          (positionsgenau gelesen)      (>100.000 Vergleiche)          (Vorrangregeln, Markierungen)
```

- **Quellen** (`data/raw/`, Verzeichnis in `data/raw/SOURCES.json`): die Originaldateien liegen im Repository, mit URL,
  Abrufdatum und SHA-256. So bleibt alles nachprüfbar, auch wenn die Stadt Dateien ersetzt oder entfernt.
  `npm run fetch-sources` lädt fehlende Dateien und lehnt geänderte ab.
- **Auslesen** (`tools/extract/`): liest jede Zahl anhand ihrer Position auf der PDF-Seite, in Cent, ohne Rundung.
  Ergebnis- und Finanzpläne aller Ebenen, Haushaltsquerschnitt, Investitionslisten, Eckdaten des Vorberichts,
  Eigenkapital- und Schuldenübersicht, Ergebnisrechnungen der Jahresabschlüsse.
- **Prüfen** (`tools/verify/`, `npm run verify`): jede Summenformel, jede Ebene gegen die nächsthöhere, Querschnitt,
  Vorbericht, Investitionsliste, Anlage 1, Fortschreibung des Vorjahresansatzes, Jahresabschlüsse,
  Eigenkapital-Fortschreibung, Schulden, wörtliche Zitate, weiterführende Quellen. Jede Abweichung muss in
  `data/known-discrepancies.json` als Fehler des Quelldokuments erklärt sein – genau mit dem Wortlaut der Abweichung,
  und mit den Werten, die die Website markieren muss. Sonst scheitert der Build.
- **Unklare Stellen**, die keine Rechnung findet (Schätzwerte, Annahmen, widersprüchliche Angaben in anderen
  Quellen), stehen in `data/caveats.json` – ebenfalls mit den betroffenen Werten.
- **Seitendaten** (`tools/site/build-data.ts`, `npm run site-data`): die einzigen Zahlen, die die Seiten kennen, jede
  mit Fundstelle, Art (Ist, vorläufig, beschlossen, Entwurf, Planung) und Markierungen.
- **Tests** (`npm test`): jede Zahl der Website steht genau so auf der zitierten Seite; Teile ergeben ihr Ganzes
  oder sind markiert; jede gerenderte Seite zeigt alle Markierungen der Werte, die sie liest; kein Betrag steht fest
  im Seitencode; Grafikskalen sind proportional; manipulierte Zahlen werden von der Prüfung gefunden.

Wie die Zahlen gelesen und ausgewählt werden, steht für Leserinnen und Leser in
[`docs/kleingedrucktes.md`](docs/kleingedrucktes.md) (auf der Website: „Das Kleingedruckte“). Wie das Projekt
entstanden ist – mit KI, und wie ihre Fehler abgefangen werden – steht in [`docs/making-of.md`](docs/making-of.md)
(auf der Website: „Making of“).

## Befehle

| Befehl | Zweck |
|---|---|
| `npm install` | Abhängigkeiten |
| `npm run fetch-sources` | Quell-PDFs und Open-Data-Dateien laden und prüfen |
| `npm run extract` / `npm run extract:accounts` | Haushalte bzw. Jahresabschlüsse auslesen |
| `npm run verify` | alle Prüfungen; schreibt `data/budget/verification.json` |
| `npm run site-data` | Seitendaten erzeugen |
| `npm test` | Tests |
| `npm run dev` | Entwicklungsserver |
| `npm run build` | alles prüfen und die Website nach `dist/` bauen |
| `npm run check-links` | weiterführende Links erreichbar? |

## Veröffentlichen

`npm run build`, dann den Inhalt von `dist/` per SFTP in einen beliebigen Ordner des Webspace laden – einschließlich
der versteckten Datei `dist/.htaccess`. Die Seite verwendet nur relative Pfade, lädt nichts von fremden Servern und
setzt keine Cookies.

Das erzwingt der Browser über eine Content-Security-Policy, die in jeder Seite steht. Auf Apache-Webspaces (z. B. IONOS)
schickt die `.htaccess` dieselbe Richtlinie zusätzlich als HTTP-Header, dazu `frame-ancestors 'none'`, `nosniff`,
`no-referrer` und Cache-Regeln. Sie wird beim Build aus `vite.config.ts` erzeugt; `tools/check-dist.ts` prüft nach
jedem Build, dass Seiten, Skripte und `.htaccess` dazu passen.

## Lizenz

Quelltext: MIT (siehe `LICENSE`). Die Haushaltsdokumente gehören der Stadt Grevenbroich; Einwohnerdaten:
Open-Data-Portal des Rhein-Kreises Neuss (Lizenzen in `data/raw/SOURCES.json`).
