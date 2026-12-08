<!-- Further reading for a topic from data/context/further-reading.json. -->
<script lang="ts">
  import { site } from '../data/site.ts';

  let { topic, heading = 'Weiterlesen' }: { topic: string; heading?: string } = $props();
  const t = $derived(site.reading[topic]);
  const TYPE: Record<string, string> = { amtlich: 'Stadt/Behörde', presse: 'Presse', video: 'Video', politik: 'Politische Stellungnahme', sonstiges: 'Sonstiges' };
  const date = (d: string | null) => (d ? d.split('-').reverse().join('.') : 'ohne Datum');
</script>

{#if t}
  <section class="reading" aria-label="{heading}: {t.title}">
    <p class="heading">{heading}: {t.title}</p>
    <ul>
      {#each t.links as l (l.url)}
        <li>
          <a href={l.url} target="_blank" rel="noopener">{l.title}</a>
          <span class="meta">{l.publisher}, {date(l.date)} · {TYPE[l.type]}{l.paywall ? ' · Bezahlschranke' : ''}</span>
          <span class="summary">{l.summary}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  li {
    margin: 0 0 0.9em;
  }
  .heading {
    font-weight: 700;
    margin: 0 0 0.5em;
  }
  a {
    color: var(--reading-link, inherit);
    font-weight: 600;
  }
  .meta,
  .summary {
    display: block;
    font-size: 0.9em;
  }
  .meta {
    opacity: 0.8;
  }
</style>
