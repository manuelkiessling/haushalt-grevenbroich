<!--
  Spotlight in Takt 6: the extension of Gesamtschule III in Wevelinghoven (the third Gesamtschule). Payments from the
  investment list; the cost estimates named over the years only where a verified quote has them. Later figures from
  the press and the city stay in the flag, as the flag says.
-->
<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio } from '../../lib/format.ts';
  import { YEAR, quote, allMeasures, out, flagObjects } from './data.ts';
  import Spotlight from './Spotlight.svelte';
  import Illus from './Illus.svelte';
  import Fold from './Fold.svelte';

  /** inline: inside the detail box of the investment treemap (picture, charts, Mehr dazu), without the spotlight frame */
  let { inline = false }: { inline?: boolean } = $props();
  import HBars from './HBars.svelte';
  import StatusKey from './StatusKey.svelte';

  const ms = allMeasures();
  const school = ms.find((m) => m.reading.includes('gesamtschule') && m.flags.includes('gesamtschule-kosten'))!;
  const flags = flagObjects(school.flags);
  const payYears = Object.keys(school.out).map(Number).filter((y) => out(school, y) > 0).sort((a, b) => a - b);
  const largest = [...ms].sort((a, b) => out(b) - out(a))[0] === school;
  const q1 = quote('gesamtschule-ursprungsplanung');
  const q2 = quote('gesamtschule-haushalt-2024');
  const e1 = Object.entries(q1.values)[0];
  const e2 = Object.entries(q2.values)[0];
  const estimates = [
    { label: `Ursprungsplanung (${e1[0]})`, v: e1[1].cents, printed: e1[1].printed, hue: 'ink' as const, status: 'zitat' as const, src: q1.ref },
    { label: `Haushalt ${e2[0]}, für 2024 bis 2027`, v: e2[1].cents, printed: e2[1].printed, hue: 'ink' as const, status: 'zitat' as const, src: q2.ref },
  ];
  const payments = payYears.map((y) => ({ label: String(y), v: out(school, y), hue: 'out' as const, status: school.s }));
  const max = Math.max(...estimates.map((e) => e.v), ...payments.map((p) => p.v));
</script>

  {#snippet figures()}
    <p class="fig"><b>{mio(out(school))}</b><span>{school.name}, {YEAR} <SourceLink src={school.ref} form="short" /></span></p>
  {/snippet}
  {#snippet chart()}
    <div class="two">
      <div>
        <p class="cap">Zahlungen laut Entwurf</p>
        <HBars label="Zahlungen für die Gesamtschule nach Jahren" items={payments} {max} />
        <StatusKey used={[school.s]} hue="out" />
      </div>
      <div>
        <p class="cap">Gesamtkosten, wie der Entwurf sie zitiert</p>
        <HBars label="Genannte Gesamtkosten" items={estimates} {max} />
        <p class="later">Spätere Zahlen aus Presse und Stadt <FlagNote {flags} compact /></p>
      </div>
    </div>
  {/snippet}
  {#snippet more()}
    <p>Im Entwurf {YEAR}: „{q1.verbatim}“ <SourceLink src={q1.ref} form="page" /> und „{q2.verbatim}“ <SourceLink src={q2.ref} form="page" /></p>
    <p>Die genannten Summen gelten für unterschiedliche Zeiträume und Leistungen. Eine aktuelle Aufstellung der Gesamtkosten ist nicht veröffentlicht.</p>
    <FlagNote {flags} />
    <ReadingList topic="gesamtschule" />
  {/snippet}

{#if inline}
  <div class="inl">
    <div class="art-s"><Illus kind="schule" /></div>
    <div class="inl-b">
      {@render chart()}
      <Fold label="Mehr dazu">{@render more()}</Fold>
    </div>
  </div>
{:else}
<Spotlight
  id="spot-schule"
  art="schule"
  title={largest ? `Die dritte Gesamtschule ist ${YEAR} die größte Investition` : `Für die dritte Gesamtschule plant die Stadt ${YEAR} ${mio(out(school))}`} {figures} {chart} {more} />{/if}

<style>
  .inl {
    display: grid;
    gap: 0.8rem 1.4rem;
    margin-top: 0.6rem;
  }
  @media (min-width: 900px) {
    .inl {
      grid-template-columns: 200px 1fr;
      align-items: start;
    }
  }
  .art-s {
    max-width: 220px;
  }
  .two {
    display: grid;
    gap: 1.2rem 2rem;
  }
  @media (min-width: 640px) {
    .two {
      grid-template-columns: 1fr 1fr;
    }
  }
  .cap {
    margin: 0 0 0.5rem;
    font-size: 0.92rem;
    font-weight: 600;
  }
  .later {
    margin: 0.6rem 0 0;
    font-size: 0.9rem;
    color: var(--ink-soft);
  }
</style>
