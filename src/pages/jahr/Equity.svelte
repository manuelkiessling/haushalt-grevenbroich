<!--
  Where deficits end up: the Eigenkapital at the end of each year, as plain bars from zero. Deliberately not
  converted into "days" – equity is not money in an account (explained under "Mehr dazu").
-->
<script lang="ts">
  import Amount from '../../lib/Amount.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import { mio, signed } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { equity, flagObjects, type Value } from '../../data/site.ts';
  import More from './More.svelte';

  const points = equity().map((p) => {
    const flags = flagObjects(p.flags);
    const val = (v: number): Value => ({ v, year: p.year, src: p.src, flags });
    return { p, total: val(p.total), flags };
  });
  const max = Math.max(...points.map((x) => x.p.total));
  const x = linear(max, 100);
  const last = points.at(-1)!;
  const withCarry = last.p.verlustvortrag ? last.p.total + last.p.verlustvortrag : null;
</script>

<div class="equity">
  <div class="bars" aria-hidden="true">
    {#each points as e (e.p.year)}
      <div class="row">
        <span class="yr">{e.p.year}</span>
        <span class="track">
          <span class="bar" class:open={e.p.src.s !== 'ist'} style:width="{x(e.p.total)}%"></span>
          {#if e.p.verlustvortrag}
            <span class="carry" style:left="{x(e.p.total + e.p.verlustvortrag)}%" style:width="{x(-e.p.verlustvortrag)}%"></span>
          {/if}
        </span>
        <span class="val">{mio(e.p.total, 0)}</span>
      </div>
    {/each}
  </div>
  <p class="flags">
    {#each points.filter((e) => e.flags.length) as e (e.p.year)}<span class="fl">{e.p.year} <FlagNote flags={e.flags} compact /></span>{/each}
  </p>
  <More label="Mehr zum Eigenkapital">
    <p>
      Defizite werden am Jahresende mit dem Eigenkapital verrechnet. Es ist kein Guthaben, sondern steckt vor allem in Straßen, Schulen und
      Grundstücken. Deshalb rechnen wir es nicht in Kalendertage um. Entscheidend ist eine Schwelle: Wird zu viel davon verbraucht, braucht die Stadt
      ein Haushaltssicherungskonzept.
      {#if withCarry !== null}
        Für {last.p.year} plant die Verwaltung einen Verlustvortrag (schraffiert); ohne ihn wären es {mio(withCarry)}.
      {/if}
    </p>
    <details class="table disclose">
      <summary>Als Tabelle</summary>
      <table>
        <thead><tr><th>Jahr</th><th>Art</th><th>Eigenkapital</th><th>Jahresergebnis</th></tr></thead>
        <tbody>
          {#each points as e (e.p.year)}
            <tr>
              <th scope="row">{e.p.year}</th>
              <td><StatusTag status={e.p.src.s} /></td>
              <td><Amount value={e.total} /> <SourceLink src={e.p.src} form="page" /></td>
              <td>{e.p.jahresergebnis === null ? '–' : signed(e.p.jahresergebnis)}{#if e.p.verlustvortrag}; Verlustvortrag {mio(Math.abs(e.p.verlustvortrag))}{/if}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </details>
  </More>
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: 3rem 1fr 4.6rem;
    gap: 0.5rem;
    align-items: center;
    min-height: 1.8rem;
  }
  .yr,
  .val {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
    white-space: nowrap;
  }
  .track {
    position: relative;
    height: 0.9rem;
  }
  .bar {
    position: absolute;
    inset: 0 auto 0 0;
    background: #4a525d;
  }
  .bar.open {
    background: #66707b;
  }
  .carry {
    position: absolute;
    top: 0;
    bottom: 0;
    background: repeating-linear-gradient(45deg, #15191e 0 1.5px, #fff 1.5px 5px);
    outline: 1.5px solid #15191e;
    outline-offset: -1.5px;
  }
  .flags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 1rem;
    font-size: 0.95rem;
    margin: 0.5rem 0 0;
  }
  .fl {
    white-space: nowrap;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    text-align: left;
    vertical-align: top;
    padding: 0.4rem 0.6rem 0.4rem 0;
    border-bottom: 1px solid #d9dde3;
  }
</style>
