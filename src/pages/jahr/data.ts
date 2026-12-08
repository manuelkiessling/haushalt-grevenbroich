/**
 * The calendar arithmetic of this page. Every amount comes from src/data/site.ts; here it is only turned into days.
 *
 * - One year of Aufwendungen (Ergebnisplan, totals() as in the Vorbericht) is spread evenly over the days of the year.
 * - Whole days are handed out with apportion() (largest remainder), so the days add up exactly to the year.
 * - Erträge cover the first days; the rest are the "red days" (the deficit). The globaler Minderaufwand is shown
 *   as its own stretch between the two, so the page can show the result before and after it.
 */
import {
  site,
  totals,
  areas,
  products,
  value,
  population,
  perCapita,
  plannedThen,
  sumRows,
  areaTotals,
  debt,
  measuresOf,
  quote,
  INCOME_ROWS,
  EXPENSE_ROWS,
  type Value,
  type Series,
  type Flag,
  type Provenance,
  type Measure,
} from '../../data/site.ts';
import { apportion, unitsOf } from '../../lib/scale.ts';

export const YEAR = site.budgetYear;
export const FIRST_AREA_YEAR = 2022;

export const EXP_ROWS = EXPENSE_ROWS;
export const INC_ROWS = INCOME_ROWS;

export const daysIn = (y: number) => (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 366 : 365);
/** the date of day `i` (0-based) of year y */
export const dateOf = (y: number, i: number) => new Date(y, 0, 1 + i);

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const MONTHS_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
export const weekday = (d: Date) => WEEKDAYS[d.getDay()];
export const shortDate = (d: Date) => `${d.getDate()}. ${MONTHS_SHORT[d.getMonth()]}`;

const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dec1 = (n: number) => nf1.format(n);
export const dec2 = (n: number) => nf2.format(n);
export const days = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

/** a fraction of days as "21 Tage und 5 Stunden" */
export function daysHours(d: number): string {
  let whole = Math.floor(d);
  let h = Math.round((d - whole) * 24);
  if (h === 24) {
    whole++;
    h = 0;
  }
  if (whole === 0) return h === 0 ? 'weniger als eine Stunde' : `${h} ${h === 1 ? 'Stunde' : 'Stunden'}`;
  return h === 0 ? days(whole) : `${days(whole)}, ${h} Std.`;
}

export const uniqueFlags = (...lists: Flag[][]): Flag[] => [...new Map(lists.flat().map((f) => [f.id, f])).values()];

/**
 * How a year's days split: covered by Erträge, covered only by the globaler Minderaufwand (an assumption), and the
 * red days left over after it. Without the Minderaufwand, its days are red as well.
 */
export interface YearSplit {
  year: number;
  days: number;
  /** cents per day */
  perDay: number;
  covered: number;
  gmaDays: number;
  red: number;
  /** surplus years: days the Erträge reach beyond 31 December (rounded) */
  buffer: number;
  /** same, after the Minderaufwand (it only ever adds) */
  bufferAfter: number;
  /** exact (unrounded) days */
  exact: { covered: number; gma: number; red: number };
}

export function split(year: number, E: number, A: number, gma: number): YearSplit {
  const D = daysIn(year);
  const perDay = A / D;
  const g = Math.max(0, gma);
  if (E >= A) {
    return {
      year,
      days: D,
      perDay,
      covered: D,
      gmaDays: 0,
      red: 0,
      buffer: unitsOf(E - A, perDay),
      bufferAfter: unitsOf(E - A + g, perDay),
      exact: { covered: E / perDay, gma: 0, red: 0 },
    };
  }
  const deficit = A - E;
  const after = Math.max(0, deficit - g);
  const gmaPart = deficit - after;
  const { counts } = apportion([E, gmaPart, after], D);
  return {
    year,
    days: D,
    perDay,
    covered: counts[0],
    gmaDays: counts[1],
    red: counts[2],
    buffer: 0,
    bufferAfter: after === 0 ? unitsOf(g - deficit, perDay) : 0,
    exact: { covered: E / perDay, gma: gmaPart / perDay, red: after / perDay },
  };
}

export type Mode = 'vor' | 'nach';
/** first red day (0-based index), or null if the year has none in this mode */
export function firstRed(s: YearSplit, mode: Mode): number | null {
  const red = mode === 'vor' ? s.gmaDays + s.red : s.red;
  return red > 0 ? s.days - red : null;
}
export const redCount = (s: YearSplit, mode: Mode) => (mode === 'vor' ? s.gmaDays + s.red : s.red);
export const bufferOf = (s: YearSplit, mode: Mode) => (mode === 'vor' ? s.buffer : s.bufferAfter);

// ---------------------------------------------------------------- the budget year

export function budgetYear() {
  const t = totals(YEAR);
  const A = t.aufwendungen!;
  const E = t.ertraege!;
  const gma = t.globalerMinderaufwand!;
  const s = split(YEAR, E.v, A.v, gma.v);
  const pop = population(YEAR);
  return {
    t,
    A,
    E,
    ergebnis: t.ergebnis!,
    gma,
    nach: t.ergebnisNachGMA!,
    s,
    perDay: s.perDay,
    perHead: perCapita(s.perDay, YEAR),
    pop,
  };
}

// ---------------------------------------------------------------- areas as stretches of days

/** at most seven categorical colours (validated with the dataviz validator, light mode, no red), then gray */
export const PALETTE = ['#1f5fa8', '#d49a00', '#6b4fbb', '#007450', '#e0701f', '#d062a6', '#4aa3df'];
/** text colour on each palette colour (≥ 4.5:1) */
export const ON_PALETTE = ['#ffffff', '#15191e', '#ffffff', '#ffffff', '#15191e', '#15191e', '#15191e'];
export const REST_COLOR = '#9aa1ab';
export const REST_ID = 'rest';

export interface Stretch {
  /** area id, or REST_ID for the gray group */
  id: string;
  name: string;
  short: string;
  color: string;
  on: string;
  /** areas in this stretch (one, or the small ones) */
  areas: Array<{ area: Series; exp: Value; days: number; start: number }>;
  exp: number;
  days: number;
  /** first day index */
  start: number;
}

const SHORT: Record<string, string> = {
  '01': 'Innere Verwaltung',
  '02': 'Sicherheit und Ordnung',
  '03': 'Schulen',
  '05': 'Soziale Leistungen',
  '06': 'Kinder, Jugend, Familie',
  '12': 'Straßen, ÖPNV',
  '16': 'Finanzwirtschaft',
};
/** the budget prints one name with a trailing comma */
export const areaName = (a: Series) => a.name.replace(/,\s*$/, '');
export const shortName = (a: Series) => SHORT[a.id] ?? areaName(a);

export function stretches(year = YEAR): { list: Stretch[]; byDay: string[]; areaDays: Map<string, { days: number; start: number; stretch: string }> } {
  const D = daysIn(year);
  const rows = areas()
    .map((area) => ({ area, exp: areaTotals(area.id, year).aufwendungen! }))
    .filter((r) => r.exp)
    .sort((a, b) => b.exp.v - a.exp.v);
  const { counts } = apportion(
    rows.map((r) => r.exp.v),
    D,
  );
  const named = rows.slice(0, PALETTE.length);
  const rest = rows.slice(PALETTE.length);
  const list: Stretch[] = [];
  let day = 0;
  const byDay: string[] = [];
  const areaDays = new Map<string, { days: number; start: number; stretch: string }>();
  const place = (r: (typeof rows)[number], i: number, stretch: string) => {
    const d = counts[i];
    const start = day;
    for (let k = 0; k < d; k++) byDay.push(r.area.id);
    day += d;
    areaDays.set(r.area.id, { days: d, start, stretch });
    return { area: r.area, exp: r.exp, days: d, start };
  };
  named.forEach((r, i) => {
    const start = day;
    const a = place(r, i, r.area.id);
    list.push({ id: r.area.id, name: areaName(r.area), short: shortName(r.area), color: PALETTE[i], on: ON_PALETTE[i], areas: [a], exp: r.exp.v, days: a.days, start });
  });
  const start = day;
  const restAreas = rest.map((r, j) => place(r, PALETTE.length + j, REST_ID));
  list.push({
    id: REST_ID,
    name: `Übrige ${rest.length} Bereiche`,
    short: 'Übrige',
    color: REST_COLOR,
    on: '#15191e',
    areas: restAreas,
    exp: rest.reduce((t, r) => t + r.exp.v, 0),
    days: day - start,
    start,
  });
  return { list, byDay, areaDays };
}

// ---------------------------------------------------------------- history

export interface HistoryYear {
  year: number;
  A: Value;
  E: Value;
  ergebnis: Value;
  gma: Value;
  nach: Value;
  s: YearSplit;
  status: Provenance['s'];
  flags: Flag[];
  /** what earlier budgets expected for this year */
  earlier: Array<{ budget: number; ansatz: boolean; s: YearSplit; ergebnis: number; nach: number; ref: { doc: string; page: number } }>;
}

export function history(from = 2019, to = 2030): HistoryYear[] {
  const out: HistoryYear[] = [];
  for (let y = from; y <= to; y++) {
    const t = totals(y);
    if (!t.aufwendungen || !t.ertraege || !t.ergebnis || !t.ergebnisNachGMA) continue;
    const gma = t.globalerMinderaufwand ?? { ...t.ergebnis, v: 0, flags: [] };
    const s = split(y, t.ertraege.v, t.aufwendungen.v, gma.v);
    const earlier: HistoryYear['earlier'] = [];
    for (const b of [2024, 2025, 2026]) {
      if (b >= YEAR || b > y) continue;
      // the year's own Ansatz is the number shown for a year that is still only planned
      if (b === y && t.aufwendungen.src.s === 'beschlossen') continue;
      const p = plannedThen(b);
      if (!p) continue;
      const get = (r: string) => p.e[r]?.[y];
      const rows = [...INC_ROWS, ...EXP_ROWS];
      if (rows.some((r) => get(r) === undefined && !(r in p.e))) continue;
      if (get('26') === undefined) continue;
      const pe = INC_ROWS.reduce((t, r) => t + (get(r) ?? 0), 0);
      const pa = EXP_ROWS.reduce((t, r) => t + (get(r) ?? 0), 0);
      earlier.push({ budget: b, ansatz: b === y, s: split(y, pe, pa, get('27') ?? 0), ergebnis: get('26')!, nach: get('28') ?? get('26')!, ref: p.ref });
    }
    out.push({
      year: y,
      A: t.aufwendungen,
      E: t.ertraege,
      ergebnis: t.ergebnis,
      gma,
      nach: t.ergebnisNachGMA,
      s,
      status: t.aufwendungen.src.s,
      flags: uniqueFlags(t.aufwendungen.flags, t.ertraege.flags, t.ergebnis.flags, gma.flags, t.ergebnisNachGMA.flags),
      earlier,
    });
  }
  return out;
}

// ---------------------------------------------------------------- one area in detail

export function areaDetail(id: string, perDay: number) {
  const area = areas().find((a) => a.id === id)!;
  const t = areaTotals(id, YEAR);
  const exp = t.aufwendungen!;
  const inc = t.ertraege!;
  /** Ergebnisplan row 26: result before internal allocations (Zuschussbedarf when negative) */
  const net = t.ergebnis!;
  const prods = products(id)
    .map((p) => ({ p, exp: areaTotals(p.id, YEAR).aufwendungen }))
    .filter((x): x is { p: Series; exp: Value } => !!x.exp && x.exp.v > 0)
    .sort((a, b) => b.exp.v - a.exp.v)
    .map((x) => ({ ...x, days: x.exp.v / perDay }));
  const years = area.years.filter((y) => y >= FIRST_AREA_YEAR && area.eSrc[y]);
  const trend = years.map((y) => {
    const a = areaTotals(id, y);
    return { year: y, exp: a.aufwendungen!, net: a.ergebnis! };
  });
  return { area, exp, inc, net, prods, trend };
}

/** reading topics that belong to an area by its products (measures and topic product lists) */
export function readingTopics(id: string, productIds: string[], measureTopics: string[]): string[] {
  const set = new Set(measureTopics);
  for (const [k, t] of Object.entries(site.reading)) if (t.products.some((p) => productIds.includes(p) || p.startsWith(id))) set.add(k);
  // the finance area: its texts are chapters, not products
  if (id === '16') ['kreisumlage', 'steuern'].forEach((k) => set.add(k));
  return [...set].filter((k) => site.reading[k]);
}

// ---------------------------------------------------------------- simple bands: income by kind, expenses by kind, investments

export interface Band {
  id: string;
  name: string;
  value: Value;
  color: string;
  on: string;
  days: number;
  start: number;
}

/** lay parts end to end as whole days (largest remainder), from day `from` on, `units` days in all */
function lay(parts: Array<Omit<Band, 'days' | 'start'>>, units: number, from = 0): Band[] {
  const { counts } = apportion(
    parts.map((p) => p.value.v),
    units,
  );
  let day = from;
  return parts.map((p, i) => {
    const b = { ...p, days: counts[i], start: day };
    day += counts[i];
    return b;
  });
}

/** a neutral ramp for the income calendar: money that comes in is ink, not a category colour */
export const INCOME_TONES = ['#15191e', '#3f4852', '#66707b', '#8d959f', '#b3b9c1', '#d0d4d9'];
const INCOME_ON = ['#ffffff', '#ffffff', '#ffffff', '#15191e', '#15191e', '#15191e'];

/**
 * The year's Erträge by kind (Gesamtergebnisplan rows), laid over exactly the days they cover – the same number of
 * covered days as the expense calendar, so both calendars turn red on the same day.
 */
export function incomeBands(covered: number): Band[] {
  const kinds: Array<[string, string, string[]]> = [
    ['steuern', 'Steuern', ['1']],
    ['zuwendungen', 'Zuwendungen von Land und Bund', ['2']],
    ['entgelte', 'Gebühren und Entgelte', ['4', '5']],
    ['sonstige', 'Sonstige Erträge', ['3', '7', '8', '9', '23']],
    ['erstattungen', 'Kostenerstattungen', ['6']],
    ['finanz', 'Finanzerträge', ['19']],
  ];
  const parts = kinds
    .map(([id, name, rows]) => ({ id, name, value: sumRows('gesamt', rows, YEAR)! }))
    .filter((p) => p.value && p.value.v > 0)
    .sort((a, b) => b.value.v - a.value.v)
    .map((p, i) => ({ ...p, color: INCOME_TONES[i] ?? INCOME_TONES.at(-1)!, on: INCOME_ON[i] ?? '#15191e' }));
  return lay(parts, covered);
}

/** the year's Aufwendungen by kind (Gesamtergebnisplan rows), over the whole year */
export function expenseKindBands(D: number): Band[] {
  const kinds: Array<[string, string, string[]]> = [
    ['transfer', 'Transferaufwendungen', ['15']],
    ['personal', 'Personal', ['11']],
    ['sach', 'Sach- und Dienstleistungen', ['13']],
    ['sonstige', 'Sonstige Aufwendungen', ['16']],
    ['abschreibungen', 'Abschreibungen', ['14']],
    ['versorgung', 'Versorgung (Pensionen)', ['12']],
    ['zinsen', 'Zinsen und Außerordentliches', ['20', '24']],
  ];
  const parts = kinds
    .map(([id, name, rows]) => ({ id, name, value: sumRows('gesamt', rows, YEAR)! }))
    .filter((p) => p.value && p.value.v > 0)
    .sort((a, b) => b.value.v - a.value.v)
    .map((p, i) => ({ ...p, color: PALETTE[i] ?? REST_COLOR, on: ON_PALETTE[i] ?? '#15191e' }));
  return lay(parts, D);
}

/** investments 2027: the Finanzplan total, its largest measures, the rest; measured in days of Aufwendungen */
export function investments(perDay: number, top = 4) {
  const total = value('gesamt', 'f', '30', YEAR)!;
  const all = measuresOf().filter((m) => (m.out[YEAR] ?? 0) > 0);
  const sorted = [...all].sort((a, b) => b.out[YEAR] - a.out[YEAR]);
  const big = sorted.slice(0, top);
  const restValue = total.v - big.reduce((t, m) => t + m.out[YEAR], 0);
  const mv = (m: Measure): Value => ({ v: m.out[YEAR], year: YEAR, src: { ...m.ref, s: m.s }, flags: m.flags.map((f) => site.flags[f]) });
  const parts = [
    ...big.map((m, i) => ({ id: `m${i}`, name: m.name, value: mv(m), color: PALETTE[i], on: ON_PALETTE[i] })),
    { id: REST_ID, name: `Übrige ${sorted.length - big.length} Maßnahmen`, value: { ...total, v: restValue, flags: [] }, color: REST_COLOR, on: '#15191e' },
  ];
  const units = unitsOf(total.v, perDay);
  return { total, units, bands: lay(parts, units), all: sorted, credits: quote('investitionskredite-2027') };
}

/** Liquiditätskredite at the year ends, and the permitted maximum before and from 2027 */
export function dispo() {
  const points = debt();
  const before = quote('liquiditaetskredite-hoechstbetrag-bisher');
  const now = quote('liquiditaetskredite-hoechstbetrag-2027');
  const first = (q: typeof before) => Object.values(q.values)[0];
  return { points, maxBefore: { ...first(before), ref: before.ref, verbatim: before.verbatim }, maxNow: { ...first(now), ref: now.ref, verbatim: now.verbatim } };
}

/** an amount as whole days of the budget year's Aufwendungen (a reference unit, rounded to the nearest day) */
export const unitsDays = (cents: number, perDay: number) => unitsOf(cents, perDay);
/** "+54 %" / "−3 %" */
export const signedPercent = (share: number) => `${share >= 0 ? '+' : '−'}${Math.abs(Math.round(share * 100))} %`;
