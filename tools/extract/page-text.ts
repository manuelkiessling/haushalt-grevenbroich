/**
 * The running text of each page, as our PDF reader sees it (lines joined, pages separated by form feeds). Used to
 * verify figures quoted from the text (data/quotes.json). Written next to the PDF as <file>.pages.txt.
 */
import { writeFileSync } from 'node:fs';
import type { Page } from './pdf.ts';

export const pageTextFile = (pdf: string) => pdf.replace(/\.pdf$/i, '.pages.txt');

export function writePageText(pdf: string, pages: Page[]): void {
  writeFileSync(pageTextFile(pdf), pages.map((p) => [...p.lines].sort((a, b) => b.y - a.y).map((l) => l.text).join('\n')).join('\f'));
}
