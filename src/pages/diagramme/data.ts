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
  taxes,
  taxYears,
  keyAllocation,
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
  { rows: ['15'], label: 'Zahlungen an andere', help: 'Geld, das die Stadt an andere weiterreicht, ohne eine Gegenleistung zu bekommen: zum Beispiel die Kreisumlage an den Rhein-Kreis Neuss, Hilfen zur Erziehung oder Zuschüsse an Kita-Träger. Im Haushalt: Transferaufwendungen.' },
  { rows: ['11'], label: 'Personal', help: 'Gehälter und Sozialabgaben der Beschäftigten der Stadt.' },
  { rows: ['13'], label: 'Einkäufe und Aufträge', help: 'Was die Stadt einkauft oder beauftragt: Energie, Unterhaltung von Gebäuden und Straßen, Dienstleister. Bis 2026 gehörten dazu auch die Stadtbetriebe. Im Haushalt: Aufwendungen für Sach- und Dienstleistungen.' },
  { rows: ['16'], label: 'Sonstiges', help: 'Alles, was in keine andere Zeile passt, etwa Mieten, Versicherungen und Bürokosten. Im Haushalt: sonstige ordentliche Aufwendungen.' },
  { rows: ['14'], label: 'Wertverlust', help: 'Gebäude, Straßen und Fahrzeuge verlieren jedes Jahr an Wert. Dafür fließt kein Geld, aber das Vermögen der Stadt wird weniger. Im Haushalt: Abschreibungen.' },
  { rows: ['12'], label: 'Pensionen', help: 'Für die Altersversorgung der Beamtinnen und Beamten. Im Haushalt: Versorgungsaufwendungen.' },
  { rows: ['20'], label: 'Zinsen', help: 'Zinsen für Kredite und ähnliche Kosten. Im Haushalt: Zinsen und sonstige Finanzaufwendungen.' },
  { rows: ['24'], label: 'Einmaliges', help: 'Ausgaben, die nur selten vorkommen. Im Haushalt: außerordentliche Aufwendungen.' },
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

/*
 * The flow of Takt 3: who pays the city, as each budget PLANNED it for its own year (Ansatz). The tax table and the
 * Schlüsselzuweisungen exist only as Ansatz, so everything they are set against is an Ansatz too: for the draft year
 * the Gesamtergebnisplan of the draft, for earlier years the plan of that year's own budget (plannedThen) – never an Ist.
 */
export type Cat = 'gap' | 'steuern' | 'zuwendungen' | 'gebuehren' | 'uebrige';
export const CAT_LABEL: Record<Cat, string> = {
  gap: 'Minus',
  steuern: 'Steuern',
  zuwendungen: 'Zuweisungen',
  gebuehren: 'Gebühren',
  uebrige: 'Übrige',
};
export type Pic = 'gap' | 'factory' | 'payslip' | 'house' | 'trolley' | 'levy' | 'land' | 'grant' | 'ticket' | 'coins';
export interface FlowPart {
  label: string;
  cat: Cat;
  value: Value;
}
export interface FlowSource {
  id: string;
  /** who pays (or: where it comes from) */
  payer: string;
  /** what it is called in the budget */
  what: string;
  pic: Pic;
  /** how it is raised in general – not who bears it in the end */
  who: string;
  /** the streams; one per category it lands in */
  parts: FlowPart[];
  /** the pieces it is made of, for the detail */
  items: Array<{ label: string; value: Value }>;
  value: Value;
  /** which Hebesatz belongs to it */
  rate?: 'grundsteuerB' | 'gewerbesteuer';
  /** rows of the Ergebnisplan to split by area (only for the draft year, where the areas carry the same Ansatz) */
  byArea?: string[];
}
export interface FlowYear {
  year: number;
  status: Status;
  ertraege: Value;
  aufwendungen: Value;
  /** Aufwendungen minus Erträge; null when the plan has no gap */
  gap: Value | null;
  sources: FlowSource[];
  cats: Array<{ id: Cat; value: Value }>;
}

const SMALL_TAXES = ['vergnuegungTanz', 'vergnuegungSpiel', 'wettbuero', 'hundesteuer', 'zweitwohnung'];

const combine = (vals: Value[], src = vals[0].src): Value => ({
  v: vals.reduce((t, x) => t + x.v, 0),
  year: vals[0].year,
  src,
  flags: uniqFlags(...vals.map((x) => x.flags)),
});

/** Ansatz of rows of the Gesamtergebnisplan as the budget of `year` planned them */
function ansatz(year: number, rows: string[]): Value {
  if (year === YEAR) return must(sumRows('gesamt', rows, year), `Zeilen ${rows.join(',')} ${year}`);
  const p = must(plannedThen(year), `Plan ${year}`);
  const s = must(taxes(year), `Steuern ${year}`).src.s;
  return { v: rows.reduce((t, r) => t + (p.e[r]?.[year] ?? 0), 0), year, src: { ...p.ref, s }, flags: [] };
}

const ROW_LABEL: Record<string, string> = {
  '3': 'Sonstige Transfererträge',
  '4': 'Öffentlich-rechtliche Leistungsentgelte (Gebühren)',
  '5': 'Privatrechtliche Leistungsentgelte',
  '6': 'Kostenerstattungen und Kostenumlagen',
  '7': 'Sonstige ordentliche Erträge',
  '8': 'Aktivierte Eigenleistungen',
  '9': 'Bestandsveränderungen',
  '19': 'Finanzerträge',
  '23': 'Außerordentliche Erträge',
};
const rowItems = (year: number, rows: string[]) => rows.map((r) => ({ label: ROW_LABEL[r], value: ansatz(year, [r]) }));

export const flowYears = () => taxYears().filter((y) => !!keyAllocation(y) && !!plannedThen(y));

export function flow(year: number): FlowYear {
  const t = must(taxes(year), `Steuern ${year}`);
  const tax = (key: string) => must(t.items.find((i) => i.key === key), `${key} ${year}`);
  const ka = must(keyAllocation(year), `Schlüsselzuweisungen ${year}`);
  const grants = ansatz(year, ['2']);
  const kompensation = tax('kompensation');
  const zweck: Value = { v: grants.v - ka.v, year, src: grants.src, flags: uniqFlags(grants.flags, ka.flags) };
  const ertraege = ansatz(year, ['10', '19', '23']);
  const aufwendungen = ansatz(year, ['17', '20', '24']);
  const restRows = ['6', '7', '19', '3', '8', '9', '23'];
  const fees = ansatz(year, ['4', '5']);
  const rest = ansatz(year, restRows);

  const one = (label: string, cat: Cat, value: Value): FlowPart[] => [{ label, cat, value }];
  const small = SMALL_TAXES.map(tax);
  /** the largest of the small taxes this year names the group, so the label does not suggest a weighting of its own */
  const largestSmall = [...small].sort((a, b) => b.value.v - a.value.v)[0];
  const grund = [tax('grundsteuerA'), tax('grundsteuerB')];

  const sources: FlowSource[] = [
    {
      id: 'gewerbe',
      payer: 'Unternehmen',
      what: 'Gewerbesteuer',
      pic: 'factory',
      who: 'Gewerbebetriebe in Grevenbroich zahlen sie auf ihren Gewerbeertrag, vereinfacht: auf ihren Gewinn. Wie hoch sie ist, hängt vom Hebesatz ab, den der Rat beschließt.',
      parts: one('Gewerbesteuer', 'steuern', tax('gewerbesteuer').value),
      items: [{ label: 'Gewerbesteuer', value: tax('gewerbesteuer').value }],
      value: tax('gewerbesteuer').value,
      rate: 'gewerbesteuer',
    },
    {
      id: 'est',
      payer: 'Lohn, Einkommen',
      what: 'Anteil Einkommensteuer',
      pic: 'payslip',
      who: 'Von der Lohn- und Einkommensteuer, die Menschen in Grevenbroich zahlen, bekommen die Gemeinden einen gesetzlich festgelegten Anteil. Die Stadt legt den Satz nicht selbst fest.',
      parts: one('Anteil Einkommensteuer', 'steuern', tax('einkommensteuer').value),
      items: [{ label: tax('einkommensteuer').label, value: tax('einkommensteuer').value }],
      value: tax('einkommensteuer').value,
    },
    {
      id: 'grund',
      payer: 'Grundbesitz',
      what: 'Grundsteuer',
      pic: 'house',
      who: 'Eigentümerinnen und Eigentümer von Grundstücken zahlen sie: Grundsteuer A für Land- und Forstwirtschaft, Grundsteuer B für alle anderen Grundstücke. Wer sie am Ende trägt, etwa über Nebenkosten, zeigt der Haushalt nicht.',
      parts: one('Grundsteuer', 'steuern', combine(grund.map((g) => g.value))),
      items: grund.map((g) => ({ label: g.label, value: g.value })),
      value: combine(grund.map((g) => g.value)),
      rate: 'grundsteuerB',
    },
    {
      id: 'ust',
      payer: 'Einkäufe',
      what: 'Anteil Umsatzsteuer',
      pic: 'trolley',
      who: 'Umsatzsteuer fällt beim Kaufen von Waren und Dienstleistungen an. Einen Teil davon bekommen die Gemeinden, nach einem gesetzlichen Schlüssel verteilt.',
      parts: one('Anteil Umsatzsteuer', 'steuern', tax('umsatzsteuer').value),
      items: [{ label: tax('umsatzsteuer').label, value: tax('umsatzsteuer').value }],
      value: tax('umsatzsteuer').value,
    },
    {
      id: 'klein',
      payer: 'Kleinere Steuern',
      what: `${largestSmall.label.replace(/\s+für\s.*$/, '')} u. a.`,
      pic: 'levy',
      who: 'Steuern, die die Stadt selbst erhebt: Vergnügungssteuer, Hundesteuer, Wettbürosteuer und Zweitwohnungssteuer. Welche wie viel bringt, steht in der Aufstellung.',
      parts: one('Kleinere Steuern', 'steuern', combine(small.map((x) => x.value))),
      items: small.map((x) => ({ label: x.label, value: x.value })),
      value: combine(small.map((x) => x.value)),
    },
    {
      id: 'land',
      payer: 'Land NRW',
      what: 'Zuweisungen, Ausgleich',
      pic: 'land',
      who: 'Das Land verteilt nach dem Gemeindefinanzierungsgesetz jedes Jahr Geld an die Gemeinden. Die Schlüsselzuweisungen darf die Stadt frei verwenden. Die Kompensationsleistungen zählen im Haushalt zu den Steuern.',
      parts: [
        { label: 'Kompensationsleistungen', cat: 'steuern', value: kompensation.value },
        { label: 'Schlüsselzuweisungen', cat: 'zuwendungen', value: ka },
      ],
      items: [
        { label: 'Schlüsselzuweisungen', value: ka },
        { label: kompensation.label, value: kompensation.value },
      ],
      value: combine([kompensation.value, ka]),
    },
    {
      id: 'zweck',
      payer: 'Land und Bund',
      what: 'Zuschüsse für Aufgaben',
      pic: 'grant',
      who: 'Zuwendungen, die an eine bestimmte Aufgabe gebunden sind, vor allem für Kitas. Gezeigt sind alle Zuwendungen ohne die Schlüsselzuweisungen.',
      parts: one('Zuschüsse für Aufgaben', 'zuwendungen', zweck),
      items: [
        { label: 'Zuwendungen insgesamt', value: grants },
        { label: 'davon Schlüsselzuweisungen (abgezogen)', value: ka },
      ],
      value: zweck,
      byArea: ['2'],
    },
    {
      id: 'gebuehren',
      payer: 'Nutzende',
      what: 'Gebühren und Entgelte',
      pic: 'ticket',
      who: 'Wer eine Leistung der Stadt nutzt, bezahlt dafür: etwa Müllabfuhr und Straßenreinigung, Elternbeiträge, Eintritte oder Mieten.',
      parts: one('Gebühren und Entgelte', 'gebuehren', fees),
      items: rowItems(year, ['4', '5']),
      value: fees,
      byArea: ['4', '5'],
    },
    {
      id: 'rest',
      payer: 'Andere',
      what: 'Erstattungen und Übriges',
      pic: 'coins',
      who: 'Andere Stellen erstatten der Stadt Kosten. Dazu kommen Konzessionsabgaben, Zinsen und Gewinnausschüttungen, Bußgelder und Weiteres.',
      parts: one('Erstattungen und Übriges', 'uebrige', rest),
      items: rowItems(year, restRows).filter((i) => i.value.v !== 0),
      value: rest,
    },
  ];

  const sum = sources.reduce((s, x) => s + x.value.v, 0);
  if (sum !== ertraege.v) throw new Error(`Quellen ${year} ergeben ${sum}, Erträge sind ${ertraege.v}`);
  const taxSum = sources.flatMap((x) => x.parts).filter((p) => p.cat === 'steuern').reduce((s, p) => s + p.value.v, 0);
  if (taxSum !== ansatz(year, ['1']).v) throw new Error(`Steuern ${year} passen nicht`);

  const d = aufwendungen.v - ertraege.v;
  const gap: Value | null = d > 0 ? { v: d, year, src: ertraege.src, flags: uniqFlags(ertraege.flags, aufwendungen.flags) } : null;
  const order: Cat[] = ['steuern', 'zuwendungen', 'gebuehren', 'uebrige'];
  const cats = order.map((id) => {
    const ps = sources.flatMap((x) => x.parts).filter((p) => p.cat === id);
    return { id, value: combine(ps.map((p) => p.value), ps[0].value.src) };
  });
  return { year, status: t.src.s, ertraege, aufwendungen, gap, sources, cats };
}

/** a row of the draft year split by area, largest first (Zuwendungen without the Schlüsselzuweisungen of the finance area) */
export function sourceByArea(src: FlowSource, year = YEAR) {
  if (!src.byArea || year !== YEAR) return [];
  const ka = src.id === 'zweck' ? must(keyAllocation(year), 'Schlüsselzuweisungen') : null;
  return areas()
    .map((a) => {
      const v = sumRows(a.id, src.byArea!, year);
      if (!v) return null;
      const less = ka && a.id === FINANCE_AREA ? ka.v : 0;
      return { id: a.id, label: AREA_SHORT[a.id] ?? cleanName(a.name), value: { ...v, v: v.v - less } as Value };
    })
    .filter((x): x is { id: string; label: string; value: Value } => !!x && x.value.v > 0)
    .sort((a, b) => b.value.v - a.value.v);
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
/**
 * The Höchstbeträge of the Liquiditätskredite, year by year as the Vorbericht lists them: each with the span of years
 * it applied to (from the verified quote's keys, "2023-2026" → 2023 to 2026).
 */
export const limits = () =>
  ['liquiditaetskredite-hoechstbetrag-bisher', 'liquiditaetskredite-hoechstbetrag-2027'].flatMap((id) => {
    const q = quote(id);
    return Object.entries(q.values).map(([key, v]) => {
      const [from, to = from] = key.split('-').map(Number);
      return { id, key: key.replace('-', '–'), from, to, cents: v.cents, printed: v.printed, ref: q.ref, verbatim: q.verbatim };
    });
  });
export { flagObjects };

/* ---------- Takt 6: was gebaut wird ---------- */

export const allMeasures = (): Measure[] => measuresOf();
export const out = (m: Measure, y = YEAR) => m.out[y] ?? 0;
export const inn = (m: Measure, y = YEAR) => m.in[y] ?? 0;

export { quote, population, sumRows, value, site, products };
export type { Value, Flag, Status, Ref, Measure };
