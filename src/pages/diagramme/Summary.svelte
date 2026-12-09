<!--
  The first screen: the key figures of the draft, as any summary of a budget would list them (most of them are what
  the Haushaltssatzung fixes), and four questions the page answers further down – asked, not answered. Nothing here
  gives away what the page later asks the reader to estimate. A gently pulsing button leads to the charts.
  Colour and motion: Einnahmen green, Ausgaben orange, the Minus red, as in the charts below. Their bars share one
  scale (each as long as its amount; the red piece is the stretch by which the Ausgaben pass the Einnahmen), and grow
  once while the figures count up. Each question has a small pictogram that breathes: a slow, smooth swing, out of step with the others.
  The screen fits the viewport exactly, from a small phone to a desktop, where it stops growing and keeps a margin:
  everything is set in em of one size, and that size is searched (bisection) so the content fits the box; again on
  resize and once the web fonts are in.
-->
<script lang="ts">
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import { mio, percent, integer, signed, inMio } from '../../lib/format.ts';
  import { YEAR, glance, quote, rates, allMeasures, out, limits } from './data.ts';
  import { countUp } from './countUp.ts';

  const g = glance();
  /* one scale for the three bars, in percent of the larger of the two totals */
  const full = Math.max(g.ertraege.v, g.aufwendungen.v);
  const pc = (c: number) => (100 * c) / full;
  const deficit = g.ergebnis.v < 0;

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
  type Icon = 'kopf' | 'anteil' | 'schule' | 'verkauf';
  const questions = [
    { icon: 'kopf', text: 'wie viel die Stadt pro Kopf ausgibt?', to: 'takt-1', focus: 'q1' },
    ...(kreis ? [{ icon: 'anteil', text: `an wen ${percent(kreis.cents / g.aufwendungen.v, 0)} der Ausgaben gehen?`, to: 'spot-kreis' }] : []),
    ...(topIsSchool ? [{ icon: 'schule', text: `in welche Schule ${YEAR} ${mio(out(top))} fließen sollen?`, to: 'takt-6' }] : []),
    ...(land.values[String(landYear)].cents >= 2e8 ? [{ icon: 'verkauf', text: `mit welchem Verkauf die Stadt ${landYear} mehrere Millionen einnehmen will?`, to: 'spot-rz' }] : []),
  ] as Array<{ icon: Icon; text: string; to: string; focus?: string }>;
  /* the wedge of the share pictogram is as large as the share it asks about */
  const share = kreis ? kreis.cents / g.aufwendungen.v : 0;
  const wedge = (() => {
    const a = 2 * Math.PI * share;
    const [cx, cy, rad] = [16, 16, 11];
    const x = cx + rad * Math.sin(a);
    const y = cy - rad * Math.cos(a);
    return `M${cx} ${cy}V${cy - rad}A${rad} ${rad} 0 ${share > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`;
  })();
  const mid = Math.PI * share;
  const push = `translate(${(3.5 * Math.sin(mid)).toFixed(2)}px, ${(-3.5 * Math.cos(mid)).toFixed(2)}px)`;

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

{#snippet pic(icon: Icon)}
  {#if icon === 'kopf'}
    <!-- a person and a coin: what is spent per head -->
    <circle cx="11" cy="10" r="4.5" fill="none" class="line" />
    <path d="M3 28c0-6 3.6-9.5 8-9.5s8 3.5 8 9.5" fill="none" class="line" />
    <g class="mv coin">
      <circle cx="24" cy="15" r="5.5" fill="var(--out-tint)" stroke="var(--out)" stroke-width="1.8" />
      <path d="M26.2 12.6a3.2 3.2 0 1 0 0 4.8M20.6 14.2h3.8M20.6 15.9h3.8" fill="none" stroke="var(--out-ink)" stroke-width="1.3" stroke-linecap="round" />
    </g>
  {:else if icon === 'anteil'}
    <!-- a pie with the share asked about, which steps out of it -->
    <circle cx="16" cy="16" r="11" fill="var(--mist)" class="line" />
    <path d={wedge} class="mv slice" style:--push={push} fill="var(--out)" stroke="#fff" stroke-width="1.2" stroke-linejoin="round" />
  {:else if icon === 'schule'}
    <!-- a school with a flag on the roof -->
    <path d="M4 29V15l12-8 12 8v14Z" fill="#fff" class="line" />
    <path d="M13 29v-7h6v7M8 17h3v3H8zM21 17h3v3h-3z" fill="var(--mist)" class="line" />
    <path d="M16 7V1.5" fill="none" class="line" />
    <path d="M16 1.8h6.5l-1.8 2.1 1.8 2.1H16Z" class="mv pennant" fill="var(--in)" />
  {:else}
    <!-- a plot of land with a sign that swings: something to be sold -->
    <path d="M2 29h28" fill="none" class="line" />
    <path d="M8 29V5M6 5h20" fill="none" class="line" />
    <g class="mv sign">
      <path d="M12 5v3M24 5v3" fill="none" class="line" />
      <rect x="10.5" y="8" width="15" height="10" rx="1.5" fill="var(--in-tint)" stroke="var(--in)" stroke-width="1.8" />
      <path d="M14 13h8" stroke="var(--in)" stroke-width="1.8" stroke-linecap="round" />
    </g>
  {/if}
{/snippet}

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
          <div class="kf in">
            <dt>Einnahmen</dt>
            <dd><span class="kv" use:countUp={{ format: (c) => inMio(c), delay: 300 }}><Amount value={g.ertraege} /></span> <SourceLink src={g.ertraege.src} form="page" /></dd>
            <dd class="bar" aria-hidden="true"><i style:width="{pc(g.ertraege.v)}%"></i></dd>
          </div>
          <div class="kf out">
            <dt>Ausgaben</dt>
            <dd><span class="kv" use:countUp={{ format: (c) => inMio(c), delay: 450 }}><Amount value={g.aufwendungen} /></span> <SourceLink src={g.aufwendungen.src} form="page" /></dd>
            <dd class="bar" aria-hidden="true"><i style:width="{pc(g.aufwendungen.v)}%"></i></dd>
          </div>
          <div class="kf" class:gap={deficit} class:in={!deficit}>
            <dt>Ergebnis</dt>
            <dd><span class="kv" use:countUp={{ format: (c) => signed(Math.abs(c) < 5e6 ? 0 : c, inMio), delay: 600 }}><Amount value={g.ergebnis} format={(c) => signed(c)} /></span> <SourceLink src={g.ergebnis.src} form="page" /></dd>
            <dd class="bar" aria-hidden="true">
              <i class="diff" style:margin-left="{pc(Math.min(g.ertraege.v, g.aufwendungen.v))}%" style:width="{pc(Math.abs(g.ergebnis.v))}%"></i>
            </dd>
            <dd class="more">nach dem pauschalen Abzug <Amount value={g.nachGMA} format={(c) => signed(c)} /></dd>
          </div>
          <div>
            <dt>Investitionen</dt>
            <dd><span class="kv" use:countUp={{ format: (c) => inMio(c), delay: 750 }}><span class="amount" data-cents={invest}>{mio(invest)}</span></span>{#if listRef}{' '}<SourceLink src={listRef} form="page" />{/if}</dd>
          </div>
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
          {#each questions as q, i (q.to)}
            <li>
              <button type="button" onclick={() => go(q.to, q.focus)}
                ><svg class="pic {q.icon}" viewBox="0 0 32 32" aria-hidden="true" style:--i={i}>{@render pic(q.icon)}</svg><span class="q"
                  ><span class="vh">Wissen Sie, </span>… {q.text}</span
                ><svg class="chev" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button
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
  /* the three totals: coloured figure, a bar on the shared scale */
  .kf.in {
    --c: var(--in);
    --c-ink: var(--in-ink);
  }
  .kf.out {
    --c: var(--out);
    --c-ink: var(--out-ink);
  }
  .kf.gap {
    --c: var(--gap);
    --c-ink: var(--gap-ink);
  }
  .kf dt {
    color: var(--ink);
  }
  .kf .kv {
    color: var(--c-ink);
    font-size: 1.15em;
    --num-c: var(--c-ink);
  }
  dd.bar {
    grid-column: 1 / -1;
    height: 0.42em;
    margin: 0.25em 0 0.1em;
    background: var(--mist);
    border-radius: 0.21em;
    overflow: hidden;
    display: flex;
  }
  dd.bar i {
    display: block;
    height: 100%;
    flex: none;
    background: var(--c);
    border-radius: 0.21em;
    transform-origin: left center;
    animation: grow 2s cubic-bezier(0.65, 0, 0.35, 1) 0.3s both;
  }
  .kf.out dd.bar i {
    animation-delay: 0.45s;
  }
  dd.bar i.diff {
    animation: grow 1s cubic-bezier(0.65, 0, 0.35, 1) 2.3s both;
  }
  @keyframes grow {
    from {
      transform: scaleX(0);
    }
  }
  /* the running number of countUp: drawn over the real one, which stays transparent meanwhile */
  :global(.counting) {
    position: relative;
    color: transparent;
  }
  :global(.count-run) {
    position: absolute;
    right: 0;
    top: 0;
    color: var(--num-c, var(--ink));
    white-space: nowrap;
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
    min-height: 2.6em;
    display: flex;
    align-items: center;
    gap: 0.7em;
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
  .q {
    flex: 1;
  }
  .chev {
    flex: none;
    width: 1em;
    height: 1em;
    color: var(--ink-soft);
    transition: transform 0.2s;
  }
  .ask button:hover .chev,
  .ask button:focus-visible .chev {
    transform: translateX(0.2em);
  }
  /* pictograms: drawn in ink with one colour of the page; they take turns, one small move every two seconds */
  .pic {
    flex: none;
    width: 1.9em;
    height: 1.9em;
    overflow: visible;
  }
  .pic :global(.line) {
    stroke: var(--ink-soft);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* each pictogram breathes: one slow, smooth swing back and forth, never a jerk; out of step with each other */
  .pic :global(.mv) {
    transform-box: fill-box;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
    animation-direction: alternate;
    animation-delay: calc(var(--i) * -0.9s);
  }
  .pic :global(.coin) {
    transform-origin: center;
    animation-name: float;
    animation-duration: 1.9s;
  }
  .pic :global(.slice) {
    transform-origin: center;
    animation-name: out;
    animation-duration: 2.1s;
  }
  .pic :global(.pennant) {
    transform-origin: left center;
    animation-name: wave;
    animation-duration: 1.5s;
  }
  .pic :global(.sign) {
    transform-origin: center top;
    animation-name: swing;
    animation-duration: 2.3s;
  }
  @keyframes float {
    from {
      transform: translateY(1px);
    }
    to {
      transform: translateY(-4px) scale(1.1);
    }
  }
  @keyframes out {
    from {
      transform: none;
    }
    to {
      transform: var(--push) scale(1.08);
    }
  }
  @keyframes wave {
    from {
      transform: skewY(-10deg) scaleX(0.86);
    }
    to {
      transform: skewY(9deg) scaleX(1.04);
    }
  }
  @keyframes swing {
    from {
      transform: rotate(-8deg);
    }
    to {
      transform: rotate(8deg);
    }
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
    .cta,
    dd.bar i,
    .pic :global(.mv) {
      animation: none !important;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .cta,
    dd.bar i,
    .pic :global(.mv) {
      animation: none !important;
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
