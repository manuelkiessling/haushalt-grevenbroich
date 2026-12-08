<!--
  The scissors 2019–2030: Aufwendungen and Erträge as two lines from zero; the gap between them hatched red where
  the year has a deficit (the red days), gray where there was a surplus. Solid while the numbers are final (Ist),
  dashed from the first year that is not.
-->
<script lang="ts">
  import { linear } from '../../lib/scale.ts';
  import { mio } from '../../lib/format.ts';
  import { SERIES_BREAK } from '../../data/site.ts';
  import type { HistoryYear } from './data.ts';

  let { hist }: { hist: HistoryYear[] } = $props();

  let cw = $state(0);
  const W = $derived(cw > 0 ? cw : 640);
  const H = $derived(W < 500 ? 260 : 370);
  const pad = $derived({ l: 8, r: W < 500 ? 92 : 120, t: 18, b: 26 });
  const max = $derived(Math.max(...hist.flatMap((h) => [h.A.v, h.E.v])));
  const y = $derived((v: number) => pad.t + (H - pad.t - pad.b) - linear(max, H - pad.t - pad.b)(v));
  const x = $derived((i: number) => pad.l + (i / (hist.length - 1)) * (W - pad.l - pad.r));
  const firstOpen = $derived(hist.findIndex((h) => h.status !== 'ist'));
  const path = (vals: number[], from: number, to: number) =>
    vals
      .slice(from, to + 1)
      .map((v, k) => `${k ? 'L' : 'M'}${x(from + k).toFixed(1)},${y(v).toFixed(1)}`)
      .join(' ');
  const A = $derived(hist.map((h) => h.A.v));
  const E = $derived(hist.map((h) => h.E.v));
  /** the gap per year segment; where the lines cross, split at the crossing so each part has its own colour */
  const gaps = $derived(
    hist.slice(0, -1).flatMap((h, i) => {
      const n = hist[i + 1];
      const d0 = h.A.v - h.E.v;
      const d1 = n.A.v - n.E.v;
      const poly = (pts: Array<[number, number]>) => 'M' + pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' L') + ' Z';
      if (d0 === 0 || d1 === 0 || Math.sign(d0) === Math.sign(d1)) {
        return [{ key: `${h.year}`, deficit: d0 + d1 > 0, d: poly([[x(i), y(h.A.v)], [x(i + 1), y(n.A.v)], [x(i + 1), y(n.E.v)], [x(i), y(h.E.v)]]) }];
      }
      const t = d0 / (d0 - d1);
      const cx = x(i) + t * (x(i + 1) - x(i));
      const cy = y(h.A.v + t * (n.A.v - h.A.v));
      return [
        { key: `${h.year}a`, deficit: d0 > 0, d: poly([[x(i), y(h.A.v)], [cx, cy], [x(i), y(h.E.v)]]) },
        { key: `${h.year}b`, deficit: d1 > 0, d: poly([[cx, cy], [x(i + 1), y(n.A.v)], [x(i + 1), y(n.E.v)]]) },
      ];
    }),
  );
  const breakAt = $derived(hist.findIndex((h) => h.year === SERIES_BREAK));
  const last = $derived(hist.length - 1);
</script>

<div class="scissors" bind:clientWidth={cw} aria-hidden="true">
  <svg viewBox="0 0 {W} {H}" width={W} height={H}>
    <defs>
      <pattern id="sc-red" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="6" stroke="#c8102e" stroke-width="1.6" />
      </pattern>
    </defs>
    <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#15191e" />
    <line x1={pad.l} x2={W - pad.r} y1={y(max)} y2={y(max)} stroke="#e6e9ed" />
    {#each gaps as gp (gp.key)}
      <path d={gp.d} fill={gp.deficit ? 'url(#sc-red)' : '#e3e7eb'} />
    {/each}
    {#if breakAt > 0}
      <line x1={x(breakAt - 0.5)} x2={x(breakAt - 0.5)} y1={pad.t - 6} y2={y(0)} stroke="#15191e" stroke-width="1" />
      <text x={x(breakAt - 0.5) + 4} y={y(0) - 6} class="small">Stadtbetriebe</text>
    {/if}
    <path d={path(A, 0, Math.max(0, firstOpen - 1))} class="line a" />
    <path d={path(A, Math.max(0, firstOpen - 1), last)} class="line a open" />
    <path d={path(E, 0, Math.max(0, firstOpen - 1))} class="line e" />
    <path d={path(E, Math.max(0, firstOpen - 1), last)} class="line e open" />
    <text x={x(last) + 6} y={y(A[last]) - 2} class="lab">Aufwendungen</text>
    <text x={x(last) + 6} y={y(A[last]) + 14} class="val">{mio(A[last], 0)}</text>
    <text x={x(last) + 6} y={y(E[last]) + 18} class="lab">Erträge</text>
    <text x={x(last) + 6} y={y(E[last]) + 34} class="val">{mio(E[last], 0)}</text>
    <text x={x(0)} y={y(A[0]) - 8} class="val">{mio(A[0], 0)}</text>
    {#each hist as h, i (h.year)}
      {#if i === 0 || i === last || h.year % 2 === 1 || W >= 500}
        <text x={x(i)} y={H - 6} text-anchor="middle" class="yr" class:strong={h.year === SERIES_BREAK}>{W < 500 ? `’${String(h.year).slice(2)}` : h.year}</text>
      {/if}
    {/each}
  </svg>
  <p class="key">
    <span class="ki"><span class="k red"></span>Aufwendungen über den Erträgen</span>
    <span class="ki"><span class="k gray"></span>Überschuss</span>
    <span class="ki"><span class="k dash"></span>nicht endgültig</span>
  </p>
</div>

<style>
  .scissors {
    width: 100%;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .line {
    fill: none;
    stroke-width: 2.5;
  }
  .a {
    stroke: #15191e;
  }
  .e {
    stroke: #66707b;
  }
  .open {
    stroke-dasharray: 6 4;
  }
  .lab,
  .val,
  .yr,
  .small {
    font-family: 'Barlow Condensed', sans-serif;
    fill: #15191e;
  }
  .lab {
    font-size: 15px;
    font-weight: 500;
  }
  .val {
    font-size: 16px;
    font-weight: 700;
  }
  .yr {
    font-size: 13px;
  }
  .yr.strong {
    font-weight: 700;
  }
  .small {
    font-size: 12px;
    fill: #4a525d;
  }
  .key {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem 0.5rem;
    font-size: 0.95rem;
    color: #4a525d;
    margin: 0.4rem 0 0;
  }
  .ki {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin-right: 0.8rem;
  }
  .k {
    display: inline-block;
    flex: none;
    width: 1.2rem;
    height: 0.8rem;
  }
  .k.red {
    background: repeating-linear-gradient(45deg, #c8102e 0 1.6px, #fff 1.6px 4.5px);
  }
  .k.gray {
    background: #e3e7eb;
  }
  .k.dash {
    height: 0;
    border-top: 2.5px dashed #15191e;
  }
</style>
