/**
 * npm run site-data
 *
 * Builds src/generated/site.json – the only data the website reads – from the verified extractions in data/budget,
 * the documented discrepancies, the caveats and the further reading. The rules for which number is shown for which
 * year live here and nowhere else (they are described for readers in docs/kleingedrucktes.md):
 *
 *   Ist (Jahresabschluss) > Ist, vorläufig (newest budget printing it) > Ansatz of the year's own budget
 *   (beschlossen, or entwurf for the draft) > Planung of the newest budget
 *
 * Equity: an audited total a budget states in the notes of its equity table is an Ist as well. Debt: a column the
 * footnotes date to a cut-off day is a 'stichtag' value (a balance on that day, not at a year end).
 *
 * Refuses to run unless `npm run verify` has passed on the current data.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import type { BudgetDocument, PlanTable, Unit } from '../extract/model.ts';
import type { AnnualAccount } from '../extract/annual-accounts.ts';
import type { FurtherReading } from '../verify/context.ts';
import type { Affected, Known } from '../verify/run.ts';
import { parsePrinted, type Quote } from '../verify/quotes.ts';
import type { SiteData, Series, Provenance, Status, Flag, FlagUse, Measure, EquityPoint, DebtPoint, TaxBreakdown, TaxKey } from '../../src/data/types.ts';

interface Caveat {
  id: string;
  year: number;
  title: string;
  explanation: string;
  seriesBreak?: number;
  affects: Affected[];
  sources: Array<{ doc: string; pages: number[] } | { url: string }>;
}

const read = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;

export function buildSiteData(): SiteData {
  const verification = read<{ comparisons: number; years: Array<{ checks: Array<{ failures: Array<{ known: string | null }> }> }>; accounts: Array<{ failures: unknown[] }> }>('data/budget/verification.json');
  const open = verification.years.flatMap((y) => y.checks.flatMap((c) => c.failures.filter((f) => !f.known))).length + verification.accounts.reduce((s, a) => s + a.failures.length, 0);
  if (open) throw new Error(`verification.json lists ${open} unexplained discrepancies – run npm run verify and fix them first`);

  const sourcesRaw = read<Array<{ id: string; file: string; url: string; landingPage: string; publisher: string; title: string; retrieved: string; sha256: string; license?: string }>>('data/raw/SOURCES.json');
  const docs = readdirSync('data/budget')
    .filter((f) => /^\d{4}\.json$/.test(f))
    .map((f) => read<BudgetDocument>(`data/budget/${f}`))
    .sort((a, b) => b.budgetYear - a.budgetYear); // newest first
  const latest = docs[0];
  const accounts = read<AnnualAccount[]>('data/budget/accounts.json');
  const known = read<Known[]>('data/known-discrepancies.json');
  const caveats = read<Caveat[]>('data/caveats.json');
  const fr = read<FurtherReading>('data/context/further-reading.json');

  // --- flags ------------------------------------------------------------------------------------------------------
  const flags: Record<string, Flag> = {};
  for (const k of known)
    flags[k.id] = {
      id: k.id,
      type: 'abweichung',
      title: k.title,
      explanation: k.explanation,
      sources: [{ doc: docOf(k.year).source.id, page: firstPage(k) }],
    };
  for (const c of caveats)
    flags[c.id] = {
      id: c.id,
      type: 'unklar',
      title: c.title,
      explanation: c.explanation,
      sources: c.sources.flatMap((s): Flag['sources'] => ('url' in s ? [s] : s.pages.map((page) => ({ doc: s.doc, page })))),
    };
  const entries = [...known.map((k) => ({ id: k.id, year: k.year, affects: k.affects })), ...caveats.map((c) => ({ id: c.id, year: c.year, affects: c.affects }))];

  function docOf(year: number) {
    const d = docs.find((x) => x.budgetYear === year);
    if (!d) throw new Error(`no budget ${year}`);
    return d;
  }
  function docTitle(year: number) {
    const d = docOf(year);
    return d.draft ? `Entwurf des Haushalts ${year}` : `Haushalt ${year}`;
  }
  function firstPage(k: Known): number {
    // the page of the first affected table, else of the first failure's page reference "(S. n)"
    const d = docOf(k.year);
    for (const a of k.affects) {
      if (a.scope === 'plan') {
        const t = d.units.find((u) => u.id === a.unit)?.[a.kind];
        if (t) return t.pages[0];
      }
      if (a.scope === 'investment') return d.investmentOverview?.measures.find((m) => m.produkt === a.produkt && m.name === a.name)?.page ?? 1;
      if (a.scope === 'equity' && d.equity) return d.equity.page;
      if (a.scope === 'liabilities' && d.liabilities) return d.liabilities.page;
    }
    const m = /\(S\. (\d+)/.exec(k.failures[0]?.text ?? '');
    return m ? Number(m[1]) : 1;
  }
  const docYearOf = (id: string) => docs.find((d) => d.source.id === id)?.budgetYear ?? null;

  // --- series -----------------------------------------------------------------------------------------------------
  const accountYears = new Map<number, { rows: Map<string, number>; ref: { doc: string; page: number } }>();
  for (const a of accounts) {
    accountYears.set(a.year, { rows: new Map(a.rows.map((r) => [r.nr, r.values.ist ?? 0])), ref: { doc: a.source.id, page: a.page } });
    if (!accounts.some((x) => x.year === a.year - 1))
      accountYears.set(a.year - 1, { rows: new Map(a.rows.map((r) => [r.nr, r.values.vorjahr ?? 0])), ref: { doc: a.source.id, page: a.page } });
  }

  type Pick = { doc: BudgetDocument; table: PlanTable; col: string; s: Status };
  function pick(unitId: string, kind: 'ergebnisplan' | 'finanzplan', year: number): Pick | null {
    const Y = String(year);
    const has = (d: BudgetDocument, k: string) => {
      const t = d.units.find((u) => u.id === unitId)?.[kind];
      return t && t.columns.some((c) => c.key === Y && c.kind === k) ? t : null;
    };
    for (const d of docs) {
      const t = has(d, 'ergebnis');
      if (t) return { doc: d, table: t, col: Y, s: 'ist-vorlaeufig' };
    }
    const own = docs.find((d) => d.budgetYear === year);
    const t = own && has(own, 'ansatz');
    if (own && t) return { doc: own, table: t, col: Y, s: own.draft ? 'entwurf' : 'beschlossen' };
    for (const d of docs) {
      const p = has(d, 'planung') ?? has(d, 'ansatz');
      if (p) return { doc: d, table: p, col: Y, s: year > d.budgetYear ? 'planung' : 'beschlossen' };
    }
    return null;
  }
  const allYears = [...new Set(docs.flatMap((d) => d.units[0].ergebnisplan!.columns.filter((c) => c.year).map((c) => c.year!)))].sort();
  const key = (r: { section: string; nr: string }) => (r.section ? `${r.section}.${r.nr}` : r.nr);
  const TEIL_F = ['lfd.9', 'lfd.16', 'lfd.17', 'inv.6', 'inv.13', 'inv.14'];

  function flagUses(unitId: string, kind: 'ergebnisplan' | 'finanzplan', picks: Map<number, Pick>): FlagUse[] {
    const out: FlagUse[] = [];
    for (const e of entries)
      for (const a of e.affects) {
        if (a.scope !== 'plan' || a.unit !== unitId || a.kind !== kind) continue;
        const p = picks.get(Number(a.column));
        // only where the value shown is the one the entry is about (same document)
        if (p && p.doc.budgetYear === e.year) out.push({ flag: e.id, kind: kind === 'ergebnisplan' ? 'e' : 'f', year: Number(a.column), rows: a.rows });
      }
    return out;
  }

  const series: Record<string, Series> = {};
  const unitIds = [...new Set(docs.flatMap((d) => d.units.map((u) => u.id)))];
  for (const id of unitIds) {
    const newest = docs.find((d) => d.units.some((u) => u.id === id))!;
    const u = newest.units.find((x) => x.id === id) as Unit;
    const e: Record<string, Record<number, number>> = {};
    const f: Record<string, Record<number, number>> = {};
    const s: Series = {
      id,
      name: u.name,
      level: u.level === 'gesamt' ? 'gesamt' : u.level === 'produktbereich' ? 'bereich' : 'produkt',
      parent: u.level === 'gesamt' ? null : u.level === 'produktbereich' ? 'gesamt' : u.produktbereich,
      group: u.produktgruppe ?? null,
      years: [],
      e: {},
      eSrc: {},
      f: {},
      fSrc: {},
      flags: [],
      description: u.description?.text ?? null,
    };
    for (const kind of ['ergebnisplan', 'finanzplan'] as const) {
      const picks = new Map<number, Pick>();
      for (const y of allYears) {
        const p = pick(id, kind, y);
        if (p) picks.set(y, p);
      }
      const vals = kind === 'ergebnisplan' ? e : f;
      const src = kind === 'ergebnisplan' ? s.eSrc : s.fSrc;
      for (const [y, p] of picks) {
        src[y] = { doc: p.doc.source.id, page: p.table.pages[0], s: p.s };
        for (const r of p.table.rows) {
          const k = key(r);
          if (kind === 'finanzplan' && s.level !== 'gesamt' && !TEIL_F.includes(k)) continue;
          (vals[k] ??= {})[y] = r.values[p.col] ?? 0;
        }
      }
      s.flags.push(...flagUses(id, kind, picks));
    }
    // audited results replace the provisional ones for the city as a whole (and the flags on those)
    if (id === 'gesamt')
      for (const [y, a] of accountYears) {
        for (const [nr, v] of a.rows) (e[nr] ??= {})[y] = v;
        s.eSrc[y] = { ...a.ref, s: 'ist' };
        s.flags = s.flags.filter((x) => !(x.kind === 'e' && x.year === y));
      }
    s.years = [...new Set([...Object.keys(s.eSrc), ...Object.keys(s.fSrc)].map(Number))].sort((a, b) => a - b);
    const pack = (vals: Record<string, Record<number, number>>) =>
      Object.fromEntries(
        Object.entries(vals)
          .map(([row, byYear]) => [row, s.years.map((y) => byYear[y] ?? null)] as const)
          .filter(([, arr]) => arr.some((v) => v !== null && v !== 0)),
      );
    s.e = pack(e);
    s.f = pack(f);
    series[id] = s;
  }

  // years in which the city total is audited but the areas are only provisional: the parts do not add up to the
  // whole there, and the site must say so
  const gesamt = series.gesamt;
  for (const [y] of accountYears) {
    const at = (x: Series, row: string) => x.e[row]?.[x.years.indexOf(y)] ?? 0;
    const areas = Object.values(series).filter((x) => x.level === 'bereich' && x.eSrc[y]);
    if (!areas.length) continue;
    const id = `bereiche-vorlaeufig-${y}`;
    const diff = (row: string) => at(gesamt, row) - areas.reduce((t, a) => t + at(a, row), 0);
    const docId = areas[0].eSrc[y].doc;
    flags[id] = {
      id,
      type: 'abweichung',
      title: `Die Bereiche ${y} sind vorläufige Zahlen`,
      explanation: `Für ${y} liegt für die Stadt insgesamt der Jahresabschluss vor, für die einzelnen Bereiche aber nur das vorläufige Ergebnis aus dem ${docTitle(docYearOf(docId)!)}. Zusammengezählt weichen die Bereiche deshalb vom Jahresabschluss ab: bei den Ausgaben (Aufwendungen) um ${eur(diff('17'))}, bei den Einnahmen (Erträgen) um ${eur(diff('10'))}.`,
      sources: [areas[0].eSrc[y], gesamt.eSrc[y]].map(({ doc, page }) => ({ doc, page })),
    };
    for (const a of areas) a.flags.push({ flag: id, kind: 'e', year: y });
  }

  // --- what earlier budgets planned -------------------------------------------------------------------------------
  const plannedThen: SiteData['plannedThen'] = {};
  for (const d of docs) {
    const t = d.units.find((u) => u.level === 'gesamt')!.ergebnisplan!;
    const cols = t.columns.filter((c) => c.kind === 'ansatz' || c.kind === 'planung').filter((c) => c.year! >= d.budgetYear);
    const e: Record<string, Record<number, number>> = {};
    for (const r of t.rows) for (const c of cols) (e[r.nr] ??= {})[c.year!] = r.values[c.key] ?? 0;
    plannedThen[d.budgetYear] = { ref: { doc: d.source.id, page: t.pages[0] }, e };
  }

  // --- investment measures of the newest budget -------------------------------------------------------------------
  const readingFor = (produkt: string, name: string) =>
    Object.entries(fr.topics)
      .filter(([, t]) => t.about.some((a) => 'measure' in a && a.measure.produkt === produkt && new RegExp(a.measure.name).test(name)))
      .map(([id]) => id);
  const measureFlags = (produkt: string, name: string) =>
    entries.filter((e) => e.year === latest.budgetYear && e.affects.some((a) => a.scope === 'investment' && a.produkt === produkt && a.name === name)).map((e) => e.id);
  const ov = latest.investmentOverview!;
  const measures: Measure[] = ov.measures.map((m) => {
    const produkt = (m.produkt ?? m.einzahlung?.produkt)!;
    const name = (m.name ?? m.einzahlung?.name)!;
    return {
      produkt,
      name,
      out: Object.fromEntries(ov.years.map((y) => [Number(y), m.auszahlungen[y] ?? 0])),
      in: Object.fromEntries(ov.years.map((y) => [Number(y), m.einzahlung?.values[y] ?? 0])),
      ref: { doc: latest.source.id, page: m.page },
      s: latest.draft ? 'entwurf' : 'beschlossen',
      flags: measureFlags(produkt, name),
      reading: readingFor(produkt, name),
    };
  });

  // --- equity -----------------------------------------------------------------------------------------------------
  const statusOf = (d: BudgetDocument, year: number, printed: string): Status => {
    if (/^IST/i.test(printed)) return accountYears.has(year) ? 'ist' : 'ist-vorlaeufig';
    if (year === d.budgetYear) return d.draft ? 'entwurf' : 'beschlossen';
    return year < d.budgetYear ? 'beschlossen' : 'planung';
  };
  const equity: EquityPoint[] = [];
  const equityPlannedThen: SiteData['equityPlannedThen'] = {};
  // an audited total that a newer budget states in the notes below its table ranks above the provisional total an
  // older budget printed for that year (Ist > Ist, vorläufig); the newest document stating one wins. Years that a
  // table already has as audited (a published Jahresabschluss) keep that column, which is the same figure (verify).
  for (const d of docs) {
    const o = d.equity?.opening;
    if (!o?.audited || accountYears.has(o.year) || equity.some((p) => p.year === o.year)) continue;
    equity.push({
      year: o.year,
      total: o.total,
      jahresergebnis: null,
      verlustvortrag: null,
      src: { doc: d.source.id, page: d.equity!.page, s: 'ist' },
      flags: [],
    });
  }
  for (const d of docs) {
    const eq = d.equity;
    if (!eq) continue;
    const row = (re: RegExp) => eq.rows.find((r) => re.test(r.label))!;
    for (const c of eq.columns) {
      const Y = String(c.year);
      const s = statusOf(d, c.year, c.status);
      if (s === 'planung' || (s === 'beschlossen' && c.year > d.budgetYear)) continue;
      if (equity.some((p) => p.year === c.year)) continue; // newest document first
      // only the total: the reserve rows are printed before result allocation in one budget and after it in another
      // (see docs/kleingedrucktes.md), so they are left out of the site data altogether
      equity.push({
        year: c.year,
        total: row(/^Summe Eigenkapital/).values[Y] ?? 0,
        jahresergebnis: row(/^Jahresergebnis/).values[Y],
        verlustvortrag: row(/^Bilanzieller Verlustvortrag/).values[Y],
        src: { doc: d.source.id, page: eq.page, s },
        flags: entries.filter((e) => e.year === d.budgetYear && e.affects.some((a) => a.scope === 'equity' && a.column === Y)).map((e) => e.id),
      });
    }
    if (d !== latest)
      equityPlannedThen[d.budgetYear] = {
        ref: { doc: d.source.id, page: eq.page },
        total: Object.fromEntries(eq.columns.filter((c) => c.year >= d.budgetYear).map((c) => [c.year, row(/^Summe Eigenkapital/).values[String(c.year)] ?? 0])),
      };
  }
  // the newest document's plan years complete the series
  if (latest.equity) {
    const eq = latest.equity;
    const row = (re: RegExp) => eq.rows.find((r) => re.test(r.label))!;
    for (const c of eq.columns) {
      if (equity.some((p) => p.year === c.year)) continue;
      const Y = String(c.year);
      equity.push({
        year: c.year,
        total: row(/^Summe Eigenkapital/).values[Y] ?? 0,
        jahresergebnis: row(/^Jahresergebnis/).values[Y],
        verlustvortrag: row(/^Bilanzieller Verlustvortrag/).values[Y],
        src: { doc: latest.source.id, page: eq.page, s: statusOf(latest, c.year, c.status) },
        flags: entries.filter((e) => e.year === latest.budgetYear && e.affects.some((a) => a.scope === 'equity' && a.column === Y)).map((e) => e.id),
      });
    }
  }
  equity.sort((a, b) => a.year - b.year);

  // --- debt -------------------------------------------------------------------------------------------------------
  const debt: DebtPoint[] = [];
  const isoDate = (de: string) => de.split('.').reverse().join('-');
  for (const d of [...docs].reverse()) {
    const li = d.liabilities;
    if (!li) continue;
    const v = (nr: string, col: string) => li.rows.find((r) => r.nr === nr)?.values[col] ?? 0;
    const total = li.rows.find((r) => /^Summe aller Verbindlichkeiten/.test(r.label))!;
    const cols = d === latest ? li.columns : li.columns.slice(0, 1);
    for (const c of cols) {
      // a column with a cut-off date (footnote) is the balance on that day, not at a year end, and not settled
      const date = c.asOf
        ? isoDate(c.asOf)
        : c.key === 'endeVorvorjahr' ? isoDate(c.label) : c.key === 'beginnHaushaltsjahr' ? `${d.budgetYear - 1}-12-31` : `${d.budgetYear}-12-31`;
      const balanceYear = Number(date.slice(0, 4));
      const s: Status = c.asOf
        ? 'stichtag'
        : c.key === 'endeHaushaltsjahr' ? (d.draft ? 'entwurf' : 'beschlossen') : accountYears.has(balanceYear) ? 'ist' : 'ist-vorlaeufig';
      debt.push({
        date,
        label: c.asOf
          ? `Stand ${c.asOf}`
          : c.key === 'endeHaushaltsjahr' ? `Ende ${d.budgetYear} (Schätzung)` : c.key === 'beginnHaushaltsjahr' ? `Ende ${balanceYear} (vorläufig)` : `Ende ${balanceYear}`,
        investitionskredite: v('2', c.key),
        liquiditaetskredite: v('3', c.key),
        total: total.values[c.key] ?? 0,
        src: { doc: d.source.id, page: li.page, s },
        estimate: c.key === 'endeHaushaltsjahr',
        flags: entries.filter((e) => e.year === d.budgetYear && e.affects.some((a) => a.scope === 'liabilities' && a.column === c.key)).map((e) => e.id),
      });
    }
  }

  // --- tax rates: the rates each budget set for its own year ---------------------------------------------------
  const taxRates = docs
    .map((d) => {
      const kf = d.keyFigures.find((k) => k.year === d.budgetYear)!;
      return { year: d.budgetYear, ...kf.hebesaetze, src: { doc: d.source.id, page: kf.page, s: (d.draft ? 'entwurf' : 'beschlossen') as Status } };
    })
    .sort((a, b) => a.year - b.year);

  // --- revenue in detail: taxes one by one, Schlüsselzuweisungen – each budget for its own year (an Ansatz) --------
  const TAX_KEYS: Array<[RegExp, TaxKey]> = [
    [/^Grundsteuer A$/, 'grundsteuerA'],
    [/^Grundsteuer B$/, 'grundsteuerB'],
    [/^Gewerbesteuer$/, 'gewerbesteuer'],
    [/^Gemeindeanteil an der Einkommensteuer$/, 'einkommensteuer'],
    [/^Gemeindeanteil an der Umsatzsteuer$/, 'umsatzsteuer'],
    [/^Kompensationsleistungen/, 'kompensation'],
    [/^Vergnügungssteuer für Tanz/, 'vergnuegungTanz'],
    [/^Vergnügungssteuer für Spiel/, 'vergnuegungSpiel'],
    [/^Wettbürosteuer$/, 'wettbuero'],
    [/^Hundesteuer$/, 'hundesteuer'],
    [/^Zweitwohnungssteuer$/, 'zweitwohnung'],
  ];
  const statusOfOwn = (d: BudgetDocument): Status => (d.draft ? 'entwurf' : 'beschlossen');
  const docFlags = (d: BudgetDocument, scope: string) => entries.filter((e) => e.year === d.budgetYear && e.affects.some((a) => a.scope === scope)).map((e) => e.id);
  const taxes: TaxBreakdown[] = docs
    .filter((d) => d.taxes)
    .map((d) => ({
      year: d.budgetYear,
      src: { doc: d.source.id, page: d.taxes!.page, s: statusOfOwn(d) },
      flags: docFlags(d, 'taxes'),
      items: d.taxes!.items.map((i) => {
        const key = TAX_KEYS.find(([re]) => re.test(i.label))?.[1];
        if (!key) throw new Error(`Haushalt ${d.budgetYear}: unbekannte Steuerart „${i.label}“`);
        return { key, label: i.label, v: i.amount };
      }),
    }))
    .sort((a, b) => a.year - b.year);
  const keyAllocation = docs
    .filter((d) => d.keyAllocation)
    .map((d) => ({ year: d.budgetYear, v: d.keyAllocation!.amount, src: { doc: d.source.id, page: d.keyAllocation!.page, s: statusOfOwn(d) }, flags: [] as string[] }))
    .sort((a, b) => a.year - b.year);

  // --- population (Open Data) -------------------------------------------------------------------------------------
  const popSrc = sourcesRaw.find((s) => s.id === 'grevenbroich-bevoelkerungsentwicklung')!;
  const population = readFileSync(`data/raw/${popSrc.file}`, 'utf8')
    .replace(/^﻿/, '')
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split(';').map(Number))
    .map(([year, value]) => ({ year, value, ref: { doc: popSrc.id } }))
    .sort((a, b) => a.year - b.year);

  // --- further reading --------------------------------------------------------------------------------------------
  const reading: SiteData['reading'] = {};
  for (const [id, t] of Object.entries(fr.topics))
    reading[id] = {
      title: t.title,
      links: fr.links.filter((l) => l.topic === id).map(({ topic: _t, verified: _v, ...rest }) => rest),
      products: t.about.flatMap((a) => ('product' in a ? [a.product] : [])),
      chapters: t.about.flatMap((a) => ('topic' in a ? [a.topic] : [])),
    };

  const used = new Set([...docs.map((d) => d.source.id), ...accounts.map((a) => a.source.id), popSrc.id]);
  return {
    generatedFrom: sourcesRaw.filter((s) => used.has(s.id)).map((s) => ({ id: s.id, sha256: s.sha256 })),
    budgetYear: latest.budgetYear,
    draft: latest.draft,
    sources: Object.fromEntries(
      sourcesRaw.map((s) => [s.id, { title: s.title, url: s.url, landingPage: s.landingPage, publisher: s.publisher, retrieved: s.retrieved, license: s.license }]),
    ),
    rowLabels: {
      gesamtE: Object.fromEntries(latest.units.find((u) => u.level === 'gesamt')!.ergebnisplan!.rows.map((r) => [r.nr, r.label])),
      teilE: Object.fromEntries(latest.units.find((u) => u.level === 'produktbereich')!.ergebnisplan!.rows.map((r) => [r.nr, r.label])),
      gesamtF: Object.fromEntries(latest.units.find((u) => u.level === 'gesamt')!.finanzplan!.rows.map((r) => [key(r), r.label])),
    },
    series,
    plannedThen,
    measures,
    equity,
    equityPlannedThen,
    debt,
    taxRates,
    taxes,
    keyAllocation,
    population,
    quotes: Object.fromEntries(
      read<Quote[]>('data/quotes.json').map((q) => [
        q.id,
        { ref: { doc: q.doc, page: q.page }, verbatim: q.verbatim, values: Object.fromEntries(q.values.map((v) => [v.key, { cents: parsePrinted(v.printed), printed: v.printed }])) },
      ]),
    ),
    flags,
    reading,
    verification: {
      comparisons: verification.comparisons,
      budgets: docs.length,
      accounts: accounts.length,
      unexplained: 0,
      documented: known.length,
      caveats: caveats.length,
    },
  };
}

function eur(c: number): string {
  return `${(c / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = buildSiteData();
  mkdirSync('src/generated', { recursive: true });
  const json = JSON.stringify(data);
  writeFileSync('src/generated/site.json', json + '\n');
  console.log(`src/generated/site.json: ${(json.length / 1024).toFixed(0)} KiB, sha256 ${createHash('sha256').update(json).digest('hex').slice(0, 12)}…`);
}
