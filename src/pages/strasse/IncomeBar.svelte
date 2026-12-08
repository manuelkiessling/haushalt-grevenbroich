<!-- The Erträge of the budget year as one bar, split into the same kinds and colours as the income column of the street; widths proportional (src/lib/scale.ts). -->
<script lang="ts">
  import { percent } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { incomeGroups, now } from './model.ts';
  import { COLORS } from './street.ts';

  const total = incomeGroups.reduce((t, g) => t + g.value.v, 0);
  const scale = linear(total, 100);
  const offsets = incomeGroups.map((_, i) => incomeGroups.slice(0, i).reduce((t, g) => t + scale(g.value.v), 0));
  const share = (v: number) => percent(v / now.ertr.v, 0);
</script>

<div class="ibar" aria-hidden="true">
  {#each incomeGroups as g, i (g.key)}
    <span class="seg" style:width="{scale(g.value.v)}%" style:background={COLORS.inc[i]}>
      {#if scale(g.value.v) >= 15}<span class="lab"><b>{share(g.value.v)}</b></span>{/if}
    </span>
  {/each}
</div>
<div class="names" aria-hidden="true">
  {#each incomeGroups as g, i (g.key)}
    {#if scale(g.value.v) >= 15}<span style:left="{offsets[i]}%">{g.label}</span>{/if}
  {/each}
</div>

<style>
  .ibar {
    display: flex;
    height: 2.6rem;
    gap: 2px;
    margin: 0.6rem 0 0.3rem;
  }
  .seg {
    display: flex;
    align-items: flex-end;
    min-width: 2px;
    overflow: hidden;
    color: #17202f;
  }
  .lab {
    padding: 0.25rem 0.4rem;
    font-size: 0.85rem;
    line-height: 1.15;
  }
  .lab b {
    display: block;
    font-family: var(--mono);
    font-stretch: 75%;
    font-size: 1.15rem;
  }
  .names {
    position: relative;
    height: 1.3rem;
    font-size: 0.85rem;
    color: #eef1f6;
  }
  .names span {
    position: absolute;
    top: 0;
    white-space: nowrap;
  }
</style>
