<!--
  "Erst schätzen, dann sehen" for one number. The reader sets a bar: tap anywhere on the track, use the arrow keys,
  the − / + buttons or type the number (never only by dragging). Then the real bar grows on the same scale from zero.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { linear } from '../../lib/scale.ts';
  import { integer } from '../../lib/format.ts';

  let {
    id,
    label,
    max,
    step,
    actual,
    format,
    entry = $bindable(),
    onreveal,
  }: {
    id: string;
    /** what the track measures, for screen readers ("Aufwendungen pro Kopf in Euro") */
    label: string;
    /** end of the track (in the unit of `actual`) */
    max: number;
    step: number;
    actual: number;
    format: (n: number) => string;
    entry: { guess: number | null; revealed: boolean };
    onreveal?: () => void;
  } = $props();

  let track = $state<HTMLElement>();
  let result = $state<HTMLElement>();
  const g = $derived(entry.guess);
  const x = $derived(linear(max, 100));
  const clamp = (n: number) => Math.min(max, Math.max(0, Math.round(n / step) * step));
  const set = (n: number) => (entry.guess = clamp(n));

  let dragging = false;
  function at(e: PointerEvent) {
    if (!track) return;
    const r = track.getBoundingClientRect();
    if (!r.width) return;
    set(((e.clientX - r.left) / r.width) * max);
  }
  function key(e: KeyboardEvent) {
    const d = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: step * 10, PageDown: -step * 10 }[e.key];
    if (d !== undefined) {
      e.preventDefault();
      set((g ?? 0) + d);
    } else if (e.key === 'Home') {
      e.preventDefault();
      set(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      set(max);
    }
  }
  async function reveal() {
    entry.revealed = true;
    onreveal?.();
    await tick();
    result?.focus({ preventScroll: true }); // no jump: the reader keeps looking at the bar
  }
  const diff = $derived(g === null ? 0 : actual - g);
  const close = $derived(g !== null && Math.abs(diff) <= actual * 0.1);
</script>

<div class="guess" class:done={entry.revealed}>
  <div class="row">
    <span class="who">Ihre Schätzung</span>
    <div
      class="track"
      bind:this={track}
      role="slider"
      tabindex={entry.revealed ? -1 : 0}
      aria-label="Ihre Schätzung: {label}"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={g ?? 0}
      aria-valuetext={g === null ? 'noch keine Schätzung' : format(g)}
      aria-disabled={entry.revealed}
      onpointerdown={(e) => {
        if (entry.revealed) return;
        dragging = true;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        at(e);
      }}
      onpointermove={(e) => dragging && at(e)}
      onpointerup={() => (dragging = false)}
      onpointercancel={() => (dragging = false)}
      onkeydown={key}
    >
      <span class="bar mine" style:width="{x(g ?? 0)}%"></span>
      {#if g !== null}<span class="knob" style:left="{x(g)}%"></span>{/if}
      {#if g === null}<span class="hint" aria-hidden="true">Tippen Sie auf die Linie</span>{/if}
    </div>
    <output class="val" for="{id}-in">{g === null ? '?' : format(g)}</output>
  </div>
  {#if entry.revealed}
    <div class="row" bind:this={result} tabindex="-1">
      <span class="who">Geplant</span>
      <div class="track static"><span class="bar real" style:width="{x(actual)}%"></span></div>
      <span class="val strong">{format(actual)}</span>
    </div>
  {/if}
  <div class="scale" aria-hidden="true"><span>0</span><span>{format(max)}</span></div>

  {#if !entry.revealed}
    <div class="controls">
      <button type="button" class="step" onclick={() => set((g ?? 0) - step)} aria-label="{integer(step)} weniger">−</button>
      <label class="field"
        ><span class="vh">{label}, als Zahl</span><input
          id="{id}-in"
          type="number"
          inputmode="numeric"
          min="0"
          {max}
          {step}
          placeholder="?"
          value={g ?? ''}
          oninput={(e) => {
            const n = (e.currentTarget as HTMLInputElement).valueAsNumber;
            entry.guess = Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : null;
          }}
        /></label
      >
      <button type="button" class="step" onclick={() => set((g ?? 0) + step)} aria-label="{integer(step)} mehr">+</button>
      <button type="button" class="go" disabled={g === null} onclick={reveal}>Auflösen</button>
      <button type="button" class="skip" onclick={reveal}>Gleich zeigen</button>
    </div>
  {:else if g !== null}
    <p class="verdict" aria-live="polite">
      {#if close}Gut geschätzt.{:else if diff > 0}{format(Math.abs(diff))} mehr als geschätzt.{:else}{format(Math.abs(diff))} weniger als geschätzt.{/if}
    </p>
  {/if}
</div>

<style>
  .guess {
    display: grid;
    gap: 0.5rem;
  }
  .row {
    display: grid;
    grid-template-columns: 6.6rem 1fr auto;
    align-items: center;
    gap: 0.75rem;
  }
  .row:focus {
    outline: none;
  }
  .who {
    font-size: 0.95rem;
    color: var(--ink-soft);
    line-height: 1.2;
  }
  .track {
    position: relative;
    height: 48px;
    cursor: pointer;
    touch-action: none;
    border-left: 2px solid var(--ink);
    background: linear-gradient(var(--rule), var(--rule)) left center / 100% 2px no-repeat;
  }
  .track.static,
  .done .track {
    cursor: default;
  }
  .bar {
    position: absolute;
    left: 0;
    top: 12px;
    height: 24px;
    border-radius: 0 4px 4px 0;
  }
  .mine {
    background: var(--paper);
    box-shadow: inset 0 0 0 3px var(--ink);
  }
  .real {
    background: var(--out);
    animation: grow 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both;
    transform-origin: left;
  }
  @keyframes grow {
    from {
      transform: scaleX(0);
    }
  }
  .knob {
    position: absolute;
    top: 50%;
    width: 30px;
    height: 30px;
    translate: -50% -50%;
    border-radius: 50%;
    background: var(--ink);
    border: 3px solid var(--paper);
    box-shadow: 0 0 0 2px var(--ink);
  }
  .done .knob {
    display: none;
  }
  .hint {
    position: absolute;
    left: 0.8rem;
    top: 50%;
    translate: 0 -50%;
    font-size: 0.95rem;
    color: var(--ink-soft);
    background: var(--mist);
    padding: 0 0.4rem;
    pointer-events: none;
  }
  .val {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.35rem;
    min-width: 5.2rem;
    text-align: right;
    white-space: nowrap;
  }
  .scale {
    display: flex;
    justify-content: space-between;
    margin-left: calc(6.6rem + 0.75rem);
    margin-right: calc(5.2rem + 0.75rem);
    font-size: 0.85rem;
    color: var(--ink-soft);
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.4rem;
  }
  .step {
    width: 48px;
    height: 48px;
    font-size: 1.6rem;
    font-weight: 700;
    border: 2px solid var(--ink);
    background: var(--paper);
    border-radius: 50%;
    cursor: pointer;
  }
  .field input {
    width: 7.5rem;
    height: 48px;
    border: 2px solid var(--ink);
    border-radius: 0.4rem;
    padding: 0 0.6rem;
    font: 700 1.25rem/1 var(--sans);
    font-variant-numeric: tabular-nums;
    text-align: right;
    background: var(--paper);
    color: var(--ink);
  }
  .go,
  .skip {
    min-height: 48px;
    padding: 0 1.2rem;
    border-radius: 999px;
    font-weight: 700;
    cursor: pointer;
  }
  .go {
    background: var(--ink);
    color: #fff;
    border: 2px solid var(--ink);
  }
  .go:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  .skip {
    background: transparent;
    border: 2px solid transparent;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .verdict {
    margin: 0.2rem 0 0;
    font-weight: 600;
  }
  @media (max-width: 520px) {
    .row {
      grid-template-columns: 1fr auto;
    }
    .who {
      grid-column: 1 / -1;
      margin-bottom: -0.5rem;
    }
    .scale {
      margin-left: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .real {
      animation: none;
    }
  }
</style>
