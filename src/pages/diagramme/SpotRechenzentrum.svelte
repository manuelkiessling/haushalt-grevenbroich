<!--
  Spotlight in Takt 4: the land sale for the planned data centre "Am Gasthausbusch" in 2028. Shows the sale (a one-off
  income), the purchase of the land (an investment) and the conditions, side by side. No "what if" figure: the flag
  explains why a result without the sale cannot be computed from the plan.
-->
<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { signed, mio } from '../../lib/format.ts';
  import { quote, years, allMeasures, out, inn, flagObjects, uniqFlags } from './data.ts';
  import Spotlight from './Spotlight.svelte';
  import HBars from './HBars.svelte';
  import StatusKey from './StatusKey.svelte';
  import GuessBar from './GuessBar.svelte';

  const q = quote('rechenzentrum-grundstuecke-2028');
  const year = Number(Object.keys(q.values)[0]);
  // the mini quiz: the reader guesses the planned sale in whole Mio. €, then sees it (the sale figure and the bars stay hidden until then)
  const saleMio = q.values[String(year)].cents / 100 / 1e6;
  const fmt = (n: number) => mio(n * 100 * 1e6, Number.isInteger(n) ? 0 : 1);
  let entry = $state<{ guess: number | null; revealed: boolean }>({ guess: null, revealed: false });
  const ms = allMeasures().filter((m) => m.reading.includes('rechenzentrum'));
  const sale = ms.find((m) => inn(m, year) > 0);
  const buy = ms.find((m) => out(m, year) > 0);
  const row = years().find((r) => r.year === year);
  const flag = flagObjects(['rechenzentrum-2028']);
  const buyFlags = buy ? flagObjects(buy.flags) : [];
  const all = uniqFlags(flag, buyFlags);
  const items = [
    ...(sale ? [{ label: 'Verkauf der Flächen (einmalige Einnahme)', v: inn(sale, year), hue: 'in' as const, status: sale.s, src: sale.ref }] : []),
    ...(buy ? [{ label: 'Ankauf der Flächen von Landwirten (Investition)', v: out(buy, year), hue: 'out' as const, status: buy.s, src: buy.ref, flags: buyFlags.filter((f) => f.id !== 'rechenzentrum-2028') }] : []),
  ];
</script>

<Spotlight id="spot-rz" art="rechenzentrum" title="{year} rechnet mit einem einmaligen Grundstücksverkauf">
  {#snippet figures()}
    <div class="quiz">
      {#if !entry.revealed}<p class="question">Was schätzen Sie: Wie viel will die Stadt {year} mit dem Verkauf der Grundstücke für das Rechenzentrum einnehmen?</p>{/if}
      <GuessBar id="g-rz" label="Geplanter Verkaufserlös in Millionen Euro" max={100} step={1} actual={saleMio} format={fmt} bind:entry />
    </div>
    {#if row}
      <p class="fig">
        <b>{signed(row.ergebnis.v)}</b><span>Ergebnis {year} mit Verkauf, vor dem pauschalen Abzug <SourceLink src={row.ergebnis.src} form="short" />
          {#if row.ergebnis.flags.length}<FlagNote flags={row.ergebnis.flags} compact />{/if}</span>
      </p>
      {#if row.nachGMA}
        <p class="fig">
          <b>{signed(row.nachGMA.v)}</b><span>nach dem pauschalen Abzug <SourceLink src={row.nachGMA.src} form="short" />
            {#if row.nachGMA.flags.length}<FlagNote flags={row.nachGMA.flags} compact />{/if}</span>
        </p>
      {/if}
    {/if}
  {/snippet}
  {#snippet chart()}
    {#if entry.revealed}
    <HBars label="Grundstücke für das Rechenzentrum {year}" {items} />
    <StatusKey used={[...new Set(items.map((i) => i.status))]} hue="ink" />
    {/if}
    <p class="cond">Der Kaufvertrag steht unter Vorbehalt, unter anderem des Bebauungsplans. <FlagNote flags={flag} compact /></p>
  {/snippet}
  {#snippet more()}
    <p>Im Entwurf heißt es: „{q.verbatim}“ <SourceLink src={q.ref} form="short" /></p>
    <p>Was die verkauften Flächen in den Büchern der Stadt wert sind, steht zugleich als Ausgabe im Plan. Deshalb zeigen wir kein Ergebnis „ohne Verkauf“.</p>
    <FlagNote flags={all} />
    <ReadingList topic="rechenzentrum" />
  {/snippet}
</Spotlight>

<style>
  .quiz {
    flex-basis: 100%;
    max-width: 640px;
  }
  .question {
    margin: 0 0 0.6rem;
    font-weight: 600;
    font-size: 1.05rem;
  }
  .cond {
    margin: 0.7rem 0 0;
    font-size: 0.95rem;
  }
</style>
