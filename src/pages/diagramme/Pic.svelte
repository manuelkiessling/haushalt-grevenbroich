<!-- Small self-drawn line pictograms for the sources of money (Takt 3). Decorative: the text next to them says what they are. -->
<script lang="ts">
  import type { Pic } from './data.ts';
  let { pic, size = 28 }: { pic: Pic; size?: number } = $props();
</script>

<svg class="pic" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    {#if pic === 'factory'}
      <path d="M2.5 20.5V11.5l5 3v-3l5 3v-3l5 3V4.5h3.5v16Z" />
      <path d="M6 17.5h2M11 17.5h2M16 17.5h2" />
    {:else if pic === 'payslip'}
      <path d="M6 2.5h9l4 4v15H6Z" />
      <path d="M15 2.5v4h4" />
      <path d="M8.5 10h8M8.5 13h8M8.5 16h4" />
      <path d="M14.5 18.5h2" stroke-width="2.2" />
    {:else if pic === 'house'}
      <path d="M2.5 12.5 8.5 7l6 5.5" />
      <path d="M4 11.5v8h9v-8" />
      <path d="M7.5 19.5v-4h3v4" />
      <path d="M16 19.5h6M17 19.5v-4.5M21 19.5v-4.5M16.5 16h5" />
      <path d="M1.5 21.5h21" stroke-dasharray="1.6 2" />
    {:else if pic === 'trolley'}
      <path d="M2 4h3l2.4 10.5h10.8L20.6 7H6.2" />
      <circle cx="9" cy="19" r="1.7" />
      <circle cx="17" cy="19" r="1.7" />
    {:else if pic === 'dog'}
      <path d="M5.5 11.5h9.5l2.2-3.3h2.4l1.4 2.1-2.4 1.5v6.7" />
      <path d="M7 18.5v-7M10 18.5v-4M15.5 18.5v-4" />
      <path d="M5.5 11.5 3.2 8.6" />
      <path d="M17.6 8.2 17 5.6l1.9 1.3" />
    {:else if pic === 'land'}
      <path d="M3 9.5 12 4l9 5.5Z" />
      <path d="M5.5 11v6.5M9.5 11v6.5M14.5 11v6.5M18.5 11v6.5" />
      <path d="M3 18.5h18M2 21h20" />
    {:else if pic === 'grant'}
      <path d="M2 10.5 7 7.5l5 3Z" />
      <path d="M3.5 11.5v6M6 11.5v6M8.5 11.5v6M11 11.5v6" />
      <path d="M2 18.5h10" />
      <rect x="14" y="9" width="8" height="9.5" rx="1" />
      <path d="M14 12.5h8M18 9v9.5" />
      <path d="M16 9c0-2 2-2.5 2 0M20 9c0-2-2-2.5-2 0" />
    {:else if pic === 'ticket'}
      <path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4Z" />
      <path d="M15 7.5v9" stroke-dasharray="1.6 1.8" />
      <path d="M6.5 11h5M6.5 13.5h3.5" />
    {:else if pic === 'coins'}
      <ellipse cx="9" cy="7.5" rx="5.5" ry="2.2" />
      <path d="M3.5 7.5v3c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-3" />
      <ellipse cx="15" cy="14.5" rx="5.5" ry="2.2" />
      <path d="M9.5 14.5v3c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-3" />
    {:else}
      <circle cx="12" cy="12" r="8.5" stroke-dasharray="2.6 2.4" />
    {/if}
  </g>
</svg>

<style>
  .pic {
    display: block;
    flex: none;
  }
</style>
