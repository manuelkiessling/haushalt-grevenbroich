<!--
  Inside a house: its floors are the products, each with its windows; scaffolding for the investments; the house
  over the years; further reading. A modal <dialog>: Escape closes it, focus returns to where it came from.
-->
<script lang="ts">
  import { flagObjects, sourceTitle, type Value, type Measure } from '../../data/site.ts';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio } from '../../lib/format.ts';
  import { unitsOf } from '../../lib/scale.ts';
  import { HOUSE_YEARS, YEAR, UNIT, STRUCTURE_BREAK, years, type House } from './model.ts';
  import Units from './Units.svelte';
  import Bars from './Bars.svelte';

  let { house = $bindable(null) }: { house: House | null } = $props();
  let dlg: HTMLDialogElement;

  $effect(() => {
    if (!dlg) return;
    if (house && !dlg.open) dlg.showModal?.();
    if (!house && dlg.open) dlg.close();
  });

  const measureValue = (m: Measure, y = YEAR): Value => ({ v: m.out[y] ?? 0, year: y, src: { ...m.ref, s: m.s }, flags: flagObjects(m.flags) });
  const now = $derived(house?.years[YEAR]);
  const netWord = (v: number) => (v < 0 ? 'Zuschussbedarf' : 'Überschuss');
</script>

<dialog bind:this={dlg} onclose={() => (house = null)} aria-labelledby="house-title">
  {#if house && now}
    <div class="inner">
      <div class="head">
        <h2 id="house-title">{house.name}</h2>
        <button type="button" class="close" onclick={() => (house = null)}>Schließen</button>
      </div>
      {#if house.areas.length > 1}
        <p>Diese Bereiche sind so klein, dass sie sich ein Haus teilen: {house.areas.map((a) => a.name).join(', ')}.</p>
      {:else}
        <p class="muted">Produktbereich {house.areas[0].id} im Haushalt der Stadt</p>
      {/if}

      <dl class="facts">
        <div>
          <dt>Aufwendungen {YEAR}</dt>
          <dd><Amount value={now.aufw} status /> <SourceLink src={now.aufw.src} form="page" /><br /><span class="muted">{years[YEAR].counts?.[house.key]} Fenster</span></dd>
        </div>
        {#if now.ertr}
          <div>
            <dt>Eigene Erträge {YEAR}</dt>
            <dd><Amount value={now.ertr} /> <SourceLink src={now.ertr.src} form="page" /></dd>
          </div>
        {/if}
        {#if now.netto}
          <div>
            <dt>{netWord(now.netto.v)}</dt>
            <dd><Amount value={{ ...now.netto, v: Math.abs(now.netto.v) }} /> <SourceLink src={now.netto.src} form="page" /></dd>
          </div>
        {/if}
      </dl>
      <p class="small">
        {#if house.finance}
          In diesem Bereich bucht der Haushalt die großen allgemeinen Erträge der Stadt (Steuern, Schlüsselzuweisungen des Landes). Sie stehen in der Säule
          „Erträge“ am Anfang der Straße. Die Fenster hier sind die Aufwendungen des Bereichs, vor allem die Kreisumlage und Zinsen.
        {:else}
          Der Zuschussbedarf ist der Betrag, den das Haus mehr kostet, als es selbst einnimmt (Gebühren, Erstattungen, Zuschüsse von Land und Bund). Er muss
          aus den allgemeinen Erträgen gedeckt werden, vor allem Steuern und Schlüsselzuweisungen. Gerechnet vor internen Verrechnungen zwischen den Bereichen.
        {/if}
      </p>

      <h3>Das Haus über die Jahre</h3>
      <Bars
        label="Aufwendungen von {house.name} je Jahr"
        rows={HOUSE_YEARS.map((y) => ({ key: y, label: `${y}${y === STRUCTURE_BREAK ? ', mit Stadtbetrieben' : ''}`, value: house!.years[y].aufw, tone: y < YEAR ? 'muted' : 'on' }))}
      />
      <p class="small">Ab {STRUCTURE_BREAK} stehen Personal und Kosten der Stadtbetriebe direkt im Haushalt. Sprünge von {STRUCTURE_BREAK - 1} auf {STRUCTURE_BREAK} bedeuten deshalb nicht unbedingt mehr Aufgaben.</p>

      {#if house.products.length}
        <h3>Die Stockwerke</h3>
        <p class="small">Jedes Stockwerk ist ein Produkt, also eine Aufgabe im Haushalt. Ein Fenster steht für {mio(UNIT, 0)} Aufwendungen {YEAR}, gerundet; kleine Produkte haben deshalb kein Fenster.</p>
        <ol class="floors">
          {#each house.products as p (p.id)}
            <li>
              <div class="floor-head">
                <span class="pname">{p.name}</span>
                {#if p.aufw}<span class="pval"><Amount value={p.aufw} /> <SourceLink src={p.aufw.src} form="page" /></span>{/if}
              </div>
              <Units count={p.windows} cols={20} size={10} />
              {#if p.netto}
                <p class="small">{netWord(p.netto.v)}: <Amount value={{ ...p.netto, v: Math.abs(p.netto.v) }} /></p>
              {/if}
              {#if p.measures.length}
                <p class="small">Gerüst: {p.measures.length} {p.measures.length === 1 ? 'Bauvorhaben' : 'Bauvorhaben'} {YEAR}, zusammen {mio(p.measures.reduce((t, m) => t + (m.out[YEAR] ?? 0), 0))}</p>
              {/if}
              {#if p.description}
                <details>
                  <summary>Was gehört dazu?</summary>
                  <p class="desc">{p.description}</p>
                  {#if p.aufw}<SourceLink src={p.aufw.src} />{/if}
                </details>
              {/if}
            </li>
          {/each}
        </ol>
      {:else if house.areas.length > 1}
        <h3>Die Bereiche in diesem Haus</h3>
        <Bars label="Aufwendungen {YEAR} der kleinen Bereiche" rows={house.areas.map((a) => ({ key: a.id, label: a.name, value: a.years[YEAR].aufw }))} />
      {/if}

      {#if house.measures.length}
        <h3>Das Gerüst: Investitionen {YEAR}</h3>
        <p class="small">
          Investitionen sind Auszahlungen für Bauten, Fahrzeuge und Grundstücke. Sie zählen nicht zu den Aufwendungen: Ein Neubau verliert über viele Jahre an
          Wert, und nur dieser Wertverlust (Abschreibung) erscheint jedes Jahr als Aufwand. Ein Gerüstfeld steht für {mio(UNIT, 0)}, gerundet.
        </p>
        <Units count={unitsOf(house.invest, UNIT)} look="bay" cols={20} size={10} />
        <ul class="measures">
          {#each house.measures as m (m.name + m.produkt)}
            {@const v = measureValue(m)}
            <li>
              <span>{m.name}</span>
              <span class="pval"><Amount value={v} status /> <SourceLink src={m.ref} form="page" /></span>
              {#if m.in[YEAR]}<span class="small muted">Zuschüsse dafür {YEAR}: {mio(m.in[YEAR])}</span>{/if}
            </li>
          {/each}
        </ul>
        <p class="small muted">Alle Beträge aus der Investitionsliste des Entwurfs ({sourceTitle(house.measures[0].ref.doc)}); geplante Auszahlungen im Jahr {YEAR}.</p>
      {/if}

      {#if house.reading.length}
        <h3>Weiterlesen</h3>
        {#each house.reading as t (t)}
          <ReadingList topic={t} heading="Mehr dazu" />
        {/each}
      {/if}

      <button type="button" class="close" onclick={() => (house = null)}>Schließen</button>
    </div>
  {/if}
</dialog>

<style>
  dialog {
    width: min(46rem, calc(100vw - 1rem));
    max-height: calc(100dvh - 1rem);
    padding: 0;
    border: 1px solid #5d6672;
    background: #1c2840;
    color: var(--text);
  }
  dialog::backdrop {
    background: rgba(10, 15, 25, 0.7);
  }
  .inner {
    padding: 1.25rem clamp(1rem, 4vw, 2rem) 2rem;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }
  h2 {
    font-family: var(--mono);
    font-stretch: 75%;
    font-weight: 600;
    font-size: clamp(1.5rem, 5vw, 2.2rem);
    line-height: 1.1;
    margin: 0.2rem 0 0.5rem;
  }
  h3 {
    font-family: var(--mono);
    font-stretch: 87.5%;
    font-weight: 600;
    font-size: 1.1rem;
    margin: 2rem 0 0.5rem;
  }
  .head h2 {
    min-width: 0;
    hyphens: auto;
  }
  .close {
    flex-shrink: 0;
    min-height: 44px;
    min-width: 44px;
    padding: 0 1rem;
    background: transparent;
    color: var(--text);
    border: 1px solid var(--muted);
    font: inherit;
    cursor: pointer;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem 2.5rem;
    margin: 1rem 0;
  }
  .facts dt {
    color: var(--muted);
    font-size: 0.9em;
  }
  .facts dd {
    margin: 0;
    font-size: 1.15em;
  }
  .floors,
  .measures {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0;
  }
  .floors li {
    border-top: 1px solid #34476a;
    padding: 0.7rem 0;
  }
  .floor-head,
  .measures li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.2rem 1rem;
    margin-bottom: 0.35rem;
  }
  .measures li {
    border-top: 1px solid #34476a;
    padding: 0.5rem 0;
  }
  .pval {
    white-space: nowrap;
  }
  .small {
    font-size: 0.92em;
  }
  .muted {
    color: var(--muted);
  }
  summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    color: var(--link);
  }
  .desc {
    font-size: 0.92em;
  }
</style>
