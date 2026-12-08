<!--
  A technical term the reader can tap: the explanation opens right there, closes with a second tap, Escape or a tap
  elsewhere. Keeps running text short (the brief: terms are explained on demand, not inline).
  The bubble lives at the end of <body> (no parent can clip it or paint over it) and is placed in the viewport:
  under or over the word on wide screens, as a sheet at the bottom of the screen on narrow ones.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { term, children }: { term: string; children: Snippet } = $props();
  let open = $state(false);
  let btn = $state<HTMLButtonElement>();
  let tip = $state<HTMLElement>();
  let pos = $state<{ left: number; top: number } | null>(null);
  let sheet = $state(false);
  const id = `term-${Math.random().toString(36).slice(2, 9)}`;

  /** move the bubble to the end of <body> */
  function portal(node: HTMLElement) {
    if (typeof document === 'undefined') return;
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  function place() {
    if (!open || !btn || !tip) return;
    const vw = document.documentElement.clientWidth || innerWidth;
    sheet = vw < 640;
    if (sheet) {
      pos = null;
      return;
    }
    const b = btn.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const left = Math.min(Math.max(8, b.left), vw - t.width - 8);
    const below = b.bottom + 8;
    const top = below + t.height > innerHeight - 8 && b.top - 8 - t.height > 8 ? b.top - 8 - t.height : below;
    pos = { left, top };
  }
  $effect(() => {
    if (!open) return;
    place();
    // a second pass once the bubble has its final size
    const raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  });

  function outside(e: PointerEvent) {
    const t = e.target as Node;
    if (open && btn && !btn.contains(t) && !tip?.contains(t)) open = false;
  }
</script>

<svelte:window
  onpointerdown={outside}
  onkeydown={(e) => {
    if (e.key === 'Escape' && open) {
      open = false;
      btn?.focus();
    }
  }}
  onscroll={place}
  onresize={place}
/>

<span class="term"><button type="button" aria-expanded={open} aria-controls={id} bind:this={btn} onclick={() => (open = !open)}>{term}</button></span><span
  class="term-tip"
  class:sheet
  {id}
  role="note"
  hidden={!open}
  bind:this={tip}
  use:portal
  style:left={pos ? `${pos.left}px` : null}
  style:top={pos ? `${pos.top}px` : null}
  ><span class="t-term">{term}</span>{@render children()}{#if sheet}<button type="button" class="t-close" aria-label="Erklärung schließen" onclick={() => (open = false)}>×</button>{/if}</span
>

<style>
  .term {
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
  .term-tip {
    position: fixed;
    z-index: 100;
    left: 0;
    top: 0;
    width: min(22rem, calc(100vw - 1rem));
    max-height: calc(100dvh - 1rem);
    overflow: auto;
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
  .term-tip.sheet {
    left: 0.75rem;
    right: 0.75rem;
    top: auto;
    bottom: 0.75rem;
    width: auto;
    max-height: 60dvh;
    padding: 0.9rem 3.2rem 1rem 1rem;
    font-size: 1.05rem;
  }
  .term-tip[hidden] {
    display: none;
  }
  .t-term {
    display: block;
    font-weight: 700;
    margin-bottom: 0.2rem;
  }
  .t-close {
    position: absolute;
    top: 0.2rem;
    right: 0.2rem;
    width: 44px;
    height: 44px;
    margin: 0;
    padding: 0;
    font-size: 1.6rem;
    line-height: 1;
    text-decoration: none;
    cursor: pointer;
    color: #fff;
  }
  .term-tip :global(a) {
    color: #fff;
  }
</style>
