<!--
  A few horizontal bars from zero, each with its name and amount written out (so the list is its own table), and
  source and flags right at the value. status 'zitat' marks a figure quoted from the running text of a document.
  `ghost`: a figure that is not part of the plan (e.g. an announced amount), drawn as an empty dashed bar on the same
  scale behind the real one and named in words.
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
    ghost?: { v: number; printed: string; label: string; src?: Ref; flags?: Flag[] };
  }
</script>

<script lang="ts">
  import { reveal } from './reveal.ts';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import { mio } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  let { items, max, label }: { items: HBar[]; max?: number; label: string } = $props();
  const top = $derived(max ?? Math.max(1, ...items.flatMap((i) => [Math.abs(i.v), Math.abs(i.ghost?.v ?? 0)])));
  const x = $derived(linear(top, 100));
</script>

<ul class="hb" aria-label={label} use:reveal>
  {#each items as it, i (it.label)}
    <li>
      <span class="l">{it.label}</span>
      <span class="v">{it.printed ?? mio(it.v)}</span>
      <span class="track" aria-hidden="true"
        >{#if it.ghost}<span class="ghost {it.hue} rv-x" style:--rv-d="{i * 120}ms" style:width="{x(it.ghost.v)}%"></span>{/if}<span class="mk {it.hue} rv-x" style:--rv-d="{i * 120 + 150}ms" data-status={it.status} style:width="{x(it.v)}%"></span></span
      >
      {#if it.ghost}
        <span class="g">
          <span class="g-key" aria-hidden="true"></span>{it.ghost.label}: <strong>{it.ghost.printed}</strong>
          {#if it.ghost.src}<SourceLink src={it.ghost.src} form="short" />{/if}
          {#if it.ghost.flags?.length}<FlagNote flags={it.ghost.flags} compact />{/if}
        </span>
      {/if}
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
    position: relative;
  }
  .ghost {
    position: absolute;
    left: 0;
    top: 0;
    height: 100%;
    border: 2px dashed var(--c);
    border-radius: 0 4px 4px 0;
    box-sizing: border-box;
    background: #fff;
  }
  .ghost.out {
    --c: var(--out);
  }
  .ghost.in {
    --c: var(--in);
  }
  .ghost.ink {
    --c: var(--ink);
  }
  .track .mk {
    position: relative;
  }
  .g {
    grid-column: 1 / -1;
    font-size: 0.92rem;
  }
  .g-key {
    display: inline-block;
    width: 18px;
    height: 10px;
    margin-right: 0.4rem;
    border: 2px dashed var(--ink-soft);
    vertical-align: -1px;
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
