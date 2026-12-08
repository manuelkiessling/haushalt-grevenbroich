<!-- A two- or three-way switch (radio group): arrow keys move between options, each option ≥ 48 px. -->
<script lang="ts" generics="T extends string">
  let { options, value = $bindable(), label }: { options: Array<{ id: T; label: string }>; value: T; label: string } = $props();
  let btns: HTMLButtonElement[] = $state([]);

  function key(e: KeyboardEvent, i: number) {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + options.length) % options.length;
    value = options[j].id;
    btns[j]?.focus();
  }
</script>

<div class="seg" role="radiogroup" aria-label={label}>
  {#each options as o, i (o.id)}
    <button
      type="button"
      role="radio"
      aria-checked={value === o.id}
      tabindex={value === o.id ? 0 : -1}
      bind:this={btns[i]}
      onclick={() => (value = o.id)}
      onkeydown={(e) => key(e, i)}>{o.label}</button
    >
  {/each}
</div>

<style>
  .seg {
    display: inline-flex;
    padding: 3px;
    gap: 3px;
    border-radius: 999px;
    background: var(--mist);
    max-width: 100%;
  }
  button {
    min-height: 44px;
    padding: 0 1rem;
    border: 0;
    border-radius: 999px;
    background: transparent;
    font-weight: 600;
    font-size: 1rem;
    cursor: pointer;
    white-space: nowrap;
  }
  button[aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  button:focus-visible {
    outline-offset: 1px;
  }
</style>
