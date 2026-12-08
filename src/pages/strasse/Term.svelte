<!-- A technical term that explains itself when tapped (a toggle button with a small panel; Escape closes it). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { word, children }: { word: string; children: Snippet } = $props();
  let open = $state(false);
  const id = `term-${Math.random().toString(36).slice(2, 8)}`;
</script>

<button type="button" class="term" aria-expanded={open} aria-controls={id} onclick={() => (open = !open)} onkeydown={(e) => e.key === 'Escape' && (open = false)}
  >{word}</button
>{#if open}<span class="pop" {id} role="note">{@render children()}</span>{/if}

<style>
  .term {
    display: inline;
    padding: 0;
    margin: 0;
    font: inherit;
    color: inherit;
    background: none;
    border: 0;
    cursor: help;
    text-decoration: underline dotted;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.2em;
    text-decoration-color: #b9c2d0;
  }
  .term:focus-visible {
    outline: 3px solid #f4b23e;
    outline-offset: 2px;
  }
  .pop {
    display: block;
    position: absolute;
    z-index: 4;
    left: 0;
    right: 0;
    max-width: 24rem;
    margin-top: 0.4em;
    padding: 0.7rem 0.9rem;
    background: #eef1f6;
    color: #17202f;
    font-size: 0.92rem;
    line-height: 1.45;
    box-shadow: 0 0 0 1px #17202f;
  }
  .pop :global(a) {
    color: #1f4fa3;
  }
</style>
