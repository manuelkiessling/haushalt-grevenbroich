/**
 * The only way pages get numbers. Every value comes with its provenance and the flags the page must show with it.
 * Pages must not contain amounts of their own – tests/honesty.test.ts checks that.
 */
import raw from '../generated/site.json';
import type { SiteData, Series, Provenance, Flag, Status, Ref, Measure, TaxKey } from './types.ts';

export type { SiteData, Series, Provenance, Flag, Status, Ref, Measure, TaxKey };
import type { EquityPoint, DebtPoint } from './types.ts';
export type { EquityPoint, DebtPoint };
export const site = raw as unknown as SiteData;

/**
 * Every flag of every value a page reads is recorded here. tests/pages.test.ts renders each page and checks that
 * all of them are visible on it – a page cannot show a flagged number without its explanation.
 */
export const readFlags = new Set<string>();
const note = <T extends { flags: Array<Flag | string> }>(x: T): T => {
  for (const f of x.flags) readFlags.add(typeof f === 'string' ? f : f.id);
  return x;
};

export interface Value {
  /** cents */
  v: number;
  year: number;
  src: Provenance;
  flags: Flag[];
}

export function series(id: string): Series {
  const s = site.series[id];
  if (!s) throw new Error(`unknown series ${id}`);
  return s;
}

/** one cell; null if no source has it */
export function value(id: string, kind: 'e' | 'f', row: string, year: number): Value | null {
  const s = series(id);
  const i = s.years.indexOf(year);
  const src = (kind === 'e' ? s.eSrc : s.fSrc)[year];
  if (i < 0 || !src) return null;
  const v = (kind === 'e' ? s.e : s.f)[row]?.[i] ?? 0; // rows that are 0 throughout are not stored
  return note({ v, year, src, flags: flagsFor(s, kind, row, year) });
}

export function flagsFor(s: Series, kind: 'e' | 'f', row: string, year: number): Flag[] {
  const ids = s.flags.filter((u) => u.kind === kind && u.year === year && (!u.rows || u.rows.includes(row))).map((u) => u.flag);
  return [...new Set(ids)].map((id) => site.flags[id]);
}

/** the years a series has values for (ascending) */
export const yearsOf = (id: string, kind: 'e' | 'f' = 'e') =>
  series(id).years.filter((y) => (kind === 'e' ? series(id).eSrc : series(id).fSrc)[y]);

/** the 16 Produktbereiche, in the budget's order */
export const areas = (): Series[] =>
  Object.values(site.series)
    .filter((s) => s.level === 'bereich')
    .sort((a, b) => a.id.localeCompare(b.id));

/**
 * The areas that provide services. "16 Allgemeine Finanzwirtschaft" holds the big taxes and state grants (income)
 * and above all the Kreisumlage (expenses) – no service of the city's own (docs/kleingedrucktes.md).
 */
export const FINANCE_AREA = '16';
export const serviceAreas = () => areas().filter((a) => a.id !== FINANCE_AREA);

export const products = (areaId: string): Series[] =>
  Object.values(site.series)
    .filter((s) => s.level === 'produkt' && s.parent === areaId)
    .sort((a, b) => a.id.localeCompare(b.id));

/**
 * Totals as the Vorbericht defines them: all income (ordinary + financial + extraordinary) against all expenses.
 * Each total carries the provenance of the year and every flag on any of its rows.
 */
export function totals(year: number) {
  return {
    ertraege: sumRows('gesamt', INCOME_ROWS, year),
    aufwendungen: sumRows('gesamt', EXPENSE_ROWS, year),
    /** Jahresergebnis before the globaler Minderaufwand */
    ergebnis: value('gesamt', 'e', '26', year),
    globalerMinderaufwand: value('gesamt', 'e', '27', year),
    /** Jahresergebnis after it – what the budget calls the result */
    ergebnisNachGMA: value('gesamt', 'e', '28', year),
  };
}

/** Ergebnisplan rows that add up to all income (ordinary, financial, extraordinary) – same numbering in Gesamt- and Teilplänen */
export const INCOME_ROWS = ['10', '19', '23'];
/** … and to all expenses */
export const EXPENSE_ROWS = ['17', '20', '24'];

/** sum of rows of one series, with the year's provenance and every flag on any of the rows; null if a row has no source */
export function sumRows(id: string, rows: string[], year: number): Value | null {
  const vs = rows.map((r) => value(id, 'e', r, year));
  if (vs.some((v) => !v)) return null;
  const flags = [...new Map(vs.flatMap((v) => v!.flags).map((f) => [f.id, f])).values()];
  return { v: vs.reduce((t, x) => t + x!.v, 0), year, src: vs[0]!.src, flags };
}

/**
 * One Produktbereich (or Produktgruppe/Produkt) in one year, the way every page compares areas:
 * before internal cost allocation (ILV, rows 27–28 of the Teilplan), so the areas add up to the Gesamtplan.
 * `ergebnis` is row 26: negative = the area costs more than it earns (its Zuschussbedarf is −ergebnis).
 */
export function areaTotals(id: string, year: number) {
  return {
    ertraege: sumRows(id, INCOME_ROWS, year),
    aufwendungen: sumRows(id, EXPENSE_ROWS, year),
    ergebnis: value(id, 'e', '26', year),
  };
}

/** population for per-capita figures: the year's own, or the latest published for later years */
export function population(year: number): { value: number; year: number; latest: boolean } {
  const exact = site.population.find((p) => p.year === year);
  if (exact) return { value: exact.value, year, latest: false };
  const last = site.population.at(-1)!;
  if (year < site.population[0].year) throw new Error(`no population for ${year}`);
  return { value: last.value, year: last.year, latest: true };
}

/**
 * The taxes one by one for a year, as the budget of that year planned them (Ansatz – compare them with Ansatz
 * totals, not with an Ist). Every item carries the table's provenance and flags. null if no budget has the table.
 */
export function taxes(year: number) {
  const t = site.taxes.find((x) => x.year === year);
  if (!t) return null;
  const flags = flagObjects(t.flags);
  note({ flags });
  return {
    year,
    src: t.src,
    flags,
    items: t.items.map((i) => ({ key: i.key, label: i.label, value: { v: i.v, year, src: t.src, flags } as Value })),
  };
}
export const taxYears = () => site.taxes.map((t) => t.year);

/** Schlüsselzuweisungen of the Land for a year (Ansatz of that year's budget) */
export function keyAllocation(year: number): Value | null {
  const k = site.keyAllocation.find((x) => x.year === year);
  return k ? note({ v: k.v, year, src: k.src, flags: flagObjects(k.flags) }) : null;
}

/** cents per inhabitant, in cents */
export const perCapita = (cents: number, year: number) => Math.round(cents / population(year).value);

export function sourceTitle(doc: string): string {
  return site.sources[doc]?.title ?? doc;
}

/** "Entwurf 2027", "Haushalt 2026", "Abschluss 2023" – for tables and running text; the full title goes in the label */
export function sourceShort(doc: string): string {
  return sourceTitle(doc)
    .replace(/\s*\(.*\)\s*$/, '')
    .replace(/^Haushaltsentwurf/, 'Entwurf')
    .replace(/^Haushaltsplan/, 'Haushalt')
    .replace(/^Jahresabschluss/, 'Abschluss');
}

/** link to the original PDF, opened at the page */
export function sourceUrl(ref: Ref | { doc: string }): string {
  const s = site.sources[ref.doc];
  if (!s) throw new Error(`unknown source ${ref.doc}`);
  return 'page' in ref && /\.pdf$/i.test(s.url) ? `${s.url}#page=${ref.page}` : s.url;
}

export const STATUS_LABEL: Record<Status, string> = {
  ist: 'abgerechnet',
  'ist-vorlaeufig': 'vorläufig abgerechnet',
  stichtag: 'Stand am Stichtag',
  beschlossen: 'beschlossen',
  entwurf: 'Entwurf',
  planung: 'Vorausschau',
};

export const STATUS_HELP: Record<Status, string> = {
  ist: 'tatsächlich eingenommen und ausgegeben, laut Jahresabschluss (im Haushalt: Ist)',
  'ist-vorlaeufig': 'abgerechnet, aber der Jahresabschluss ist noch nicht geprüft oder nicht veröffentlicht',
  stichtag: 'Stand an einem Tag im laufenden Jahr: kein Wert zum Jahresende und nicht abgerechnet',
  beschlossen: 'vom Rat für dieses Jahr beschlossen',
  entwurf: 'Vorschlag der Verwaltung, noch nicht beschlossen',
  planung: 'Planung der Verwaltung für die folgenden Jahre, kein Beschluss',
};

/** the year of a structural break that comparisons across must mention (Stadtbetriebe) */
export const SERIES_BREAK = 2027;

/** investment measures of the current budget (all, or of one product) */
export const measuresOf = (produkt?: string): Measure[] => site.measures.filter((m) => !produkt || m.produkt === produkt).map(note);

/** equity (reserves) at the end of each year */
export const equity = (): EquityPoint[] => site.equity.map(note);

/** debt at the reference days the budgets report */
export const debt = (): DebtPoint[] => site.debt.map(note);

/** flag objects for ids (measures, equity and debt points carry ids) */
export const flagObjects = (ids: string[]): Flag[] => ids.map((id) => site.flags[id]);

/** what an earlier budget planned for the city's Ergebnisplan (row → year → cents) */
export const plannedThen = (budgetYear: number) => site.plannedThen[budgetYear];

/** Hebesätze set by each budget for its own year */
export const taxRates = () => site.taxRates;

/** a figure quoted from the running text of a source (verified to stand there verbatim); show it with its source */
export function quote(id: string) {
  const q = site.quotes[id];
  if (!q) throw new Error(`unknown quote ${id}`);
  return q;
}
