<!-- A closed drawer for everything on demand: "Als Tabelle", "Mehr dazu", "Hinweise zu den Zahlen". -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { label, kind = 'more', children }: { label: string; kind?: 'table' | 'more' | 'notes'; children: Snippet } = $props();
</script>

<details class="fold {kind}">
  <summary><span class="sign" aria-hidden="true"></span>{label}</summary>
  <div class="inner">{@render children()}</div>
</details>

<style>
  .fold {
    border-top: 1px solid var(--rule);
  }
  .fold + :global(.fold) {
    border-top: 0;
  }
  summary {
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    cursor: pointer;
    list-style: none;
    font-weight: 600;
    font-size: 1rem;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .sign {
    width: 1.3rem;
    height: 1.3rem;
    flex: none;
    border: 2px solid var(--ink);
    border-radius: 50%;
    position: relative;
  }
  .sign::before,
  .sign::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0.62rem;
    height: 2px;
    background: var(--ink);
    translate: -50% -50%;
  }
  .sign::after {
    rotate: 90deg;
  }
  details[open] .sign::after {
    display: none;
  }
  .inner {
    padding: 0.2rem 0 1.2rem;
    font-size: 1rem;
    overflow-x: auto;
  }
  .inner :global(table) {
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
    min-width: 100%;
  }
  .inner :global(th),
  .inner :global(td) {
    text-align: left;
    padding: 0.45rem 0.8rem 0.45rem 0;
    border-bottom: 1px solid var(--grid);
    vertical-align: top;
  }
  .inner :global(td.n),
  .inner :global(th.n) {
    text-align: right;
    white-space: nowrap;
  }
  .inner :global(caption) {
    text-align: left;
    color: var(--ink-soft);
    padding-bottom: 0.4rem;
  }
</style>
