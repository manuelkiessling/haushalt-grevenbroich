/**
 * npm run verify
 *
 * Runs every check on every extracted budget (data/budget/<year>.json) and writes data/budget/verification.json,
 * the protocol the site shows to its readers. Exits non-zero if anything fails – and `npm run build` runs this
 * first, so a site with unverified numbers cannot be built.
 *
 * If a *source document itself* contradicts itself somewhere, that is recorded in data/known-discrepancies.json
 * with an explanation and the scope it affects; such a failure is reported, shown on the site next to every value
 * it affects, and does not stop the build – but only as long as it is exactly the failure recorded there.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { runChecks, checkCarryOver } from './checks.ts';
import { checkFurtherReading, type FurtherReading } from './context.ts';
import { checkAccounts, revisions } from './accounts.ts';
import { checkQuotes, type Quote } from './quotes.ts';
import type { AnnualAccount } from '../extract/annual-accounts.ts';
import type { BudgetDocument } from '../extract/model.ts';

const sources = JSON.parse(readFileSync('data/raw/SOURCES.json', 'utf8')) as Array<{ id: string; file: string; sha256: string }>;

export type Affected =
  | { scope: 'plan'; kind: 'ergebnisplan' | 'finanzplan'; unit: string; column: string; rows?: string[] }
  | { scope: 'investment'; produkt: string; name: string }
  | { scope: 'equity'; column: string }
  | { scope: 'liabilities'; column: string }
  | { scope: 'taxes' };
export interface Known {
  /** stable id, referenced by the site's flags */
  id: string;
  year: number;
  /** short, for lists */
  title: string;
  explanation: string;
  /** which values the site must mark – see src/data/flags.ts */
  affects: Affected[];
  /** the exact failure texts of `npm run verify` this one cause explains */
  failures: Array<{ check: string; text: string }>;
}

/** an explanation must point at values that exist, or the site would mark nothing */
function unresolved(doc: BudgetDocument, a: Affected): string | null {
  if (a.scope === 'investment') {
    const ok = doc.investmentOverview?.measures.some((m) => m.produkt === a.produkt && m.name === a.name);
    return ok ? null : `Maßnahme "${a.name}" (${a.produkt}) nicht in der Investitionsliste`;
  }
  if (a.scope === 'equity') return doc.equity?.columns.some((c) => String(c.year) === a.column) ? null : `Eigenkapital-Spalte ${a.column} fehlt`;
  if (a.scope === 'liabilities') return doc.liabilities?.columns.some((c) => c.key === a.column) ? null : `Verbindlichkeiten-Spalte ${a.column} fehlt`;
  if (a.scope === 'taxes') return doc.taxes ? null : 'Steuertabelle fehlt';
  const u = doc.units.find((x) => x.id === a.unit);
  const t = u?.[a.kind];
  if (!t) return `${a.kind} von ${a.unit} fehlt`;
  if (!t.columns.some((c) => c.key === a.column)) return `Spalte ${a.column} fehlt in ${a.unit} ${a.kind}`;
  const missing = (a.rows ?? []).filter((r) => !t.rows.some((x) => (x.section ? `${x.section}.${x.nr}` : x.nr) === r));
  return missing.length ? `Zeilen ${missing.join(', ')} fehlen in ${a.unit} ${a.kind}` : null;
}
const known: Known[] = existsSync('data/known-discrepancies.json') ? JSON.parse(readFileSync('data/known-discrepancies.json', 'utf8')) : [];

/** found by reading, not by a check: unclear or contested data the site must mark (see data/caveats.json) */
interface Caveat {
  id: string;
  year: number;
  title: string;
  explanation: string;
  seriesBreak?: number;
  affects: Affected[];
  sources: Array<{ doc: string; pages: number[] } | { url: string }>;
}
const caveats: Caveat[] = existsSync('data/caveats.json') ? JSON.parse(readFileSync('data/caveats.json', 'utf8')) : [];
for (const c of caveats) if (known.some((k) => k.id === c.id) || caveats.filter((x) => x.id === c.id).length > 1) throw new Error(`id ${c.id} doppelt`);

const explain = (k: Known[], check: string, text: string) => k.find((x) => x.failures.some((f) => f.check === check && f.text === text));
for (const x of known) {
  if (known.filter((y) => y.id === x.id).length > 1) throw new Error(`known-discrepancies.json: id ${x.id} doppelt`);
  if (!x.title || !x.explanation) throw new Error(`known-discrepancies.json: ${x.id} braucht Titel und Erklärung`);
}

const years = readdirSync('data/budget')
  .map((f) => /^(\d{4})\.json$/.exec(f)?.[1])
  .filter((y): y is string => !!y)
  .map(Number)
  .sort((a, b) => b - a);

let unexplained = 0;
let total = 0;
const protocol = [];
for (const year of years) {
  const doc: BudgetDocument = JSON.parse(readFileSync(`data/budget/${year}.json`, 'utf8'));
  // the extracted data must stem from the pinned source file
  const src = sources.find((s) => s.id === doc.source.id)!;
  if (src.sha256 !== doc.source.sha256) throw new Error(`data/budget/${year}.json was extracted from a different file than SOURCES.json pins`);
  if (existsSync(`data/raw/${src.file}`)) {
    const sha = createHash('sha256').update(readFileSync(`data/raw/${src.file}`)).digest('hex');
    if (sha !== src.sha256) throw new Error(`SHA-256 of ${src.file} does not match SOURCES.json`);
  }
  console.log(`\n── Haushalt ${year}${doc.draft ? ' (Entwurf)' : ''} · ${src.file}`);
  const results = runChecks(doc);
  if (existsSync(`data/budget/${year - 1}.json`)) results.push(checkCarryOver(JSON.parse(readFileSync(`data/budget/${year - 1}.json`, 'utf8')), doc));
  // further reading and quoted figures are shown with the newest budget
  if (year === years[0] && existsSync('data/quotes.json')) results.push(checkQuotes(JSON.parse(readFileSync('data/quotes.json', 'utf8')) as Quote[], sources));
  if (year === years[0] && existsSync('data/context/further-reading.json'))
    results.push(checkFurtherReading(doc, JSON.parse(readFileSync('data/context/further-reading.json', 'utf8')) as FurtherReading));
  const k = known.filter((x) => x.year === year);
  for (const r of results) {
    total += r.comparisons;
    const open = r.failures.filter((f) => !explain(k, r.id, f));
    unexplained += open.length;
    const mark = r.failures.length === 0 ? '✓' : open.length === 0 ? '≈' : '✗';
    console.log(`${mark} ${r.id.padEnd(18)} ${String(r.comparisons).padStart(6)} Vergleiche  ${r.description}`);
    for (const f of r.failures.slice(0, 30)) console.log(`    ${open.includes(f) ? '✗' : '≈ (bekannt)'} ${f}`);
    if (r.failures.length > 30) console.log(`    … und ${r.failures.length - 30} weitere`);
  }
  // every recorded failure must still occur – otherwise the site would flag values that are fine
  for (const x of k)
    for (const f of x.failures)
      if (!results.some((r) => r.id === f.check && r.failures.includes(f.text))) {
        console.log(`✗ known-discrepancies.json ${x.id}: tritt nicht (mehr) auf: ${f.text}`);
        unexplained++;
      }
  for (const [file, list] of [['known-discrepancies.json', k], ['caveats.json', caveats.filter((c) => c.year === year)]] as const)
    for (const x of list)
      for (const a of x.affects) {
        const why = unresolved(doc, a);
        if (why) {
          console.log(`✗ ${file} ${x.id}: ${why}`);
          unexplained++;
        }
      }
  for (const c of caveats.filter((c) => c.year === year))
    for (const s of c.sources)
      if ('doc' in s && !sources.some((x) => x.id === s.doc)) {
        console.log(`✗ caveats.json ${c.id}: unbekannte Quelle ${s.doc}`);
        unexplained++;
      }
  protocol.push({
    year,
    draft: doc.draft,
    source: doc.source,
    comparisons: results.reduce((s, r) => s + r.comparisons, 0),
    checks: results.map((r) => ({
      ...r,
      failures: r.failures.map((f) => {
        const x = explain(k, r.id, f);
        return { text: f, known: x?.id ?? null, explanation: x?.explanation ?? null };
      }),
    })),
  });
}

// --- Jahresabschlüsse
const accounts: AnnualAccount[] = JSON.parse(readFileSync('data/budget/accounts.json', 'utf8'));
for (const a of accounts) {
  const src = sources.find((s) => s.id === a.source.id)!;
  if (src.sha256 !== a.source.sha256) throw new Error(`accounts.json ${a.year} was extracted from a different file than SOURCES.json pins`);
  if (existsSync(`data/raw/${src.file}`) && createHash('sha256').update(readFileSync(`data/raw/${src.file}`)).digest('hex') !== src.sha256)
    throw new Error(`SHA-256 of ${src.file} does not match SOURCES.json`);
}
console.log('\n── Jahresabschlüsse');
const accountChecks = checkAccounts(accounts);
for (const r of accountChecks) {
  total += r.comparisons;
  unexplained += r.failures.length;
  console.log(`${r.failures.length ? '✗' : '✓'} ${r.id.padEnd(18)} ${String(r.comparisons).padStart(6)} Vergleiche  ${r.description}`);
  for (const f of r.failures) console.log(`    ✗ ${f}`);
}
const budgets = years.map((y) => JSON.parse(readFileSync(`data/budget/${y}.json`, 'utf8')) as BudgetDocument);
const rev = revisions(accounts, budgets);
for (const r of rev.filter((x) => ['10', '17', '26'].includes(x.row)))
  console.log(`  vorläufig (Haushalt ${r.budget}) → Jahresabschluss ${r.year}, Zeile ${r.row}: ${((r.audited - r.provisional) / 100).toLocaleString('de-DE')} €`);

writeFileSync(
  'data/budget/verification.json',
  JSON.stringify({ comparisons: total, years: protocol, caveats, accounts: accountChecks.map((r) => ({ ...r, failures: r.failures.map((text) => ({ text, known: null, explanation: null })) })), revisions: rev, known }, null, 1) + '\n',
);
console.log(`\n${total} Einzelvergleiche in ${years.length} Haushalten und ${accounts.length} Jahresabschlüssen, ${unexplained} ungeklärte Abweichungen.`);
if (unexplained) process.exit(1);
