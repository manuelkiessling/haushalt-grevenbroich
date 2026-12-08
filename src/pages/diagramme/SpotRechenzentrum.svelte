<!--
  Spotlight in Takt 4: the land sale for the planned data centre "Am Gasthausbusch" in 2028. Shows the sale (a one-off
  income), the purchase of the land (an investment) and the conditions, side by side. No "what if" figure: the flag
  explains why a result without the sale cannot be computed from the plan.
-->
<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { signed } from '../../lib/format.ts';
  import { quote, years, allMeasures, out, inn, flagObjects, uniqFlags } from './data.ts';
  import Spotlight from './Spotlight.svelte';
  import HBars from './HBars.svelte';
  import StatusKey from './StatusKey.svelte';

  const q = quote('rechenzentrum-grundstuecke-2028');
  const year = Number(Object.keys(q.values)[0]);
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
    <p class="fig"><b>{q.values[String(year)].printed}</b><span>Verkauf für das Rechenzentrum „Am Gasthausbusch“ <SourceLink src={q.ref} form="short" /></span></p>
    {#if row}
      <p class="fig">
        <b>{signed(row.ergebnis.v)}</b><span>Jahresergebnis {year} mit Verkauf, vor globalem Minderaufwand <SourceLink src={row.ergebnis.src} form="short" />
          {#if row.ergebnis.flags.length}<FlagNote flags={row.ergebnis.flags} compact />{/if}</span>
      </p>
      {#if row.nachGMA}
        <p class="fig">
          <b>{signed(row.nachGMA.v)}</b><span>nach globalem Minderaufwand <SourceLink src={row.nachGMA.src} form="short" />
            {#if row.nachGMA.flags.length}<FlagNote flags={row.nachGMA.flags} compact />{/if}</span>
        </p>
      {/if}
    {/if}
  {/snippet}
  {#snippet chart()}
    <HBars label="Grundstücke für das Rechenzentrum {year}" {items} />
    <StatusKey used={[...new Set(items.map((i) => i.status))]} hue="ink" />
    <p class="cond">Der Kaufvertrag steht unter Vorbehalt, unter anderem des Bebauungsplans. <FlagNote flags={flag} compact /></p>
  {/snippet}
  {#snippet more()}
    <p>Im Entwurf heißt es: „{q.verbatim}“ <SourceLink src={q.ref} form="short" /></p>
    <p>Der Buchwert der verkauften Flächen steht zugleich als Aufwand im Plan. Deshalb zeigen wir kein Ergebnis „ohne Verkauf“.</p>
    <FlagNote flags={all} />
    <ReadingList topic="rechenzentrum" />
  {/snippet}
</Spotlight>

<style>
  .cond {
    margin: 0.7rem 0 0;
    font-size: 0.95rem;
  }
</style>
