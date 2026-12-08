<!-- The Hebesätze for Grundsteuer B and Gewerbesteuer, year by year: bars from zero, the value at the end. -->
<script lang="ts">
  import StatusTag from '../../lib/StatusTag.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import { linear } from '../../lib/scale.ts';
  import { taxRates } from '../../data/site.ts';
  import Term from './Term.svelte';

  const rates = taxRates();
  const kinds = [
    { key: 'grundsteuerB' as const, name: 'Grundsteuer B' },
    { key: 'gewerbesteuer' as const, name: 'Gewerbesteuer' },
  ];
  const max = Math.max(...rates.flatMap((r) => kinds.map((k) => r[k.key])));
  const x = linear(max, 100);
</script>

<div class="rates">
  <p class="head"><Term term="Hebesatz">Hebesätze</Term> in Prozent</p>
  <div class="groups">
    {#each kinds as k (k.key)}
      <div class="group">
        <p class="kind">{k.name}</p>
        {#each rates as r, i (r.year)}
          {@const up = i > 0 && r[k.key] > rates[i - 1][k.key]}
          <div class="row">
            <span class="yr">{r.year}</span>
            <span class="track"><span class="bar" class:up style:width="{x(r[k.key])}%"></span></span>
            <span class="val">{r[k.key]}</span>
          </div>
        {/each}
      </div>
    {/each}
  </div>
  <p class="note">
    Dunkel: höher als im Vorjahr.
    {#each rates as r (r.year)}{#if r.src.s !== 'beschlossen'}{r.year}: <StatusTag status={r.src.s} />{' '}{/if}{/each}
    Quellen: {#each rates as r, i (r.year)}<SourceLink src={r.src} form="page" />{i < rates.length - 1 ? ', ' : ''}{/each}
  </p>
</div>

<style>
  .head {
    font-weight: 600;
    margin: 0 0 0.4rem;
  }
  .groups {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
    gap: 0.5rem 2rem;
  }
  .kind {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.15rem;
    font-weight: 600;
    margin: 0 0 0.2rem;
  }
  .row {
    display: grid;
    grid-template-columns: 2.8rem 1fr 2.6rem;
    gap: 0.4rem;
    align-items: center;
    min-height: 1.6rem;
  }
  .yr,
  .val {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.05rem;
    font-weight: 600;
  }
  .val {
    text-align: right;
  }
  .track {
    height: 0.75rem;
    position: relative;
  }
  .bar {
    position: absolute;
    inset: 0 auto 0 0;
    background: #8d959f;
  }
  .bar.up {
    background: #15191e;
  }
  .note {
    font-size: 0.9rem;
    color: #4a525d;
    margin: 0.5rem 0 0;
  }
</style>
