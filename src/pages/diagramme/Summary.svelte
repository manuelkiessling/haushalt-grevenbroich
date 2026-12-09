<!--
  The first screen: the key figures of the draft, as any summary of a budget would list them (most of them are what
  the Haushaltssatzung fixes), and four questions the page answers further down – asked, not answered. Nothing here
  gives away what the page later asks the reader to estimate. A gently pulsing button leads to the charts.
  The screen fits the viewport exactly, from a small phone to a desktop, where it stops growing and keeps a margin:
  everything is set in em of one size, and that size is searched (bisection) so the content fits the box; again on
  resize and once the web fonts are in.
-->
<script lang="ts">
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import { mio, percent, integer, signed } from '../../lib/format.ts';
  import { YEAR, glance, quote, rates, allMeasures, out, limits } from './data.ts';

  const g = glance();

  const r = rates();
  const rNow = r.find((v) => v.year === YEAR);
  const rBefore = r.find((v) => v.year === YEAR - 1);

  const ms = allMeasures();
  const invest = ms.reduce((t, m) => t + out(m), 0);
  const listRef = [...ms].sort((a, b) => a.ref.page - b.ref.page)[0]?.ref;
  const credit = quote('kreditermaechtigung-2027');
  const creditVal = Object.values(credit.values)[0];
  const limit = limits().find((l) => l.from <= YEAR && YEAR <= l.to) ?? null;

  /* the questions: each names what it asks about, never the answer */
  const kreis = quote('kreisumlage').values[String(YEAR)];
  const top = [...ms].sort((a, b) => out(b) - out(a))[0];
  const topIsSchool = !!top && /schule/i.test(top.name);
  const land = quote('rechenzentrum-grundstuecke-2028');
  const landYear = Number(Object.keys(land.values)[0]);
  const questions = [
    { text: 'wie viel die Stadt pro Kopf ausgibt?', to: 'takt-1', focus: 'q1' },
    ...(kreis ? [{ text: `an wen ${percent(kreis.cents / g.aufwendungen.v, 0)} aller Ausgaben gehen?`, to: 'spot-kreis' }] : []),
    ...(topIsSchool ? [{ text: `in welche Schule ${YEAR} ${mio(out(top))} fließen sollen?`, to: 'takt-6' }] : []),
    ...(land.values[String(landYear)].cents >= 2e8 ? [{ text: `mit welchem Verkauf die Stadt ${landYear} mehrere Millionen einnehmen will?`, to: 'spot-rz' }] : []),
  ] as Array<{ text: string; to: string; focus?: string }>;

  let box = $state<HTMLElement>();
  let inner = $state<HTMLElement>();
  /** the largest size at which everything fits; on wide screens it stops at MAX so nothing gets oversized */
  const MIN = 0.45;
  const MAX = 1.4;
  function refit() {
    if (!box || !inner) return;
    const cs = getComputedStyle(box);
    const availH = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    // width: only what cannot wrap (big numbers, the button); closed flag panels are laid out but never shown
    const wide = () => {
      const right = inner!.getBoundingClientRect().right + 0.5;
      return [...inner!.querySelectorAll('dd, .cta, h2')].some((e) => e.getBoundingClientRect().right > right);
    };
    const fits = () => inner!.scrollHeight <= availH + 0.5 && !wide();
    let lo = MIN;
    let hi = MAX;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      box.style.setProperty('--fit', String(mid));
      if (fits()) lo = mid;
      else hi = mid;
    }
    box.style.setProperty('--fit', String(lo));
  }
  $effect(() => {
    if (!box || !inner) return;
    refit();
    let raf = 0;
    const later = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(refit);
    };
    addEventListener('resize', later);
    document.fonts?.ready.then(later);
    return () => {
      removeEventListener('resize', later);
      cancelAnimationFrame(raf);
    };
  });

  function go(to: string, focus?: string) {
    const el = document.getElementById(to);
    const target = el?.closest('aside') ?? el;
    if (!target) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    (focus ? document.getElementById(focus) : null)?.focus({ preventScroll: true });
  }
</script>

<section class="sum" bind:this={box} aria-labelledby="sum-h">
  <div class="inner" bind:this={inner}>
    <header class="head">
      <h1 id="sum-h">Der Haushalt der Stadt Grevenbroich {YEAR}</h1>
      <p class="sub">Ein unabhängiges Open-Data-Projekt: zum Anklicken, Vergleichen und Nachprüfen.</p>
    </header>

    <div class="body">
      <div class="keys">
        <h2>Eckdaten {YEAR} <StatusTag status={g.ergebnis.src.s} /></h2>
        <dl>
          <div><dt>Einnahmen</dt><dd><Amount value={g.ertraege} /> <SourceLink src={g.ertraege.src} form="page" /></dd></div>
          <div><dt>Ausgaben</dt><dd><Amount value={g.aufwendungen} /> <SourceLink src={g.aufwendungen.src} form="page" /></dd></div>
          <div>
            <dt>Ergebnis</dt>
            <dd><Amount value={g.ergebnis} format={(c) => signed(c)} /> <SourceLink src={g.ergebnis.src} form="page" /></dd>
            <dd class="more">nach dem pauschalen Abzug <Amount value={g.nachGMA} format={(c) => signed(c)} /></dd>
          </div>
          <div><dt>Investitionen</dt><dd>{mio(invest)}{#if listRef}{' '}<SourceLink src={listRef} form="page" />{/if}</dd></div>
          {#if creditVal}<div><dt>neue Kredite für Investitionen, höchstens</dt><dd>{creditVal.printed} <SourceLink src={credit.ref} form="page" /></dd></div>{/if}
          {#if limit}<div><dt>Kassenkredite, höchstens</dt><dd>{limit.printed} <SourceLink src={limit.ref} form="page" /></dd></div>{/if}
          {#if rNow}
            <div>
              <dt>Hebesätze: Grundsteuer A, B, Gewerbesteuer</dt>
              <dd>{integer(rNow.grundsteuerA)} / {integer(rNow.grundsteuerB)} / {integer(rNow.gewerbesteuer)} % <SourceLink src={rNow.src} form="page" /></dd>
              {#if rBefore}<dd class="more">{YEAR - 1}: {integer(rBefore.grundsteuerA)} / {integer(rBefore.grundsteuerB)} / {integer(rBefore.gewerbesteuer)} % <SourceLink src={rBefore.src} form="page" /></dd>{/if}
            </div>
          {/if}
        </dl>
        <p class="note">Ein Vorschlag der Verwaltung; der Rat berät und beschließt ihn noch.</p>
      </div>

      <div class="ask">
        <h2>Wissen Sie, …</h2>
        <ul>
          {#each questions as q (q.to)}
            <li>
              <button type="button" onclick={() => go(q.to, q.focus)}
                ><span class="vh">Wissen Sie, </span>… {q.text}<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button
              >
            </li>
          {/each}
        </ul>
      </div>
    </div>

    <div class="go">
      <button type="button" class="cta" onclick={() => go('takt-1', 'q1')}>
        Selbst schätzen und nachsehen
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 7l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <p class="hint">Jede Zahl mit Fundstelle: „S.“ öffnet das Original.</p>
    </div>
  </div>
</section>

<style>
  .sum {
    --fit: 1;
    height: 100vh;
    height: 100svh;
    padding: clamp(0.75rem, 3vh, 3rem) clamp(1rem, 5vw, 4rem);
    display: grid;
    align-items: center;
    justify-items: center;
    overflow: hidden;
    background: linear-gradient(var(--paper), var(--paper) 70%, var(--mist));
  }
  .inner {
    width: 100%;
    max-width: 1120px;
    font-size: calc(var(--fit) * 1rem);
    line-height: 1.35;
    display: flex;
    flex-direction: column;
    gap: 1.4em;
  }
  h1 {
    font-family: var(--display);
    font-variation-settings: 'opsz' 40;
    font-weight: 700;
    font-size: 1.25em;
    line-height: 1.15;
    margin: 0;
  }
  .sub {
    margin: 0.2em 0 0;
    color: var(--ink-soft);
    font-size: 0.9em;
  }
  .body {
    display: grid;
    gap: 1.4em;
  }
  h2 {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.05em;
    margin: 0 0 0.4em;
    display: flex;
    align-items: center;
    gap: 0.5em;
    flex-wrap: wrap;
  }
  h2 :global(.status) {
    font-family: var(--sans);
    font-weight: 400;
  }
  dl {
    margin: 0;
    border-top: 2px solid var(--ink);
  }
  dl > div {
    display: grid;
    grid-template-columns: 1fr auto;
    column-gap: 1em;
    align-items: baseline;
    padding: 0.32em 0;
    border-bottom: 1px solid var(--rule);
  }
  dt {
    font-size: 0.85em;
    color: var(--ink-soft);
  }
  dd {
    margin: 0;
    text-align: right;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  dd.more {
    grid-column: 1 / -1;
    font-weight: 400;
    font-size: 0.75em;
    color: var(--ink-soft);
  }
  dd :global(a) {
    font-weight: 400;
    font-size: 0.75em;
  }
  .note {
    margin: 0.4em 0 0;
    font-size: 0.75em;
    color: var(--ink-soft);
  }
  .ask ul {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 2px solid var(--ink);
  }
  .ask li {
    border-bottom: 1px solid var(--rule);
  }
  .ask button {
    font: inherit;
    font-size: 0.95em;
    color: var(--ink);
    width: 100%;
    min-height: 2.4em;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    padding: 0.3em 0.2em;
    background: none;
    border: 0;
    text-align: left;
    cursor: pointer;
  }
  .ask button:hover {
    background: var(--mist);
  }
  .ask button:focus-visible {
    outline: 3px solid var(--ink);
    outline-offset: -3px;
  }
  .ask svg {
    flex: none;
    width: 1em;
    height: 1em;
    color: var(--ink-soft);
  }
  .go {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.45em;
  }
  .cta {
    font: inherit;
    font-weight: 700;
    font-size: 1.05em;
    display: inline-flex;
    align-items: center;
    gap: 0.5em;
    padding: 0.75em 1.4em;
    min-height: 44px;
    border: 0;
    border-radius: 999px;
    background: var(--ink);
    color: #fff;
    cursor: pointer;
    animation: pulse 2.8s ease-in-out infinite;
  }
  .cta svg {
    width: 1em;
    height: 1em;
  }
  .cta:hover {
    background: #1d3a60;
  }
  .cta:focus-visible {
    outline: 3px solid var(--ink);
    outline-offset: 3px;
  }
  @keyframes pulse {
    0%,
    100% {
      transform: scale(1);
      box-shadow: 0 0 0 0 rgba(16, 36, 62, 0.28);
    }
    50% {
      transform: scale(1.04);
      box-shadow: 0 0 0 0.6em rgba(16, 36, 62, 0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .cta {
      animation: none;
    }
  }
  .hint {
    margin: 0;
    font-size: 0.75em;
    color: var(--ink-soft);
    text-align: center;
  }
  .vh {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  /* phones held sideways: less room, so the side lines and the second lines of the figures go */
  @media (max-height: 430px) {
    .sub,
    .hint,
    .note,
    dd.more {
      display: none;
    }
  }

  /* wide screens and phones held sideways: the key figures left, the questions right */
  @media (min-width: 600px) and (min-aspect-ratio: 5/4) {
    .body {
      grid-template-columns: 1fr 1fr;
      gap: 3em;
      align-items: start;
    }
  }
</style>
