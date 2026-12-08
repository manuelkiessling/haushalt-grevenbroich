<!--
  A technical term the reader can tap: the explanation opens in place.
  Phrasing content only (button + span), so it may sit inside a sentence, a heading or a table cell.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { TERMS } from './terms.ts';

  let { term, children }: { term: keyof typeof TERMS; children?: Snippet } = $props();
  let open = $state(false);
  const id = `term-${Math.random().toString(36).slice(2, 9)}`;
</script>

<span class="term"
  ><button type="button" aria-expanded={open} aria-controls={id} onclick={() => (open = !open)}
    >{#if children}{@render children()}{:else}{term}{/if}</button
  ><span class="def" {id} role="note" hidden={!open}><strong>{term}:</strong> {TERMS[term]}</span></span
>

<style>
  button {
    font: inherit;
    color: inherit;
    background: none;
    border: 0;
    padding: 0;
    margin: 0;
    cursor: pointer;
    text-align: inherit;
    text-decoration: underline dotted;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.2em;
  }
  button:focus-visible {
    outline: 3px solid #1f5fa8;
    outline-offset: 2px;
  }
  .def {
    display: block;
    margin: 0.4rem 0 0.6rem;
    padding: 0.6rem 0.8rem;
    background: #f1f3f5;
    border-left: 3px solid #15191e;
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.45;
    font-family: 'Barlow', sans-serif;
    letter-spacing: normal;
    color: #15191e;
    text-align: left;
  }
  .def[hidden] {
    display: none;
  }
</style>
