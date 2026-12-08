<!-- Spotlight in Takt 2: the Kreisumlage, the city's payment to the Rhein-Kreis Neuss (figures from the draft's text). -->
<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { percent } from '../../lib/format.ts';
  import { YEAR, glance, quote } from './data.ts';
  import Spotlight from './Spotlight.svelte';
  import HBars from './HBars.svelte';

  const q = quote('kreisumlage');
  const ys = Object.keys(q.values).map(Number).sort((a, b) => a - b);
  const first = ys[0];
  const now = q.values[String(YEAR)];
  const share = now.cents / glance().aufwendungen.v;
  const verb = now.cents > q.values[String(first)].cents ? 'steigt' : 'sinkt';
  const items = ys.map((y) => ({
    label: y === first ? `${y}, Rechnungsergebnis` : String(y),
    v: q.values[String(y)].cents,
    printed: q.values[String(y)].printed,
    hue: 'out' as const,
    status: 'zitat' as const,
  }));
</script>

<Spotlight id="spot-kreis" art="kreis" title="{percent(share, 0)} der Aufwendungen gehen an den Kreis">
  {#snippet figures()}
    <p class="fig"><b>{now.printed}</b><span>Kreisumlage {YEAR} <SourceLink src={q.ref} form="short" /></span></p>
  {/snippet}
  {#snippet chart()}
    <HBars label="Kreisumlage nach Jahren" {items} />
    <p class="cap">Die Umlage {verb} seit {first}, so steht es im Text des Entwurfs.</p>
  {/snippet}
  {#snippet more()}
    <p>
      Mit der Kreisumlage bezahlen die Städte und Gemeinden den Rhein-Kreis Neuss und seine Aufgaben. Wie hoch sie ist, beschließt der Kreis;
      im Haushalt der Stadt steht sie im Bereich Finanzwirtschaft.
    </p>
    <p>Im Entwurf heißt es: „{q.verbatim}“ <SourceLink src={q.ref} form="short" /></p>
    <ReadingList topic="kreisumlage" />
  {/snippet}
</Spotlight>

<style>
  .cap {
    margin: 0.5rem 0 0;
    font-size: 0.92rem;
    color: var(--ink-soft);
  }
</style>
