/**
 * Everything the street shows, derived once from src/data/site.ts. All reads happen here, at import time, so the
 * page can list every flag it read (readFlags) – and so the drawing code never touches the data accessors.
 *
 * Unit: one window = one million euros of Aufwendungen (Ergebnisplan). Counts are whole windows, apportioned by
 * largest remainder so that the houses add up exactly to the street; exact amounts stay in the tables.
 */
import {
  site,
  value,
  totals,
  areaTotals,
  serviceAreas,
  areas,
  series,
  products,
  yearsOf,
  perCapita,
  population,
  equity,
  debt,
  measuresOf,
  plannedThen,
  quote,
  taxRates,
  flagObjects,
  FINANCE_AREA,
  SERIES_BREAK,
  readFlags,
  type Value,
  type Flag,
  type Measure,
  type Status,
  type Provenance,
  type Ref,
} from '../../data/site.ts';
import { apportion, unitsOf } from '../../lib/scale.ts';

/** one window, in cents */
export const UNIT = 1e8;
export const YEAR = site.budgetYear;
/** years with numbers per area (the houses) */
export const HOUSE_YEARS = yearsOf(FINANCE_AREA);
/** years with a city total */
export const ALL_YEARS = yearsOf('gesamt');
export const STRUCTURE_BREAK = SERIES_BREAK;
/** the year whose result rests on the land sale for the data centre (shown with its flag) */
export const SALE_YEAR = Number(Object.keys(quote('rechenzentrum-grundstuecke-2028').values)[0]);

export type Facade = 'ziegel' | 'putz' | 'beton';

const uniq = (flags: Flag[]) => [...new Map(flags.map((f) => [f.id, f])).values()];

/** sum of several values into one (the provenance of the first, the flags of all) */
export function sumValues(vs: Array<Value | null>, year: number): Value | null {
  const ok = vs.filter((v): v is Value => !!v);
  if (!ok.length) return null;
  return { v: ok.reduce((t, x) => t + x.v, 0), year, src: ok[0].src, flags: uniq(ok.flatMap((x) => x.flags)) };
}

/** Aufwendungen of an area or product: ordinary (row 17) plus financial (20) and extraordinary (24) – before internal charges */
const aufw = (id: string, y: number) => areaTotals(id, y).aufwendungen;
/** Erträge: ordinary (10), financial (19), extraordinary (23) */
const ertr = (id: string, y: number) => areaTotals(id, y).ertraege;
/** net result before internal charges (row 26): negative = the area needs money from elsewhere */
const netto = (id: string, y: number) => areaTotals(id, y).ergebnis;

const cleanName = (n: string) => n.replace(/,\s*$/, '').trim();

const SHORT: Record<string, string> = {
  '01': 'Innere Verwaltung',
  '02': 'Sicherheit und Ordnung',
  '03': 'Schulen',
  '05': 'Soziale Leistungen',
  '06': 'Kinder, Jugend, Familie',
  '11': 'Ver- und Entsorgung',
  '12': 'Verkehr',
  '13': 'Natur und Grün',
  [FINANCE_AREA]: 'Finanzwirtschaft',
};
const FACADE: Record<string, Facade> = { '01': 'beton', '02': 'ziegel', '03': 'putz', '05': 'ziegel', '06': 'putz', '11': 'beton', '12': 'ziegel', '13': 'putz', [FINANCE_AREA]: 'beton' };

export interface ProductInfo {
  id: string;
  name: string;
  group: string | null;
  aufw: Value | null;
  ertr: Value | null;
  netto: Value | null;
  windows: number;
  description: string | null;
  measures: Measure[];
}

export interface AreaInfo {
  id: string;
  name: string;
  years: Record<number, { aufw: Value; ertr: Value | null; netto: Value | null }>;
}

export interface House {
  key: string;
  /** label on the street */
  short: string;
  name: string;
  areas: AreaInfo[];
  facade: Facade;
  finance: boolean;
  /** per year: summed over the house's areas */
  years: Record<number, { aufw: Value; ertr: Value | null; netto: Value | null }>;
  /** window columns (fixed across years, so a house grows in floors, not in width) */
  wc: number;
  maxWindows: number;
  products: ProductInfo[];
  /** investment measures of this house, with payments in the budget year */
  measures: Measure[];
  invest: number;
  reading: string[];
}

function areaInfo(id: string): AreaInfo {
  const s = series(id);
  const years: AreaInfo['years'] = {};
  for (const y of HOUSE_YEARS) years[y] = { aufw: aufw(id, y)!, ertr: ertr(id, y), netto: netto(id, y) };
  return { id, name: cleanName(s.name), years };
}

/** product id → area id */
const parentOf = new Map(areas().flatMap((a) => products(a.id).map((p) => [p.id, a.id] as const)));
const ALL_MEASURES = measuresOf();
const measuresOfArea = (areaId: string) => ALL_MEASURES.filter((m) => parentOf.get(m.produkt) === areaId);
const investOf = (ms: Measure[], y = YEAR) => ms.reduce((t, m) => t + (m.out[y] ?? 0), 0);

function productInfos(areaId: string): ProductInfo[] {
  return products(areaId)
    .map((p) => {
      const a = aufw(p.id, YEAR);
      return {
        id: p.id,
        name: cleanName(p.name),
        group: p.group?.name ?? null,
        aufw: a,
        ertr: ertr(p.id, YEAR),
        netto: netto(p.id, YEAR),
        windows: a ? unitsOf(a.v, UNIT) : 0,
        description: p.description,
        measures: ALL_MEASURES.filter((m) => m.produkt === p.id && (m.out[YEAR] ?? 0) > 0),
      };
    })
    .filter((p) => (p.aufw?.v ?? 0) !== 0 || p.measures.length)
    .sort((a, b) => (b.aufw?.v ?? 0) - (a.aufw?.v ?? 0));
}

function readingFor(areaIds: string[], ms: Measure[]): string[] {
  const topics = new Set<string>();
  for (const m of ms) for (const t of m.reading) topics.add(t);
  for (const [id, r] of Object.entries(site.reading)) if (r.products.some((p) => areaIds.includes(parentOf.get(p) ?? ''))) topics.add(id);
  return [...topics].filter((t) => site.reading[t]);
}

function makeHouse(key: string, areaIds: string[], short: string, facade: Facade): House {
  const areas = areaIds.map(areaInfo);
  const years: House['years'] = {};
  for (const y of HOUSE_YEARS)
    years[y] = {
      aufw: sumValues(areas.map((a) => a.years[y].aufw), y)!,
      ertr: sumValues(areas.map((a) => a.years[y].ertr), y),
      netto: sumValues(areas.map((a) => a.years[y].netto), y),
    };
  const maxWindows = Math.max(...HOUSE_YEARS.map((y) => unitsOf(years[y].aufw.v, UNIT)), 1);
  const ms = areaIds.flatMap(measuresOfArea).filter((m) => (m.out[YEAR] ?? 0) > 0);
  return {
    key,
    short,
    name: areas.length === 1 ? areas[0].name : 'Übrige Bereiche',
    areas,
    facade,
    finance: areaIds.includes(FINANCE_AREA),
    years,
    wc: Math.min(9, Math.max(2, Math.ceil(Math.sqrt(maxWindows)))),
    maxWindows,
    products: areas.length === 1 ? productInfos(areaIds[0]) : [],
    measures: ms.sort((a, b) => (b.out[YEAR] ?? 0) - (a.out[YEAR] ?? 0)),
    invest: investOf(ms),
    reading: readingFor(areaIds, ms),
  };
}

/* ---------- the houses ---------- */

const svc = serviceAreas();
/** areas that never reach a few windows get one shared house, with their list inside */
const SMALL = (id: string) => Math.max(...HOUSE_YEARS.map((y) => unitsOf(aufw(id, y)!.v, UNIT))) <= 3;
const big = svc.filter((a) => !SMALL(a.id));
const small = svc.filter((a) => SMALL(a.id));

export const houses: House[] = [
  ...big.map((a) => makeHouse(a.id, [a.id], SHORT[a.id] ?? cleanName(a.name), FACADE[a.id] ?? 'putz')),
  ...(small.length ? [makeHouse('ue', small.map((a) => a.id), 'Übrige', 'ziegel')] : []),
  makeHouse(FINANCE_AREA, [FINANCE_AREA], SHORT[FINANCE_AREA], 'beton'),
];
export const houseByKey = (k: string) => houses.find((h) => h.key === k)!;
export const serviceHouses = houses.filter((h) => !h.finance);

/* ---------- a year of the street ---------- */

export interface YearState {
  year: number;
  status: Status;
  src: Provenance;
  aufw: Value;
  ertr: Value;
  ergebnis: Value;
  gma: Value | null;
  nachGMA: Value;
  /** windows per house key (null: no numbers per area for this year) */
  counts: Record<string, number> | null;
  /** windows of the whole street */
  n: number;
  /** of these: covered by income, assumed not needed (globaler Minderaufwand), paid from the reserves */
  lit: number;
  gmaWin: number;
  reserve: number;
  /** cents: income beyond what the year needs (goes into the reserves) */
  surplus: number;
}

function yearState(y: number): YearState {
  const t = totals(y);
  const A = t.aufwendungen!;
  const E = t.ertraege!;
  const G = Math.max(0, t.globalerMinderaufwand?.v ?? 0);
  let counts: Record<string, number> | null = null;
  let n = unitsOf(A.v, UNIT);
  if (HOUSE_YEARS.includes(y)) {
    const parts = houses.map((h) => h.years[y].aufw.v);
    const total = parts.reduce((a, b) => a + b, 0);
    n = unitsOf(total, UNIT);
    const { counts: c } = apportion(parts, n);
    counts = Object.fromEntries(houses.map((h, i) => [h.key, c[i]]));
  }
  const need = A.v - G;
  const covered = Math.min(E.v, need);
  const reserve = Math.max(0, need - E.v);
  const { counts: k } = apportion([covered, G, reserve], n);
  return {
    year: y,
    status: A.src.s,
    src: A.src,
    aufw: A,
    ertr: E,
    ergebnis: t.ergebnis!,
    gma: t.globalerMinderaufwand,
    nachGMA: t.ergebnisNachGMA!,
    counts,
    n,
    lit: k[0],
    gmaWin: k[1],
    reserve: k[2],
    surplus: Math.max(0, E.v - need),
  };
}

export const years: Record<number, YearState> = Object.fromEntries(ALL_YEARS.map((y) => [y, yearState(y)]));
export const now = years[YEAR];

/** inhabitants used for per-capita figures */
export const pop = population(YEAR);
export const perHead = (cents: number) => perCapita(cents, YEAR);

/* ---------- the income: Erträge by kind ---------- */

const INCOME_KIND_ROWS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '19', '23'];
const incomeBase = INCOME_KIND_ROWS.map((r) => ({ row: r, label: site.rowLabels.gesamtE[r], value: value('gesamt', 'e', r, YEAR) }))
  .filter((x): x is { row: string; label: string; value: Value } => !!x.value && x.value.v > 0)
  .sort((a, b) => b.value.v - a.value.v);
const incomeSplit = apportion(
  incomeBase.map((r) => r.value.v),
  unitsOf(now.ertr.v, UNIT),
);
/** income of the budget year by kind, with whole units (one unit = one million euros, like a window) */
export const incomeRows = incomeBase.map((r, i) => ({ ...r, units: incomeSplit.counts[i] }));

/** the kinds of income the street shows as bands of the income column (the rest of the kinds together) */
const GROUP_ROWS: Array<{ key: string; label: string; short: string; rows: string[] }> = [
  { key: 'steuern', label: 'Steuern', short: 'Steuern', rows: ['1'] },
  { key: 'zuwendungen', label: 'Zuwendungen', short: 'Zuwendungen', rows: ['2'] },
  { key: 'gebuehren', label: 'Gebühren', short: 'Gebühren', rows: ['4'] },
];
const GROUPS = [...GROUP_ROWS, { key: 'uebrige', label: 'Übrige Erträge', short: 'Übrige', rows: INCOME_KIND_ROWS.filter((r) => !GROUP_ROWS.some((g) => g.rows.includes(r))) }];
const groupValue = (rows: string[], y: number) => sumValues(rows.map((r) => value('gesamt', 'e', r, y)), y);
/** income of the budget year in these groups, with their row labels */
export const incomeGroups = GROUPS.map((g) => ({ ...g, value: groupValue(g.rows, YEAR)!, rowLabels: g.rows.map((r) => site.rowLabels.gesamtE[r]) }));
/** per year with houses: income units per group, adding up to the units of all Erträge */
export const incomeUnits: Record<number, number[]> = Object.fromEntries(
  HOUSE_YEARS.map((y) => [y, apportion(GROUPS.map((g) => Math.max(0, groupValue(g.rows, y)?.v ?? 0)), unitsOf(years[y].ertr.v, UNIT)).counts]),
);

/** expenses of the budget year by kind (Personal, Sach- und Dienstleistungen, Transfers …) */
const EXPENSE_KIND_ROWS = ['11', '12', '13', '14', '15', '16', '20', '24'];
export const expenseRows = EXPENSE_KIND_ROWS.map((r) => ({ row: r, label: site.rowLabels.gesamtE[r], value: value('gesamt', 'e', r, YEAR) }))
  .filter((x): x is { row: string; label: string; value: Value } => !!x.value && x.value.v > 0)
  .sort((a, b) => b.value.v - a.value.v);

/** income by where it arrives: the finance area (taxes, state grants) vs. the houses themselves (fees, refunds, grants) */
export const financeHouse = houseByKey(FINANCE_AREA);
export const incomeFinance = financeHouse.years[YEAR].ertr!;
export const incomeHouses = sumValues(
  serviceHouses.map((h) => h.years[YEAR].ertr),
  YEAR,
)!;

/** interest the city pays (row 20 of the finance area) */
export const financeInterest = value(FINANCE_AREA, 'e', '20', YEAR)!;

/** Hebesätze of the budget year and the year before */
export const ratesNow = taxRates().find((r) => r.year === YEAR)!;
export const ratesBefore = taxRates().find((r) => r.year === YEAR - 1)!;

/* ---------- reserves and debt ---------- */

export const equityPoints = equity();
export const equityNow = equityPoints.find((e) => e.year === YEAR)!;
export const equityFirst = equityPoints[0];
export const equityFlags = (ids: string[]) => flagObjects(ids);
/** equity points as values (Summe Eigenkapital), with their flags */
export const equityValues: Value[] = equityPoints.map((e) => ({ v: e.total, year: e.year, src: e.src, flags: flagObjects(e.flags) }));
/** the Ausgleichsrücklage: only as the draft states it in its text (the equity sub-rows are not comparable) */
export const qAusgleich = quote('ausgleichsruecklage-2027');

export const debtPoints = debt();
export const debtKnown = debtPoints.filter((d) => !d.estimate);
export const debtEstimate = debtPoints.filter((d) => d.estimate);
export const debtYear = (d: (typeof debtPoints)[number]) => Number(d.date.slice(0, 4));
export const liquidity = (d: (typeof debtPoints)[number]): Value => ({ v: d.liquiditaetskredite, year: debtYear(d), src: d.src, flags: flagObjects(d.flags) });
export const investCredit = (d: (typeof debtPoints)[number]): Value => ({ v: d.investitionskredite, year: debtYear(d), src: d.src, flags: flagObjects(d.flags) });
export const qMax = quote('liquiditaetskredite-hoechstbetrag-2027');
export const qMaxBefore = quote('liquiditaetskredite-hoechstbetrag-bisher');
export const qInvestKredit = quote('investitionskredite-2027');
export const qKreisumlage = quote('kreisumlage');
export const qHzE = quote('hilfen-zur-erziehung');
export const qSale = quote('rechenzentrum-grundstuecke-2028');

export const quoteCents = (q: ReturnType<typeof quote>, key?: string) => (key ? q.values[key] : Object.values(q.values).at(-1)!).cents;
export type Quote = ReturnType<typeof quote>;

/* ---------- investments ---------- */

export const investNow = investOf(ALL_MEASURES);
export const measureCount = ALL_MEASURES.filter((m) => (m.out[YEAR] ?? 0) > 0).length;
export const investRef: Ref = ALL_MEASURES.map((m) => m.ref).sort((a, b) => a.page - b.page)[0];
/** the largest single measure of the budget year */
export const biggestMeasure = [...ALL_MEASURES].sort((a, b) => (b.out[YEAR] ?? 0) - (a.out[YEAR] ?? 0))[0];
export const measureValue = (m: Measure, y = YEAR): Value => ({ v: m.out[y] ?? 0, year: y, src: { ...m.ref, s: m.s }, flags: flagObjects(m.flags) });
export const investFlags = uniq(ALL_MEASURES.flatMap((m) => flagObjects(m.flags)));

/* ---------- what earlier budgets planned ---------- */

export const earlierPlans = ALL_YEARS.filter((b) => b < YEAR && plannedThen(b))
  .map((b) => ({ budget: b, ...plannedThen(b) }));

/** what an earlier budget planned for year y: result (row 28, else 26) and Aufwendungen (17+20+24) */
export function plannedFor(y: number) {
  return earlierPlans
    .filter((p) => p.budget < y)
    .map((p) => {
      const r = (row: string) => p.e[row]?.[y];
      const res = r('28') ?? r('26');
      const a = ['17', '20', '24'].map(r);
      return { budget: p.budget, ref: p.ref, result: res ?? null, aufw: a[0] == null ? null : a.reduce((t: number, x) => t + (x ?? 0), 0) };
    })
    .filter((p) => p.result != null || p.aufw != null);
}

/** every flag this page has read so far – the page lists them all at the end, too */
export const allReadFlags = () => flagObjects([...readFlags]).filter(Boolean);
