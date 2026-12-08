<!--
  Spotlight in Takt 6: the extension of Gesamtschule III in Wevelinghoven (the third Gesamtschule). Payments from the
  investment list as bars; the earlier plans only as text, each labelled as its verified quote says (year labels from
  the quote's keys). They are not drawn on the payments' scale: they cover other periods and scopes, and bars side by
  side would invite subtracting one from the other. Later figures from the press and the city stay in the flag.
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
  const [y1, v1] = Object.entries(q1.values)[0];
  const [span2, v2] = Object.entries(q2.values)[0];
  const plans = [
    { when: `Haushalt ${y1}`, what: 'Ursprungsplanung, Kostenumfang ca.', printed: v1.printed, src: q1.ref },
    { when: span2.replace('-', '–'), what: 'in Summe veranschlagt', printed: v2.printed, src: q2.ref },
  ];
  const payments = payYears.map((y) => ({ label: String(y), v: out(school, y), hue: 'out' as const, status: school.s }));
</script>

  {#snippet figures()}
    <p class="fig"><b>{mio(out(school))}</b><span>{school.name}, {YEAR} <SourceLink src={school.ref} form="short" /></span></p>
  {/snippet}
  {#snippet chart()}
    <div class="two">
      <div>
        <p class="cap">Zahlungen laut Investitionsliste</p>
        <HBars label="Zahlungen für die Gesamtschule nach Jahren" items={payments} />
        <StatusKey used={[school.s]} hue="out" />
      </div>
      <div>
        <p class="cap">Frühere Planungen, laut Vorbericht</p>
        <ol class="tl">
          {#each plans as p (p.when)}
            <li><span class="when">{p.when}</span><span class="what">{p.what} <b>{p.printed}</b> <SourceLink src={p.src} form="short" /></span></li>
          {/each}
        </ol>
        <p class="later">Andere Zeiträume und Leistungen, keine Gesamtkosten. Spätere Zahlen aus Presse und Stadt <FlagNote {flags} compact /></p>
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
  .tl {
    list-style: none;
    margin: 0;
    padding: 0 0 0 0.9rem;
    border-left: 2px solid var(--rule);
    display: grid;
    gap: 0.6rem;
  }
  .tl li {
    display: grid;
    gap: 0.1rem;
  }
  .when {
    font-weight: 700;
  }
  .what b {
    font-variant-numeric: tabular-nums;
  }
  .later {
    margin: 0.6rem 0 0;
    font-size: 0.9rem;
    color: var(--ink-soft);
  }
</style>
