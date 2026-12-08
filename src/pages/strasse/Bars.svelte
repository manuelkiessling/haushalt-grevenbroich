<!--
  Thin horizontal bars, proportional from zero (src/lib/scale.ts), each with its amount, status, flags and source.
  Label and amount on one line, the bar below: works from 390 px up.
-->
<script lang="ts">
  import type { Value } from '../../data/site.ts';
  import Amount from '../../lib/Amount.svelte';
  import { linear } from '../../lib/scale.ts';
  import SourceLink from '../../lib/SourceLink.svelte';

  export interface BarRow {
    key: string | number;
    label: string;
    value: Value;
    tone?: 'on' | 'res' | 'muted';
    note?: string;
  }
  let { rows, max, status = true, label }: { rows: BarRow[]; max?: number; status?: boolean; label: string } = $props();
  const scale = $derived(linear(max ?? Math.max(...rows.map((r) => Math.abs(r.value.v))), 100));
</script>

<ul class="bars" aria-label={label}>
  {#each rows as r (r.key)}
    <li>
      <span class="label">{r.label}</span>
      <span class="val"><Amount value={r.value} {status} /> <SourceLink src={r.value.src} form="page" /></span>
      <span class="track" aria-hidden="true"><span class="bar {r.tone ?? 'on'}" style:width="{scale(r.value.v)}%"></span></span>
      {#if r.note}<span class="note">{r.note}</span>{/if}
    </li>
  {/each}
</ul>

<style>
  .bars {
    list-style: none;
    margin: 1rem 0;
    padding: 0;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.1rem 0.75rem;
    padding: 0.35rem 0;
  }
  .val {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.15rem 0.35rem;
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }
  .track {
    flex-basis: 100%;
    display: block;
    height: 8px;
    margin-top: 0.3rem;
  }
  .bar {
    display: block;
    height: 100%;
    min-width: 1px;
  }
  .on {
    background: #f4b23e;
  }
  .res {
    background: #a9cdff;
  }
  .muted {
    background: #b9c2d0;
  }
  .note {
    flex-basis: 100%;
    font-size: 0.85em;
    color: var(--muted);
  }
</style>
