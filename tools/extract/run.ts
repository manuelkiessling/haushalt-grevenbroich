/**
 * npm run extract
 *
 * Reads the pinned source PDF (its SHA-256 must match data/raw/SOURCES.json), extracts every plan table, the
 * Haushaltsquerschnitt, the list of large investments and the key figures of the Vorbericht, and writes
 * data/budget/2027.json. It decides nothing and computes nothing: it only transcribes. Whether the transcription is
 * right is what `npm run verify` checks.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { loadPages, isAmount, parseCents, joinItems, type Page, type Line, type Item } from './pdf.ts';
import { findHeader, parseRows } from './plan-table.ts';
import { parseInvestmentOverview } from './investments.ts';
import { parseEquity, parseLiabilities } from './balance.ts';
import { parseTaxes, parseKeyAllocation } from './revenue.ts';
import { writePageText } from './page-text.ts';
import type {
  BudgetDocument,
  Unit,
  PlanTable,
  CrossSection,
  CrossSectionRow,
  Investment,
  KeyFigures,
  Note,
} from './model.ts';

/** Every budget document we read. The newest is the one the site is about; the older ones give the history. */
const DOCUMENTS: Array<{ id: string; budgetYear: number; draft: boolean }> = [
  { id: 'Entwurf_Haushalt_2027', budgetYear: 2027, draft: true },
  { id: 'Haushaltsplan_2026', budgetYear: 2026, draft: false },
  { id: 'Haushalt_2025', budgetYear: 2025, draft: false },
  { id: 'Haushalt_2024_web', budgetYear: 2024, draft: false },
];

interface Source {
  id: string;
  file: string;
  url: string;
  title: string;
  sha256: string;
}

const sources: Source[] = JSON.parse(readFileSync('data/raw/SOURCES.json', 'utf8'));
const only = process.argv[2];
for (const d of DOCUMENTS) {
  if (only && !d.id.includes(only)) continue;
  const src = sources.find((s) => s.id === d.id);
  if (!src) throw new Error(`Source ${d.id} missing in SOURCES.json`);
  const sha = createHash('sha256').update(readFileSync(`data/raw/${src.file}`)).digest('hex');
  if (sha !== src.sha256) throw new Error(`SHA-256 mismatch for ${src.file}: ${sha} ≠ ${src.sha256}`);
  const pages = await loadPages(`data/raw/${src.file}`);
  writePageText(`data/raw/${src.file}`, pages);
  const doc = extractBudget(pages, src, d.budgetYear, d.draft);
  mkdirSync('data/budget', { recursive: true });
  const out = `data/budget/${d.budgetYear}.json`;
  writeFileSync(out, JSON.stringify(doc, null, 1) + '\n');
  const count = (l: string) => doc.units.filter((u) => u.level === l).length;
  console.log(
    `${src.file}: ${pages.length} Seiten → ${out}: ${count('produktbereich')} Produktbereiche, ${count('produkt')} Produkte, ` +
      `${doc.crossSection.ergebnis.rows.length}+${doc.crossSection.finanz.rows.length} Querschnittszeilen, ` +
      `${doc.investments.length} große Investitionen (Anlage 1), ${doc.investmentOverview?.measures.length ?? '–'} Zeilen der Investitionsübersicht, ` +
      `${doc.keyFigures.length} Eckdatenblöcke`,
  );
}

/** Pages whose first lines match a pattern */
function pagesWhere(pages: Page[], test: (top: string) => boolean, depth = 3): number[] {
  return pages.filter((p) => test(p.lines.slice(0, depth).map((l) => l.text).join('\n'))).map((p) => p.n);
}

function extractBudget(pages: Page[], src: Source, budgetYear: number, draft: boolean): BudgetDocument {

// ---------------------------------------------------------------------------------------------- context per page

interface Ctx {
  pb: { id: string; name: string } | null;
  pg: { id: string; name: string } | null;
  produkt: { id: string; name: string } | null;
  headerEnd: number; // index of the first line below the context header
}

function readContext(page: Page): Ctx | null {
  const ctx: Ctx = { pb: null, pg: null, produkt: null, headerEnd: 0 };
  let seen = false;
  for (let i = 0; i < Math.min(8, page.lines.length); i++) {
    const t = page.lines[i].text;
    let m: RegExpExecArray | null;
    if (t === 'Produktinformationen') {
      seen = true;
      ctx.headerEnd = i + 1;
    } else if ((m = /^Produktbereich (\d{2}) (.+)$/.exec(t))) {
      ctx.pb = { id: m[1], name: m[2] };
      ctx.headerEnd = i + 1;
    } else if ((m = /^Produktgruppe (\d{4}) (.+)$/.exec(t))) {
      ctx.pg = { id: m[1], name: m[2] };
      ctx.headerEnd = i + 1;
    } else if ((m = /^Produkt (\d{5}) (.+)$/.exec(t))) {
      ctx.produkt = { id: m[1], name: m[2] };
      ctx.headerEnd = i + 1;
    } else if (ctx.pb && !ctx.pg && /^\d{2} /.test(t) && t.endsWith(ctx.pb.name)) {
      ctx.headerEnd = i + 1; // the PB pages repeat "01 Innere Verwaltung"
    }
  }
  return seen && ctx.pb ? ctx : null;
}

// ---------------------------------------------------------------------------------------------- units

const units = new Map<string, Unit>();
function unit(id: string, init: () => Omit<Unit, 'pages' | 'ergebnisplan' | 'finanzplan' | 'description' | 'notes' | 'staff'>): Unit {
  let u = units.get(id);
  if (!u) {
    u = { ...init(), pages: [], ergebnisplan: null, finanzplan: null, description: null, notes: [], staff: null };
    units.set(id, u);
  }
  return u;
}

const TITLES: Record<string, PlanTable['kind']> = {
  Ergebnisplan: 'ergebnisplan',
  Teilergebnisplan: 'ergebnisplan',
  Finanzplan: 'finanzplan',
  Teilfinanzplan: 'finanzplan',
};

const gesamtStart = pages.find((p) => p.lines.slice(0, 5).some((l) => l.text === 'Ergebnisplan'))?.n;
if (!gesamtStart) throw new Error('Gesamtergebnisplan not found');
const csPages = pages
  .filter((p) => p.lines.some((l) => l.items.filter((i) => i.s.trim() === 'EUR').length >= 7) && p.lines.some((l) => l.items.some((i) => i.s.trim() === 'PG')))
  .map((p) => p.n);
const anlage1Pages = pagesWhere(pages, (t) => t.startsWith('Anlage 1 - Große investive'), 1);
const overviewPages = pagesWhere(pages, (t) => t.includes('Übersicht aller Investitionsmaßnahmen'), 2);
const keyFigurePages = pages.filter((p) => p.n < gesamtStart && p.lines.some((l) => /weist für das Haushaltsjahr/.test(l.text))).map((p) => p.n);
const skip = new Set([...csPages, ...overviewPages]);
let inGesamt = false;

let current: Unit | null = null;
let openTable: { unit: Unit; table: PlanTable; section: string } | null = null;
let lastNote: Note | null = null;

for (const page of pages) {
  if (page.n < gesamtStart || skip.has(page.n)) continue;
  const ctx = readContext(page);
  if (page.n === gesamtStart) inGesamt = true;
  if (ctx) inGesamt = false;
  const titleIdx = page.lines.findIndex((l, i) => i < 14 && l.text in TITLES);

  if (ctx) {
    if (ctx.produkt) {
      const { pb, pg, produkt } = ctx;
      current = unit(produkt.id, () => ({
        id: produkt.id,
        level: 'produkt',
        name: produkt.name,
        produktbereich: pb!.id,
        produktgruppe: pg ? { id: pg.id, name: pg.name } : null,
      }));
    } else {
      const { pb } = ctx;
      current = unit(pb!.id, () => ({ id: pb!.id, level: 'produktbereich', name: pb!.name, produktbereich: pb!.id, produktgruppe: null }));
    }
  } else if (inGesamt) {
    current = unit('gesamt', () => ({ id: 'gesamt', level: 'gesamt', name: 'Stadt Grevenbroich', produktbereich: null, produktgruppe: null }));
  } else if (titleIdx < 0) {
    // neither a context header nor a plan title: section title pages and appendices (investment overview,
    // Stellenplan …) – they belong to no unit
    current = null;
    openTable = null;
    lastNote = null;
    continue;
  }
  if (!current) continue;
  const u = current;
  if (!u.pages.includes(page.n)) u.pages.push(page.n);

  let cursor = ctx ? ctx.headerEnd : 0;

  // ---- plan table (new, or continued from the previous page)
  let header: ReturnType<typeof findHeader>;
  try {
    header = titleIdx >= 0 || openTable ? findHeader(page.lines, titleIdx >= 0 ? titleIdx : cursor) : null;
  } catch (e) {
    throw new Error(`p.${page.n}: ${(e as Error).message}`);
  }
  if (header && (titleIdx >= 0 || (openTable && openTable.unit === u))) {
    let table: PlanTable;
    let section = '';
    // some documents omit the "Teilfinanzplan" title; a header with a VE column can only belong to a finance plan
    const untitledFinance = titleIdx < 0 && header.columns.some((c) => c.kind === 've') && !openTable?.table.columns.some((c) => c.kind === 've');
    if (titleIdx >= 0 || untitledFinance) {
      const kind = untitledFinance ? 'finanzplan' : TITLES[page.lines[titleIdx].text];
      table = { kind, pages: [], columns: header.columns, rows: [] };
      if (u[kind]) throw new Error(`p.${page.n}: second ${kind} for unit ${u.id}`);
      u[kind] = table;
    } else {
      table = openTable!.table;
      section = openTable!.section;
      if (header.columns.map((c) => c.key).join() !== table.columns.map((c) => c.key).join()) {
        throw new Error(`p.${page.n}: continued table has different columns`);
      }
    }
    const { rows, end } = parseRows(page.lines, header.dataStart, header.columns, page.n, section);
    table.rows.push(...rows);
    table.pages.push(page.n);
    openTable = { unit: u, table, section: rows.at(-1)?.section ?? section };
    cursor = end;
    lastNote = null;
  } else {
    openTable = null;
  }

  // ---- product description page
  const descIdx = page.lines.findIndex((l) => l.text === 'Produktbeschreibung');
  if (descIdx >= 0 && u.level === 'produkt') {
    const block = (from: number, stop: RegExp) => {
      const out: string[] = [];
      let i = from;
      for (; i < page.lines.length && !stop.test(page.lines[i].text); i++) {
        if (page.lines[i].text === String(page.n)) break;
        out.push(page.lines[i].text);
      }
      return { text: dehyphen(out), next: i };
    };
    const d = block(descIdx + 1, /^(Auftragsgrundlage|Erläuterung|Ziele|Kennzahlen|Stellen)/);
    let legal = '';
    if (page.lines[d.next]?.text === 'Auftragsgrundlage') legal = block(d.next + 1, /^(Erläuterung|Ziele|Kennzahlen|Stellen)/).text;
    if (!u.description) u.description = { text: d.text, legalBasis: legal, page: page.n };
    cursor = page.lines.length; // the rest of a description page (goals, key figures) is not extracted yet
  }

  // ---- notes ("Erläuterungen zu …") and staff shares
  for (let i = cursor; i < page.lines.length; i++) {
    const line = page.lines[i];
    const t = line.text;
    if (t === String(page.n)) continue;
    if (t in TITLES) break;
    const staff = /Summe der Beschäftigtenanteile (Beamte|tariflich Beschäftigte) in diesem Produkt: Haushaltsjahr: ([\d,]+) und Vorjahr: ([\d,]+)/.exec(t);
    if (staff) {
      u.staff ??= { beamte: null, tariflich: null, page: page.n };
      const v = { haushaltsjahr: Number(staff[2].replace(',', '.')), vorjahr: Number(staff[3].replace(',', '.')) };
      if (staff[1] === 'Beamte') u.staff.beamte = v;
      else u.staff.tariflich = v;
      continue;
    }
    if (/^Erläuterungen? zu/.test(t)) {
      lastNote = { heading: t, text: '', page: page.n };
      u.notes.push(lastNote);
    } else if (lastNote) {
      lastNote.text += (lastNote.text ? '\n' : '') + t;
    }
  }
}

for (const u of units.values()) for (const n of u.notes) n.text = dehyphen(n.text.split('\n'));

function dehyphen(lines: string[]): string {
  return lines
    .join('\n')
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')
    .replace(/\n(?!\s*[*•▪-])/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------------------------- cross section

/** Both parts of the Haushaltsquerschnitt; a header line with 7 "EUR" columns starts part 1, one with 11 part 2. */
function parseCrossSections(pageNos: number[]): { ergebnis: CrossSection; finanz: CrossSection } {
  const tables: Record<number, CrossSectionRow[]> = { 7: [], 11: [] };
  let cols: number[] = [];
  let expected = 0;
  let cur: CrossSectionRow | null = null;
  let labelParts: string[] = [];
  const flush = () => {
    if (cur) {
      cur.name = labelParts.join(' ').replace(/\s+/g, ' ').trim();
      tables[expected].push(cur);
    }
    cur = null;
    labelParts = [];
  };
  for (const n of pageNos) {
    // this table is set with slightly jittering baselines: merge lines closer than 3 pt
    const lines: Line[] = [];
    for (const l of pages[n - 1].lines) {
      const prev = lines.at(-1);
      if (prev && Math.abs(prev.y - l.y) <= 3) prev.items = [...prev.items, ...l.items].sort((a, b) => a.x - b.x);
      else lines.push({ ...l, items: [...l.items] });
    }
    for (const line of lines) {
      if (line.text === String(n)) continue;
      const eur = line.items.filter((i) => i.s.trim() === 'EUR');
      if (eur.length >= 7) {
        flush();
        // amounts are right-aligned under their "EUR" header
        cols = eur.map((i) => (i.x + i.r) / 2);
        expected = cols.length;
        if (!(expected in tables)) throw new Error(`p.${n}: cross section with ${expected} columns`);
        continue;
      }
      if (!expected) continue;
      const first = line.items[0];
      const amounts = line.items.filter((i) => isAmount(i.s) && i.x > 240);
      const words = line.items.filter((i) => !(isAmount(i.s) && i.x > 240));
      if (/^\d{4}$/.test(first.s.trim()) && first.x < 80) {
        flush();
        cur = { pg: first.s.trim(), name: '', values: [], page: n };
        labelParts.push(joinItems(words.slice(1)));
      } else if (!words.length && amounts.length === expected) {
        flush();
        cur = { pg: '', name: 'Summe', values: [], page: n };
        labelParts.push('Summe');
      } else if (cur && !amounts.length && /^(Teil \d|Stadt Grevenbroich|PB|Haushaltsquerschnitt)/.test(line.text)) {
        flush();
        continue;
      } else if (cur) {
        labelParts.push(joinItems(words));
      } else continue;
      for (const a of amounts) {
        const k = cols.findLastIndex((c, j) => a.r > c && a.r < (cols[j + 1] ?? c + 70));
        if (k < 0) throw new Error(`p.${n}: cross-section amount ${a.s} matches no column`);
        if (cur!.values[k] !== undefined) throw new Error(`p.${n}: two amounts in column ${k} for ${cur!.pg}`);
        cur!.values[k] = parseCents(a.s);
      }
    }
    flush();
  }
  for (const [exp, rows] of Object.entries(tables)) {
    for (const r of rows) {
      if (r.values.filter((v) => v !== undefined).length !== Number(exp)) throw new Error(`Cross section ${r.pg} p.${r.page}: ${r.values.length} values, expected ${exp}`);
    }
  }
  return {
    ergebnis: {
      columns: ['ordentlicheErtraege', 'ordentlicheAufwendungen', 'ordentlichesErgebnis', 'finanzergebnis', 'ergebnisLfdVerwaltung', 'ausserordentlichesErgebnis', 'ergebnisTeilhaushalt'],
      rows: tables[7],
    },
    finanz: {
      columns: ['einzahlungenLfd', 'auszahlungenLfd', 'saldoLfd', 'einzahlungenInv', 'auszahlungenInv', 'saldoInv', 'finanzmittelsaldo', 'einzahlungenFin', 'auszahlungenFin', 'saldoFin', 'verpflichtungsermaechtigungen'],
      rows: tables[11],
    },
  };
}
const { ergebnis: ergebnisCS, finanz: finanzCS } = parseCrossSections(csPages);

// ---------------------------------------------------------------------------------------------- Anlage 1

function parseInvestments(pageNos: number[]): Investment[] {
  const out: Investment[] = [];
  for (const n of pageNos) {
    const lines = pages[n - 1].lines;
    const hIdx = lines.findIndex((l) => /^Produkte? Bezeichnung/.test(l.text));
    if (hIdx < 0) throw new Error(`p.${n}: Anlage 1 header not found`);
    const heads = lines[hIdx].items
      .map((i) => /^Ansatz (\d{4})$/.exec(i.s.trim()))
      .map((m, k) => (m ? { year: m[1], r: lines[hIdx].items[k].r } : null))
      .filter((x): x is { year: string; r: number } => !!x);
    if (heads.length !== 4) throw new Error(`p.${n}: expected 4 year columns`);
    const body = lines.slice(hIdx + 1).filter((l) => l.text !== String(n));
    const rowLines = body.filter((l) => /^\d{5}$/.test(l.items[0].s.trim()));
    const rows = rowLines.map((l) => ({ line: l, extra: [] as Line[] }));
    for (const l of body) {
      if (rowLines.includes(l)) continue;
      const nearest = rows.reduce((a, b) => (Math.abs(b.line.y - l.y) < Math.abs(a.line.y - l.y) ? b : a));
      nearest.extra.push(l);
    }
    for (const { line, extra } of rows) {
      const values: Record<string, number | null> = Object.fromEntries(heads.map((h) => [h.year, null]));
      const nameItems: Array<{ it: Item; y: number }> = [];
      const all = [line, ...extra];
      for (const l of all) {
        for (const it of l.items.slice(l === line ? 1 : 0)) {
          const s = it.s.replace('€', '').trim();
          if (isAmount(s) && it.x > 380) {
            const near = heads.map((h) => ({ h, d: Math.abs(h.r - it.r) })).sort((a, b) => a.d - b.d);
            const col = near[0].d < 9 && near[1].d > 30 ? near[0].h : null;
            if (!col) throw new Error(`p.${n}: investment amount ${it.s} matches no column`);
            values[col.year] = parseCents(s);
          } else nameItems.push({ it, y: l.y });
        }
      }
      const name = all
        .sort((a, b) => b.y - a.y)
        .map((l) => joinItems(nameItems.filter((x) => x.y === l.y).map((x) => x.it)))
        .filter(Boolean)
        .join(' ');
      out.push({ produkt: line.items[0].s.trim(), name: dehyphen([name]), values, page: n });
    }
  }
  return out;
}

const investments = parseInvestments(anlage1Pages);
const investmentOverview = overviewPages.length ? parseInvestmentOverview(pages, overviewPages) : null;

// ---------------------------------------------------------------------------------------------- Vorbericht key figures

function parseKeyFigures(pageNos: number[]): KeyFigures[] {
  const out: KeyFigures[] = [];
  const LABELS: Array<[keyof Omit<KeyFigures, 'year' | 'page' | 'hebesaetze'>, RegExp]> = [
    ['ertraege', /^Gesamtbetrag der Erträge/],
    ['aufwendungen', /^Gesamtbetrag der Aufwendungen/],
    ['jahresergebnis', /^Jahresergebnis$/],
    ['globalerMinderaufwand', /^Globaler Minderaufwand/],
    ['saldoLfd', /^Saldo aus laufender Verwaltungstätigkeit/],
    ['saldoInv', /^Saldo aus Investitionstätigkeit/],
    ['saldoFin', /^Saldo aus Finanzierungstätigkeit/],
  ];
  for (const n of pageNos) {
    const lines = pages[n - 1].lines;
    let kf: (Omit<Partial<KeyFigures>, 'hebesaetze'> & { hebesaetze: Partial<KeyFigures['hebesaetze']> }) | null = null;
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].text;
      const yr = /Haushaltsjahr (\d{4})/.exec(t);
      if (yr && /weist für das/.test(t)) {
        kf = { year: Number(yr[1]), page: n, hebesaetze: {} };
        out.push(kf as unknown as KeyFigures);
        continue;
      }
      if (!kf) continue;
      const amount = lines[i].items.filter((it) => isAmount(it.s)).at(-1);
      const label = joinItems(lines[i].items.filter((it) => !isAmount(it.s)));
      for (const [key, re] of LABELS) if (re.test(label) && amount) kf[key] = parseCents(amount.s);
      // "Jahresergebnis nach Abzug globaler" / amount / "Minderaufwand" – the amount sits on its own line
      if (/^Jahresergebnis nach Abzug/.test(t)) {
        const a = [lines[i], lines[i + 1]].flatMap((l) => l.items).find((it) => isAmount(it.s));
        if (a) kf.jahresergebnisNachGMA = parseCents(a.s);
      }
      const h = /^(Grundsteuer A|Grundsteuer B|Gewerbesteuer) (\d+)$/.exec(t);
      if (h) {
        const k = h[1] === 'Grundsteuer A' ? 'grundsteuerA' : h[1] === 'Grundsteuer B' ? 'grundsteuerB' : 'gewerbesteuer';
        kf.hebesaetze![k] = Number(h[2]);
      }
    }
  }
  return out;
}

const keyFigures = parseKeyFigures(keyFigurePages);

const doc: BudgetDocument = {
  schema: 1,
  source: { id: src.id, sha256: src.sha256, title: src.title, url: src.url },
  budgetYear,
  draft,
  units: [...units.values()],
  crossSection: { ergebnis: ergebnisCS, finanz: finanzCS },
  investments,
  investmentOverview,
  keyFigures,
  equity: parseEquity(pages),
  liabilities: parseLiabilities(pages),
  taxes: parseTaxes(pages),
  keyAllocation: parseKeyAllocation(pages),
};
return doc;
}
