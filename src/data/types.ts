/**
 * The data the site is built from: src/generated/site.json, written by `npm run site-data` (tools/site/build-data.ts)
 * from the verified extractions. Every value carries where it comes from and what kind of number it is.
 * Amounts are integer cents.
 */

/** what kind of number – see docs/kleingedrucktes.md, "Welche Zahl gilt für welches Jahr" */
export type Status = 'ist' | 'ist-vorlaeufig' | 'stichtag' | 'beschlossen' | 'entwurf' | 'planung';

export interface Ref {
  /** source id from data/raw/SOURCES.json */
  doc: string;
  page: number;
}

export interface Provenance extends Ref {
  s: Status;
}

/** a marker the site must show next to the values it applies to */
export interface Flag {
  id: string;
  /** 'abweichung': the documents contradict each other (found by a check); 'unklar': estimate, assumption or contested (found by reading) */
  type: 'abweichung' | 'unklar';
  title: string;
  explanation: string;
  sources: Array<Ref | { url: string }>;
}

/** flags attached to (some rows of) a year of a series */
export interface FlagUse {
  flag: string;
  /** e: Ergebnisplan, f: Finanzplan */
  kind: 'e' | 'f';
  year: number;
  /** undefined: every row of that year */
  rows?: string[];
}

export interface Series {
  id: string;
  name: string;
  level: 'gesamt' | 'bereich' | 'produkt';
  parent: string | null;
  group: { id: string; name: string } | null;
  /** the years of the value arrays below, ascending */
  years: number[];
  /** Ergebnisplan rows ("1".."28" Gesamt, "1".."31" Teil) → cents per year of `years` (null: not in any source); rows that are 0 throughout are left out */
  e: Record<string, Array<number | null>>;
  eSrc: Record<number, Provenance>;
  /** Finanzplan rows (Gesamt: all; Teil: "lfd.9", "lfd.16", "lfd.17", "inv.6", "inv.13", "inv.14"), same layout */
  f: Record<string, Array<number | null>>;
  fSrc: Record<number, Provenance>;
  flags: FlagUse[];
  description: string | null;
}

export interface Measure {
  produkt: string;
  name: string;
  /** Auszahlungen per year */
  out: Record<number, number>;
  /** Einzahlungen (grants etc.) per year */
  in: Record<number, number>;
  ref: Ref;
  s: Status;
  flags: string[];
  /** topic ids of further reading */
  reading: string[];
}

export interface EquityPoint {
  year: number;
  total: number;
  jahresergebnis: number | null;
  verlustvortrag: number | null;
  src: Provenance;
  flags: string[];
}

export interface DebtPoint {
  /** ISO date of the reference day */
  date: string;
  label: string;
  investitionskredite: number;
  liquiditaetskredite: number;
  total: number;
  src: Provenance;
  /** an estimate rather than a balance */
  estimate: boolean;
  flags: string[];
}

export interface ReadingLink {
  url: string;
  title: string;
  publisher: string;
  date: string | null;
  type: 'amtlich' | 'presse' | 'video' | 'politik' | 'sonstiges';
  paywall: boolean;
  summary: string;
}

export type TaxKey =
  | 'grundsteuerA'
  | 'grundsteuerB'
  | 'gewerbesteuer'
  | 'einkommensteuer'
  | 'umsatzsteuer'
  | 'kompensation'
  | 'vergnuegungTanz'
  | 'vergnuegungSpiel'
  | 'wettbuero'
  | 'hundesteuer'
  | 'zweitwohnung';

export interface TaxBreakdown {
  year: number;
  /** always an Ansatz (beschlossen or entwurf), never an Ist */
  src: Provenance;
  flags: string[];
  /** label as printed; v in cents */
  items: Array<{ key: TaxKey; label: string; v: number }>;
}

export interface SiteData {
  generatedFrom: Array<{ id: string; sha256: string }>;
  budgetYear: number;
  draft: boolean;
  sources: Record<string, { title: string; url: string; landingPage: string; publisher: string; retrieved: string; license?: string }>;
  rowLabels: { gesamtE: Record<string, string>; teilE: Record<string, string>; gesamtF: Record<string, string> };
  series: Record<string, Series>;
  /** what earlier budgets planned for later years: budget year → Gesamt Ergebnisplan row → year → cents */
  plannedThen: Record<number, { ref: Ref; e: Record<string, Record<number, number>> }>;
  measures: Measure[];
  equity: EquityPoint[];
  equityPlannedThen: Record<number, { ref: Ref; total: Record<number, number> }>;
  debt: DebtPoint[];
  taxRates: Array<{ year: number; grundsteuerA: number; grundsteuerB: number; gewerbesteuer: number; src: Provenance }>;
  /** the taxes one by one, as each budget planned them for its own year (Vorbericht, Berichtsposition 1) */
  taxes: TaxBreakdown[];
  /** Schlüsselzuweisungen of the Land, as each budget planned them for its own year (notes on product 16011) */
  keyAllocation: Array<{ year: number; v: number; src: Provenance; flags: string[] }>;
  population: Array<{ year: number; value: number; ref: { doc: string } }>;
  /** figures quoted from the running text of a document, verified to appear there verbatim (data/quotes.json) */
  quotes: Record<string, { ref: Ref; verbatim: string; values: Record<string, { cents: number; printed: string }> }>;
  flags: Record<string, Flag>;
  reading: Record<string, { title: string; links: ReadingLink[]; products: string[]; chapters: string[] }>;
  verification: { comparisons: number; budgets: number; accounts: number; unexplained: number; documented: number; caveats: number };
}
