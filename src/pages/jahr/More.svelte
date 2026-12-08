<!-- "Mehr dazu": everything beyond the one statement of a beat, closed by default. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { label = 'Mehr dazu', children }: { label?: string; children: Snippet } = $props();
</script>

<details class="more disclose">
  <summary>{label}</summary>
  <div class="body">{@render children()}</div>
</details>

<style>
  .more {
    margin: 1rem 0 0;
    border-top: 1px solid #d9dde3;
    border-bottom: 1px solid #d9dde3;
  }
  summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    font-weight: 600;
    font-size: 1rem;
  }
  .body {
    padding: 0.25rem 0 1rem;
    font-size: 1rem;
  }
  .body :global(p) {
    margin: 0 0 0.75rem;
  }
</style>
