<!--
  Flags under a chart, each with what it is about: the year(s) it concerns and its short title, then the marker
  that opens the full explanation. Identical badges side by side would explain nothing.
-->
<script lang="ts">
  import FlagNote from '../../lib/FlagNote.svelte';
  import type { Flag } from './data.ts';

  let { items }: { items: Array<{ years: Array<number | string>; flag: Flag }> } = $props();

  /** one line per flag, the years it concerns joined */
  const lines = $derived.by(() => {
    const by = new Map<string, { years: Array<number | string>; flag: Flag }>();
    for (const it of items) {
      const l = by.get(it.flag.id);
      if (l) l.years.push(...it.years.filter((y) => !l.years.includes(y)));
      else by.set(it.flag.id, { years: [...it.years], flag: it.flag });
    }
    return [...by.values()];
  });
</script>

{#if lines.length}
  <ul class="flaglines">
    {#each lines as l (l.flag.id)}
      <li><span class="yrs">{l.years.join(', ')}</span> {l.flag.title} <FlagNote flags={[l.flag]} compact /></li>
    {/each}
  </ul>
{/if}

<style>
  .flaglines {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0 0;
    display: grid;
    gap: 0.35rem;
    font-size: 0.95rem;
    line-height: 1.35;
  }
  .yrs {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
</style>
