<!--
  Takt 3 – where the money comes from. Erträge 2027 as one tall bar split into its kinds (Steuern first), then the
  Hebesätze as steps: the rate the council sets for Grundsteuer B and Gewerbesteuer.
-->
<script lang="ts">
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio, percent, integer } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { STATUS_LABEL } from '../../data/site.ts';
  import { YEAR, incomeSlices, rates, uniqFlags, type Slice } from './data.ts';
  import Fold from './Fold.svelte';
  import Term from './Term.svelte';
  import StatusKey from './StatusKey.svelte';
  import StatusStrip from './StatusStrip.svelte';

  const parts = incomeSlices();
  const total = parts.reduce((t, p) => t + p.value.v, 0);
  const tax = parts[0];
  const taxShare = tax.value.v / total;
  let active = $state<Slice>(parts[0]);
  let touched = $state(false);
  const pick = (p: Slice) => {
    active = p;
    touched = true;
  };
  const flags = uniqFlags(...parts.map((p) => p.value.flags));

  /* Hebesätze */
  const r = rates();
  const last = r.at(-1)!;
  const prev = r.at(-2)!;
  const lines = [
    { id: 'b', label: 'Grundsteuer B', get: (x: (typeof r)[number]) => x.grundsteuerB },
    { id: 'g', label: 'Gewerbesteuer', get: (x: (typeof r)[number]) => x.gewerbesteuer },
  ];
  const rising = lines.some((l) => l.get(last) > l.get(prev));
  let w = $state(0);
  const W = $derived(Math.max(w, 280));
  const H = 220;
  const padR = $derived(W < 480 ? 118 : 150);
  const rmax = Math.max(...r.flatMap((x) => lines.map((l) => l.get(x))));
  const yS = linear(rmax, H - 30);
  const band = $derived((W - padR) / r.length);
  const xOf = (i: number) => i * band + band / 2;
  const yOf = (v: number) => H - yS(v);
  const stepPath = (l: (typeof lines)[number]) =>
    r.map((x, i) => `${i === 0 ? `M${xOf(i) - band / 2},${yOf(l.get(x))}` : `V${yOf(l.get(x))}`} H${xOf(i) + band / 2}`).join(' ');
</script>

<section class="beat income" id="takt-3" aria-labelledby="t3">
  <div class="stage">
    <div class="copy">
      <h2 id="t3">Steuern bringen {percent(taxShare, 0).replace(' ', '\u00a0')} der Erträge</h2>
      <p class="lede">
        Dazu kommt Geld von Land und Bund.{#if rising}{' '}Die <Term term="Hebesätze">Mit dem Hebesatz legt der Rat fest, wie hoch Grundsteuer und Gewerbesteuer in Grevenbroich sind. Höherer Hebesatz, höhere Steuer.</Term>
          sollen steigen.{/if}
      </p>
    </div>

    <figure class="chart">
      <p class="cap">Erträge {YEAR}: <strong class="num-s">{mio(total)}</strong></p>
      <div class="stack" role="group" aria-label="Erträge {YEAR} nach Art">
        {#each parts as p (p.id)}
          {@const share = p.value.v / total}
          <button
            type="button"
            class="seg mk in"
            class:on={active.id === p.id}
            data-status={p.value.src.s}
            style:flex-grow={p.value.v}
            aria-pressed={active.id === p.id}
            aria-label="{p.label}: {mio(p.value.v)}, {percent(share, 0)}"
            onclick={() => pick(p)}
          >
            {#if share >= 0.1}<span class="seg-l">{percent(share, 0)}</span>{/if}
          </button>
        {/each}
        <span class="half" aria-hidden="true"><span>Hälfte</span></span>
      </div>
      <div class="active" aria-live="polite">
        <p class="a-name">{active.label}</p>
        <p class="a-num"><span class="num">{mio(active.value.v)}</span> <span class="a-share">{percent(active.value.v / total, 0)}</span></p>
        {#if touched}<p class="a-help">{active.help}</p>{/if}
        <p class="a-src">
          <SourceLink src={active.value.src} form="short" />
          {#if active.value.flags.length}<FlagNote flags={active.value.flags} compact />{/if}
        </p>
      </div>
      <ul class="chips" aria-label="Arten von Erträgen">
        {#each parts as p (p.id)}
          <li>
            <button type="button" aria-pressed={active.id === p.id} onclick={() => pick(p)}>{p.label}</button>
          </li>
        {/each}
      </ul>
      <StatusKey used={[tax.value.src.s]} hue="in" />

      <div class="rates" bind:clientWidth={w}>
        <p class="cap">Hebesätze in Prozent</p>
        <svg width={W} height={H + 58} role="img" aria-label="Hebesätze {r[0].year} bis {last.year}: {lines.map((l) => `${l.label} von ${integer(l.get(r[0]))} auf ${integer(l.get(last))} Prozent`).join(', ')}">
          <line x1="0" x2={W - padR} y1={H} y2={H} stroke="var(--ink)" />
          <text x="0" y={H - 6} class="v">0 %</text>
          {#each lines as l, li (l.id)}
            <path d={stepPath(l)} fill="none" stroke={li === 0 ? 'var(--in)' : 'var(--ink)'} stroke-width="2.5" stroke-linejoin="round" />
            {#each r as x, i (x.year)}
              <circle cx={xOf(i)} cy={yOf(l.get(x))} r="5" fill={x.src.s === 'entwurf' ? '#fff' : li === 0 ? 'var(--in)' : 'var(--ink)'} stroke={li === 0 ? 'var(--in)' : 'var(--ink)'} stroke-width="2" />
            {/each}
            <text x={W - padR + 8} y={yOf(l.get(last)) + (li === 0 ? 0 : 16)} class="end">
              <tspan font-weight="700">{integer(l.get(last))} %</tspan>
              <tspan x={W - padR + 8} dy="17">{l.label}</tspan>
            </text>
          {/each}
          {#each r as x, i (x.year)}
            <text x={xOf(i)} y={H - yS(lines[0].get(x)) - 12} text-anchor="middle" class="v">{i < r.length - 1 ? integer(lines[0].get(x)) : ''}</text>
          {/each}
          <g transform="translate(0,{H + 4})">
            {#each r as x, i (x.year)}<text x={xOf(i)} y="12" text-anchor="middle" class="yr">{x.year}</text>{/each}
          </g>
          <StatusStrip points={r.map((x, i) => ({ year: x.year, x: xOf(i), status: x.src.s }))} y={H + 18} band={band} />
        </svg>
        <p class="src">
          Quellen: {#each r as x, i (x.year)}{x.year} <SourceLink src={x.src} form="page" />{i < r.length - 1 ? ', ' : ''}{/each}
        </p>
      </div>
    </figure>
  </div>

  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>Erträge {YEAR} nach Art (Ergebnisplan)</caption>
      <thead><tr><th>Art</th><th class="n">Betrag</th><th class="n">Anteil</th><th>Art der Zahl</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each parts as p (p.id)}
          <tr>
            <td>{p.label}</td>
            <td class="n"><Amount value={p.value} /></td>
            <td class="n">{percent(p.value.v / total, 1)}</td>
            <td>{STATUS_LABEL[p.value.src.s]}</td>
            <td><SourceLink src={p.value.src} form="short" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
    <table>
      <caption>Hebesätze (Prozent)</caption>
      <thead><tr><th>Jahr</th><th class="n">Grundsteuer A</th><th class="n">Grundsteuer B</th><th class="n">Gewerbesteuer</th><th>Art</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each r as x (x.year)}
          <tr>
            <td>{x.year}</td>
            <td class="n">{integer(x.grundsteuerA)}</td>
            <td class="n">{integer(x.grundsteuerB)}</td>
            <td class="n">{integer(x.gewerbesteuer)}</td>
            <td>{STATUS_LABEL[x.src.s]}</td>
            <td><SourceLink src={x.src} form="short" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </Fold>
  <Fold label="Weiterlesen: Steuern und Hebesätze"><ReadingList topic="steuern" /></Fold>
  {#if flags.length}<Fold label="Hinweise zu diesen Zahlen" kind="notes"><FlagNote {flags} /></Fold>{/if}
</section>

<style>
  .cap {
    margin: 0 0 0.5rem;
    font-size: 1.05rem;
  }
  .num-s {
    font-family: var(--display);
    font-size: 1.3rem;
  }
  .stack {
    position: relative;
    display: flex;
    gap: 2px;
    height: clamp(64px, 9vw, 96px);
  }
  .seg {
    flex-basis: 0;
    min-width: 0;
    border: 0;
    padding: 0;
    cursor: pointer;
    border-radius: 3px;
    display: flex;
    align-items: flex-end;
    justify-content: flex-start;
  }
  .seg.on {
    --c: var(--ink);
    background: color-mix(in srgb, var(--in) 50%, #fff);
    box-shadow: inset 0 0 0 3px var(--ink);
  }
  .seg-l {
    font-weight: 700;
    font-size: 1rem;
    padding: 0 0 0.4rem 0.5rem;
  }
  .half {
    position: absolute;
    left: 50%;
    top: -10px;
    bottom: -10px;
    border-left: 2px solid var(--ink);
    pointer-events: none;
  }
  .half span {
    position: absolute;
    top: -1.4rem;
    left: 0;
    translate: -50% 0;
    font-size: 0.85rem;
    color: var(--ink-soft);
    white-space: nowrap;
  }
  .stack {
    margin-top: 1.8rem;
  }
  .active {
    margin: 1rem 0 0.6rem;
  }
  .active p {
    margin: 0;
  }
  .a-name {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.3rem;
  }
  .a-num .num {
    font-size: clamp(2.2rem, 6vw, 3.4rem);
  }
  .a-share {
    font-weight: 700;
    font-size: 1.2rem;
    margin-left: 0.4rem;
  }
  .a-help {
    font-size: 1rem;
    max-width: 44ch;
    margin: 0.3rem 0 !important;
  }
  .a-src {
    font-size: 1rem;
  }
  .chips {
    list-style: none;
    padding: 0;
    margin: 0 0 0.8rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .chips button {
    min-height: 44px;
    padding: 0 0.9rem;
    border: 1.5px solid var(--rule);
    border-radius: 999px;
    background: var(--paper);
    font-size: 0.95rem;
    cursor: pointer;
  }
  .chips button[aria-pressed='true'] {
    border-color: var(--ink);
    background: var(--ink);
    color: #fff;
  }
  .rates {
    margin-top: 2.6rem;
  }
  .rates svg {
    display: block;
    overflow: visible;
  }
  .end {
    font-size: 14px;
    fill: var(--ink);
  }
  .v {
    font-size: 13px;
    fill: var(--ink-soft);
  }
  .yr {
    font-size: 13px;
    fill: var(--ink-soft);
  }
  .src {
    font-size: 0.95rem;
    color: var(--ink-soft);
    margin: 0.4rem 0 0;
  }
</style>
