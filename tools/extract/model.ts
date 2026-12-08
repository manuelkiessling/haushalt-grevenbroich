/**
 * The extracted budget, as written to data/budget/<year>.json.
 *
 * Money is always an integer number of euro cents. `null` means "cell left blank in the source", which the
 * plan forms use for zero; the distinction is kept so that the data says exactly what the document says.
 */
import type { Column } from './plan-table.ts';
import type { InvestmentOverview } from './investments.ts';
export type { InvestmentOverview, InvestmentMeasure } from './investments.ts';

export type Cents = number;

export interface SourceRef {
  doc: string; // id from data/raw/SOURCES.json
  page: number;
}

export interface PlanRow {
  section: string; // '' | 'lfd' | 'inv'
  nr: string;
  label: string;
  values: Record<string, Cents | null>;
  page: number;
}

export interface PlanTable {
  kind: 'ergebnisplan' | 'finanzplan';
  pages: number[];
  columns: Column[];
  rows: PlanRow[];
}

export interface Note {
  heading: string;
  text: string;
  page: number;
}

export interface Staff {
  beamte: { haushaltsjahr: number; vorjahr: number } | null;
  tariflich: { haushaltsjahr: number; vorjahr: number } | null;
  page: number;
}

export type UnitLevel = 'gesamt' | 'produktbereich' | 'produkt';

export interface Unit {
  id: string; // 'gesamt' | '01' | '01011'
  level: UnitLevel;
  name: string;
  produktbereich: string | null; // '01'
  produktgruppe: { id: string; name: string } | null; // only for products
  pages: number[];
  ergebnisplan: PlanTable | null;
  finanzplan: PlanTable | null;
  description: { text: string; legalBasis: string; page: number } | null;
  notes: Note[];
  staff: Staff | null;
}

export interface CrossSectionRow {
  pg: string; // Produktgruppe, 4 digits; '' = total row
  name: string;
  values: Cents[];
  page: number;
}

export interface CrossSection {
  columns: string[];
  rows: CrossSectionRow[];
}

export interface Investment {
  produkt: string;
  name: string;
  values: Record<string, Cents | null>; // by year
  page: number;
}

export interface KeyFigures {
  year: number;
  page: number;
  ertraege: Cents;
  aufwendungen: Cents;
  jahresergebnis: Cents;
  /** missing in Vorbericht blocks of years without a GMA line (Haushalt 2024, year 2023) */
  globalerMinderaufwand?: Cents;
  jahresergebnisNachGMA?: Cents;
  saldoLfd: Cents;
  saldoInv: Cents;
  saldoFin: Cents;
  hebesaetze: { grundsteuerA: number; grundsteuerB: number; gewerbesteuer: number };
}

import type { EquityTable, LiabilitiesTable } from './balance.ts';
import type { TaxTable, KeyAllocation } from './revenue.ts';
export type { EquityTable, LiabilitiesTable };

export interface BudgetDocument {
  schema: 1;
  source: { id: string; sha256: string; title: string; url: string };
  budgetYear: number;
  draft: boolean; // Entwurf (not yet adopted by the council)
  units: Unit[];
  crossSection: { ergebnis: CrossSection; finanz: CrossSection };
  investments: Investment[]; // Anlage 1 (Vorbericht): large measures only
  investmentOverview: InvestmentOverview | null; // all measures (not in every year's document)
  keyFigures: KeyFigures[]; // as stated in the Vorbericht – used to cross-check the plans
  equity: EquityTable | null; // Übersicht über die Entwicklung des Eigenkapitals
  liabilities: LiabilitiesTable | null; // Stand der voraussichtlichen Verbindlichkeiten
  taxes: TaxTable | null; // Vorbericht, Berichtsposition 1: the taxes one by one
  keyAllocation: KeyAllocation | null; // Schlüsselzuweisungen of the Land (notes on product 16011)
}
