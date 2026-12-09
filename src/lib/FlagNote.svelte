<!--
  The marker every flagged value must carry. A <details> element: works without JavaScript, by keyboard and with
  screen readers. Visible text ("Abweichung" / "unklar"), never colour alone. Themed with --flag-* custom properties.
-->
<script lang="ts">
  import type { Flag } from '../data/site.ts';
  import { sourceUrl, sourceTitle } from '../data/site.ts';

  let { flags, compact = false }: { flags: Flag[]; compact?: boolean } = $props();
  const label = (f: Flag) => (f.type === 'abweichung' ? 'Abweichung im Dokument' : 'Unklar');
</script>

{#each flags as f (f.id)}
  <details class="flag" class:compact data-flag={f.id} data-flag-type={f.type}>
    <summary title={label(f)}><span class="mark" aria-hidden="true">{f.type === 'abweichung' ? '≠' : '?'}</span><span class="label">{compact ? (f.type === 'abweichung' ? 'Abweichung' : 'unklar') : label(f)}</span></summary>
    <div class="body">
      <p class="title">{f.title}</p>
      <p>{f.explanation}</p>
      {#if f.sources.length}
        <p class="sources">
          Nachlesen:
          {#each f.sources as s, i}
            {#if 'url' in s}<a href={s.url} rel="noopener" target="_blank">{new URL(s.url).hostname.replace(/^www\./, '')}</a>{:else}<a href={sourceUrl(s)} rel="noopener" target="_blank">{sourceTitle(s.doc)}, S. {s.page}</a>{/if}{i < f.sources.length - 1 ? ', ' : ''}
          {/each}
        </p>
      {/if}
    </div>
  </details>
{/each}

<style>
  .flag {
    display: inline-block;
    vertical-align: baseline;
    font-size: var(--flag-size, 0.8em);
    line-height: 1.3;
    color: var(--flag-fg, inherit);
  }
  summary {
    display: inline-flex;
    align-items: center;
    gap: 0.3em;
    cursor: pointer;
    list-style: none;
    padding: 0.1em 0.45em;
    border-radius: 0.3em;
    border: 1px solid currentColor;
    background: var(--flag-bg, transparent);
    min-height: 1.6em;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .mark {
    font-weight: 700;
  }
  [data-flag-type='abweichung'] summary {
    border-style: solid;
  }
  [data-flag-type='unklar'] summary {
    border-style: dashed;
  }
  summary:focus-visible {
    outline: 3px solid var(--flag-focus, currentColor);
    outline-offset: 2px;
  }
  .body {
    display: block;
    max-width: 34rem;
    margin-top: 0.4em;
    padding: 0.8em 1em;
    border-radius: 0.4em;
    background: var(--flag-panel-bg, #fff);
    color: var(--flag-panel-fg, #1b1f24);
    font-size: max(1rem, 16px);
    line-height: 1.5;
    text-align: left;
    white-space: normal;
  }
  .body p {
    margin: 0 0 0.5em;
  }
  .title {
    font-weight: 700;
  }
  .sources a {
    color: inherit;
  }
</style>
