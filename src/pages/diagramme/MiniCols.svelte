<!--
  A small column chart of one amount over the years, from zero, in the status convention. First, last and the
  largest value are labelled; every value is in the table below it. Flags of all values sit under the chart.
-->
<script lang="ts">
  import { reveal } from './reveal.ts';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import { STATUS_LABEL } from '../../data/site.ts';
  import { mio } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { paint } from './paint.ts';
  import { SERIES_BREAK, type Value, type Hue } from './data.ts';
  import Fold from './Fold.svelte';
  import FlagLines from './FlagLines.svelte';

  let { points, hue, label }: { points: Array<{ year: number; value: Value | null }>; hue: Hue; label: string } = $props();

  let w = $state(0);
  const W = $derived(w || 320);
  const H = 120;
  const shown = $derived(points.filter((p): p is { year: number; value: Value } => !!p.value));
  const max = $derived(Math.max(...shown.map((p) => Math.abs(p.value.v)), 1));
  const y = $derived(linear(max, H - 22));
  const band = $derived(W / Math.max(shown.length, 1));
  const bw = $derived(Math.min(24, band * 0.62));
  const labelled = $derived.by(() => {
    if (!shown.length) return new Set<number>();
    const iBig = shown.reduce((a, p, i) => (Math.abs(p.value.v) > Math.abs(shown[a].value.v) ? i : a), 0);
    const set = new Set([shown[0].year, shown.at(-1)!.year]);
    if (iBig >= 2 && iBig <= shown.length - 3) set.add(shown[iBig].year);
    return set;
  });
  const flagItems = $derived(shown.flatMap((p) => p.value.flags.map((flag) => ({ years: [p.year], flag }))));
  const breakIndex = $derived(shown.findIndex((p) => p.year === SERIES_BREAK));
  const negative = $derived(shown.some((p) => p.value.v < 0));
</script>

<div class="mini" bind:clientWidth={w} use:reveal>
  <svg width={W} height={H + 22} role="img" aria-label="{label}, {shown[0]?.year}–{shown.at(-1)?.year}. Werte in der Tabelle darunter.">
    <line x1="0" x2={W} y1={H} y2={H} stroke="var(--rule)" />
    {#if breakIndex > 0}
      <line x1={breakIndex * band} x2={breakIndex * band} y1="6" y2={H + 4} stroke="var(--ink)" stroke-width="1.5" />
    {/if}
    {#each shown as p, i (p.year)}
      {@const h = Math.max(1, y(p.value.v))}
      <rect class="rv-y" style:--rv-d="{i * 70}ms" x={i * band + (band - bw) / 2} y={H - h} width={bw} height={h} rx="2" {...paint(p.value.src.s, hue, 1.5)} />
      {#if labelled.has(p.year)}
        <text x={i * band + band / 2} y={H - h - 6} text-anchor="middle" class="v rv-fade" style:--rv-d="{i * 70 + 700}ms">{mio(p.value.v, 0)}</text>
      {/if}
      {#if p.value.flags.length}
        <text x={i * band + band / 2} y={H - h - (labelled.has(p.year) ? 22 : 6)} text-anchor="middle" class="fg rv-fade" style:--rv-d="{i * 70 + 700}ms" aria-hidden="true"
          >{p.value.flags.some((f) => f.type === 'abweichung') ? '≠' : '?'}</text
        >
      {/if}
      {#if i === 0 || i === shown.length - 1 || p.year === SERIES_BREAK}
        <text x={i * band + band / 2} y={H + 18} text-anchor="middle" class="yr">{p.year}</text>
      {/if}
    {/each}
  </svg>
  {#if negative}<p class="note">Negative Werte sind als Beträge gezeigt.</p>{/if}
  <FlagLines items={flagItems} />
  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>{label}</caption>
      <thead><tr><th>Jahr</th><th class="n">Betrag</th><th>Art</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each shown as p (p.year)}
          <tr>
            <td>{p.year}</td>
            <td class="n"><Amount value={p.value} /></td>
            <td>{STATUS_LABEL[p.value.src.s]}</td>
            <td><SourceLink src={p.value.src} form="short" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </Fold>
</div>

<style>
  .mini {
    width: 100%;
    min-width: 0;
  }
  svg {
    display: block;
    overflow: visible;
  }
  .v {
    font-size: 13px;
    font-weight: 600;
    fill: var(--ink);
  }
  .fg {
    font-size: 14px;
    font-weight: 700;
    fill: var(--ink);
  }
  .yr {
    font-size: 13px;
    fill: var(--ink-soft);
  }
  .flags {
    margin: 0.3rem 0 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    align-items: center;
  }
  .note {
    font-size: 0.9rem;
    color: var(--ink-soft);
    margin: 0.2rem 0 0;
  }
</style>
