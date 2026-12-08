<!-- The legend for the status convention (paint.ts): which mark means which kind of number. -->
<script lang="ts">
  import { STATUS_LABEL, STATUS_HELP, type Status } from '../../data/site.ts';
  import { paint, STATUS_ORDER } from './paint.ts';
  import type { Hue } from './data.ts';

  let { used, hue = 'ink' }: { used: Status[]; hue?: Hue } = $props();
  const list = $derived(STATUS_ORDER.filter((s) => used.includes(s)));
</script>

<ul class="key" aria-label="Wie sicher ist die Zahl?">
  {#each list as s (s)}
    <li title={STATUS_HELP[s]}>
      <svg width="22" height="16" aria-hidden="true"><rect x="1" y="1" width="20" height="14" rx="2" {...paint(s, hue)} /></svg>
      <span>{STATUS_LABEL[s]}</span>
      <span class="vh">: {STATUS_HELP[s]}</span>
    </li>
  {/each}
</ul>

<style>
  .key {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 1rem;
    font-size: 0.95rem;
    color: var(--ink-soft);
  }
  li {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  svg {
    flex: none;
  }
</style>
