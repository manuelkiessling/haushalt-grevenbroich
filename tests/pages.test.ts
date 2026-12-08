/**
 * Renders every page and checks: every flag of every value the page read is visible on it, as a FlagNote.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const PAGES = ['kleingedrucktes', 'making-of', 'pruefprotokoll', 'impressum', 'strasse', 'diagramme', 'jahr'];

beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  // jsdom has neither layout nor canvas nor these observers; pages must cope (and show their text alternative)
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

describe.each(PAGES)('page %s', (name) => {
  it('shows every flag of the values it reads', async () => {
    // fresh modules per page (the flag registry is module state) – and the svelte runtime that goes with them
    const { mount, flushSync, unmount } = await import('svelte');
    const { readFlags } = await import('../src/data/site.ts');
    readFlags.clear();
    const Page = (await import(`../src/pages/${name}/Page.svelte`)).default;
    const app = mount(Page, { target: document.getElementById('app')! });
    flushSync();
    const shown = new Set([...document.querySelectorAll('[data-flag]')].map((e) => e.getAttribute('data-flag')));
    const missing = [...readFlags].filter((f) => !shown.has(f));
    expect(missing, `flags read but not shown on ${name}`).toEqual([]);
    unmount(app);
  });
});

describe('the page check itself', () => {
  const render = async (file: string) => {
    const { mount, flushSync } = await import('svelte');
    const { readFlags } = await import('../src/data/site.ts');
    readFlags.clear();
    const C = (await import(`./fixtures/${file}.svelte`)).default;
    mount(C, { target: document.getElementById('app')! });
    flushSync();
    const shown = new Set([...document.querySelectorAll('[data-flag]')].map((e) => e.getAttribute('data-flag')));
    return [...readFlags].filter((f) => !shown.has(f));
  };
  it('notices a flagged value shown without its flag', async () => {
    expect(await render('Unflagged')).toContain('rechenzentrum-2028');
  });
  it('is satisfied when the value is shown with <Amount>', async () => {
    expect(await render('Flagged')).toEqual([]);
  });
});
