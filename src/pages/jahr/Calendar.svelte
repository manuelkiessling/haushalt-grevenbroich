<!--
  A wall calendar: month blocks, weeks Monday to Sunday, one square per day. What each day shows comes from
  `paint` – the page uses it for the year's expenses, its income, the Dispo and the investments.
  The picture is decorative for screen readers (aria-label sums it up); the tables beside it carry the numbers,
  the legend buttons carry the interaction.
-->
<script lang="ts" module>
  export interface Paint {
    kind: 'empty' | 'solid' | 'red' | 'gma';
    fill?: string;
    on?: string;
    /** a thin strip at the bottom (the area of a red day) */
    bar?: string;
    dim?: boolean;
    /** replaces the date numeral (e.g. the number of the area at the start of its stretch) */
    text?: string;
    /** a heavy frame (a limit, a marker) */
    frame?: boolean;
  }
</script>

<script lang="ts">
  import { daysIn, dateOf, MONTHS } from './data.ts';

  let {
    year,
    months = 12,
    paint,
    starts = [],
    label,
    onpick,
    tall = true,
  }: {
    year: number;
    months?: number;
    paint: (i: number) => Paint;
    /** day indices where a stretch begins: a heavy line on the left */
    starts?: number[];
    label: string;
    onpick?: (day: number) => void;
    /** may use the height of the window beside the text (main calendar) */
    tall?: boolean;
  } = $props();

  let cw = $state(0);
  let vh = $state(900);
  let vw = $state(1440);
  const W = $derived(cw > 0 ? cw : 960);
  const geom = (cols: number) => {
    const c = Math.min(cols, months);
    const cell = Math.min(W / (7 * c + (c - 1) * 0.9), 44);
    const head = Math.max(16, cell * 1.25) + (cell >= 18 ? cell * 0.75 : 0);
    const monthH = head + 6 * cell;
    const rows = Math.ceil(months / c);
    return { cols: c, cell, head, monthH, gapX: cell * 0.9, gapY: cell * 0.6, H: rows * monthH + (rows - 1) * cell * 0.6 };
  };
  const g = $derived.by(() => {
    if (W < 560 || months <= 4) return geom(4);
    const four = geom(4);
    // beside the text (wide screens) the main calendar may use the height; above it at most about half
    const room = tall && vw >= 1100 ? vh - 120 : vh * 0.5;
    return four.H <= room ? four : geom(6);
  });
  const D = $derived(daysIn(year));
  const shownDays = $derived(Math.round((Date.UTC(year, months, 1) - Date.UTC(year, 0, 1)) / 864e5));
  const days = $derived(
    Array.from({ length: Math.min(D, shownDays) }, (_, i) => {
      const d = dateOf(year, i);
      const m = d.getMonth();
      const off = (new Date(year, m, 1).getDay() + 6) % 7;
      const pos = d.getDate() - 1 + off;
      const mx = (m % g.cols) * (7 * g.cell + g.gapX);
      const my = Math.floor(m / g.cols) * (g.monthH + g.gapY);
      return { i, date: d.getDate(), x: mx + (pos % 7) * g.cell, y: my + g.head + Math.floor(pos / 7) * g.cell };
    }),
  );
  const monthList = $derived(
    MONTHS.slice(0, months).map((name, m) => ({ name, x: (m % g.cols) * (7 * g.cell + g.gapX), y: Math.floor(m / g.cols) * (g.monthH + g.gapY) })),
  );
  const WD = ['M', 'D', 'M', 'D', 'F', 'S', 'S'];
  const showNum = $derived(g.cell >= 20);

  let svg: SVGSVGElement | undefined = $state();
  $effect(() => {
    if (!svg || !onpick) return;
    const click = (e: Event) => {
      const el = (e.target as Element).closest('[data-day]');
      if (el) onpick(Number(el.getAttribute('data-day')));
    };
    svg.addEventListener('click', click);
    return () => svg?.removeEventListener('click', click);
  });
</script>

<svelte:window bind:innerHeight={vh} bind:innerWidth={vw} />

<div class="calendar" bind:clientWidth={cw}>
  <svg bind:this={svg} viewBox="0 0 {W} {g.H}" width={W} height={g.H} role="img" aria-label={label} class:pickable={!!onpick}>
    <defs>
      <pattern id="hatch-red" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="6" height="6" fill="#fff" />
        <line x1="0" y1="0" x2="0" y2="6" stroke="#c8102e" stroke-width="2" />
      </pattern>
      <pattern id="hatch-ink" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="7" height="7" fill="#fff" />
        <line x1="0" y1="0" x2="0" y2="7" stroke="#5b636e" stroke-width="1.2" />
      </pattern>
    </defs>
    {#each monthList as m (m.name)}
      <text class="month" x={m.x} y={m.y + Math.max(13, g.cell * 0.95)} font-size={Math.max(13, Math.min(g.cell * 0.82, 22))}>{m.name}</text>
      {#if g.cell >= 18}
        {#each WD as w, k (k)}
          <text class="wd" x={m.x + (k + 0.5) * g.cell} y={m.y + g.head - g.cell * 0.22} font-size={g.cell * 0.4} text-anchor="middle">{w}</text>
        {/each}
      {/if}
    {/each}
    {#each days as d (d.i)}
      {@const p = paint(d.i)}
      <g data-day={d.i} class="day" opacity={p.dim ? 0.22 : 1}>
        {#if p.kind === 'red' || p.kind === 'gma'}
          <rect x={d.x + 0.5} y={d.y + 0.5} width={g.cell - 1} height={g.cell - 1} fill={p.kind === 'red' ? 'url(#hatch-red)' : 'url(#hatch-ink)'} />
          {#if p.bar}<rect x={d.x + 0.5} y={d.y + g.cell * 0.8} width={g.cell - 1} height={g.cell * 0.2 - 0.5} fill={p.bar} />{/if}
          <rect x={d.x + 0.75} y={d.y + 0.75} width={g.cell - 1.5} height={g.cell - 1.5} fill="none" stroke={p.kind === 'red' ? '#c8102e' : '#5b636e'} stroke-width="1.5" />
          {#if showNum}
            <rect x={d.x + g.cell * 0.17} y={d.y + g.cell * 0.2} width={g.cell * 0.66} height={g.cell * 0.5} fill="#fff" />
          {/if}
        {:else}
          <rect
            x={d.x + 0.5}
            y={d.y + 0.5}
            width={g.cell - 1}
            height={g.cell - 1}
            fill={p.kind === 'empty' ? '#fff' : p.fill}
            stroke={p.kind === 'empty' ? '#d9dde3' : '#fff'}
            stroke-width={p.kind === 'empty' ? 1 : 0.5}
          />
        {/if}
        {#if p.frame}
          <rect x={d.x + 1.25} y={d.y + 1.25} width={g.cell - 2.5} height={g.cell - 2.5} fill="none" stroke="#15191e" stroke-width="2.5" />
        {/if}
        {#if showNum || (p.text && g.cell >= 14)}
          <text
            x={d.x + g.cell / 2}
            y={d.y + g.cell * (p.kind === 'red' || p.kind === 'gma' ? 0.6 : showNum ? 0.64 : 0.72)}
            font-size={g.cell * (p.text ? (showNum ? 0.46 : 0.62) : 0.42)}
            text-anchor="middle"
            class="num"
            class:strong={!!p.text || p.kind === 'red'}
            fill={p.kind === 'red' ? '#c8102e' : p.kind === 'gma' || p.kind === 'empty' ? '#15191e' : (p.on ?? '#fff')}>{p.text ?? d.date}</text
          >
        {/if}
      </g>
    {/each}
    {#each starts as s (s)}
      {@const d = days[s]}
      {#if d}
        <line x1={d.x} x2={d.x} y1={d.y - 1} y2={d.y + g.cell + 1} stroke="#15191e" stroke-width="2.5" />
      {/if}
    {/each}
  </svg>
</div>

<style>
  .calendar {
    width: 100%;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .pickable .day {
    cursor: pointer;
  }
  .month {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    fill: #15191e;
  }
  .wd {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 500;
    fill: #5b636e;
  }
  .num {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 500;
    pointer-events: none;
  }
  .num.strong {
    font-weight: 700;
  }
</style>
