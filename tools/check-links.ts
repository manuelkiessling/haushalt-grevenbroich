/**
 * npm run check-links – are the further-reading links still reachable? (Not part of the build: it depends on other
 * people's servers. Run it before publishing a new version.)
 */
import { readFileSync } from 'node:fs';

const fr = JSON.parse(readFileSync('data/context/further-reading.json', 'utf8')) as { links: Array<{ url: string; title: string }> };
let bad = 0;
for (const l of fr.links) {
  try {
    const res = await fetch(l.url, { method: 'GET', redirect: 'follow', headers: { 'User-Agent': 'haushalt-grevenbroich link check' }, signal: AbortSignal.timeout(15000) });
    console.log(`${res.ok ? '✓' : '✗'} ${res.status} ${l.url}`);
    if (!res.ok) bad++;
  } catch (e) {
    console.log(`✗ ${(e as Error).name} ${l.url}`);
    bad++;
  }
}
console.log(`${fr.links.length - bad} von ${fr.links.length} erreichbar`);
if (bad) process.exit(1);
