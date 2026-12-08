# Making of

Diese Seite beschreibt, wie die Website entstanden ist, welche Rolle eine KI dabei gespielt hat und wie wir verhindern, dass deren
Fehler bei Ihnen ankommen. Wie die Zahlen gelesen und ausgewählt werden, steht im [Kleingedruckten](../kleingedrucktes/).

## Mit KI gebaut

Den größten Teil des Quelltexts und der Texte hat eine KI geschrieben: Claude, ein Sprachmodell der Firma Anthropic, im
Programmierwerkzeug Claude Code. Oft arbeiteten mehrere Instanzen gleichzeitig, etwa an verschiedenen Entwürfen
für die Darstellung.

Angestoßen und gesteuert hat das Projekt Manuel Kießling. Er hat vorgegeben, was die Website leisten soll und welche Regeln gelten, die
Zwischenstände im Browser angesehen und Änderungen verlangt. Er hat auch entschieden, welche Darstellungen bleiben und welche Bilder zu weit
gehen. Verantwortlich für die Website ist er.

Auf der Website selbst läuft keine KI. Alles, was Sie sehen, wurde vorher erzeugt und ist für alle gleich.

Auch die Zahlen aus den Haushaltstabellen hat keine KI abgelesen oder abgetippt. Die KI hat ein Programm geschrieben, das sie aus den
PDF-Dateien der Stadt liest, und dieses Programm wird bei jedem Bau überprüft. Zwei Arten von Inhalten sind anders entstanden:

- Zitate aus dem Fließtext der Haushalte, etwa zur Kreisumlage, hat die KI herausgesucht. Ein Prüfprogramm stellt sicher, dass jedes Zitat
  wörtlich auf der angegebenen Seite steht und jede zitierte Zahl darin vorkommt.
- Die Erklärungen zu unklaren Stellen sind mit KI-Hilfe formuliert. Sie nennen ihre Quellen, etwa Seiten im Haushalt, Mitteilungen der
  Stadt oder Presseberichte. Die Zahlen darin sind nicht alle maschinell geprüft. Jede dieser Erklärungen hängt sichtbar an den Zahlen, die
  sie betrifft.

## Wie Fehler auffallen

Sprachmodelle machen Fehler, und man sieht es ihren Antworten nicht an. Das Projekt ist deshalb so gebaut, dass falsche Zahlen
maschinell auffallen, gleich wer sie verursacht hat.

Die Original-PDFs liegen im Repository, jeweils mit Herkunft, Abrufdatum und Prüfsumme (SHA-256). Ersetzt die Stadt eine Datei, merken wir
das. Das Ausleseprogramm ordnet jede Zahl anhand ihrer Lage auf der Seite einer Zeile und Spalte zu, in Cent und ohne Rundung.

Danach werden die Zahlen in mehr als hunderttausend Einzelvergleichen gegeneinander geprüft: Summenzeilen, Produkte gegen Bereiche,
Querschnitt, Vorbericht, Investitionslisten, Vorjahreswerte, Jahresabschlüsse, Eigenkapital und Schulden. Das Ergebnis steht im
[Prüfprotokoll](../pruefprotokoll/). Passt etwas nicht zusammen, muss die Abweichung wortgenau als Fehler im Quelldokument erklärt sein,
zusammen mit den Werten, die die Website deshalb markieren muss. Andernfalls lässt sich die Website nicht bauen.

Weitere Tests sichern die Darstellung ab:

- Die Seiten bekommen ihre Zahlen nur aus dem geprüften Datensatz. Ein fest in den Seitencode getippter Betrag lässt den Test scheitern.
- Jede Markierung, die zu einer gezeigten Zahl gehört, muss auf der Seite zu sehen sein.
- Die Skalen, mit denen Balken und Säulen gezeichnet werden, sind maßstabsgetreu, ebenso die Ströme der Ertragsgrafik.
- Eine absichtlich verfälschte Zahl wird von der Prüfung gefunden.

Diese Prüfungen laufen bei jedem Bau. Schlägt eine fehl, wird nichts veröffentlicht.

## Was dabei schiefging

Einige Fehler sind aufgefallen, bevor sie auf die Website kamen.

Eine Rücklage war zunächst aus Unterzeilen der Eigenkapitalübersicht berechnet. Diese Zeilen stehen in manchen Haushalten vor, in anderen
nach der Verwendung des Jahresergebnisses, obwohl alle dieselbe Fußnote tragen. Jetzt zeigt die Website nur die Summe des Eigenkapitals,
und den Stand der Rücklage als wörtliches Zitat aus dem Haushalt.

Ein KI-Agent hatte aus 2,95 Mio. € im Text 29,5 Mio. € gemacht. Das fiel beim Durchsehen auf; die automatischen Prüfungen
hätten es nicht gefunden, denn sie sehen nur die Daten, keine Formulierungen.

Ein früher Entwurf, der den Haushalt als Straße zeigte, begann mit einem Kraftwerk, dessen Strom die Erträge
der Stadt darstellte. Das klang, als verdiene die Stadt am
Stromverkauf. In einem anderen Entwurf hieß es, an einem bestimmten Tag gehe der Stadt das Geld aus. Tatsächlich zahlt sie weiter, mit
Krediten. Beides ist gestrichen. Bildhafte Darstellungen dürfen seitdem nur
Größenverhältnisse zeigen.

Im Haushalt 2024 trägt die Tabelle der Steuerarten den Spaltenkopf „Ansatz 2023“, gemeint ist 2024. Diesen Fehler im Original hat die
Prüfung gefunden. Er ist erklärt und markiert.

## Technik

Die Website ist statisch: keine Datenbank, keine Anmeldung, kein Server, der etwas berechnet. Gebaut ist sie mit
[Svelte](https://svelte.dev/), [Vite](https://vite.dev/) und TypeScript. Die Diagramme nutzen Teile von [d3](https://d3js.org/), die PDFs
liest [pdf.js](https://mozilla.github.io/pdf.js/).

Die Website setzt keine Cookies, speichert nichts im Browser und lädt nichts von fremden Servern, auch keine Schriften. Dafür sorgt eine
Sicherheitsrichtlinie (Content-Security-Policy), die in jeder Seite steht. Auf dem Webspace schickt der Server sie zusätzlich mit; die
Vorschau auf GitHub Pages hat nur die Fassung in den Seiten. Nach jedem Bau prüft ein Programm, dass das so bleibt.

Quelltext, ausgelesene Daten, Prüfungen und Original-PDFs liegen
[auf GitHub](https://github.com/manuelkiessling/haushalt-grevenbroich), unter MIT-Lizenz. Alles lässt sich dort nachrechnen.

## Grenzen

Die Prüfungen stellen sicher, dass jede Zahl so in den Dokumenten der Stadt steht und zu den übrigen passt. Ob die Auswahl gut ist,
ob ein Vergleich fair ist und ob ein Text den Sachverhalt trifft, können sie nicht beurteilen. Das sind redaktionelle Entscheidungen. Sie
sind im [Kleingedruckten](../kleingedrucktes/) beschrieben und können trotzdem falsch sein.

Fehler können Sie [auf GitHub melden](https://github.com/manuelkiessling/haushalt-grevenbroich/issues) oder per E-Mail (Adresse im
[Impressum](../impressum/)).
