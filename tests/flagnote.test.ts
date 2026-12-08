import { describe, it, expect } from 'vitest';
import { mount, flushSync } from 'svelte';
import FlagNote from '../src/lib/FlagNote.svelte';
import { site } from '../src/data/site.ts';

describe('FlagNote', () => {
  it('names the kind of problem in words and carries the full explanation', () => {
    const flags = [site.flags['2027-anlage1-moerikestrasse'], site.flags['verlustvortrag-2030']];
    document.body.innerHTML = '';
    mount(FlagNote, { target: document.body, props: { flags } });
    flushSync();
    const text = document.body.textContent!;
    expect(text).toContain('Abweichung im Dokument');
    expect(text).toContain('Unklar');
    for (const f of flags) expect(text).toContain(f.explanation);
    expect(document.querySelectorAll('details[data-flag] summary')).toHaveLength(2);
  });
});
