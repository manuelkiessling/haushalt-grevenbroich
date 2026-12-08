<!--
  Spotlight in Takt 2: the Kreisumlage, the city's payment to the Rhein-Kreis Neuss (figures from the draft's text).
  After the planning the Kreis announced a higher rate; the Vorbericht names the amount. It is drawn as an empty
  dashed bar behind the planned one and said in words to be outside the plan, with the flag that says so.
-->
<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { percent } from '../../lib/format.ts';
  import { YEAR, glance, quote, flagObjects } from './data.ts';
  import Spotlight from './Spotlight.svelte';
  import HBars from './HBars.svelte';

  const q = quote('kreisumlage');
  const announced = quote('kreisumlage-angekuendigt');
  const extra = quote('kreisumlage-mehraufwand');
  const flags = flagObjects(['kreisumlage-erhoehung-angekuendigt']);
  const ys = Object.keys(q.values).map(Number).sort((a, b) => a - b);
  const first = ys[0];
  const now = q.values[String(YEAR)];
  const then = announced.values[String(YEAR)];
  const extraNow = extra.values[String(YEAR)];
  const share = now.cents / glance().aufwendungen.v;
  const verb = now.cents > q.values[String(first)].cents ? 'steigt' : 'sinkt';
  const items = ys.map((y) => ({
    label: y === first ? `${y}, Rechnungsergebnis` : y === YEAR ? `${y}, im Entwurf eingeplant` : String(y),
    v: q.values[String(y)].cents,
    printed: q.values[String(y)].printed,
    hue: 'out' as const,
    status: 'zitat' as const,
    ...(y === YEAR && then ? { ghost: { v: then.cents, printed: then.printed, label: 'Vom Kreis angekündigt, nicht im Entwurf', src: announced.ref, flags } } : {}),
  }));
</script>

<Spotlight id="spot-kreis" art="kreis" title="{percent(share, 0)} der Aufwendungen gehen an den Kreis">
  {#snippet figures()}
    <p class="fig"><b>{now.printed}</b><span>Kreisumlage {YEAR} im Entwurf <SourceLink src={q.ref} form="short" /></span></p>
    {#if then}<p class="fig alt"><b>{then.printed}</b><span>angekündigt, nicht im Entwurf <SourceLink src={announced.ref} form="short" /> <FlagNote {flags} compact /></span></p>{/if}
  {/snippet}
  {#snippet chart()}
    <HBars label="Kreisumlage nach Jahren" {items} />
    <p class="cap">
      Die Umlage {verb} seit {first}, so steht es im Text des Entwurfs. {#if extraNow}Bleibt es bei der Ankündigung, „müssten“ für {YEAR} rd. {extraNow.printed}
        „zusätzlich veranschlagt werden“. <SourceLink src={extra.ref} form="short" />{/if}
    </p>
  {/snippet}
  {#snippet more()}
    <p>
      Mit der Kreisumlage bezahlen die Städte und Gemeinden den Rhein-Kreis Neuss und seine Aufgaben. Wie hoch sie ist, beschließt der Kreis;
      im Haushalt der Stadt steht sie im Bereich Finanzwirtschaft.
    </p>
    <p>Im Entwurf heißt es: „{q.verbatim}“ <SourceLink src={q.ref} form="short" /></p>
    <p>Zur Ankündigung des Kreises: „{announced.verbatim}“ <SourceLink src={announced.ref} form="short" /></p>
    <p>„{extra.verbatim}“ <SourceLink src={extra.ref} form="short" /></p>
    <FlagNote {flags} />
    <ReadingList topic="kreisumlage" />
  {/snippet}
</Spotlight>

<style>
  .cap {
    margin: 0.5rem 0 0;
    font-size: 0.92rem;
    color: var(--ink-soft);
  }
  .fig.alt b {
    color: var(--ink-soft);
  }
</style>
