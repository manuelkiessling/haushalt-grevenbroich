<!--
  Takt 6 – what gets built. The investments of 2027 (Finanzplan, Auszahlungen) as a treemap: each tile's area is
  proportional to the amount. The largest measures get their own tile, the rest share one. Tapping a tile shows
  the measure: later years, grants, flags, the page in the budget and further reading.
-->
<script lang="ts">
  import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio, amount, integer } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { STATUS_LABEL } from '../../data/site.ts';
  import { YEAR, allMeasures, out, inn, quote, flagObjects, type Measure } from './data.ts';
  import Fold from './Fold.svelte';
  import Term from './Term.svelte';
  import { glideTo } from './glide.ts';

  const ms = allMeasures();
  const these = ms.filter((m) => out(m) > 0).sort((a, b) => out(b) - out(a));
  const total = these.reduce((t, m) => t + out(m), 0);
  /** the Kreditermächtigung of § 2 of the Satzung, as the Vorbericht states it (the Satzung itself is a scan without text) */
  const credit = quote('kreditermaechtigung-2027');
  const creditVal = Object.values(credit.values)[0];
  const top = these[0];
  const TILES = 15;
  const named = these.slice(0, TILES);
  const rest = these.slice(TILES);
  const restSum = rest.reduce((t, m) => t + out(m), 0);
  const laterYears = [...new Set(ms.flatMap((m) => Object.keys(m.out).map(Number)))].sort((a, b) => a - b);
  /** what the table holds: every line of the investment list, including lines with receipts only or no amounts */
  const anyOut = (m: Measure) => laterYears.some((y) => out(m, y) !== 0);
  const anyIn = (m: Measure) => laterYears.some((y) => inn(m, y) !== 0);
  const onlyIn = ms.filter((m) => !anyOut(m) && anyIn(m)).length;
  const empty = ms.filter((m) => !anyOut(m) && !anyIn(m)).length;

  type Tile = { key: string; m: Measure | null; v: number; label: string };
  const tiles: Tile[] = [
    ...named.map((m, i) => ({ key: `m${i}`, m, v: out(m), label: m.name })),
    { key: 'rest', m: null, v: restSum, label: `${rest.length} weitere Maßnahmen` },
  ];

  let w = $state(0);
  const W = $derived(Math.max(w || 640, 280));
  const H = $derived(W < 560 ? 520 : 480);
  /**
   * The "weitere" tile takes a full-height strip on the right (a full-width strip at the bottom on narrow screens),
   * sized by its share; the named measures fill the rest as a squarified treemap. Areas stay proportional.
   */
  const GAP = 3;
  const laid = $derived.by(() => {
    const restTile = tiles.at(-1)!;
    const share = restTile.v / (restTile.v + named.reduce((t, m) => t + out(m), 0));
    const wide = W >= 560;
    const innerW = wide ? (W - GAP) * (1 - share) : W;
    const innerH = wide ? H : (H - GAP) * (1 - share);
    const root = hierarchy<{ children?: Tile[] } | Tile>({ children: tiles.slice(0, -1) }, (d) => ('children' in d ? d.children : undefined))
      .sum((d) => ('v' in d ? d.v : 0))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    const done = treemap<{ children?: Tile[] } | Tile>().tile(treemapSquarify.ratio(1.3)).size([innerW, innerH]).paddingInner(GAP).round(true)(root);
    const placed = done.leaves().map((l) => ({ t: l.data as Tile, x: l.x0, y: l.y0, w: l.x1 - l.x0, h: l.y1 - l.y0 }));
    const rest = wide
      ? { t: restTile, x: Math.round(innerW + GAP), y: 0, w: Math.round(W - innerW - GAP), h: H }
      : { t: restTile, x: 0, y: Math.round(innerH + GAP), w: W, h: Math.round(H - innerH - GAP) };
    return [...placed, rest];
  });

  let picked = $state<Tile>(tiles[0]);
  let tmEl = $state<HTMLElement>();
  // a choice scrolls the tiles to the top of the screen: the details of the chosen tile then show right below them
  function pick(t: Tile) {
    picked = t;
    glideTo(tmEl);
  }
  const narrowFlags = $derived(laid.filter((l) => l.t.m && l.t.m.flags.length && l.w < 120));
  const flagsOf = (m: Measure) => flagObjects(m.flags);
  const bar = linear(total, 100);
  const isSchool = (m: Measure | null) => !!m && m.reading.includes('gesamtschule');
  import SpotSchule from './SpotSchule.svelte';
</script>

<section class="beat build" id="takt-6" aria-labelledby="t6">
  <div class="stage">
    <div class="copy">
      <h2 id="t6">{YEAR} will die Stadt {mio(total, 0).replace(/ /g, '\u00a0')} investieren</h2>
      <p class="lede">
        Der größte Posten ist „{top.name}“. <Term term="Investitionen">Geld für Dinge, die lange halten, etwa Gebäude, Straßen und Fahrzeuge. In den Ausgaben weiter oben erscheint davon nur der jährliche Wertverlust.</Term> zählen nicht zu den Ausgaben weiter oben, sie stehen in einem eigenen Plan, dem Finanzplan.
      </p>
      <div class="credit" aria-label="Investitionen und Kredite">
        <div class="cr-row">
          <span class="cr-l">Investitionen</span>
          <span class="cr-bar"><span class="mk" data-status="entwurf" style:--c="var(--ink)" style:width="{bar(total)}%"></span></span>
          <span class="cr-v">{mio(total)}</span>
        </div>
        <div class="cr-row">
          <span class="cr-l">Kreditrahmen</span>
          <span class="cr-bar"><span class="mk" data-status="entwurf" style:--c="var(--gap)" style:width="{bar(creditVal.cents)}%"></span></span>
          <span class="cr-v">{mio(creditVal.cents)}</span>
        </div>
        <p class="cr-src">Bis zu diesem Betrag darf die Stadt neue Kredite für Investitionen aufnehmen (Kreditermächtigung, § 2 der Haushaltssatzung). Betrag laut Vorbericht: <SourceLink src={credit.ref} form="short" /></p>
      </div>
    </div>

    <figure class="chart">
      <div class="tm" bind:this={tmEl} bind:clientWidth={w} style:height="{H}px">
        {#each laid as l (l.t.key)}
          {@const named = l.w >= 104 && l.h >= 64}
          <div class="tile" class:rest={!l.t.m} class:on={picked.key === l.t.key} style:left="{l.x}px" style:top="{l.y}px" style:width="{l.w}px" style:height="{l.h}px">
            <button type="button" aria-pressed={picked.key === l.t.key} aria-label="{l.t.label}: {mio(l.t.v)}" onclick={() => pick(l.t)}>
              {#if l.w >= 40 && l.h >= 30}<span class="t-v" class:s={!named}>{mio(l.t.v).replace(' Mio. €', '')}</span>{/if}
              {#if named}<span class="t-n">{l.t.label}</span>{/if}
            </button>
            {#if l.t.m && l.t.m.flags.length}
              {#if l.w >= 120}<span class="t-f"><FlagNote flags={flagsOf(l.t.m)} compact /></span>{:else}<span class="t-dot" aria-hidden="true"></span>{/if}
            {/if}
          </div>
        {/each}
      </div>
      {#if narrowFlags.length}
        <ul class="tflags">
          {#each narrowFlags as l (l.t.key)}<li><span class="dot" aria-hidden="true"></span>{l.t.label} <FlagNote flags={flagsOf(l.t.m!)} compact /></li>{/each}
        </ul>
      {/if}
      <p class="hint">In Mio. €, jede Fläche ist so groß wie ihr Betrag. Tippen Sie auf eine Fläche für Details. Alle Maßnahmen: <StatusTag status={top.s} /></p>

      <div class="detail" aria-live="polite">
        {#if picked.m}
          {@const m = picked.m}
          <p class="d-name">{m.name}</p>
          <p class="d-num"><span class="num">{mio(out(m))}</span> in {YEAR} <SourceLink src={m.ref} form="short" /> {#if m.flags.length}<FlagNote flags={flagsOf(m)} compact />{/if}</p>
          {#if isSchool(m)}
            {#if inn(m) > 0}<p class="d-in">Geld, das {YEAR} dafür hereinkommt, etwa Zuschüsse: {amount(inn(m))}</p>{/if}
            <SpotSchule inline />
          {:else}
            <dl class="d-years">
              {#each laterYears as y (y)}
                <div><dt>{y}</dt><dd>{out(m, y) ? amount(out(m, y)) : '–'}</dd></div>
              {/each}
            </dl>
            {#if inn(m) > 0}<p class="d-in">Geld, das {YEAR} dafür hereinkommt, etwa Zuschüsse: {amount(inn(m))}</p>{/if}
            {#each m.reading as topic (topic)}<Fold label="Weiterlesen"><ReadingList {topic} /></Fold>{/each}
          {/if}
        {:else}
          <p class="d-name">{picked.label}</p>
          <p class="d-num"><span class="num">{mio(picked.v)}</span> zusammen</p>
          <p class="d-in">Jede einzelne liegt unter {mio(out(named.at(-1)!))}. Alle stehen in der Tabelle.</p>
        {/if}
      </div>
    </figure>
  </div>

  <Fold label="Als Tabelle: alle {integer(ms.length)} Positionen der Investitionsliste" kind="table">
    <table>
      <caption>
        Investitionsliste des Entwurfs {YEAR}, sortiert nach den Zahlungen {YEAR}{#if onlyIn || empty}; darunter {onlyIn ? `${integer(onlyIn)} nur mit Geld, das hereinkommt` : ''}{onlyIn && empty ? ' und ' : ''}{empty ? `${integer(empty)} ohne Beträge` : ''}{/if}
      </caption>
      <thead><tr><th>Maßnahme</th>{#each laterYears as y (y)}<th class="n">{y}</th>{/each}<th class="n">Geld, das {YEAR} hereinkommt</th><th>Art</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each [...ms].sort((a, b) => out(b) - out(a)) as m, i (m.produkt + m.name + i)}
          <tr>
            <td>{m.name}</td>
            {#each laterYears as y (y)}<td class="n">{out(m, y) ? amount(out(m, y)) : ''}</td>{/each}
            <td class="n">{inn(m) ? amount(inn(m)) : ''}</td>
            <td>{STATUS_LABEL[m.s]}</td>
            <td><SourceLink src={m.ref} form="short" /> {#if m.flags.length}<FlagNote flags={flagsOf(m)} compact />{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </Fold>
</section>

<style>
  .credit {
    margin-top: 1.6rem;
    display: grid;
    gap: 0.5rem;
  }
  .cr-row {
    display: grid;
    grid-template-columns: 8.5rem 1fr auto;
    align-items: center;
    gap: 0.6rem;
    font-size: 1rem;
  }
  .cr-bar {
    height: 22px;
    display: flex;
  }
  .cr-bar .mk {
    height: 100%;
  }
  .cr-v {
    font-weight: 700;
    white-space: nowrap;
  }
  .cr-src {
    font-size: 0.9rem;
    color: var(--ink-soft);
    margin: 0.2rem 0 0;
  }
  .tm {
    position: relative;
    width: 100%;
  }
  .tile {
    position: absolute;
  }
  .tile button {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: 4px;
    background: color-mix(in srgb, var(--ink) 9%, #fff);
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ink) 55%, #fff);
    padding: 0.5rem 0.55rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 0.15rem;
    text-align: left;
    cursor: pointer;
    overflow: hidden;
  }
  .tile.rest button {
    background: repeating-linear-gradient(-45deg, #fff 0 5px, color-mix(in srgb, var(--ink) 6%, #fff) 5px 10px);
  }
  .tile.on button {
    background: var(--ink);
    color: #fff;
    box-shadow: none;
  }
  .tile button:focus-visible {
    outline-offset: -4px;
    outline-color: var(--ink);
  }
  .tile.on button:focus-visible {
    outline-color: #fff;
  }
  .t-v {
    font-family: var(--display);
    font-weight: 750;
    font-size: clamp(1rem, 2.2vw, 1.5rem);
    line-height: 1.05;
  }
  .t-v.s {
    font-size: 0.95rem;
  }
  .t-n {
    hyphens: auto;
    overflow-wrap: anywhere;
    font-size: 0.92rem;
    line-height: 1.2;
    display: -webkit-box;
    -webkit-line-clamp: 4;
    line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .t-f {
    position: absolute;
    right: 4px;
    bottom: 4px;
    z-index: 2;
  }
  .t-dot,
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--ink);
    display: inline-block;
  }
  .t-dot {
    position: absolute;
    right: 7px;
    bottom: 7px;
    pointer-events: none;
    box-shadow: 0 0 0 2px #fff;
  }
  .tile.on .t-dot {
    background: #fff;
  }
  .tflags {
    list-style: none;
    padding: 0;
    margin: 0.6rem 0 0;
    font-size: 0.95rem;
    display: grid;
    gap: 0.25rem;
  }
  .dot {
    margin-right: 0.45rem;
  }
  .hint {
    font-size: 0.95rem;
    color: var(--ink-soft);
    margin: 0.6rem 0 0;
  }
  .detail {
    margin-top: 1rem;
    padding-top: 0.9rem;
    border-top: 3px solid var(--ink);
  }
  .d-name {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.35rem;
    line-height: 1.15;
    margin: 0 0 0.3rem;
  }
  .d-num {
    margin: 0 0 0.6rem;
  }
  .d-num .num {
    font-size: clamp(2.2rem, 6vw, 3.2rem);
    margin-right: 0.3rem;
  }
  .d-years {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.4rem;
    margin: 0 0 0.6rem;
  }
  .d-years dt {
    font-size: 0.9rem;
    color: var(--ink-soft);
  }
  .d-years dd {
    margin: 0;
    font-weight: 600;
  }
  .d-in {
    font-size: 1rem;
    margin: 0 0 0.6rem;
  }
</style>
