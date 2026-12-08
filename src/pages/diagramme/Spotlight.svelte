<!--
  A spotlight on one topic, set into the beat it belongs to: a drawing, a headline that states the point, the key
  figures, a small chart where it helps, and "Mehr dazu" (quotes, flags, further reading) on demand.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Illus from './Illus.svelte';
  import Fold from './Fold.svelte';

  let {
    id,
    art,
    title,
    figures,
    chart,
    more,
  }: {
    id: string;
    art: 'kreis' | 'familie' | 'rechenzentrum' | 'schule';
    title: string;
    figures: Snippet;
    chart?: Snippet;
    more: Snippet;
  } = $props();
</script>

<aside class="spot" aria-labelledby={id}>
  <div class="art"><Illus kind={art} /></div>
  <div class="body">
    <p class="kicker">Genauer hingeschaut</p>
    <h3 {id}>{title}</h3>
    <div class="figs">{@render figures()}</div>
    {#if chart}<div class="sc">{@render chart()}</div>{/if}
    <Fold label="Mehr dazu">{@render more()}</Fold>
  </div>
</aside>

<style>
  .spot {
    margin: 2.4rem 0 1.2rem;
    padding: 1.4rem 0 0.4rem;
    border-top: 3px solid var(--ink);
    display: grid;
    gap: 1rem 2rem;
  }
  @media (min-width: 760px) {
    .spot {
      grid-template-columns: minmax(180px, 1fr) 2.6fr;
      align-items: start;
    }
  }
  .art {
    max-width: 280px;
  }
  .kicker {
    margin: 0;
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-soft);
  }
  h3 {
    margin: 0.2rem 0 0.8rem;
    font-family: var(--display);
    font-weight: 800;
    font-size: clamp(1.45rem, 3vw, 2.1rem);
    line-height: 1.08;
    max-width: 24ch;
  }
  .figs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem 2rem;
    margin-bottom: 0.8rem;
  }
  .sc {
    margin-bottom: 0.6rem;
    max-width: 640px;
  }
  .body :global(.fig) {
    margin: 0;
  }
  .body :global(.fig b) {
    display: block;
    font-family: var(--display);
    font-size: clamp(1.7rem, 4vw, 2.4rem);
    font-weight: 800;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
  }
  .body :global(.fig span) {
    font-size: 0.92rem;
    color: var(--ink-soft);
  }
  .body :global(.fig .source) {
    font-size: 0.85rem;
  }
</style>
