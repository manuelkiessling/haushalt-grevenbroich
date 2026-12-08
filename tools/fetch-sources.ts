/**
 * npm run fetch-sources
 *
 * Downloads every document listed in data/raw/SOURCES.json that is not there yet, from the city's (or the Open Data
 * portal's) own URL, and checks it against the pinned SHA-256. A document that changed at the source is not
 * overwritten: the run fails, and a person has to look at what changed (and re-run extraction and verification).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const sources = JSON.parse(readFileSync('data/raw/SOURCES.json', 'utf8')) as Array<{ id: string; file: string; url: string; sha256: string }>;
let failed = 0;
for (const s of sources) {
  const path = `data/raw/${s.file}`;
  if (existsSync(path)) {
    const sha = createHash('sha256').update(readFileSync(path)).digest('hex');
    console.log(`${sha === s.sha256 ? '✓' : '✗'} ${s.file}${sha === s.sha256 ? '' : ' – vorhanden, aber Prüfsumme weicht ab'}`);
    if (sha !== s.sha256) failed++;
    continue;
  }
  const res = await fetch(s.url, { headers: { 'User-Agent': 'haushalt-grevenbroich (open-source budget viewer)' } });
  if (!res.ok) {
    console.log(`✗ ${s.file}: HTTP ${res.status} ${s.url}`);
    failed++;
    continue;
  }
  const body = Buffer.from(await res.arrayBuffer());
  const sha = createHash('sha256').update(body).digest('hex');
  if (sha !== s.sha256) {
    console.log(`✗ ${s.file}: die Stadt liefert inzwischen eine andere Datei (SHA-256 ${sha.slice(0, 12)}…, erwartet ${s.sha256.slice(0, 12)}…) – nicht übernommen`);
    failed++;
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
  console.log(`↓ ${s.file}`);
}
if (failed) process.exit(1);
