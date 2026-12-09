<!--
  Takt 2 – where the money goes. A donut of the Aufwendungen 2027 by area (before internal cost allocation, so the
  areas add up to the total) or by kind. Tapping a piece opens it: the donut regroups into the products of that
  area; small pieces are folded into "Übrige (n …)", which opens like an area. Every piece is named with its amount
  outside the ring; on narrow screens the pieces are bars instead.
-->
<script lang="ts">
  import { reveal } from './reveal.ts';
  import { arc as d3arc, pie as d3pie } from 'd3-shape';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio, percent } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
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
  const byArea = fold(areasAll, YEAR, MIN_SHARE, (n) => `Übrige (${n} Bereiche)`);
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
    return fold(productSlices(open.id), YEAR, 0.05, (n) => `Übrige (${n} Produkte)`);
  });
  const whole = $derived(slices.reduce((t, s) => t + s.value.v, 0));
  const focus = $derived(active ?? (mode === 'art' ? null : open));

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
  /* geometry */
  let w = $state(0);
  const narrow = $derived(w < 600);
  /** many small pieces (an opened "Übrige") read better as a list of bars than as a ring with a crowd of labels */
  const asBars = $derived(narrow || slices.length > 9);
  /** shares under one percent keep a decimal: "0 %" for a real amount says nothing */
  const pct = (share: number) => percent(share, share > 0 && share < 0.0095 ? 1 : 0);
  /** width of the label columns left and right of the ring */
  const LW = $derived(w < 760 ? 142 : 192);
  const R = $derived(Math.max(110, Math.min(220, w / 2 - LW - 36)));
  const r0 = $derived(R * 0.56);
  const pieGen = d3pie<Slice>()
    .sort(null)
    .value((s) => s.value.v)
    .padAngle(0.0125);
  const arcs = $derived(pieGen(slices));
  const arcGen = $derived(d3arc<{ startAngle: number; endAngle: number }>().innerRadius(r0).outerRadius(R).cornerRadius(3));
  const barMax = $derived(Math.max(1, ...slices.map((s) => s.value.v)));
  const barX = $derived(linear(barMax, 100));

  /** outside labels: ideal height next to the piece, then pushed apart on each side so none overlap */
  const geo = $derived.by(() => {
    const labels = arcs.map((a, i) => {
      const s = slices[i];
      const mid = (a.startAngle + a.endAngle) / 2;
      const lines = Math.min(3, Math.ceil((s.short.length * 8.6 + 18) / (LW - 6)));
      const h = lines * 19 + 24;
      return { i, s, mid, right: Math.sin(mid) >= 0, top: -Math.cos(mid) * (R + 22) - h / 2, h, lead: '' };
    });
    for (const side of [true, false]) {
      const g = labels.filter((l) => l.right === side).sort((p, q) => p.top - q.top);
      for (let j = 1; j < g.length; j++) g[j].top = Math.max(g[j].top, g[j - 1].top + g[j - 1].h + 4);
      // if the column runs far below the ring, move it up again as a block
      const over = g.length ? g.at(-1)!.top + g.at(-1)!.h - (R + 30) : 0;
      if (over > 0) {
        for (const l of g) l.top -= over;
        for (let j = g.length - 2; j >= 0; j--) g[j].top = Math.min(g[j].top, g[j + 1].top - g[j].h - 4);
      }
    }
    for (const l of labels) {
      const sx = Math.sin(l.mid);
      const cy = -Math.cos(l.mid);
      const x2 = (l.right ? 1 : -1) * (R + 26);
      l.lead = `${sx * (R + 3)},${cy * (R + 3)} ${sx * (R + 13)},${cy * (R + 13)} ${x2},${l.top + 15}`;
    }
    const minTop = Math.min(-R - 4, ...labels.map((l) => l.top - 4));
    const maxBottom = Math.max(R + 4, ...labels.map((l) => l.top + l.h + 4));
    const W = Math.max(w, 2 * (R + 30 + LW));
    return { labels: grow === 1 ? labels : [], cx: W / 2, cy: -minTop, W, H: maxBottom - minTop };
  });
  const hueOf = (s: Slice) => (s.finance || (open?.id === FINANCE_AREA && mode === 'aufgabe') ? 'soft' : 'out');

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
  const centerTitle = $derived(focus ? focus.short : open ? open.label : `Ausgaben ${YEAR}`);
  const centerValue = $derived(focus ? focus.value.v : whole);
  import SpotKreis from './SpotKreis.svelte';
  import SpotHzE from './SpotHzE.svelte';
</script>

{#snippet panel()}
      {#if focus && !focus.members}
    <div class="panel" aria-live="polite">
      <p class="p-title">{focus.label}</p>
      <p class="p-num"><Amount value={focus.value} /> <SourceLink src={focus.value.src} form="short" /></p>
      {#if focus.help}<p class="p-help">{focus.help}</p>{/if}
      {#if focus.finance || focus.id === FINANCE_AREA}
        <p class="p-help">
          Hier stehen vor allem Geldflüsse, die zu keiner einzelnen Aufgabe gehören. Die größte Ausgabe ist die
          <Term term="Kreisumlage">Der Betrag, den die Stadt an den Rhein-Kreis Neuss für dessen Aufgaben zahlt.</Term>{#if kreisumlage.values[String(YEAR)]}
            ({kreisumlage.values[String(YEAR)].printed}){/if}, die größten Einnahmen sind die großen Steuern und die Schlüsselzuweisungen des Landes. Deshalb ist der Bereich grau.
        </p>
        <p class="p-quote">
          „{kreisumlage.verbatim}“ <SourceLink src={kreisumlage.ref} form="short" />
        </p>
      {/if}
      {#if history}<MiniCols points={history} hue={hueOf(focus)} label="{focus.label}: Ausgaben je Jahr" />{/if}
      {#if readingFor(focus.id)}<Fold label="Weiterlesen"><ReadingList topic={readingFor(focus.id)!} /></Fold>{/if}
    </div>
  {/if}
{/snippet}

<section class="beat spend" id="takt-2" aria-labelledby="t2">
  <div class="stage">
    <div class="copy">
      <h2 id="t2">Drei Bereiche bekommen {percent(top3Share, 0).replace(' ', '\u00a0')} der Ausgaben</h2>
      <p class="lede">Tippen Sie auf einen Bereich, um hineinzuschauen.</p>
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
        {#if asBars}
          <!-- narrow screens or many pieces: the same pieces as bars from zero, each named and with its amount -->
          <p class="b-head">{open && mode === 'aufgabe' ? 'Zusammen' : `Ausgaben ${YEAR}`} <strong>{mio(whole)}</strong></p>
          <ol class="bars" use:reveal>
            {#each slices as s, i (s.id)}
              {@const share = s.value.v / whole}
              <li>
                <button
                  type="button"
                  class:on={focus?.id === s.id}
                  aria-label="{s.label}: {mio(s.value.v)}, {pct(share)}{s.drill && mode === 'aufgabe' ? ', öffnen' : ''}"
                  onclick={() => choose(s, i)}
                >
                  <span class="b-top">
                    <span class="b-name">{s.short}</span>
                    <span class="b-amt">{mio(s.value.v)}<span class="b-pct"> · {pct(share)}</span></span>
                    {#if s.drill && mode === 'aufgabe'}<span class="more" aria-hidden="true">+</span>{/if}
                  </span>
                  <span class="b-track" aria-hidden="true">
                    <span class="b-bar mk rv-x" style:--rv-d="{i * 70}ms" data-status={s.value.src.s} style:--c={hueOf(s) === 'soft' ? 'var(--ink-soft)' : 'var(--out)'} style:width="{barX(s.value.v)}%"></span>
                  </span>
                </button>
                {#if s.value.flags.length}<FlagNote flags={s.value.flags} compact />{/if}
              </li>
            {/each}
          </ol>
        {:else}
          <div class="ring" style:height="{geo.H}px" use:reveal>
            <svg width={geo.W} height={geo.H} viewBox="{-geo.cx} {-geo.cy} {geo.W} {geo.H}" aria-hidden="true">
              <!-- the ring is uncovered clockwise from twelve o'clock as it scrolls into view (see .rv-sweep) -->
              <mask id="spend-sweep" maskUnits="userSpaceOnUse" x={-geo.cx} y={-geo.cy} width={geo.W} height={geo.H}>
                <circle
                  class="rv-sweep"
                  r={(R + r0) / 2}
                  fill="none"
                  stroke="#fff"
                  stroke-width={R - r0 + 24}
                  transform="rotate(-90)"
                  stroke-dasharray={Math.PI * (R + r0)}
                  style:--len={Math.PI * (R + r0)}
                />
              </mask>
              <g mask="url(#spend-sweep)">
              {#each arcs as a, i (slices[i].id)}
                {@const s = slices[i]}
                {@const d = arcGen({ startAngle: ang(a.startAngle), endAngle: ang(a.endAngle) })}
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                <path
                  {d}
                  {...paint(s.value.src.s, hueOf(s), 2)}
                  class="slice"
                  class:dim={active && active.id !== s.id}
                  class:on={focus?.id === s.id}
                  onclick={() => choose(s, i)}
                />
              {/each}
              </g>
              {#each geo.labels as l (l.s.id)}
                <polyline class="lead rv-fade" style:--rv-d="1.1s" class:dim={active && active.id !== l.s.id} points={l.lead} fill="none" />
              {/each}
              <foreignObject x={-r0 * 0.8} y={-r0 * 0.64} width={r0 * 1.6} height={r0 * 1.28}>
                <div class="center rv-fade" style:--rv-d="0.9s">
                  <span class="c-title">{centerTitle}</span>
                  <span class="c-num num">{mio(centerValue)}</span>
                  {#if active}<span class="c-share">{pct(centerValue / whole)}</span>{/if}
                </div>
              </foreignObject>
            </svg>
            <!-- every piece named outside the ring, with its amount and share; the names are the buttons -->
            {#each geo.labels as l (l.s.id)}
              {@const s = l.s}
              <div
                class="olab rv-fade"
                style:--rv-d="1.1s"
                class:left={!l.right}
                class:dim={active && active.id !== s.id}
                style:top="{geo.cy + l.top}px"
                style:left="{l.right ? geo.cx + R + 30 : geo.cx - R - 30 - LW}px"
                style:width="{LW}px"
              >
                <button
                  type="button"
                  class:on={focus?.id === s.id}
                  aria-label="{s.label}: {mio(s.value.v)}, {pct(s.value.v / whole)}{s.drill && mode === 'aufgabe' ? ', öffnen' : ''}"
                  onclick={() => choose(s, l.i)}
                >
                  <span class="o-name">{s.short}{#if s.drill && mode === 'aufgabe'}<span class="more sm" aria-hidden="true">+</span>{/if}</span>
                  <span class="o-num">{mio(s.value.v)} · {pct(s.value.v / whole)}</span>
                </button>
                {#if s.value.flags.length}<FlagNote flags={s.value.flags} compact />{/if}
              </div>
            {/each}
          </div>
        {/if}
      </div>
      {#if narrow}{@render panel()}{/if}
      <div class="key"><StatusKey used={[...new Set(slices.map((s) => s.value.src.s))]} hue="out" /></div>
    </figure>
  </div>

  <SpotKreis />
  <SpotHzE />

  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>Ausgaben {YEAR} {mode === 'art' ? 'nach Art' : 'nach Bereichen'} (im Haushalt: Aufwendungen {mode === 'art' ? 'nach Art' : 'nach Produktbereichen, vor internen Leistungsverrechnungen'})</caption>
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
      Die Stadt verrechnet manche Leistungen intern zwischen ihren Bereichen, etwa wenn die Verwaltung für die Schulen arbeitet.
      Wir zeigen die Bereiche vor dieser Verrechnung, damit sie zusammen genau die Ausgaben des ganzen Haushalts ergeben.
      „Allgemeine Finanzwirtschaft“ ist grau: Ihre Ausgaben, vor allem die Kreisumlage, zählen mit, gehören aber zu keiner einzelnen Aufgabe der Stadt.
      Bereiche und Produkte unter
      {percent(MIN_SHARE, 0)} sind zu „Übrige“ zusammengefasst. Wenn Sie darauf tippen, öffnen sie sich.
    </p>
    {#if allFlags.length}<p>Hinweise: <FlagNote flags={allFlags} compact /></p>{/if}
  </Fold>
</section>

<style>
  .donut-wrap {
    width: 100%;
  }
  .ring {
    position: relative;
    width: 100%;
  }
  .ring svg {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
    overflow: visible;
  }
  .lead {
    stroke: var(--ink-soft);
    stroke-width: 1.2;
    transition: opacity 0.2s;
  }
  .lead.dim,
  .olab.dim {
    opacity: 0.4;
  }
  .olab {
    position: absolute;
    display: flex;
    align-items: flex-start;
    gap: 0.25rem;
    transition: opacity 0.2s;
  }
  .olab.left {
    flex-direction: row-reverse;
    text-align: right;
  }
  .olab button {
    min-height: 44px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: inherit;
    padding: 0.1rem 0.3rem;
    margin: -0.1rem -0.3rem;
    border: 0;
    border-radius: 0.3rem;
    background: none;
    text-align: inherit;
    cursor: pointer;
    font: inherit;
    color: var(--ink);
    line-height: 1.18;
  }
  .olab.left button {
    align-items: flex-end;
  }
  .olab button:hover,
  .olab button.on {
    background: var(--mist);
  }
  .o-name {
    font-weight: 650;
    font-size: 0.98rem;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
  .o-num {
    font-size: 0.9rem;
    color: var(--ink-soft);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .more.sm {
    width: 1.1rem;
    height: 1.1rem;
    font-size: 0.75rem;
    border-width: 1.5px;
    margin-left: 0.3rem;
    vertical-align: 0.05rem;
  }
  .b-head {
    width: 100%;
    margin: 0 0 0.4rem;
    color: var(--ink-soft);
    font-size: 0.95rem;
  }
  .b-head strong {
    color: var(--ink);
    margin-left: 0.3rem;
  }
  .bars {
    list-style: none;
    padding: 0;
    margin: 0;
    width: 100%;
  }
  .bars li {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }
  .bars button {
    flex: 1;
    min-width: 0;
    min-height: 52px;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.35rem 0.3rem;
    border: 0;
    border-radius: 0.3rem;
    background: none;
    cursor: pointer;
    font: inherit;
    color: var(--ink);
    text-align: left;
  }
  .bars button.on {
    background: var(--mist);
  }
  .b-top {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    width: 100%;
  }
  .b-name {
    flex: 1;
    min-width: 0;
    font-weight: 650;
    font-size: 1rem;
    line-height: 1.2;
  }
  .b-amt {
    font-size: 0.95rem;
    font-weight: 600;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .b-pct {
    font-weight: 400;
    color: var(--ink-soft);
  }
  .b-track {
    display: block;
    width: 100%;
    height: 16px;
  }
  .b-bar {
    display: block;
    height: 100%;
    min-width: 2px;
    border-radius: 2px;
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
