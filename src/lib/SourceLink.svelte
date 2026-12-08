<!--
  Link to the original document, opened at the page.
  full:  "Quelle: Haushaltsentwurf 2027 (eingebracht …), S. 147"
  short: "Entwurf 2027, S. 147"
  page:  "S. 147"
  The short forms carry the full title in their accessible label and tooltip.
-->
<script lang="ts">
  import { sourceUrl, sourceTitle, sourceShort, type Ref } from '../data/site.ts';

  let { src, prefix = 'Quelle:', form = 'full' }: { src: Ref; prefix?: string; form?: 'full' | 'short' | 'page' } = $props();
  const full = $derived(`${sourceTitle(src.doc)}, Seite ${src.page}`);
</script>

{#if form === 'full'}
  <a class="source" href={sourceUrl(src)} target="_blank" rel="noopener">{prefix} {sourceTitle(src.doc)}, S. {src.page}</a>
{:else}
  <a class="source compact" href={sourceUrl(src)} target="_blank" rel="noopener" aria-label="Quelle: {full}" title={full}
    >{form === 'short' ? `${sourceShort(src.doc)}, ` : ''}S.&nbsp;{src.page}</a
  >
{/if}

<style>
  .source {
    color: var(--source-fg, inherit);
    font-size: var(--source-size, 0.85em);
  }
  .compact {
    white-space: nowrap;
  }
</style>
