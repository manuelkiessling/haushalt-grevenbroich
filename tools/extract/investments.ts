/**
 * "Übersicht aller Investitionsmaßnahmen der Stadt Grevenbroich nach Produkten" (pages 647–651):
 * every investment measure with its payments 2027–2030, the grant or sale income attached to it, and the city's own
 * share. A row is anchored on the line that carries the product number(s); wrapped labels above and below belong to
 * the nearest anchored row.
 */
import { type Page, type Item, type Line, isAmount, parseCents, joinItems } from './pdf.ts';
import type { Cents } from './model.ts';

export interface InvestmentMeasure {
  produkt: string | null; // product of the payment side
  name: string | null;
  auszahlungen: Record<string, Cents | null>;
  einzahlung: { produkt: string; name: string; values: Record<string, Cents | null> } | null;
  eigenanteil: { laufendesJahr: Cents | null; folgejahre: Cents | null };
  page: number;
}

export interface InvestmentOverview {
  years: string[];
  measures: InvestmentMeasure[];
  totals: { auszahlungen: Record<string, Cents>; einzahlungen: Record<string, Cents>; eigenanteil: { laufendesJahr: Cents; folgejahre: Cents } };
  pages: number[];
}

const amountOf = (it: Item) => it.s.replace('€', '').trim();
// this list also contains amounts typed without thousands separators ("150000")
const PLAIN = /^-?\d{4,}$/;
const isMoney = (it: Item) => isAmount(amountOf(it)) || PLAIN.test(amountOf(it));
const cents = (it: Item) => (PLAIN.test(amountOf(it)) ? Number(amountOf(it)) * 100 : parseCents(amountOf(it)));

export function parseInvestmentOverview(pages: Page[], pageNos: number[]): InvestmentOverview {
  const measures: InvestmentMeasure[] = [];
  let totals: InvestmentOverview['totals'] | null = null;
  let years: string[] = [];

  for (const n of pageNos) {
    const lines = pages[n - 1].lines.filter((l) => l.text !== String(n));
    const hIdx = lines.findIndex((l) => l.items.filter((i) => /^20\d\d$/.test(i.s.trim())).length === 8);
    if (hIdx < 0) throw new Error(`p.${n}: investment overview header not found`);
    const yearItems = lines[hIdx].items.filter((i) => /^20\d\d$/.test(i.s.trim()));
    years = yearItems.slice(0, 4).map((i) => i.s.trim());
    const own = lines
      .slice(hIdx - 3, hIdx)
      .flatMap((l) => l.items)
      .filter((i) => /^(Lfd\. HH-Jahr|Folgejahre)$/.test(i.s.trim()))
      .sort((a, b) => a.x - b.x);
    if (own.length !== 2) throw new Error(`p.${n}: own-share columns not found`);
    const cols = [
      ...yearItems.slice(0, 4).map((i) => ({ key: `aus.${i.s.trim()}`, c: (i.x + i.r) / 2 })),
      ...yearItems.slice(4).map((i) => ({ key: `ein.${i.s.trim()}`, c: (i.x + i.r) / 2 })),
      { key: 'own.lfd', c: (own[0].x + own[0].r) / 2 },
      { key: 'own.folge', c: (own[1].x + own[1].r) / 2 },
    ].sort((a, b) => a.c - b.c);
    const colFor = (it: Item) => {
      for (let k = cols.length - 1; k >= 0; k--) {
        const next = cols[k + 1]?.c ?? cols[k].c + 90;
        if (it.r > cols[k].c + 3 && it.r < next - 3) return cols[k].key;
      }
      throw new Error(`p.${n}: amount ${it.s} (r=${it.r.toFixed(0)}) matches no column`);
    };
    const leftLabelMax = cols[0].c - 25; // payment-side label ends before the first amount column
    const rightCodeMin = cols[3].c + 30; // the income-side product number sits after the last payment column
    const rightLabelMax = cols[4].c - 25;

    interface Row {
      y: number;
      leftCode: string | null;
      rightCode: string | null;
      left: Array<{ y: number; it: Item }>;
      right: Array<{ y: number; it: Item }>;
      amounts: Record<string, Cents>;
    }
    const rows: Row[] = [];
    const orphans: Array<{ line: Line }> = [];
    const body = lines.slice(hIdx + 1);
    for (const line of body) {
      if (line.text.startsWith('Summen')) {
        const t: Record<string, Cents> = {};
        for (const it of line.items.filter(isMoney)) t[colFor(it)] = cents(it);
        totals = {
          auszahlungen: Object.fromEntries(years.map((y) => [y, t[`aus.${y}`]])),
          einzahlungen: Object.fromEntries(years.map((y) => [y, t[`ein.${y}`]])),
          eigenanteil: { laufendesJahr: t['own.lfd'], folgejahre: t['own.folge'] },
        };
        continue;
      }
      const codes = line.items.filter((i) => /^\d{5}$/.test(i.s.trim()));
      const leftCode = codes.find((i) => i.x < leftLabelMax);
      const rightCode = codes.find((i) => i.x > rightCodeMin && i.x < rightLabelMax);
      const prev = rows.at(-1);
      // the two halves of a row are sometimes set a few points apart vertically
      if (prev && Math.abs(prev.y - line.y) <= 8 && !(leftCode && prev.leftCode) && !(rightCode && prev.rightCode) && (leftCode || rightCode)) {
        prev.leftCode ??= leftCode?.s.trim() ?? null;
        prev.rightCode ??= rightCode?.s.trim() ?? null;
      } else if (leftCode || rightCode) {
        rows.push({ y: line.y, leftCode: leftCode?.s.trim() ?? null, rightCode: rightCode?.s.trim() ?? null, left: [], right: [], amounts: {} });
      }
      orphans.push({ line });
    }
    if (!rows.length) continue;
    for (const { line } of orphans) {
      const nearest = (pred: (r: Row) => boolean) =>
        rows.filter(pred).reduce<Row | null>((a, b) => (!a || Math.abs(b.y - line.y) < Math.abs(a.y - line.y) ? b : a), null);
      for (const it of line.items) {
        if (/^\d{5}$/.test(it.s.trim()) && (it.x < leftLabelMax || (it.x > rightCodeMin && it.x < rightLabelMax))) continue;
        if (isMoney(it) && it.x > leftLabelMax) {
          const r = nearest(() => true)!;
          const key = colFor(it);
          if (r.amounts[key] !== undefined) throw new Error(`p.${n}: two amounts for ${key} near "${line.text}"`);
          r.amounts[key] = cents(it);
        } else if (/\d{3}/.test(it.s) && it.x > leftLabelMax && !(it.x > rightCodeMin && it.r < rightLabelMax)) {
          throw new Error(`p.${n}: digits outside of any amount column: "${it.s}"`);
        } else if (it.x < leftLabelMax) {
          nearest((r) => !!r.leftCode)?.left.push({ y: line.y, it });
        } else if (it.x > rightCodeMin) {
          nearest((r) => !!r.rightCode)?.right.push({ y: line.y, it });
        } else {
          throw new Error(`p.${n}: unplaceable text "${it.s}"`);
        }
      }
    }
    const label = (parts: Array<{ y: number; it: Item }>) => {
      const ys = [...new Set(parts.map((p) => p.y))].sort((a, b) => b - a);
      return ys
        .map((y) => joinItems(parts.filter((p) => p.y === y).map((p) => p.it)))
        .join(' ')
        .replace(/(\p{Ll})- (\p{Ll})/gu, '$1$2')
        .trim();
    };
    for (const r of rows) {
      const val = (k: string) => (r.amounts[k] === undefined ? null : r.amounts[k]);
      const ein = Object.fromEntries(years.map((y) => [y, val(`ein.${y}`)]));
      measures.push({
        produkt: r.leftCode,
        name: r.leftCode ? label(r.left) : null,
        auszahlungen: Object.fromEntries(years.map((y) => [y, val(`aus.${y}`)])),
        einzahlung: r.rightCode ? { produkt: r.rightCode, name: label(r.right), values: ein } : null,
        eigenanteil: { laufendesJahr: val('own.lfd'), folgejahre: val('own.folge') },
        page: n,
      });
      if (!r.rightCode && years.some((y) => ein[y] !== null)) throw new Error(`p.${n}: income amounts without income product in row ${r.leftCode}`);
    }
  }
  if (!totals) throw new Error('investment overview: no totals line');
  return { years, measures, totals, pages: pageNos };
}
