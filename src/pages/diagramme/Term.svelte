<!--
  A technical term the reader can tap: the explanation opens right there, closes with a second tap, Escape or a tap
  elsewhere. Keeps running text short (the brief: terms are explained on demand, not inline).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { term, children }: { term: string; children: Snippet } = $props();
  let open = $state(false);
  let root = $state<HTMLElement>();
  let tip = $state<HTMLElement>();
  let shift = $state(0);
  // keep the bubble inside the screen
  $effect(() => {
    if (!open || !tip) return;
    shift = 0;
    const r = tip.getBoundingClientRect();
    const room = (typeof innerWidth === 'number' ? innerWidth : 0) - 8;
    if (r.width && r.right > room) shift = room - r.right;
  });
  const id = `term-${Math.random().toString(36).slice(2, 9)}`;

  function outside(e: PointerEvent) {
    if (open && root && !root.contains(e.target as Node)) open = false;
  }
</script>

<svelte:window onpointerdown={outside} onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<span class="term" bind:this={root}><button type="button" aria-expanded={open} aria-controls={id} onclick={() => (open = !open)}>{term}</button><span
    class="tip"
    {id}
    role="note"
    hidden={!open}
    bind:this={tip}
    style:translate="{shift}px 0">{@render children()}</span
  ></span>

<style>
  .term {
    position: relative;
    display: inline;
  }
  button {
    display: inline;
    background: none;
    border: 0;
    padding: 0.35em 0;
    margin: -0.35em 0;
    font: inherit;
    color: inherit;
    cursor: help;
    text-decoration: underline dotted 2px;
    text-underline-offset: 0.22em;
  }
  button[aria-expanded='true'] {
    text-decoration-style: solid;
  }
  .tip {
    position: absolute;
    z-index: 30;
    left: 0;
    top: calc(100% + 0.5rem);
    width: min(22rem, 80vw);
    padding: 0.75rem 0.9rem;
    background: var(--ink);
    color: #fff;
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.45;
    letter-spacing: 0;
    border-radius: 0.35rem;
    box-shadow: 0 0.5rem 1.5rem rgb(16 36 62 / 0.25);
  }
  .tip[hidden] {
    display: none;
  }
</style>
