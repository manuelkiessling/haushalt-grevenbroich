<!--
  The first screen: the year in one statement and four facts, sized to fit the viewport exactly – from a small phone
  to a desktop, where it stops growing and keeps a margin. It gives away none of the answers the page later asks for
  (spending per head, the results from 2025 on, the land sale). A gently pulsing button leads to the six charts.
  Fitting: the whole screen is set in em of one size, and that size is searched (bisection) so the content fits the
  box; again on resize and once the web fonts are in.
-->
<script lang="ts">
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import { mio, percent, integer } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { YEAR, glance, quote, rates, allMeasures, out, debtPoints, limits, flagObjects } from './data.ts';

  const g = glance();
  const deficit = g.ergebnis.v < 0;
  const x = linear(Math.max(g.ertraege.v, g.aufwendungen.v), 100);

  const kreis = quote('kreisumlage');
  const kreisNow = kreis.values[String(YEAR)];
  const kreisFlags = flagObjects(['kreisumlage-erhoehung-angekuendigt']);

  const r = rates();
  const rNow = r.find((v) => v.year === YEAR);
  const rBefore = r.find((v) => v.year === YEAR - 1);

  const ms = allMeasures();
  const invest = ms.reduce((t, m) => t + out(m), 0);
  const top = [...ms].sort((a, b) => out(b) - out(a))[0];
  const listRef = [...ms].sort((a, b) => a.ref.page - b.ref.page)[0]?.ref;

  const debt = debtPoints().filter((d) => !d.estimate).at(-1)!;
  const limit = limits().find((l) => l.from <= YEAR && YEAR <= l.to) ?? null;

  let box = $state<HTMLElement>();
  let inner = $state<HTMLElement>();
  /** the largest size at which everything fits; on wide screens it stops at MAX so nothing gets oversized */
  const MIN = 0.5;
  const MAX = 1.4;
  function refit() {
    if (!box || !inner) return;
    const cs = getComputedStyle(box);
    const availH = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    // width: only what cannot wrap (big numbers, the button); closed flag panels are laid out but never shown
    const wide = () => {
      const right = inner!.getBoundingClientRect().right + 0.5;
      return [...inner!.querySelectorAll('.big, .n, .cta, .state')].some((e) => e.getBoundingClientRect().right > right);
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

  function go() {
    const target = document.getElementById('takt-1');
    if (!target) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    document.getElementById('q1')?.focus({ preventScroll: true });
  }
</script>

<section class="sum" bind:this={box} aria-labelledby="sum-h">
  <div class="inner" bind:this={inner}>
    <header class="head">
      <h1 id="sum-h">Der Haushalt der Stadt Grevenbroich {YEAR}</h1>
      <p class="sub">Ein unabhängiges Open-Data-Projekt: zum Anklicken, Vergleichen und Nachprüfen.</p>
    </header>

    <div class="body">
      <div class="hero">
        <p class="state">{deficit ? `${YEAR} reichen die Einnahmen nicht für die Ausgaben` : `${YEAR} reichen die Einnahmen für die Ausgaben`}</p>
        <p class="big" class:neg={deficit}>
          <span class="big-l">{deficit ? 'Minus' : 'Plus'}</span>
          <span class="big-n"><Amount value={g.ergebnis} format={(c) => mio(Math.abs(c))} /></span>
        </p>
        <div class="bars" aria-hidden="true">
          <span class="bl">Ausgaben <b>{mio(g.aufwendungen.v)}</b></span>
          <span class="bar"><span class="mk out" style:width="{x(g.aufwendungen.v)}%"></span></span>
          <span class="bl">Einnahmen <b>{mio(g.ertraege.v)}</b></span>
          <span class="bar">
            <span class="mk in" style:width="{x(g.ertraege.v)}%"></span>
            {#if deficit}<span class="hole" style:width="{x(-g.ergebnis.v)}%"></span>{/if}
          </span>
        </div>
        <p class="vh">Ausgaben {mio(g.aufwendungen.v)}, Einnahmen {mio(g.ertraege.v)}.</p>
        <p class="src"><StatusTag status={g.ergebnis.src.s} /> vor dem pauschalen Abzug · <SourceLink src={g.ergebnis.src} form="short" /></p>
      </div>

      <ul class="facts">
        {#if kreisNow}
          <li>
            <span class="n">{percent(kreisNow.cents / g.aufwendungen.v, 0)}</span>
            <span class="t">der Ausgaben gehen an den Rhein-Kreis Neuss, als Kreisumlage {kreisNow.printed} <SourceLink src={kreis.ref} form="page" /> <FlagNote flags={kreisFlags} compact /></span>
          </li>
        {/if}
        {#if rNow && rBefore}
          <li>
            <span class="n">{integer(rNow.grundsteuerB)} %</span>
            <span class="t"
              >Hebesatz der Grundsteuer B im Entwurf <SourceLink src={rNow.src} form="page" />{#if rNow.grundsteuerB !== rBefore.grundsteuerB}, {YEAR - 1}:
                {integer(rBefore.grundsteuerB)} % <SourceLink src={rBefore.src} form="page" />{/if}. Gewerbesteuer: {integer(rNow.gewerbesteuer)} %{#if rNow.gewerbesteuer !== rBefore.gewerbesteuer}{` statt ${integer(rBefore.gewerbesteuer)} %`}{/if}</span
            >
          </li>
        {/if}
        <li>
          <span class="n">{mio(invest, 0)}</span>
          <span class="t">will die Stadt {YEAR} investieren, am meisten für „{top.name}“{#if listRef}{' '}<SourceLink src={listRef} form="page" />{/if}</span>
        </li>
        <li>
          <span class="n">{mio(debt.liquiditaetskredite, 0)}</span>
          <span class="t"
            >Kassenkredite für laufende Zahlungen, {debt.label} <SourceLink src={debt.src} form="page" />{#if limit}. Der Entwurf
              erlaubt {YEAR} bis zu {limit.printed} <SourceLink src={limit.ref} form="page" />{/if}
            {#if debt.flags.length}<FlagNote flags={flagObjects(debt.flags)} compact />{/if}</span
          >
        </li>
      </ul>
    </div>

    <div class="go">
      <button type="button" class="cta" onclick={go}>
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
  .state {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.6em;
    line-height: 1.1;
    letter-spacing: -0.01em;
    margin: 0;
    text-wrap: balance;
  }
  .big {
    margin: 0.3em 0 0.4em;
    display: flex;
    align-items: baseline;
    gap: 0.35em;
    flex-wrap: wrap;
  }
  .big-l {
    font-weight: 600;
    font-size: 1.1em;
  }
  .big-n {
    font-family: var(--display);
    font-weight: 800;
    font-size: 3.2em;
    line-height: 1;
    letter-spacing: -0.02em;
  }
  .big.neg .big-l,
  .big.neg .big-n {
    color: var(--gap);
  }
  .big-n :global(.flag) {
    font-size: 0.25em;
    vertical-align: middle;
  }
  .bars {
    display: grid;
    gap: 0.2em;
  }
  .bl {
    font-size: 0.85em;
    color: var(--ink-soft);
  }
  .bl b {
    color: var(--ink);
    margin-left: 0.3em;
  }
  .bar {
    position: relative;
    display: flex;
    height: 0.9em;
    margin-bottom: 0.35em;
  }
  .mk {
    display: block;
    height: 100%;
    border-radius: 0 4px 4px 0;
  }
  .mk.out {
    background: var(--out-tint);
    box-shadow: inset 0 0 0 1.5px var(--out);
  }
  .mk.in {
    background: var(--in-tint);
    box-shadow: inset 0 0 0 1.5px var(--in);
  }
  .hole {
    display: block;
    height: 100%;
    background: var(--gap);
  }
  .src {
    margin: 0.2em 0 0;
    font-size: 0.75em;
    color: var(--ink-soft);
  }
  .facts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1em 1.2em;
  }
  .facts li {
    border-top: 2px solid var(--ink);
    padding-top: 0.45em;
    display: flex;
    flex-direction: column;
    gap: 0.15em;
  }
  .facts .n {
    font-family: var(--display);
    font-weight: 800;
    font-size: 1.55em;
    line-height: 1.05;
    letter-spacing: -0.01em;
  }
  .facts .t {
    font-size: 0.8em;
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

  /* phones held sideways: less room, so the two side lines go */
  @media (max-height: 430px) {
    .sub,
    .hint {
      display: none;
    }
  }

  /* wide screens and phones held sideways: the statement left, the facts right */
  @media (min-width: 700px) and (min-aspect-ratio: 5/4) {
    .body {
      grid-template-columns: 1.1fr 1fr;
      gap: 2.5em;
      align-items: center;
    }
  }
</style>
