<!--
  Takt 2 – where the money goes. A donut of the Aufwendungen 2027 by area (before internal cost allocation, so the
  areas add up to the total) or by kind. Tapping a piece opens it: the donut regroups into the products of that
  area; small pieces are folded into "weitere" so nothing is too small to tap.
-->
<script lang="ts">
  import { arc as d3arc, pie as d3pie } from 'd3-shape';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio, percent } from '../../lib/format.ts';
  import { STATUS_LABEL } from '../../data/site.ts';
  import {
    YEAR,
    FINANCE_AREA,
    areaSlices,
    productSlices,
    kindSlices,
    fold,
    areaHistory,
    sumRows,
    quote,
    site,
    uniqFlags,
    type Slice,
  } from './data.ts';
  import { paint } from './paint.ts';
  import Seg from './Seg.svelte';
  import Fold from './Fold.svelte';
  import MiniCols from './MiniCols.svelte';
  import StatusKey from './StatusKey.svelte';
  import Term from './Term.svelte';
  import { yearsOf } from '../../data/site.ts';

  const MIN_SHARE = 0.04;
  const areasAll = areaSlices();
  const total = areasAll.reduce((t, s) => t + s.value.v, 0);
  const byArea = fold(areasAll, YEAR, MIN_SHARE, (n) => `${n} weitere Bereiche`);
  const byKind = kindSlices();
  const top3 = [...areasAll].sort((a, b) => b.value.v - a.value.v).slice(0, 3);
  const top3Share = top3.reduce((t, s) => t + s.value.v, 0) / total;

  let mode = $state<'aufgabe' | 'art'>('aufgabe');
  /** the opened piece (an area or a fold), null: the whole */
  let open = $state<Slice | null>(null);
  /** the piece under the finger / focus, shown in the centre */
  let active = $state<Slice | null>(null);

  const slices = $derived.by((): Slice[] => {
    if (mode === 'art') return byKind;
    if (!open) return byArea;
    if (open.members) return open.members;
    return fold(productSlices(open.id), YEAR, 0.05, (n) => `${n} weitere Produkte`);
  });
  const whole = $derived(slices.reduce((t, s) => t + s.value.v, 0));
  const focus = $derived(active ?? (mode === 'art' ? null : open));

  /* geometry */
  let w = $state(0);
  const narrow = $derived(w < 640);
  const size = $derived(Math.min(Math.max(w, 280), 560));
  const R = $derived(size / 2 - 4);
  const r0 = $derived(R * 0.5);
  const pieGen = d3pie<Slice>()
    .sort(null)
    .value((s) => s.value.v)
    .padAngle(0.0125);
  const arcs = $derived(pieGen(slices));
  const arcGen = $derived(d3arc<{ startAngle: number; endAngle: number }>().innerRadius(r0).outerRadius(R).cornerRadius(3));
  const hueOf = (s: Slice) => (s.finance || (open?.id === FINANCE_AREA && mode === 'aufgabe') ? 'soft' : 'out');

  /* the regrouping: after opening a piece, the new pieces grow out of the old one's angle */
  let grow = $state(1);
  let from = $state<[number, number]>([0, Math.PI * 2]);
  function animateFrom(a: [number, number]) {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof requestAnimationFrame !== 'function') return;
    from = a;
    grow = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 650);
      grow = 1 - Math.pow(1 - k, 3);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  const ang = (a: number) => lerp(from[0] + (a / (Math.PI * 2)) * (from[1] - from[0]), a, grow);

  function choose(s: Slice, i: number) {
    if (mode === 'art') {
      active = active?.id === s.id ? null : s;
      return;
    }
    if (!s.drill) {
      active = active?.id === s.id ? null : s;
      return;
    }
    const a = arcs[i];
    open = s;
    active = null;
    animateFrom([a.startAngle, a.endAngle]);
  }
  function back() {
    open = open && byArea.find((x) => x.members?.some((m) => m.id === open!.id)) ? byArea.find((x) => x.members?.some((m) => m.id === open!.id))! : null;
    active = null;
  }
  $effect(() => {
    mode;
    open = null;
    active = null;
  });

  /* what the side panel shows about the focused piece */
  const history = $derived.by(() => {
    if (!focus || focus.members) return null;
    if (mode === 'art') {
      const rows = KIND_ROWS_OF(focus.id);
      return yearsOf('gesamt').map((y) => ({ year: y, value: sumRows('gesamt', rows, y) }));
    }
    return areaHistory(focus.id).map((p) => ({ year: p.year, value: p.aufwendungen }));
  });
  const KIND_ROWS_OF = (id: string) => id.replace(/^art-/, '').split('-');
  const readingFor = (id: string) =>
    Object.entries(site.reading).find(([, r]) => r.products.includes(id) || (id === FINANCE_AREA && r.chapters.includes('kreisumlage')))?.[0];
  const kreisumlage = quote('kreisumlage');
  const allFlags = $derived(uniqFlags(...slices.map((s) => s.value.flags)));
  const centerTitle = $derived(focus ? focus.short : open ? open.label : `Aufwendungen ${YEAR}`);
  const centerValue = $derived(focus ? focus.value.v : whole);
</script>

{#snippet panel()}
      {#if focus && !focus.members}
    <div class="panel" aria-live="polite">
      <p class="p-title">{focus.label}</p>
      <p class="p-num"><Amount value={focus.value} /> <SourceLink src={focus.value.src} form="short" /></p>
      {#if focus.help}<p class="p-help">{focus.help}</p>{/if}
      {#if focus.finance || focus.id === FINANCE_AREA}
        <p class="p-help">
          Dieser Bereich finanziert die anderen: Hier stehen die großen Steuern und die
          <Term term="Kreisumlage">Der Betrag, den die Stadt an den Rhein-Kreis Neuss für dessen Aufgaben zahlt.</Term>.
        </p>
        <p class="p-quote">
          „{kreisumlage.verbatim}“ <SourceLink src={kreisumlage.ref} form="short" />
        </p>
      {/if}
      {#if history}<MiniCols points={history} hue={hueOf(focus)} label="{focus.label}: Aufwendungen je Jahr" />{/if}
      {#if readingFor(focus.id)}<Fold label="Weiterlesen"><ReadingList topic={readingFor(focus.id)!} /></Fold>{/if}
    </div>
  {/if}
{/snippet}

<section class="beat spend" id="takt-2" aria-labelledby="t2">
  <div class="stage">
    <div class="copy">
      <h2 id="t2">Drei Bereiche bekommen {percent(top3Share, 0).replace(' ', '\u00a0')} der Aufwendungen</h2>
      <p class="lede">Tippen Sie auf ein Stück, um hineinzuschauen.</p>
      <Seg label="Aufteilen" options={[{ id: 'aufgabe', label: 'Nach Aufgabe' }, { id: 'art', label: 'Nach Art' }]} bind:value={mode} />

      {#if !narrow}{@render panel()}{/if}
    </div>

    <figure class="chart">
      {#if open && mode === 'aufgabe'}
        <nav class="crumbs" aria-label="Ebene">
          <button type="button" class="back" onclick={back}>Zurück</button>
          <span>{open.label}</span>
        </nav>
      {/if}
      <div class="donut-wrap" bind:clientWidth={w}>
        <svg width={size} height={size} viewBox="{-size / 2} {-size / 2} {size} {size}" role="group" aria-label="Aufwendungen {YEAR}, aufgeteilt">
          {#each arcs as a, i (slices[i].id)}
            {@const s = slices[i]}
            {@const d = arcGen({ startAngle: ang(a.startAngle), endAngle: ang(a.endAngle) })}
            {@const share = s.value.v / whole}
            {@const mid = (ang(a.startAngle) + ang(a.endAngle)) / 2}
            <path
              {d}
              {...paint(s.value.src.s, hueOf(s), 2)}
              class="slice"
              class:dim={active && active.id !== s.id}
              class:on={focus?.id === s.id}
              role="button"
              tabindex="0"
              aria-label="{s.label}: {mio(s.value.v)}, {percent(share, 0)}{s.drill && mode === 'aufgabe' ? ', öffnen' : ''}"
              onclick={() => choose(s, i)}
              onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), choose(s, i))}
            />
            {#if grow === 1}
              {@const span = ang(a.endAngle) - ang(a.startAngle)}
              {@const cx = (Math.sin(mid) * (R + r0)) / 2}
              {@const cy = (-Math.cos(mid) * (R + r0)) / 2}
              {#if (span * (R + r0)) / 2 >= 115}
                <!-- name and share inside the piece; the box is narrow where the ring runs vertically, wide where it runs horizontally -->
                {@const side = Math.abs(Math.sin(mid))}
                {@const thick = R - r0}
                {@const bw = side > 0.6 ? thick * 1.02 : Math.min(thick * 1.8, 170, (span * (R + r0)) / 2 - 12)}
                {@const bh = side > 0.6 ? Math.min(thick * 1.25, 96) : thick * 0.88}
                <foreignObject x={cx - bw / 2} y={cy - bh / 2} width={bw} height={bh} class="lab" class:dim={active && active.id !== s.id} aria-hidden="true">
                  <div class="seglab" style:font-size="{Math.max(13.5, R / 17)}px"><span class="sl-n">{s.short}</span><span class="sl-p">{percent(share, 0)}</span></div>
                </foreignObject>
              {:else if span >= 0.32}
                <text x={cx} y={cy + 5} text-anchor="middle" class="pct" aria-hidden="true">{percent(share, 0)}</text>
              {/if}
            {/if}
          {/each}
          <foreignObject x={-r0 * 0.78} y={-r0 * 0.62} width={r0 * 1.56} height={r0 * 1.24}>
            <div class="center">
              <span class="c-title">{centerTitle}</span>
              <span class="c-num num">{mio(centerValue)}</span>
              {#if active}<span class="c-share">{percent(centerValue / whole, 0)}</span>{/if}
            </div>
          </foreignObject>
        </svg>
      </div>

      <ol class="list">
        {#each slices as s, i (s.id)}
          <li>
            <button
              type="button"
              class:on={focus?.id === s.id}
              onclick={() => choose(s, i)}
            >
              <span class="sw" style:--c={hueOf(s) === 'soft' ? 'var(--ink-soft)' : 'var(--out)'} aria-hidden="true"></span>
              <span class="name">{s.label}</span>
              <span class="amt">{mio(s.value.v)}</span>
              {#if s.drill && mode === 'aufgabe'}<span class="more" aria-hidden="true">+</span>{/if}
            </button>
            {#if s.value.flags.length}<FlagNote flags={s.value.flags} compact />{/if}
          </li>
        {/each}
      </ol>
      {#if narrow}{@render panel()}{/if}
      <div class="key"><StatusKey used={[...new Set(slices.map((s) => s.value.src.s))]} hue="out" /></div>
    </figure>
  </div>

  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>Aufwendungen {YEAR} {mode === 'art' ? 'nach Art' : 'nach Produktbereichen, vor internen Leistungsverrechnungen'}</caption>
      <thead><tr><th>{mode === 'art' ? 'Art' : 'Bereich'}</th><th class="n">Betrag</th><th class="n">Anteil</th><th>Art der Zahl</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each mode === 'art' ? byKind : areasAll as s (s.id)}
          <tr>
            <td>{mode === 'art' ? '' : `${s.id} `}{s.label}</td>
            <td class="n"><Amount value={s.value} /></td>
            <td class="n">{percent(s.value.v / total, 1)}</td>
            <td>{STATUS_LABEL[s.value.src.s]}</td>
            <td><SourceLink src={s.value.src} form="short" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </Fold>
  <Fold label="So ist gerechnet">
    <p>
      Bereiche vergleichen wir vor den internen Leistungsverrechnungen, damit sie zusammen genau die Aufwendungen des Gesamtplans ergeben.
      „Allgemeine Finanzwirtschaft“ (grau) kostet nicht, sie finanziert die anderen Bereiche. Bereiche und Produkte unter
      {percent(MIN_SHARE, 0)} sind zu „weitere“ zusammengefasst; antippen öffnet sie.
    </p>
    {#if allFlags.length}<p>Hinweise: <FlagNote flags={allFlags} compact /></p>{/if}
  </Fold>
</section>

<style>
  .donut-wrap {
    width: 100%;
    display: flex;
    justify-content: center;
  }
  svg {
    display: block;
    overflow: visible;
    max-width: 100%;
    height: auto;
  }
  .slice {
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .slice.dim {
    opacity: 0.35;
  }
  .slice.on {
    stroke: var(--ink);
    stroke-width: 3;
  }
  .slice:focus-visible {
    outline: none;
    stroke: var(--ink);
    stroke-width: 4;
  }
  .pct {
    font: 700 15px var(--sans);
    fill: var(--ink);
    pointer-events: none;
  }
  .lab {
    pointer-events: none;
    transition: opacity 0.2s;
  }
  .lab.dim {
    opacity: 0.35;
  }
  .seglab {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    color: var(--ink);
    line-height: 1.15;
    overflow: hidden;
  }
  .sl-n {
    font-size: 1em;
    font-weight: 600;
    hyphens: auto;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .sl-p {
    font-size: 1.1em;
    font-weight: 800;
    margin-top: 2px;
  }
  .center {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 0.2rem;
  }
  .c-title {
    font-size: 0.95rem;
    line-height: 1.2;
    color: var(--ink-soft);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .c-num {
    font-size: clamp(1.6rem, 5vw, 2.6rem);
  }
  .c-share {
    font-weight: 700;
  }
  .crumbs {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin-bottom: 0.6rem;
    font-weight: 600;
  }
  .back {
    min-height: 44px;
    padding: 0 1rem 0 0.8rem;
    border: 2px solid var(--ink);
    border-radius: 999px;
    background: var(--paper);
    font-weight: 700;
    cursor: pointer;
  }
  .back {
    white-space: nowrap;
    flex: none;
  }
  .back::before {
    content: '‹ ';
  }
  .list {
    list-style: none;
    padding: 0;
    margin: 1.2rem 0 0.8rem;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(19rem, 1fr));
    gap: 0 1.5rem;
  }
  .list li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    border-bottom: 1px solid var(--grid);
  }
  .list button {
    flex: 1;
    min-width: 0;
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
    font-size: 1rem;
    padding: 0.3rem 0;
  }
  .list button.on .name {
    font-weight: 700;
  }
  .sw {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--c) 24%, #fff);
    box-shadow: inset 0 0 0 2px var(--c);
    flex: none;
  }
  .name {
    flex: 1;
    min-width: 0;
    line-height: 1.25;
  }
  .amt {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    font-weight: 600;
  }
  .more {
    font-weight: 700;
    width: 1.4rem;
    height: 1.4rem;
    display: inline-grid;
    place-items: center;
    border: 2px solid var(--ink);
    border-radius: 50%;
    font-size: 0.9rem;
    flex: none;
  }
  .panel {
    margin-top: 1.4rem;
    padding: 1rem 1.1rem 0.6rem;
    background: var(--mist);
    border-radius: 0.5rem;
  }
  .p-title {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.3rem;
    line-height: 1.15;
    margin: 0 0 0.3rem;
  }
  .p-num {
    margin: 0 0 0.6rem;
    font-size: 1.2rem;
    font-weight: 600;
  }
  .p-help,
  .p-quote {
    font-size: 1rem;
    margin: 0 0 0.6rem;
  }
  .p-quote {
    color: var(--ink-soft);
  }
  .key {
    margin-top: 0.4rem;
  }
</style>
