<!-- A row of unit cells (one per million euros), drawn like the windows and income fields of the street. Decorative; the count is always in the text. -->
<script lang="ts">
  import { COLORS } from './street.ts';
  export type Look = 'lit' | 'dark' | 'gma' | 'res' | 'bay' | 'inc0' | 'inc1' | 'inc2' | 'inc3';
  let { count, look = 'lit', cols = 30, size = 9 }: { count: number; look?: Look; cols?: number; size?: number } = $props();
  const incColor = (l: Look) => (l.startsWith('inc') ? COLORS.inc[Number(l.slice(3))] : null);
  const per = $derived(Math.max(1, Math.min(cols, count)));
  const rows = $derived(Math.ceil(count / per));
  const step = $derived(size + 3);
</script>

{#if count > 0}
  <svg class="units" width={per * step} height={rows * step} viewBox="0 0 {per * step} {rows * step}" aria-hidden="true">
    {#each { length: count } as _, i}
      {@const x = (i % per) * step + 1}
      {@const y = Math.floor(i / per) * step + 1}
      {#if look === 'bay'}
        <path d="M{x} {y}h{size}v{size}h-{size}z M{x + size / 2} {y}v{size}" class="bay" />
      {:else}
        <rect {x} {y} width={size} height={size} class="frame" />
        {#if incColor(look)}<rect x={x + 1} y={y + 1} width={size - 2} height={size - 2} fill={incColor(look)} />{/if}
        {#if look === 'lit'}<rect x={x + 1} y={y + 1} width={size - 2} height={size - 2} class="lit" />{/if}
        {#if look === 'res'}<rect x={x + 1} y={y + 1} width={size - 2} height={size - 2} class="res" /><rect x={x} y={y + size * 0.42} width={size} height={size * 0.16} class="frame" />{/if}
        {#if look === 'gma'}<rect x={x + 2} y={y + 2} width={size - 4} height={size - 4} class="gma" />{/if}
        {#if look === 'dark'}<rect x={x + 2} y={y + 2} width={size - 4} height={size - 4} class="dark" />{/if}
      {/if}
    {/each}
  </svg>
{/if}

<style>
  .units {
    display: block;
    max-width: 100%;
    height: auto;
  }
  .frame {
    fill: #17202f;
    stroke: #5d6672;
    stroke-width: 1;
  }
  .lit {
    fill: #f4b23e;
  }
  .res {
    fill: #a9cdff;
  }
  .gma {
    fill: none;
    stroke: #f4b23e;
    stroke-width: 1.2;
  }
  .dark {
    fill: none;
    stroke: #8a95a8;
    stroke-width: 1;
  }
  .bay {
    fill: none;
    stroke: #eef1f6;
    stroke-width: 1;
  }
</style>
