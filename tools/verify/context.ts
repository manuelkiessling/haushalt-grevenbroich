/**
 * Checks for data/context/further-reading.json: every link must belong to a declared topic, and every topic must
 * point at something that exists in the budget it is shown with – a measure in the investment list, a product, or
 * one of the site's thematic chapters. A renamed or dropped measure therefore breaks the build instead of leaving
 * an article silently attached to nothing (or to the wrong thing).
 */
import type { BudgetDocument } from '../extract/model.ts';
import type { CheckResult } from './checks.ts';

/** Chapters of the site that are not a single measure or product; tests/pages.test.ts checks that each one is named by a topic and that the start page shows those topics. */
export const CHAPTERS = ['gewerbesteuer', 'kreisumlage', 'hebesaetze', 'stadtbetriebe', 'haushalt'] as const;

export interface FurtherReading {
  retrieved: string;
  topics: Record<string, { title: string; about: Array<{ measure: { produkt: string; name: string } } | { product: string } | { topic: string }> }>;
  links: Array<{
    topic: string;
    url: string;
    title: string;
    publisher: string;
    date: string | null;
    type: 'amtlich' | 'presse' | 'video' | 'politik' | 'sonstiges';
    paywall: boolean;
    summary: string;
    verified: 'opened' | 'search-result';
  }>;
}

export function checkFurtherReading(doc: BudgetDocument, fr: FurtherReading): CheckResult {
  const failures: string[] = [];
  let comparisons = 0;
  const measures = doc.investmentOverview?.measures ?? [];
  for (const [id, t] of Object.entries(fr.topics)) {
    if (!fr.links.some((l) => l.topic === id)) failures.push(`Thema ${id} hat keine Quellen`);
    for (const a of t.about) {
      comparisons++;
      if ('measure' in a) {
        const re = new RegExp(a.measure.name);
        if (!measures.some((m) => m.produkt === a.measure.produkt && m.name !== null && re.test(m.name)))
          failures.push(`Thema ${id}: keine Maßnahme /${a.measure.name}/ in Produkt ${a.measure.produkt}`);
      } else if ('product' in a) {
        if (!doc.units.some((u) => u.level === 'produkt' && u.id === a.product)) failures.push(`Thema ${id}: Produkt ${a.product} fehlt`);
      } else if (!(CHAPTERS as readonly string[]).includes(a.topic)) failures.push(`Thema ${id}: unbekanntes Kapitel ${a.topic}`);
    }
  }
  const seen = new Set<string>();
  for (const l of fr.links) {
    comparisons++;
    if (!fr.topics[l.topic]) failures.push(`Quelle ${l.url}: unbekanntes Thema ${l.topic}`);
    if (!/^https:\/\/[^\s]+$/.test(l.url)) failures.push(`Quelle ${l.url}: keine https-URL`);
    if (seen.has(`${l.topic} ${l.url}`)) failures.push(`Quelle ${l.url} doppelt in ${l.topic}`);
    seen.add(`${l.topic} ${l.url}`);
    if (l.date && !/^\d{4}-\d{2}(-\d{2})?$/.test(l.date)) failures.push(`Quelle ${l.url}: Datum ${l.date}`);
    if (!l.title || !l.publisher || !l.summary) failures.push(`Quelle ${l.url}: Angaben unvollständig`);
  }
  return {
    id: 'weiterlesen',
    group: 'Kontext',
    description: 'Weiterführende Quellen verweisen auf existierende Maßnahmen, Produkte und Kapitel',
    comparisons,
    failures,
  };
}
