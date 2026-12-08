<!--
  Drill-down: one area (Produktbereich) – its days split among its products, what it costs net, how it developed,
  what it invests, further reading. A modal <dialog>: Escape and the close button close it, focus returns.
-->
<script lang="ts">
  import Amount from '../../lib/Amount.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';

  import { mio, signed, amount } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { measuresOf, flagObjects, quote, SERIES_BREAK, FINANCE_AREA } from '../../data/site.ts';
  import { areaDetail, readingTopics, areaName, dateOf, shortDate, days, daysHours, dec1, YEAR, REST_ID, type Stretch } from './data.ts';

  let {
    id,
    list,
    areaDays,
    perDay,
    onclose,
    onpick,
  }: {
    /** an area id or REST_ID */
    id: string;
    list: Stretch[];
    areaDays: Map<string, { days: number; start: number; stretch: string }>;
    perDay: number;
    onclose: () => void;
    onpick: (id: string) => void;
  } = $props();

  let dialog: HTMLDialogElement | undefined = $state();
  $effect(() => {
    if (dialog && !dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
  });

  const rest = $derived(list.find((s) => s.id === REST_ID)!);
  const isRest = $derived(id === REST_ID);
  const stretchOf = (areaId: string) => list.find((s) => s.id === areaDays.get(areaId)?.stretch)!;
  const span = (start: number, n: number) =>
    n === 0 ? 'weniger als ein halber Tag' : n === 1 ? `${days(1)}: ${shortDate(dateOf(YEAR, start))}` : `${days(n)}: ${shortDate(dateOf(YEAR, start))} bis ${shortDate(dateOf(YEAR, start + n - 1))}`;
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="sheet-title">
  <div class="sheet">
    <div class="top">
      <button type="button" class="close" onclick={() => dialog?.close()}>Schließen</button>
    </div>
    {#if isRest}
      <h2 id="sheet-title"><span class="swatch" style:background={rest.color}></span>{rest.name}</h2>
      <p class="span">{span(rest.start, rest.days)}</p>
      <p>
        Diese Bereiche sind einzeln zu klein für eine eigene Farbe. Zusammen kosten sie {mio(rest.exp)}. Wählen Sie einen Bereich, um ihn im
        Einzelnen zu sehen:
      </p>
      <ul class="rest">
        {#each rest.areas as a (a.area.id)}
          <li>
            <button type="button" onclick={() => onpick(a.area.id)}>
              <span class="code">{a.area.id}</span>
              <span class="nm">{areaName(a.area)}</span>
              <span class="d">{a.days === 0 ? 'unter ½ Tag' : days(a.days)} · <Amount value={a.exp} /></span>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      {@const d = areaDetail(id, perDay)}
      {@const ad = areaDays.get(id)!}
      {@const st = stretchOf(id)}
      {@const netDays = Math.abs(d.net.v) / perDay}
      {@const maxP = Math.max(...d.prods.map((p) => p.exp.v))}
      {@const px = linear(maxP, 100)}
      {@const maxT = Math.max(...d.trend.map((t) => t.exp.v))}
      {@const tx = linear(maxT, 100)}
      {@const prodIds = d.prods.map((p) => p.p.id)}
      {@const measures = prodIds
        .flatMap((p) => measuresOf(p))
        .filter((m) => (m.out[YEAR] ?? 0) > 0)
        .sort((a, b) => (b.out[YEAR] ?? 0) - (a.out[YEAR] ?? 0))}
      {@const topics = readingTopics(
        id,
        prodIds,
        measures.flatMap((m) => m.reading),
      )}
      <h2 id="sheet-title"><span class="swatch" style:background={st.color}></span><span class="code">{id}</span> {areaName(d.area)}</h2>
      <p class="span">{span(ad.start, ad.days)}{st.id === REST_ID ? ' (in der grauen Strecke „Übrige“)' : ''}</p>
      <p>
        Aufwendungen {YEAR}: <Amount value={d.exp} status source />. Das sind rechnerisch {daysHours(d.exp.v / perDay)} des Jahres.
      </p>

      {#if id === FINANCE_AREA}
        {@const q = quote('kreisumlage')}
        {@const qv = q.values[String(YEAR)]}
        <div class="finance">
          <p>
            Dieser Bereich erbringt keine Leistung für Bürgerinnen und Bürger. Er sammelt, was die ganze Stadt betrifft: auf der Ertragsseite
            die großen Steuern und die Schlüsselzuweisungen des Landes, auf der Aufwandsseite vor allem die <strong>Kreisumlage</strong> – den
            Anteil, den Grevenbroich an den Rhein-Kreis Neuss zahlt, damit der Kreis seine Aufgaben erfüllen kann – sowie Zinsen.
          </p>
          {#if qv}
            <p class="fine">Der Vorbericht zur Entwicklung der Kreisumlage:</p>
            <blockquote>
              „{q.verbatim}“
              <SourceLink src={q.ref} form="short" />
            </blockquote>
            <p>Allein die Kreisumlage {YEAR} entspricht damit rund {days(Math.round(qv.cents / perDay))} im Kalender.</p>
          {/if}
          {#if d.net.v > 0}
            <p>
              Weil hier die Steuern verbucht werden, hat der Bereich unter dem Strich einen Überschuss von <Amount value={d.net} />. Aus ihm
              werden die übrigen Bereiche finanziert.
            </p>
          {/if}
        </div>
      {:else}
        <p>
          Eigene Erträge des Bereichs (Gebühren, Erstattungen, Zuschüsse von Land und Bund): <Amount value={d.inc} />.
          {#if d.net.v < 0}
            Es bleibt ein <strong>Zuschussbedarf</strong> von <Amount value={{ ...d.net, v: -d.net.v }} /> – so viel muss die Stadt aus Steuern
            und allgemeinen Zuweisungen dazugeben, rechnerisch {daysHours(netDays)} im Kalender.
          {:else}
            Die eigenen Erträge übersteigen die Aufwendungen: ein Überschuss von <Amount value={d.net} />.
          {/if}
          <span class="fine">(Ergebnis vor internen Leistungsbeziehungen, Ergebnisplan Zeile 26.)</span>
        </p>
      {/if}

      <h3>Wohin die Aufwendungen des Bereichs gehen</h3>
      <p class="fine">Produkte des Bereichs, Aufwendungen {YEAR} in Tagen und Stunden (gerundet auf Stunden).</p>
      <ul class="prods">
        {#each d.prods as p (p.p.id)}
          <li>
            <span class="pn">{p.p.name} <span class="pid">{p.p.id}</span></span>
            <span class="pbar" aria-hidden="true"><span style:width="{px(p.exp.v)}%" style:background={st.color}></span></span>
            <span class="pv"><strong>{daysHours(p.days)}</strong>, <Amount value={p.exp} format={amount} /> <SourceLink src={p.exp.src} form="page" /></span>
          </li>
        {/each}
      </ul>
      {#if d.prods.some((p) => p.p.id === '06022')}
        {@const q = quote('hilfen-zur-erziehung')}
        <p class="fine">Der Vorbericht zur Hilfe zur Erziehung:</p>
        <blockquote>„{q.verbatim}“ <SourceLink src={q.ref} form="short" /></blockquote>
      {/if}

      <h3>Entwicklung {d.trend[0]?.year}–{d.trend.at(-1)?.year}</h3>
      <div class="scroll">
      <table class="trend">
        <thead><tr><th>Jahr</th><th>Art</th><th>Aufwendungen</th><th class="barcol"><span class="sr">Balken</span></th><th>Ergebnis<span class="fine"> (minus: Zuschussbedarf)</span></th></tr></thead>
        <tbody>
          {#each d.trend as t (t.year)}
            <tr class:brk={t.year === SERIES_BREAK}>
              <th scope="row">{t.year}</th>
              <td><StatusTag status={t.exp.src.s} /></td>
              <td><Amount value={t.exp} /> <SourceLink src={t.exp.src} form="page" /></td>
              <td class="barcol" aria-hidden="true"><span class="tbar" style:width="{tx(t.exp.v)}%"></span></td>
              <td><Amount value={t.net} format={(c) => signed(c)} /></td>
            </tr>
          {/each}
        </tbody>
      </table>
      </div>
      <p class="fine">
        Die Linie vor {SERIES_BREAK} markiert die Rückführung der Stadtbetriebe in die Verwaltung. <FlagNote
          flags={flagObjects(['stadtbetriebe-strukturbruch'])}
          compact
        /> Beträge sind nicht inflationsbereinigt.
      </p>

      <h3>Investitionen</h3>
      {#if measures.length}
        <p class="fine">
          Investitionen stehen im Finanzplan, nicht im Ergebnisplan. Sie zählen deshalb nicht zu den Kalendertagen; erst über die Jahre erscheinen
          sie als Abschreibungen. Auszahlungen {YEAR}, {measures.length} Maßnahmen:
        </p>
        <ul class="measures">
          {#each measures.slice(0, 10) as m (m.produkt + m.name)}
            {@const v = { v: m.out[YEAR], year: YEAR, src: { ...m.ref, s: m.s }, flags: flagObjects(m.flags) }}
            <li><span>{m.name}</span> <span><Amount value={v} format={amount} /> <SourceLink src={m.ref} form="page" /></span></li>
          {/each}
        </ul>
        {#if measures.length > 10}
          <details class="disclose">
            <summary>Alle {measures.length} Maßnahmen</summary>
            <ul class="measures">
              {#each measures.slice(10) as m (m.produkt + m.name)}
                {@const v = { v: m.out[YEAR], year: YEAR, src: { ...m.ref, s: m.s }, flags: flagObjects(m.flags) }}
                <li><span>{m.name}</span> <span><Amount value={v} format={amount} /> <SourceLink src={m.ref} form="page" /></span></li>
              {/each}
            </ul>
          </details>
        {/if}
      {:else}
        <p class="fine">Für {YEAR} sind in diesem Bereich keine Investitionen eingeplant.</p>
      {/if}

      {#if topics.length}
        <h3>Weiterlesen</h3>
        {#each topics as t (t)}<ReadingList topic={t} />{/each}
      {/if}

      <p class="fine">
        Teilergebnisplan des Bereichs: <SourceLink src={d.exp.src} form="short" />. Exakte Tage: {dec1(d.exp.v / perDay)}; im Kalender
        {days(ad.days)} (ganze Tage nach dem Verfahren der größten Reste).
      </p>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    border: 0;
    padding: 0;
    margin: 0 0 0 auto;
    height: 100dvh;
    max-height: 100dvh;
    width: min(44rem, 100%);
    max-width: 100%;
    background: #fff;
    color: #15191e;
    box-shadow: -1px 0 0 #15191e;
  }
  dialog::backdrop {
    background: rgba(21, 25, 30, 0.45);
  }
  .sheet {
    padding: 0 1.5rem 3rem;
  }
  .top {
    position: sticky;
    top: 0;
    background: #fff;
    display: flex;
    justify-content: flex-end;
    padding: 0.75rem 0;
    z-index: 1;
  }
  .close {
    font: inherit;
    font-size: 1rem;
    min-height: 44px;
    min-width: 44px;
    padding: 0.4rem 1rem;
    border: 1.5px solid #15191e;
    background: #fff;
    color: #15191e;
    cursor: pointer;
  }
  button:focus-visible,
  summary:focus-visible {
    outline: 3px solid #1f5fa8;
    outline-offset: 2px;
  }
  h2 {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 2.1rem;
    font-weight: 600;
    line-height: 1.1;
    margin: 0 0 0.3rem;
  }
  h3 {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.5rem;
    font-weight: 600;
    margin: 2rem 0 0.4rem;
    border-top: 1.5px solid #15191e;
    padding-top: 0.6rem;
  }
  .swatch {
    display: inline-block;
    width: 1.1rem;
    height: 1.1rem;
    margin-right: 0.5rem;
    vertical-align: 0.05em;
  }
  .code {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
  }
  .span {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.3rem;
    font-weight: 500;
    margin: 0 0 1rem;
  }
  .fine {
    font-size: 1rem;
    color: #4a525d;
  }
  .finance {
    border-left: 3px solid #d49a00;
    padding-left: 1rem;
  }
  blockquote {
    margin: 0.8rem 0;
    padding: 0;
    font-style: italic;
  }
  .prods,
  .measures,
  .rest {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0 1rem;
  }
  .prods li {
    display: grid;
    grid-template-columns: 1fr;
    padding: 0.5rem 0;
    border-bottom: 1px solid #e6e9ed;
    gap: 0.2rem;
  }
  .pid {
    color: #4a525d;
    font-size: 0.9em;
  }
  .pbar {
    display: block;
    height: 0.7rem;
  }
  .pbar span {
    display: block;
    height: 100%;
  }
  .pv {
    font-size: 1rem;
  }
  .trend {
    width: 100%;
    border-collapse: collapse;
    font-size: 1rem;
  }
  .trend th,
  .trend td {
    text-align: left;
    padding: 0.4rem 0.5rem 0.4rem 0;
    border-bottom: 1px solid #e6e9ed;
    vertical-align: middle;
  }
  .trend tr.brk th,
  .trend tr.brk td {
    border-top: 2px solid #15191e;
  }
  .barcol {
    width: 28%;
  }
  .scroll {
    overflow-x: auto;
  }
  .tbar {
    display: block;
    height: 0.7rem;
    background: #4a525d;
  }
  .measures li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.2rem 1rem;
    padding: 0.4rem 0;
    border-bottom: 1px solid #e6e9ed;
  }
  details summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    font-weight: 600;
  }
  .rest button {
    font: inherit;
    width: 100%;
    min-height: 44px;
    display: grid;
    grid-template-columns: 2.4rem 1fr;
    gap: 0 0.5rem;
    text-align: left;
    padding: 0.55rem 0.5rem;
    border: 0;
    border-bottom: 1px solid #d9dde3;
    background: #fff;
    color: #15191e;
    cursor: pointer;
  }
  .rest button:hover {
    background: #f1f3f5;
  }
  .rest .d {
    grid-column: 2;
    font-size: 1rem;
    color: #4a525d;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  @media (max-width: 600px) {
    .sheet {
      padding: 0 1rem 3rem;
    }
    .barcol {
      display: none;
    }
  }
</style>
