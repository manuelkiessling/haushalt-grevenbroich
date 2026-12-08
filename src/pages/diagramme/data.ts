/**
 * Everything the page shows, derived from src/data/site.ts. No amounts live here – only the arithmetic that turns
 * the verified values into chart rows (sums, shares, per-capita figures, folds into "weitere").
 */
import {
  site,
  totals,
  areaTotals,
  areas,
  products,
  value,
  sumRows,
  yearsOf,
  perCapita,
  population,
  equity,
  debt,
  measuresOf,
  plannedThen,
  taxRates,
  quote,
  flagObjects,
  FINANCE_AREA,
  SERIES_BREAK,
  type Value,
  type Flag,
  type Status,
  type Ref,
  type Measure,
} from '../../data/site.ts';

export const YEAR = site.budgetYear;
export { SERIES_BREAK, FINANCE_AREA };

/** the colours of the three data jobs; the same hex as the CSS custom properties in diagramme.css */
export const COLOR = { in: '#0a8a73', out: '#5b3fd1', gap: '#e5352c', ink: '#10243e', soft: '#4b5b70' } as const;
export type Hue = keyof typeof COLOR;

export const uniqFlags = (...lists: Flag[][]): Flag[] => [...new Map(lists.flat().map((f) => [f.id, f])).values()];
export const flagsOf = (...vs: Array<Value | null | undefined>): Flag[] => uniqFlags(...vs.map((v) => v?.flags ?? []));

const must = <T>(v: T | null | undefined, what: string): T => {
  if (v === null || v === undefined) throw new Error(`missing ${what}`);
  return v;
};

/* ---------- Takt 1: das Jahr auf einen Blick ---------- */

export function glance(year = YEAR) {
  const t = totals(year);
  const pop = population(year);
  return {
    year,
    ertraege: must(t.ertraege, 'Erträge'),
    aufwendungen: must(t.aufwendungen, 'Aufwendungen'),
    ergebnis: must(t.ergebnis, 'Jahresergebnis'),
    gma: must(t.globalerMinderaufwand, 'globaler Minderaufwand'),
    nachGMA: must(t.ergebnisNachGMA, 'Ergebnis nach GMA'),
    pop,
    popRef: { doc: site.population.at(-1)!.ref.doc },
    perHead: (cents: number) => perCapita(cents, year),
  };
}

/* ---------- Takt 2: wohin das Geld geht ---------- */

export interface Slice {
  id: string;
  label: string;
  /** a short label for the donut */
  short: string;
  value: Value;
  /** the parts a "weitere" slice folds together */
  members?: Slice[];
  /** can be opened (an area with products, or a fold) */
  drill: boolean;
  finance?: boolean;
  /** an explanation of a kind of expense */
  help?: string;
}

const sumValues = (vs: Value[], year: number): Value => ({
  v: vs.reduce((t, x) => t + x.v, 0),
  year,
  src: vs[0].src,
  flags: uniqFlags(...vs.map((x) => x.flags)),
});

/** names as the budget prints them, shortened only where it adds a trailing comma or a dash */
export const cleanName = (n: string) => n.replace(/^[–-]\s*/, '').replace(/,\s*$/, '').replace(/\s*\(gültig ab[^)]*\)/, '');

/**
 * Parts of a whole, largest first; parts below `minShare` fold into one "weitere" slice (only if at least two fold),
 * so the donut never has slivers nobody can tap. The fold keeps its members for drilling in.
 */
export function fold(parts: Slice[], year: number, minShare: number, foldLabel: (n: number) => string): Slice[] {
  const sorted = [...parts].filter((p) => p.value.v > 0).sort((a, b) => b.value.v - a.value.v);
  const total = sorted.reduce((t, p) => t + p.value.v, 0);
  const big = sorted.filter((p) => p.value.v / total >= minShare);
  const small = sorted.filter((p) => p.value.v / total < minShare);
  if (small.length < 2) return sorted;
  const rest: Slice = {
    id: `weitere-${small.map((s) => s.id).join('-')}`,
    label: foldLabel(small.length),
    short: foldLabel(small.length),
    value: sumValues(
      small.map((s) => s.value),
      year,
    ),
    members: small,
    drill: true,
  };
  return [...big, rest];
}

/** short names for labels on the donut; the full name stays in the list, the table and the screen-reader label */
const AREA_SHORT: Record<string, string> = {
  '01': 'Verwaltung',
  '02': 'Sicherheit und Ordnung',
  '03': 'Schulen',
  '04': 'Kultur',
  '05': 'Soziales',
  '06': 'Kinder, Jugend, Familie',
  '08': 'Sport',
  '09': 'Stadtplanung',
  '10': 'Bauen und Wohnen',
  '11': 'Ver- und Entsorgung',
  '12': 'Straßen und ÖPNV',
  '13': 'Natur und Grün',
  '14': 'Umweltschutz',
  '15': 'Wirtschaft',
  '16': 'Finanzwirtschaft',
  '17': 'Stiftungen',
};

export function areaSlices(year = YEAR): Slice[] {
  return areas().map((a) => ({
    id: a.id,
    label: cleanName(a.name),
    short: AREA_SHORT[a.id] ?? cleanName(a.name),
    value: must(areaTotals(a.id, year).aufwendungen, `Aufwendungen ${a.id}`),
    drill: products(a.id).length > 1,
    finance: a.id === FINANCE_AREA,
  }));
}

export function productSlices(areaId: string, year = YEAR): Slice[] {
  return products(areaId)
    .map((p) => ({ p, v: areaTotals(p.id, year).aufwendungen }))
    .filter((x): x is { p: (typeof x)['p']; v: Value } => !!x.v)
    .map(({ p, v }) => ({ id: p.id, label: cleanName(p.name), short: cleanName(p.name), value: v, drill: false }));
}

/** Aufwendungen by kind (Ergebnisplan rows of the Gesamtplan) */
const KIND_ROWS: Array<{ rows: string[]; label: string; help: string }> = [
  { rows: ['15'], label: 'Transferaufwendungen', help: 'Geld, das die Stadt an andere weiterreicht, ohne eine Gegenleistung zu bekommen: zum Beispiel die Kreisumlage an den Rhein-Kreis Neuss, Hilfen zur Erziehung oder Zuschüsse an Kita-Träger.' },
  { rows: ['11'], label: 'Personal', help: 'Gehälter und Sozialabgaben der Beschäftigten der Stadt.' },
  { rows: ['13'], label: 'Sach- und Dienstleistungen', help: 'Was die Stadt einkauft oder beauftragt: Energie, Unterhaltung von Gebäuden und Straßen, Dienstleister. Bis 2026 gehörten dazu auch die Stadtbetriebe.' },
  { rows: ['16'], label: 'Sonstige Aufwendungen', help: 'Alles, was in keine andere Zeile passt, etwa Mieten, Versicherungen und Geschäftsaufwand.' },
  { rows: ['14'], label: 'Abschreibungen', help: 'Der Wertverlust von Gebäuden, Straßen und Fahrzeugen. Kein Geld fließt, aber das Vermögen wird weniger.' },
  { rows: ['12'], label: 'Versorgung', help: 'Für die Altersversorgung der Beamtinnen und Beamten.' },
  { rows: ['20'], label: 'Zinsen', help: 'Zinsen für Kredite und andere Finanzaufwendungen.' },
  { rows: ['24'], label: 'Außerordentliches', help: 'Aufwendungen, die nur selten vorkommen.' },
];

export function kindSlices(year = YEAR): Slice[] {
  return KIND_ROWS.map((k) => ({
    id: `art-${k.rows.join('-')}`,
    label: k.label,
    short: k.label,
    value: must(sumRows('gesamt', k.rows, year), k.label),
    drill: false,
    help: k.help,
  }));
}

/** the history of one area (or product): Aufwendungen and Zuschussbedarf per year */
export function areaHistory(id: string) {
  return yearsOf(id).map((y) => {
    const t = areaTotals(id, y);
    return { year: y, aufwendungen: t.aufwendungen, ergebnis: t.ergebnis };
  });
}

/* ---------- Takt 3: woher es kommt ---------- */

const INCOME_KINDS: Array<{ rows: string[]; label: string; help: string }> = [
  { rows: ['1'], label: 'Steuern', help: 'Vor allem Gewerbesteuer, Grundsteuer und der Anteil der Stadt an der Einkommen- und Umsatzsteuer.' },
  { rows: ['2'], label: 'Zuwendungen', help: 'Geld von Land und Bund: vor allem die Schlüsselzuweisungen des Landes, dazu Zuschüsse für bestimmte Aufgaben.' },
  { rows: ['4', '5'], label: 'Gebühren und Entgelte', help: 'Was Bürgerinnen, Bürger und Firmen für Leistungen der Stadt bezahlen: Müllabfuhr, Kita-Beiträge, Eintritte, Mieten.' },
  { rows: ['7'], label: 'Sonstige Erträge', help: 'Zum Beispiel Konzessionsabgaben, Bußgelder und Erträge aus Grundstücksverkäufen.' },
  { rows: ['6'], label: 'Kostenerstattungen', help: 'Andere erstatten der Stadt Kosten, die sie für sie übernimmt.' },
  { rows: ['19'], label: 'Finanzerträge', help: 'Zinsen und Gewinnausschüttungen, etwa von städtischen Beteiligungen.' },
  { rows: ['3', '8', '9', '23'], label: 'Übrige', help: 'Sonstige Transfererträge, aktivierte Eigenleistungen, Bestandsveränderungen und außerordentliche Erträge.' },
];

export function incomeSlices(year = YEAR): Slice[] {
  return INCOME_KINDS.map((k) => ({
    id: `ein-${k.rows.join('-')}`,
    label: k.label,
    short: k.label,
    value: must(sumRows('gesamt', k.rows, year), k.label),
    drill: false,
    help: k.help,
  }));
}

export const rates = () => taxRates();

/* ---------- Takt 4: die Schere ---------- */

export interface YearRow {
  year: number;
  status: Status;
  ertraege: Value;
  aufwendungen: Value;
  ergebnis: Value;
  gma: Value | null;
  nachGMA: Value | null;
  flags: Flag[];
}

export function years(): YearRow[] {
  return yearsOf('gesamt').map((y) => {
    const t = totals(y);
    const ertraege = must(t.ertraege, `Erträge ${y}`);
    const aufwendungen = must(t.aufwendungen, `Aufwendungen ${y}`);
    const ergebnis = must(t.ergebnis, `Ergebnis ${y}`);
    // the Stadtbetriebe rows are not part of the totals' rows but the break concerns every comparison across it
    const breakFlags = y === SERIES_BREAK ? ['4', '5', '11', '13'].flatMap((r) => value('gesamt', 'e', r, y)?.flags ?? []) : [];
    return {
      year: y,
      status: ergebnis.src.s,
      ertraege,
      aufwendungen,
      ergebnis,
      gma: t.globalerMinderaufwand,
      nachGMA: t.ergebnisNachGMA,
      flags: uniqFlags(flagsOf(ertraege, aufwendungen, ergebnis, t.globalerMinderaufwand, t.ergebnisNachGMA), breakFlags),
    };
  });
}

/** what earlier budgets planned for the Jahresergebnis (row 26) of later years */
export function ghosts(): Array<{ budget: number; ref: Ref; points: Array<{ year: number; v: number }> }> {
  return [YEAR - 3, YEAR - 2, YEAR - 1]
    .map((b) => ({ b, p: plannedThen(b) }))
    .filter((x) => x.p?.e['26'])
    .map(({ b, p }) => ({
      budget: b,
      ref: p.ref,
      points: Object.entries(p.e['26'])
        .map(([y, v]) => ({ year: Number(y), v }))
        .sort((a, b) => a.year - b.year),
    }));
}

/* ---------- Takt 5: die Folgen ---------- */

export const equityPoints = () => equity();
export const debtPoints = () => debt();
export const limits = () => {
  const now = quote('liquiditaetskredite-hoechstbetrag-2027');
  const before = quote('liquiditaetskredite-hoechstbetrag-bisher');
  const [nowKey, nowVal] = Object.entries(now.values)[0];
  const [beforeKey, beforeVal] = Object.entries(before.values)[0];
  return [
    { key: beforeKey.replace('-', '–'), cents: beforeVal.cents, printed: beforeVal.printed, ref: before.ref, verbatim: before.verbatim },
    { key: nowKey, cents: nowVal.cents, printed: nowVal.printed, ref: now.ref, verbatim: now.verbatim },
  ];
};
export { flagObjects };

/* ---------- Takt 6: was gebaut wird ---------- */

export const allMeasures = (): Measure[] => measuresOf();
export const out = (m: Measure, y = YEAR) => m.out[y] ?? 0;
export const inn = (m: Measure, y = YEAR) => m.in[y] ?? 0;

export { quote, population, sumRows, value, site };
export type { Value, Flag, Status, Ref, Measure };
