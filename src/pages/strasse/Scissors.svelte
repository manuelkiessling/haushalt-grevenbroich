<!--
  "Es geht hoch, es geht runter": per year, the windows left over (surplus, above the line) or left dark
  (deficit after the globaler Minderaufwand, below the line), one window = one million euros. Thin ticks mark
  what earlier budgets had planned for the same year. Years with numbers per house can be selected.
-->
<script lang="ts">
  import { ALL_YEARS, HOUSE_YEARS, STRUCTURE_BREAK, UNIT, years, plannedFor } from './model.ts';
  import { unitsOf } from '../../lib/scale.ts';
  import { mio } from '../../lib/format.ts';

  let { selected, onselect }: { selected: number; onselect: (y: number) => void } = $props();

  const PER = 3;
  const S = 9;
  const G = 3;
  const COL = PER * (S + G) + 10;
  const up = (y: number) => unitsOf(years[y].surplus, UNIT);
  const down = (y: number) => years[y].reserve;
  const plans = Object.fromEntries(ALL_YEARS.map((y) => [y, plannedFor(y).filter((p) => p.result != null).map((p) => unitsOf(p.result!, UNIT) * Math.sign(p.result!))]));
  const rowsUp = Math.max(...ALL_YEARS.map((y) => Math.ceil(Math.max(up(y), ...plans[y].filter((v) => v > 0)) / PER)), 1);
  const rowsDown = Math.max(...ALL_YEARS.map((y) => Math.ceil(Math.max(down(y), ...plans[y].filter((v) => v < 0).map((v) => -v)) / PER)), 1);
  const TOP = 8;
  const base = TOP + rowsUp * (S + G) + 4;
  const H = base + rowsDown * (S + G) + 34;
  const W = ALL_YEARS.length * COL;
  const yOf = (units: number) => (units >= 0 ? base - 2 - Math.ceil(units / PER) * (S + G) : base + 2 + Math.ceil(-units / PER) * (S + G));
  const breakX = ALL_YEARS.indexOf(STRUCTURE_BREAK) * COL;
</script>

<figure class="scissors">
  <p class="ttl">Erträge minus Aufwendungen, je Jahr (1 Kästchen = {mio(UNIT, 0)})</p>
  <svg viewBox="0 0 {W} {H}" role="img" aria-label="Erträge minus Aufwendungen {ALL_YEARS[0]} bis {ALL_YEARS.at(-1)}, ein Kästchen je {mio(UNIT, 0)}: Überschuss nach oben, Fehlbetrag nach unten. Die Zahlen stehen in der Tabelle.">
    {#each ALL_YEARS as y, i (y)}
      {@const x0 = i * COL + 5}
      {#if y === selected}<rect x={i * COL + 1} y="0" width={COL - 2} height={H - 4} class="sel" />{/if}
      {#each { length: up(y) } as _, k}
        <rect x={x0 + (k % PER) * (S + G)} y={base - 2 - (Math.floor(k / PER) + 1) * (S + G) + G} width={S} height={S} class="frame" />
        <rect x={x0 + (k % PER) * (S + G) + 1.5} y={base - 2 - (Math.floor(k / PER) + 1) * (S + G) + G + 1.5} width={S - 3} height={S - 3} class="lit" />
      {/each}
      {#each { length: down(y) } as _, k}
        <rect x={x0 + (k % PER) * (S + G)} y={base + 2 + Math.floor(k / PER) * (S + G)} width={S} height={S} class="frame" />
        <rect x={x0 + (k % PER) * (S + G) + 2} y={base + 2 + Math.floor(k / PER) * (S + G) + 2} width={S - 4} height={S - 4} class="dark" />
      {/each}
      {#each plans[y] as u}
        <line x1={x0 - 3} x2={x0 + PER * (S + G)} y1={yOf(u) + (u >= 0 ? G / 2 : -G / 2)} y2={yOf(u) + (u >= 0 ? G / 2 : -G / 2)} class="plan" />
      {/each}
      {#if y === selected || y === ALL_YEARS[0] || y === ALL_YEARS.at(-1) || y === STRUCTURE_BREAK || y === HOUSE_YEARS[0]}
        <text x={i * COL + COL / 2} y={H - 14} class:on={y === selected}>{y}</text>
      {/if}
    {/each}
    <line x1="0" x2={W} y1={base} y2={base} class="axis" />
    <line x1={breakX} x2={breakX} y1="0" y2={H - 28} class="break" />
    <text x={breakX + 3} y="10" class="lbl">Stadtbetriebe</text>
  </svg>
  <div class="buttons" role="group" aria-label="Jahr wählen">
    {#each ALL_YEARS as y (y)}
      {#if HOUSE_YEARS.includes(y)}
        <button type="button" aria-pressed={y === selected} onclick={() => onselect(y)} style:width="{100 / ALL_YEARS.length}%" aria-label="Straße im Jahr {y} zeigen"></button>
      {:else}
        <span style:width="{100 / ALL_YEARS.length}%"></span>
      {/if}
    {/each}
  </div>
  <figcaption>
    <span><i class="k lit"></i>Überschuss: Erträge höher</span>
    <span><i class="k dark"></i>Fehlbetrag: Aufwendungen höher</span>
    <span><i class="k plan"></i>damals geplant</span>
  </figcaption>
</figure>

<style>
  .scissors {
    margin: 0.75rem 0;
    position: relative;
  }
  .ttl {
    margin: 0 0 0.3rem;
    font-size: 0.85rem;
    color: #b9c2d0;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .sel {
    fill: rgba(169, 205, 255, 0.12);
  }
  .frame {
    fill: #17202f;
  }
  .lit {
    fill: #f4b23e;
  }
  .dark {
    fill: none;
    stroke: #eef1f6;
    stroke-width: 1.4;
  }
  .plan {
    stroke: #a9cdff;
    stroke-width: 2;
  }
  .axis {
    stroke: #b9c2d0;
    stroke-width: 1;
  }
  .break {
    stroke: #b9c2d0;
    stroke-width: 1;
  }
  text {
    font-family: var(--mono);
    font-stretch: 75%;
    font-size: 12px;
    text-anchor: middle;
    fill: #b9c2d0;
  }
  text.lbl {
    text-anchor: start;
    font-size: 10px;
  }
  text.on {
    fill: #eef1f6;
    font-weight: 700;
  }
  .buttons {
    position: absolute;
    inset: 0 0 1.6rem 0;
    display: flex;
  }
  .buttons button {
    background: transparent;
    border: 0;
    padding: 0;
    cursor: pointer;
    min-height: 44px;
  }
  .buttons button:focus-visible {
    outline: 3px solid #f4b23e;
    outline-offset: -3px;
  }
  figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.9rem;
    font-size: 0.8rem;
    color: #b9c2d0;
  }
  .k {
    display: inline-block;
    width: 12px;
    height: 10px;
    margin-right: 0.35rem;
    vertical-align: middle;
  }
  .k.lit {
    background: #f4b23e;
    box-shadow: inset 0 0 0 1.5px #17202f;
  }
  .k.dark {
    background: #17202f;
    box-shadow: inset 0 0 0 1px #b9c2d0;
  }
  .k.plan {
    height: 2px;
    background: #a9cdff;
  }
</style>
