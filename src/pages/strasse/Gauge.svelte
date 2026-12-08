<!--
  A dial from zero: the angle grows linearly with the value (0 left, max right). Earlier values as thin
  needles, the current one bold, with optional limit marks on the scale. Decorative; the values are in the text.
-->
<script lang="ts">
  let {
    max,
    needles,
    marks = [],
    big,
    caption,
  }: {
    max: number;
    needles: Array<{ v: number; strong?: boolean }>;
    marks?: Array<{ v: number; label: string }>;
    big: string;
    caption: string;
  } = $props();

  const R = 60;
  const CX = 70;
  const CY = 68;
  const pt = (v: number, r: number) => {
    const a = Math.PI * (1 - Math.min(1, Math.max(0, v / max)));
    return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
  };
  const arc = (v: number, r: number) => {
    const [x, y] = pt(v, r);
    return `M${CX - r} ${CY} A${r} ${r} 0 0 1 ${x} ${y}`;
  };
  const strong = $derived(needles.find((n) => n.strong) ?? needles.at(-1)!);
</script>

<div class="gauge">
  <svg viewBox="0 0 140 76" aria-hidden="true">
    <path d={arc(max, R)} class="track" />
    <path d={arc(strong.v, R)} class="fill" />
    {#each marks as m (m.label)}
      {@const [x1, y1] = pt(m.v, R - 9)}
      {@const [x2, y2] = pt(m.v, R + 7)}
      <line {x1} {y1} {x2} {y2} class="mark" />
    {/each}
    {#each needles as n, i (i)}
      {@const [x, y] = pt(n.v, R - 12)}
      <line x1={CX} y1={CY} x2={x} y2={y} class:strong={n.strong} class="needle" />
    {/each}
    <circle cx={CX} cy={CY} r="4" class="hub" />
  </svg>
  <p class="big">{big}</p>
  <p class="cap">{caption}</p>
</div>

<style>
  .gauge {
    min-width: 0;
  }
  svg {
    display: block;
    width: 100%;
    max-width: 12rem;
    height: auto;
  }
  .track {
    fill: none;
    stroke: #34476a;
    stroke-width: 9;
  }
  .fill {
    fill: none;
    stroke: #f4b23e;
    stroke-width: 9;
  }
  .mark {
    stroke: #eef1f6;
    stroke-width: 2;
  }
  .needle {
    stroke: #b9c2d0;
    stroke-width: 1.5;
  }
  .needle.strong {
    stroke: #eef1f6;
    stroke-width: 3;
  }
  .hub {
    fill: #eef1f6;
  }
  .big {
    font-family: var(--mono);
    font-stretch: 75%;
    font-weight: 600;
    font-size: 1.6rem;
    line-height: 1.1;
    margin: 0.2rem 0 0;
  }
  .cap {
    font-size: 0.85rem;
    color: #b9c2d0;
    margin: 0;
  }
</style>
