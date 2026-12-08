<!-- Which result the red days show: before or after the globaler Minderaufwand. Two plain toggle buttons. -->
<script lang="ts">
  import type { Mode } from './data.ts';

  let { mode = $bindable(), label = 'Welches Ergebnis zeigt der Kalender?' }: { mode: Mode; label?: string } = $props();
</script>

<div class="switch" role="group" aria-label={label}>
  <p class="label">{label}</p>
  <div class="buttons">
    <button type="button" aria-pressed={mode === 'vor'} onclick={() => (mode = 'vor')}>ohne globalen Minderaufwand</button>
    <button type="button" aria-pressed={mode === 'nach'} onclick={() => (mode = 'nach')}>mit globalem Minderaufwand</button>
  </div>
</div>

<style>
  .label {
    margin: 0 0 0.35rem;
    font-size: 1rem;
    color: #4a525d;
  }
  .buttons {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12.5rem, 1fr));
    gap: 1.5px;
    background: #15191e;
    border: 1.5px solid #15191e;
    max-width: 32rem;
  }
  button {
    font: inherit;
    font-size: 1rem;
    min-height: 44px;
    padding: 0.4rem 0.8rem;
    border: 0;
    background: #fff;
    color: #15191e;
    cursor: pointer;
    text-align: left;
  }
  button[aria-pressed='true'] {
    background: #15191e;
    color: #fff;
    font-weight: 600;
  }
  button:focus-visible {
    outline: 3px solid #1f5fa8;
    outline-offset: 2px;
  }
</style>
