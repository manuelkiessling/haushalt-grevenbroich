<!--
  Takt 1 – the year at a glance. The reader first guesses the Aufwendungen per head, then sees Erträge against
  Aufwendungen on one scale from zero; the piece the Erträge lack is the red gap. Toggle: total or per head.
-->
<script lang="ts">
  import { reveal } from './reveal.ts';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import { mio, euro, integer } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { sourceUrl } from '../../data/site.ts';
  import { glance } from './data.ts';
  import GuessBar from './GuessBar.svelte';
  import Seg from './Seg.svelte';
  import Term from './Term.svelte';
  import Fold from './Fold.svelte';
  import StatusKey from './StatusKey.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';

  const g = glance();
  const gap = -g.ergebnis.v;
  const deficit = gap > 0;
  let entry = $state<{ guess: number | null; revealed: boolean }>({ guess: null, revealed: false });
  let unit = $state<'total' | 'head'>('total');

  const head = (c: number) => g.perHead(c);
  const fmt = $derived(unit === 'head' ? (c: number) => euro(head(c)) : (c: number) => mio(c));
  const max = Math.max(g.ertraege.v, g.aufwendungen.v);
  const x = linear(max, 100);
  /** per-head guess track in whole euros; the end of the track is a round number well above any plausible guess */
  const headEuro = Math.round(head(g.aufwendungen.v) / 100);
  const trackMax = 10_000;
</script>

<section class="beat glance" id="takt-1" aria-labelledby="t1">
  <div class="ask">
    <p class="question" id="q1" tabindex="-1">Was schätzen Sie: Wie viel gibt die Stadt {g.year} für jede Einwohnerin und jeden Einwohner aus?</p>
    <GuessBar
      id="g1"
      label="Ausgaben pro Kopf in Euro"
      max={trackMax}
      step={100}
      actual={headEuro}
      format={(n) => `${integer(n)} €`}
      bind:entry
      onreveal={() => (unit = 'head')}
    />
  </div>

  <div class="stage">
    <div class="copy">
      <h2 id="t1">
        {#if deficit}{g.year} plant die Stadt mehr Ausgaben als Einnahmen{:else}{g.year} plant die Stadt nicht mehr Ausgaben als Einnahmen{/if}
      </h2>
      <p class="lede">
        So plant die Verwaltung im <Term term="Entwurf">Der Entwurf ist der Vorschlag der Verwaltung. Der Rat berät ihn und kann ihn noch ändern.</Term>, rot ist {deficit ? 'das Minus' : 'das Plus'}.
      </p>
      <Seg label="Einheit" options={[{ id: 'total', label: 'Insgesamt' }, { id: 'head', label: 'Pro Kopf' }]} bind:value={unit} />
    </div>

    <figure class="chart" aria-labelledby="t1" use:reveal>
      <div class="big rv-fade" class:neg={deficit}>
        <span class="big-label">{deficit ? 'Minus' : 'Plus'}</span>
        <span class="big-num">{fmt(Math.abs(g.ergebnis.v))}</span>
        <span class="big-unit">{unit === 'head' ? 'pro Kopf' : 'im Jahr'}, vor dem pauschalen Abzug</span>
        {#if g.ergebnis.flags.length}<FlagNote flags={g.ergebnis.flags} compact />{/if}
      </div>

      <div class="bars">
        <div class="lbl">
          <span><Term term="Ausgaben">Alles, was die Stadt in einem Jahr verbraucht: Personal, Sachkosten, Zuschüsse, die Abgabe an den Kreis und auch den jährlichen Wertverlust ihrer Gebäude und Straßen. Im Haushalt heißen sie Aufwendungen. Investitionen zählen nicht dazu.</Term></span>
          <strong>{fmt(g.aufwendungen.v)}</strong><SourceLink src={g.aufwendungen.src} form="page" />
        </div>
        <div class="bar" aria-hidden="true">
          <span class="mk out rv-x" style:--rv-d="200ms" data-status={g.aufwendungen.src.s} style:width="{x(g.aufwendungen.v)}%"></span>
        </div>
        <div class="lbl">
          <span><Term term="Einnahmen">Alles, was der Stadt in einem Jahr zusteht: Steuern, Geld vom Land, Gebühren und anderes. Im Haushalt heißen sie Erträge.</Term></span>
          <strong>{fmt(g.ertraege.v)}</strong><SourceLink src={g.ertraege.src} form="page" />
        </div>
        <div class="bar" aria-hidden="true">
          <span class="mk in rv-x" style:--rv-d="450ms" data-status={g.ertraege.src.s} style:width="{x(g.ertraege.v)}%"></span>
          {#if deficit}<span class="hole rv-x" style:--rv-d="1.4s" style:width="{x(gap)}%"></span>{/if}
        </div>
        {#if deficit}
          <div class="gapmark rv-fade" style:--rv-d="1.8s" style:--from="{x(g.ertraege.v)}%" style:--to="{x(g.aufwendungen.v)}%" aria-hidden="true"></div>
        {/if}
        <div class="axis" aria-hidden="true"><span>0</span></div>
      </div>

      <div class="foot">
        <StatusKey used={[g.aufwendungen.src.s]} />
        <p class="gma">
          Nach dem <Term term="pauschalen Abzug">Die Stadt darf annehmen, dass im Lauf des Jahres nicht alles ausgegeben wird, was eingeplant ist, und diesen Betrag vorab abziehen. Wo gespart wird, steht nicht fest. Im Haushalt heißt das globaler Minderaufwand.</Term>:
          {g.nachGMA.v < 0 ? 'Minus' : 'Plus'} <Amount value={g.nachGMA} format={(c) => fmt(Math.abs(c))} />
          <SourceLink src={g.nachGMA.src} form="page" />
        </p>
      </div>
    </figure>
  </div>

  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>Einnahmen und Ausgaben {g.year} insgesamt (im Haushalt: Ergebnisplan)</caption>
      <thead><tr><th></th><th class="n">insgesamt</th><th class="n">pro Kopf</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each [
          ['Einnahmen (Erträge)', g.ertraege],
          ['Ausgaben (Aufwendungen)', g.aufwendungen],
          ['Ergebnis (Jahresergebnis)', g.ergebnis],
          ['pauschaler Abzug (globaler Minderaufwand)', g.gma],
          ['Ergebnis nach dem pauschalen Abzug', g.nachGMA],
        ] as const as [name, v] (name)}
          <tr>
            <th scope="row">{name}</th>
            <td class="n"><Amount value={v} /></td>
            <td class="n">{euro(head(v.v))}</td>
            <td><SourceLink src={v.src} form="short" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p>
      Pro Kopf: geteilt durch {integer(g.pop.value)} Einwohnerinnen und Einwohner (Stand 31.12.{g.pop.year},
      <a href={sourceUrl(g.popRef)} target="_blank" rel="noopener">Rhein-Kreis Neuss</a>). Niemand zahlt diesen Betrag selbst. Ein großer Teil des Geldes kommt
      von Land, Bund und Unternehmen.
    </p>
  </Fold>
</section>

<style>
  .ask {
    background: var(--mist);
    padding: clamp(1.2rem, 4vw, 2.6rem);
    border-radius: 0.6rem;
    margin-bottom: clamp(2.5rem, 7vw, 5rem);
  }
  .question {
    font-family: var(--display);
    font-variation-settings: 'opsz' 60;
    font-weight: 700;
    font-size: clamp(1.6rem, 3.6vw, 2.6rem);
    line-height: 1.12;
    letter-spacing: -0.01em;
    margin: 0 0 1.4rem;
    max-width: 24ch;
  }
  .big {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.2rem 0.7rem;
    margin-bottom: 1.2rem;
    padding-left: 0.9rem;
    border-left: 8px solid var(--in);
  }
  .big.neg {
    border-left-color: var(--gap);
  }
  .big-label,
  .big-unit {
    font-size: 1.15rem;
    font-weight: 600;
  }
  .big-num {
    font-family: var(--display);
    font-variation-settings: 'opsz' 96, 'wdth' 85;
    font-weight: 800;
    font-size: clamp(3.2rem, 9vw, 6.4rem);
    line-height: 0.95;
    letter-spacing: -0.02em;
  }
  .bars {
    position: relative;
    display: grid;
    gap: 0.35rem;
    padding-bottom: 1.6rem;
  }
  .lbl {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 0.6rem;
    font-size: 1.05rem;
    margin-top: 0.6rem;
  }
  .lbl strong {
    font-family: var(--display);
    font-size: 1.4rem;
  }
  .bar {
    display: flex;
    width: 100%;
    height: clamp(44px, 7vw, 72px);
  }
  .bar .mk {
    height: 100%;
  }
  .hole {
    display: block;
    height: 100%;
    background: var(--gap);
    border-radius: 0 4px 4px 0;
    margin-left: -4px;
    padding-left: 4px;
    box-sizing: content-box;
  }
  .gapmark {
    position: absolute;
    left: var(--from);
    width: calc(var(--to) - var(--from));
    top: 0;
    bottom: 1.2rem;
    border-left: 2px solid var(--gap);
    border-right: 2px solid var(--gap);
    pointer-events: none;
  }
  .axis {
    position: absolute;
    left: 0;
    bottom: 0;
    font-size: 0.85rem;
    color: var(--ink-soft);
  }
  .foot {
    display: grid;
    gap: 0.6rem;
  }
  .gma {
    margin: 0;
    font-size: 1rem;
    color: var(--ink-soft);
  }
</style>
