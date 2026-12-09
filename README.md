# Der Haushalt der Stadt Grevenbroich – verständlich, überprüfbar, quelloffen

Eine statische Website, die den Haushalt der Stadt Grevenbroich erklärt. Der erste Bildschirm fasst die wichtigsten
Zahlen zusammen und passt auf jedes Gerät; darunter folgen Diagramme zum Schätzen, Antippen und Vergleichen. Jede Zahl
führt mit einem Klick auf die Seite im Original-PDF der Stadt, aus der sie stammt.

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
  mit Fundstelle, Art (abgerechnet, vorläufig abgerechnet, Stand am Stichtag, beschlossen, Entwurf, Vorausschau) und Markierungen.
- **Tests** (`npm test`): jeder Wert der Seitendaten aus Ergebnis- und Finanzplänen, Jahresabschlüssen,
  Steuerarten, Schlüsselzuweisungen, Eigenkapital, Schulden, Investitionsmaßnahmen und Hebesätzen ist genau der Wert,
  den das Ausleseprogramm von der zitierten Seite gelesen hat (Zitate aus dem Fließtext prüft `npm run verify`
  wörtlich gegen den Seitentext); Teile ergeben ihr Ganzes oder sind markiert; jede gerenderte Seite zeigt alle
  Markierungen der Werte, die sie liest; kein Betrag steht fest im Seitencode; die Skalenfunktionen und die Ströme
  der Ertragsgrafik sind proportional; manipulierte Zahlen werden von der Prüfung gefunden.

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

Zwei Wege, beide mit demselben `npm run build`:

- **Automatisch:** Bei jedem Push auf `main` baut `.github/workflows/pages.yml` die Website mit allen Prüfungen
  (`npm run build`, dann `npx svelte-check`). Danach veröffentlicht der Workflow `dist/` auf GitHub Pages und lädt es
  per SFTP auf den Webspace; Zugangsdaten und Zielordner stehen in den Repository-Secrets `SFTP_HOST`, `SFTP_USER`,
  `SFTP_PASSWORD` und `SFTP_FOLDER`. Zuletzt prüft er, ob die Startseite dort mit dem Build übereinstimmt und die
  Header ankommen. Scheitert eine Prüfung, wird nichts veröffentlicht.
- **Von Hand:** `npm run build`, dann den Inhalt von `dist/` per SFTP in einen beliebigen Ordner des Webspace laden –
  einschließlich der versteckten Datei `dist/.htaccess`.

Die Seite verwendet nur relative Pfade, lädt nichts von fremden Servern und setzt keine Cookies.

Das erzwingt der Browser über eine Content-Security-Policy, die in jeder Seite steht. Auf Apache-Webspaces (z. B. IONOS)
schickt die `.htaccess` dieselbe Richtlinie zusätzlich als HTTP-Header, dazu `frame-ancestors 'none'`, `nosniff`,
`no-referrer` und Cache-Regeln; außerdem leitet sie `http://` auf `https://` um. GitHub Pages wertet `.htaccess` nicht
aus; dort gilt nur die Richtlinie in den Seiten. Die `.htaccess` wird beim Build aus `vite.config.ts` erzeugt;
`tools/check-dist.ts` prüft nach jedem Build, dass Seiten, Skripte und `.htaccess` dazu passen.

## Lizenz

Quelltext: MIT (siehe `LICENSE`). Die Haushaltsdokumente gehören der Stadt Grevenbroich; Einwohnerdaten:
Open-Data-Portal des Rhein-Kreises Neuss (Lizenzen in `data/raw/SOURCES.json`).
