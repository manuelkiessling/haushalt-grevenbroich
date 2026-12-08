<!--
  A few horizontal bars from zero, each with its name and amount written out (so the list is its own table), and
  source and flags right at the value. status 'zitat' marks a figure quoted from the running text of a document.
-->
<script module lang="ts">
  import type { Status, Ref, Flag, Hue } from './data.ts';
  export interface HBar {
    label: string;
    v: number;
    hue: Hue;
    status: Status | 'zitat';
    note?: string;
    src?: Ref;
    flags?: Flag[];
    printed?: string;
  }
</script>

<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import { mio } from '../../lib/format.ts';
  let { items, max, label }: { items: HBar[]; max?: number; label: string } = $props();
  const top = $derived(max ?? Math.max(1, ...items.map((i) => Math.abs(i.v))));
</script>

<ul class="hb" aria-label={label}>
  {#each items as it (it.label)}
    <li>
      <span class="l">{it.label}</span>
      <span class="v">{it.printed ?? mio(it.v)}</span>
      <span class="track" aria-hidden="true"><span class="mk {it.hue}" data-status={it.status} style:width="{(Math.abs(it.v) / top) * 100}%"></span></span>
      {#if it.note || it.src || it.flags?.length}
        <span class="n">
          {it.note ?? ''}
          {#if it.src}<SourceLink src={it.src} form="short" />{/if}
          {#if it.flags?.length}<FlagNote flags={it.flags} compact />{/if}
        </span>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .hb {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.7rem;
  }
  li {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.15rem 0.8rem;
    align-items: baseline;
  }
  .l {
    font-weight: 600;
    font-size: 0.98rem;
  }
  .v {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .track {
    grid-column: 1 / -1;
    height: 18px;
  }
  .track .mk {
    height: 100%;
    min-width: 2px;
  }
  .track .mk[data-status='zitat'] {
    background: color-mix(in srgb, var(--c) 40%, #fff);
  }
  .n {
    grid-column: 1 / -1;
    font-size: 0.88rem;
    color: var(--ink-soft);
  }
</style>
