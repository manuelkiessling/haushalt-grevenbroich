<svelte:options namespace="svg" />

<!-- Under a time axis: brackets that say in words which years are Ist, vorläufig, beschlossen, Entwurf or Planung. -->
<script lang="ts">
  import type { Status } from '../../data/site.ts';
  import { STATUS_SHORT } from './paint.ts';

  let { points, y, band }: { points: Array<{ year: number; x: number; status: Status }>; y: number; band: number } = $props();
  const groups = $derived.by(() => {
    const out: Array<{ status: Status; x0: number; x1: number; n: number }> = [];
    for (const p of points) {
      const last = out.at(-1);
      if (last && last.status === p.status) {
        last.x1 = p.x;
        last.n++;
      } else out.push({ status: p.status, x0: p.x, x1: p.x, n: 1 });
    }
    return out;
  });
  const NARROW: Partial<Record<Status, string>> = { ist: 'abger.', 'ist-vorlaeufig': 'vorl.', beschlossen: 'beschl.' };
  const short = (s: Status, w: number) => (w < 70 && NARROW[s] ? NARROW[s]! : STATUS_SHORT[s]);
  /** about 7 px per character at 13 px: if any label is wider than its bracket, alternate the labels on two rows */
  const crowded = $derived(groups.some((g) => short(g.status, g.x1 - g.x0 + band) .length * 7.2 > g.x1 - g.x0 + band - 4));
</script>

<g class="strip" aria-hidden="true">
  {#each groups as g, i (g.x0)}
    {@const x0 = g.x0 - band / 2 + 3}
    {@const x1 = g.x1 + band / 2 - 3}
    <path d="M{x0},{y} v5 H{x1} v-5" fill="none" stroke="var(--ink-soft)" stroke-width="1.2" stroke-dasharray={g.status === 'planung' ? '4 3' : undefined} />
    <text x={(x0 + x1) / 2} y={y + 21 + (crowded && i % 2 ? 16 : 0)} text-anchor="middle">{short(g.status, x1 - x0)}</text>
  {/each}
</g>

<style>
  text {
    font: 600 13px var(--sans);
    fill: var(--ink-soft);
  }
</style>
