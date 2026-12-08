/** The site must not write anything on the reader's device nor talk to any server (see tools/check-dist.ts). */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : /\.(svelte|ts|css|html)$/.test(f) ? [join(dir, f)] : []));

describe('read-only', () => {
  it('no source file uses storage, cookies or network APIs, or embeds third-party resources', () => {
    const FORBIDDEN = /\b(document\.cookie|localStorage|sessionStorage|indexedDB|caches\.open|sendBeacon|serviceWorker|WebSocket|EventSource|XMLHttpRequest)\b|\bfetch\(|<iframe|<(script|img|link|source|video|audio)\b[^>]*\b(src|href)=["'](https?:)?\/\/|@import\s+url\(|url\(\s*['"]?https?:/;
    for (const f of [...files('src'), 'index.html', ...['strasse', 'diagramme', 'jahr', 'kleingedrucktes', 'making-of', 'pruefprotokoll', 'impressum'].map((d) => `${d}/index.html`)])
      expect(FORBIDDEN.exec(readFileSync(f, 'utf8'))?.[0], f).toBeUndefined();
  });
});
