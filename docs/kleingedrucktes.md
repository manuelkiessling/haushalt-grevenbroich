# Das Kleingedruckte

Diese Seite erklärt, wie wir die Haushaltszahlen der Stadt Grevenbroich gelesen, ausgewählt und dargestellt haben, und begründet jede Entscheidung, die wir dabei treffen mussten. Sie ist lang, weil ein Haushalt kompliziert ist. Für die Ergebnisse allein braucht man sie nicht; wer nachprüfen will, findet hier alles Nötige.

Diese Website ist kein Angebot der Stadt Grevenbroich. Sie bewertet den Haushalt nicht, sie will ihn verständlich machen.

## Woher die Zahlen kommen

Alle Beträge stammen aus Dokumenten, die die Stadt Grevenbroich veröffentlicht hat:

- der [Entwurf des Haushalts 2027](https://www.grevenbroich.de/fileadmin/Haushalt/Entwurf_Haushalt_2027.pdf), den die Verwaltung am 3. Dezember 2026 in den Rat eingebracht hat (beschlossen ist er noch nicht),
- die Haushaltspläne [2024](https://www.grevenbroich.de/fileadmin/Haushalt/Haushalt_2024_web.pdf), [2025](https://www.grevenbroich.de/fileadmin/Haushalt/Haushalt_2025.pdf) und [2026](https://www.grevenbroich.de/fileadmin/Haushalt/Haushaltsplan_2026.pdf),
- die Jahresabschlüsse [2020](https://www.grevenbroich.de/fileadmin/Haushalt/Jahresabschluss_2020.pdf), [2021](https://www.grevenbroich.de/fileadmin/Haushalt/Jahresabschluss_2021.pdf), [2022](https://www.grevenbroich.de/fileadmin/Haushalt/Jahresabschluss_2022.pdf) und [2023](https://www.grevenbroich.de/fileadmin/Haushalt/Jahresabschluss_2023.pdf),
- dazu Einwohnerzahlen aus dem [Open-Data-Portal des Rhein-Kreises Neuss](https://opendata.rhein-kreis-neuss.de/explore/dataset/grevenbroich-bevoelkerungsentwicklung/).

Die Links führen zu den Dateien auf der Website der Stadt. Falls die Stadt eine Datei ersetzt oder entfernt: Die Fassungen, die wir ausgelesen haben, liegen [im Repository des Projekts](https://github.com/manuelkiessling/haushalt-grevenbroich/tree/main/data/raw).

Jede Datei ist mit Abrufdatum und Prüfsumme (SHA-256) im Quellenverzeichnis des Projekts verzeichnet, und wir lesen die Zahlen nur aus genau diesen Dateien. Ändert die Stadt eine Datei, bemerken wir das.

Abgetippt wird nichts: Ein Programm liest die Zahlen aus den PDF-Dateien, anhand der Position jeder Zahl auf der Seite. Neben jedem Wert auf dieser Website steht, aus welchem Dokument und von welcher Seite er stammt. Ein Klick öffnet das Original an dieser Stelle.

## Welche Zahl gilt für welches Jahr

Für dasselbe Jahr finden sich oft mehrere Zahlen. Ein Beispiel: Der Haushalt 2026 nennt für 2024 ein vorläufiges Ergebnis, der Jahresabschluss später ein endgültiges. Wir verwenden immer die verbindlichste veröffentlichte Zahl und kennzeichnen, welche Art von Zahl es ist:

| Kennzeichnung | Bedeutung | Quelle |
|---|---|---|
| **abgerechnet** | Was tatsächlich eingenommen und ausgegeben wurde, laut Jahresabschluss (im Haushalt: „Ist“) | Jahresabschlüsse 2020–2023; das Eigenkapital Ende 2024 aus dem testierten Abschluss, wie der Entwurf 2027 es nennt |
| **vorläufig abgerechnet** | Abgerechnet, aber der Jahresabschluss ist noch nicht veröffentlicht oder noch nicht festgestellt | 2024 aus dem Haushalt 2026, 2025 aus dem Entwurf 2027 |
| **Stand am Stichtag** | Ein Kontostand an einem Tag im laufenden Jahr, weder Jahresendwert noch abgerechnet | Schulden laut Entwurf 2027, Stand 16.11.2026 |
| **Beschlossen** | Was der Rat für das Jahr eingeplant hat (der „Ansatz“) | jeweils der Haushalt dieses Jahres |
| **Entwurf** | Was die Verwaltung für 2027 vorschlägt; der Rat kann es noch ändern | Entwurf 2027 |
| **Vorausschau** | Die Planung der Verwaltung für die folgenden Jahre (mittelfristige Planung), kein Beschluss | 2028–2030 aus dem Entwurf 2027 |

Dazu einige Einzelheiten:

- Laut Entwurf 2027 ist der Jahresabschluss 2024 geprüft, auf der Website der Stadt aber nicht veröffentlicht. Für Erträge, Aufwendungen und Ergebnis 2024 verwenden wir deshalb das vorläufige Ergebnis. Nur die Summe des Eigenkapitals Ende 2024 nennt der Entwurf aus dem testierten Abschluss; sie zeigen wir als abgerechnet.
- Bei 2022 und 2023 lagen die vorläufigen Jahresergebnisse um 267.000 € bzw. 63.000 € neben dem späteren Abschluss. Die Abweichungen weist das Prüfprotokoll aus.
- Der Ansatz eines Jahres kommt aus dem Haushalt dieses Jahres. Der folgende Haushalt druckt ihn noch einmal zum Vergleich ab. Weichen beide Fassungen voneinander ab, gilt die beschlossene Fassung. Die Abweichung markieren wir.
- Planwerte aus älteren Haushalten zeigen wir nur als „damals geplant“. Daran sieht man, wie sich die Erwartungen verändert haben.

## Zwei Arten, auf das Geld zu schauen

Ein kommunaler Haushalt in Nordrhein-Westfalen besteht aus zwei Rechnungen:

- Der **Ergebnisplan** zeigt Erträge und Aufwendungen. Er rechnet auch ein, was kein Geld bewegt, zum Beispiel den Wertverlust von Gebäuden (Abschreibungen). Er beantwortet die Frage: Lebt die Stadt von ihrer Substanz?
- Der **Finanzplan** zeigt Ein- und Auszahlungen, also das Geld, das tatsächlich fließt. Dazu gehören auch Investitionen und Kredite.

Wenn wir sagen, was die Stadt für eine Aufgabe „ausgibt“, meinen wir die Aufwendungen laut Ergebnisplan. Bei Investitionen und Schulden verwenden wir den Finanzplan. Welche Rechnung gemeint ist, steht jeweils dabei.

### Unsere Wörter und die Wörter des Haushalts

Auf der Startseite verwenden wir Alltagswörter, damit man sie ohne Vorwissen versteht. Die Fachbegriffe stehen in den Erklärungen zum Antippen und in den Tabellen in Klammern dahinter.

| Auf dieser Website | Im Haushalt |
|---|---|
| Ausgaben | Aufwendungen (ordentliche, Finanz- und außerordentliche) |
| Einnahmen | Erträge (ordentliche, Finanz- und außerordentliche) |
| Ergebnis, Plus, Minus | Jahresergebnis, Überschuss, Fehlbetrag |
| pauschaler Abzug | globaler Minderaufwand |
| abgerechnet | Ist, Rechnungsergebnis |
| Vorausschau | mittelfristige Ergebnis- und Finanzplanung |
| Kassenkredite | Liquiditätskredite |
| Kredite für Investitionen | Investitionskredite |
| Kreditrahmen | Kreditermächtigung |
| verschobenes Minus | Verlustvortrag |
| Zahlungen an andere | Transferaufwendungen |
| Einkäufe und Aufträge | Aufwendungen für Sach- und Dienstleistungen |
| Wertverlust | Abschreibungen |
| Pensionen | Versorgungsaufwendungen |

Im Haushaltsrecht sind „Ausgaben“ eigentlich Auszahlungen, also Geld, das tatsächlich fließt. Wir verwenden das Wort trotzdem für die Aufwendungen, weil es die meisten Menschen so verstehen. Der Unterschied: Zu den Ausgaben auf dieser Website gehört auch der jährliche Wertverlust von Gebäuden und Straßen, Investitionen gehören nicht dazu. Wo es auf den Unterschied ankommt, etwa bei der Hilfe zur Erziehung oder bei den Investitionen, sagen wir es dazu.

## Bereiche, Produkte und was dazwischen fehlt

Der Haushalt gliedert die Aufgaben der Stadt in 16 Produktbereiche (etwa „Schulträgeraufgaben“), diese in Produktgruppen und Produkte. Wir übernehmen diese Gliederung unverändert und bilden keine eigenen Kategorien.

Die Bereiche „verrechnen“ auch untereinander Leistungen (interne Leistungsbeziehungen). In der Gesamtsumme heben sich diese Verrechnungen auf. Wenn wir Bereiche nebeneinanderstellen, verwenden wir die Werte **vor** diesen Verrechnungen. Sonst würde dieselbe Leistung doppelt erscheinen.

Ein besonderer Bereich ist „Allgemeine Finanzwirtschaft“. Bei den Erträgen stehen dort die großen Steuern und die Schlüsselzuweisungen des Landes, bei den Aufwendungen vor allem die Kreisumlage: Im Entwurf 2027 sind es 50,5 von 62,4 Mio. €. Eine Fachaufgabe der Stadt ist das nicht. In der Aufteilung der Aufwendungen zählt der Bereich deshalb mit, ist aber grau statt farbig.

## Woher die Erträge im Einzelnen kommen

Der Ergebnisplan nennt nur Gruppen, zum Beispiel „Steuern und ähnliche Abgaben“. Welche Steuern darin stecken, steht im Vorbericht jedes Haushalts: Gewerbesteuer, Grundsteuer, die Anteile der Stadt an Einkommen- und Umsatzsteuer, die kleineren Steuern und die Kompensationsleistungen des Landes. Die Schlüsselzuweisungen des Landes nennt der Haushalt in den Erläuterungen zum Produkt 16011.

- Es sind geplante Werte. Jeder Haushalt nennt die Steuerarten nur für sein eigenes Jahr, als Ansatz. Für vergangene Jahre zeigen wir deshalb, was geplant war, nicht was tatsächlich hereinkam. Wir vergleichen sie nur mit anderen geplanten Werten. Die Schlüsselzuweisungen nennt ein Haushalt auch für das Vorjahr und die Planungsjahre; auch bei ihnen nehmen wir den Ansatz aus dem Haushalt des jeweiligen Jahres.
- Die Summe wird geprüft. Die Steuerarten ergeben zusammen auf den Cent die Steuern im Gesamtergebnisplan. Die Schlüsselzuweisungen müssen in die Zuwendungen des Produkts 16011 passen, und jeder Haushalt nennt die Schlüsselzuweisung des Vorjahres so, wie der vorige Haushalt sie geplant hatte.
- Im Haushalt 2024 ist die Tabelle mit „Ansatz 2023“ überschrieben. Ihre Summe passt aber genau zum Ansatz 2024. Wir lesen sie als 2024 und markieren die Stelle.
- Wo wir zeigen, von wem eine Steuer stammt (Grundbesitz, Unternehmen, Lohn- und Einkommensteuer), beschreiben wir, wie die Steuer allgemein erhoben wird. Wer sie im Einzelfall wirtschaftlich trägt, etwa Mieter über die Nebenkosten, sagt der Haushalt nicht.

## Der globale Minderaufwand

Der Haushalt enthält einen „globalen Minderaufwand“, für 2027 3,9 Mio. €. Auf der Startseite heißt er „pauschaler Abzug“. Das ist keine konkrete Einsparung. Es ist die rechtlich erlaubte Annahme, dass im Lauf des Jahres nicht alle eingeplanten Mittel ausgegeben werden. Die Diagramme zeigen das Jahresergebnis vor dieser Annahme und sagen das dazu; das Ergebnis danach steht daneben oder in der Tabelle. 2028 macht das einen Unterschied im Vorzeichen: vor der Annahme ein Fehlbetrag, danach ein Überschuss.

## Eigenkapital und Rücklagen

Die Stadt hat zwei Rücklagen. Die **Ausgleichsrücklage** darf Defizite auffangen, ohne dass Folgen drohen. Die **Allgemeine Rücklage** ist der große Rest des Eigenkapitals. Muss die Stadt zu viel davon in Anspruch nehmen, braucht sie ein Haushaltssicherungskonzept. Dann muss die Aufsichtsbehörde zustimmen, und der Spielraum des Rates wird kleiner.

Die „Übersicht über die Entwicklung des Eigenkapitals“ ist nicht in jedem Haushalt gleich aufgebaut:

- Im Haushalt 2026 stehen die Rücklagen *nach* Verrechnung des Jahresergebnisses.
- Im Entwurf 2027 stehen sie *vor* der Verrechnung. Beide Tabellen tragen dieselbe Fußnote „vor Ergebnisverrechnung“.

Einzelne Zeilen beider Tabellen lassen sich deshalb nicht direkt miteinander vergleichen. Wir verwenden nur die Zeile „Summe Eigenkapital“. Für sie gilt in beiden Fassungen dieselbe Regel, und die prüfen wir: Das Eigenkapital eines Jahres ist das Eigenkapital des Vorjahres plus das Jahresergebnis, abzüglich eines Verlustvortrags.

Für Ende 2024 nennt der Entwurf 2027 in einer Anmerkung die testierte Summe des Eigenkapitals. Diese Zahl verwenden wir. Von ihr aus passt die Regel für 2025 nur mit einer Buchung direkt gegen die Rücklage, die der Gesamtergebnisplan 2027 gesondert nennt und die Übersicht nicht ausweist. Die Stelle ist markiert.

Für 2030 plant die Verwaltung erstmals, 8,07 Mio. € Defizit nicht mit dem Eigenkapital zu verrechnen, sondern in spätere Jahre vorzutragen. So bleibt die Stadt unter der Schwelle für ein Haushaltssicherungskonzept. Die Tabelle nennt 81,5 Mio. € Eigenkapital. Mit dem Verlustvortrag wären es 73,4 Mio. €, wie der Vorbericht selbst schreibt. Wir zeigen beide Zahlen.

## Schulden

Die Übersicht der Verbindlichkeiten nennt drei Stichtage: das Ende des Vorvorjahres, den Beginn des Haushaltsjahres und das Ende des Haushaltsjahres.

Die erste Spalte stammt aus der Bilanz; im Entwurf 2027 ist das die Bilanz aus dem Entwurf des Jahresabschlusses 2025, also ein vorläufiger Wert. Die zweite soll den Stand zu Beginn des Haushaltsjahres zeigen. Weil dieses Jahr noch nicht begonnen hat, ist es laut Fußnote ein Kontostand an einem Stichtag, im Entwurf 2027 der 16.11.2026. Wir kennzeichnen ihn als „Stand am Stichtag“, nicht als Jahresendwert. Die dritte Spalte ist bei den Liquiditätskrediten nur ein Mittelwert der letzten drei Jahre, weil die tatsächliche Höhe nicht absehbar ist. Wir kennzeichnen sie als Schätzung und verwenden sie nicht für Aussagen wie „die Schulden steigen auf …“.

Den Höchstbetrag der Liquiditätskredite zeigen wir für jedes Jahr so, wie der Vorbericht ihn nennt: 2022 waren es 50 Mio. €, 2023 bis 2026 75 Mio. €, für 2027 sind 170 Mio. € vorgesehen.

## Die angekündigte Kreisumlage

Nach Abschluss der Planung hat der Rhein-Kreis Neuss eine höhere Kreisumlage angekündigt. Im Entwurf ist sie nicht eingerechnet; der Vorbericht nennt die Beträge, die dann zusätzlich veranschlagt werden müssten. Wir zeigen den angekündigten Betrag gestrichelt neben dem eingeplanten, rechnen ihn in keine Summe und kein Ergebnis ein und markieren alle Aufwendungen und Ergebnisse 2027 bis 2030, die er betreffen würde.

## Der Bruch 2027: die Stadtbetriebe

Zum 1. Januar 2027 werden die Stadtbetriebe Grevenbroich AöR in die Verwaltung zurückgeholt.

Bis 2026 bezahlte die Stadt sie als Dienstleister, unter „Sach- und Dienstleistungen“. Ab 2027 stehen ihr Personal und ihre Kosten direkt im Haushalt.

Viele Zeilen springen deshalb von 2026 auf 2027, ohne dass sich an den Aufgaben etwas ändert; der Personalaufwand etwa steigt um 13,85 Mio. €. In Zeitreihen markieren wir diese Grenze und kommentieren Vergleiche über sie hinweg nur zurückhaltend.

## Pro Kopf

Für Beträge pro Kopf teilen wir durch die Einwohnerzahl Grevenbroichs laut Open-Data-Portal des Rhein-Kreises Neuss. Für vergangene Jahre ist das die Zahl des jeweiligen Jahres, für 2026 und später die letzte veröffentlichte: 68.688 Menschen am 31.12.2025.

Pro-Kopf-Beträge dienen der Anschauung. Niemand zahlt sie in dieser Höhe. Ein großer Teil des Geldes kommt von Land, Bund und Unternehmen.

## Keine Inflationsbereinigung

Alle Beträge sind Nominalwerte, also Euro des jeweiligen Jahres. Steigt eine Zahl über mehrere Jahre, kann ein Teil davon schlicht Preissteigerung sein. Wo wir Entwicklungen über viele Jahre zeigen, weisen wir darauf hin.

## Runden und Summen

Gerechnet wird intern auf den Cent genau. Angezeigt wird gerundet: ab einer Million Euro meist auf 0,1 Mio. €, darunter auf ganze Tausend Euro und unter 10.000 € auf ganze Euro. Gerundete Teile ergeben deshalb nicht immer exakt die gerundete Summe. Zeigen wir nur einige Teile eines Ganzen, steht der Rest als „Übrige“ dabei, damit nichts fehlt.

Flächen, Längen und Höhen in Grafiken sind proportional zu den Beträgen. Achsen beginnen bei null; die einzige Ausnahme ist die Ansicht „Erträge und Aufwendungen“ der Zeitreihe, dort steht es unter der Grafik. Automatisch getestet sind die Skalen, mit denen die Seite alle Balken und Säulen zeichnet, und die Ströme im Abschnitt über die Erträge: Jeder ist so dick wie sein Betrag, und zusammen sind sie genau so lang wie der Balken der Aufwendungen. Kreis- und Flächenaufteilungen berechnet die Bibliothek d3 aus den Beträgen.

## Was automatisch geprüft wird

Bei jeder neuen Fassung dieser Website prüft ein Programm die Zahlen gegeneinander. Es prüft unter anderem:

- **Summenzeilen:** Jede Summenzeile in jedem Plan ergibt sich aus ihren Teilen.
- **Ebenen:** Die Produkte ergeben ihren Bereich, die Bereiche ergeben den Gesamtplan.
- **Weitere Tabellen:** Der Haushaltsquerschnitt, die Eckdaten im Vorbericht und die Liste aller Investitionen stimmen mit den Plänen überein.
- **Fortschreibung:** Ein Haushalt druckt den Ansatz des Vorjahres genauso ab, wie er beschlossen wurde.
- **Jahresabschlüsse:** Sie sind in sich stimmig, und jeder übernimmt die Vorjahreswerte des vorigen.
- **Eigenkapital und Schulden:** Beide Übersichten sind in sich stimmig.
- **Steuerarten und Schlüsselzuweisungen:** Die einzelnen Steuern ergeben die Steuern im Gesamtplan; die Schlüsselzuweisungen passen zu Produkt 16011 und zum Vorjahreshaushalt.
- **Zitate:** Zahlen, die wir aus dem Fließtext eines Dokuments zitieren, stehen wörtlich auf der angegebenen Seite, und das Zitat nennt auch das Jahr, unter dem wir die Zahl zeigen.
- **Weiterführende Quellen:** Jeder Hinweis gehört zu einer Maßnahme der Investitionsliste, einem Produkt des Haushalts oder einem Thema dieser Website, und das gibt es jeweils wirklich.

Findet die Prüfung eine Abweichung, kann die Website nicht veröffentlicht werden, es sei denn, wir haben die Abweichung als Fehler im Quelldokument erkannt und erklärt. Solche Abweichungen stehen mit ihrer Erklärung im [Prüfprotokoll](../pruefprotokoll/), und jede betroffene Zahl ist auf der Website markiert.

Steht eine falsche Zahl in allen Teilen des Haushalts gleich, findet die Prüfung den Fehler nicht. Ob eine Planung realistisch ist, kann sie ebenfalls nicht beurteilen.

## Markierungen

Wir unterscheiden zwei Arten von Hinweisen:

- **Abweichung im Dokument:** Zwei Stellen eines Dokuments, oder zwei Dokumente, nennen für dasselbe unterschiedliche Zahlen. Die Prüfung hat das gefunden. Wir erklären, welche Zahl wir verwenden und warum.
- **Unklar:** Eine Zahl ist eine Schätzung, hängt an einer unsicheren Voraussetzung oder wird anderswo anders genannt. Beispiele sind der Grundstücksverkauf für das Rechenzentrum, der das Ergebnis 2028 trägt, oder die Gesamtkosten der dritten Gesamtschule. Solche Stellen haben wir beim Lesen gefunden; keine Rechnung zeigt sie an.

Beide Arten erscheinen direkt an der betroffenen Zahl, nicht nur hier.

## Weiterführende Quellen

Zu einzelnen Vorhaben verlinken wir Berichte der Stadt, der Lokalpresse, Videos und Stellungnahmen politischer Gruppen. Die Auswahl soll unterschiedliche Sichtweisen zeigen und ist keine Empfehlung. Politische Stellungnahmen sind als solche gekennzeichnet, ebenso Inhalte hinter einer Bezahlschranke. Die Kurzbeschreibungen sind unsere eigenen. Bei jedem Link steht, wann der Beitrag erschienen ist; ältere Beiträge können überholt sein.

## Was wir bewusst nicht tun

- Wir bewerten nicht, ob Ausgaben richtig oder falsch sind.
- Wir rechnen keine eigenen Prognosen.
- Wir sortieren Aufgaben nicht selbst in „Pflicht“ und „freiwillig“. Diese Unterscheidung ist im Detail umstritten, und der Haushalt trifft sie nicht durchgängig.
- Wir nennen keine Namen von Verwaltungsmitarbeiterinnen und -mitarbeitern, auch wenn der Haushalt Verantwortliche aufführt.

## Fehler gefunden?

Der Quelltext dieser Website, alle ausgelesenen Daten und alle Prüfungen sind [auf GitHub](https://github.com/manuelkiessling/haushalt-grevenbroich) offen einsehbar. Wer einen Fehler findet, kann ihn dort [als Issue melden](https://github.com/manuelkiessling/haushalt-grevenbroich/issues) oder eine E-Mail schreiben (Adresse im [Impressum](../impressum/)). Wir korrigieren ihn; jede Änderung ist im Quelltext nachvollziehbar.
