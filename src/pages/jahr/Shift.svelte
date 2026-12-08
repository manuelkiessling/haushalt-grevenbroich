<!--
  The wandering date 2019–2030: for every year the end of the calendar (November to the New Year), the day the
  Erträge stop covering the year, and a line through those days. Each square is one day (one 365th of that year's
  Aufwendungen); the excerpt is named, and the text says every earlier day was covered in every year.
  Diamonds: what earlier budgets had expected for the same year.
-->
<script lang="ts">
  import StatusTag from '../../lib/StatusTag.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import { signed, mio } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { STATUS_LABEL, SERIES_BREAK, flagObjects } from '../../data/site.ts';
  import More from './More.svelte';
  import { type HistoryYear, type Mode, firstRed, redCount, bufferOf, dateOf, shortDate, days, dec1, daysIn, YEAR, MONTHS } from './data.ts';

  let { hist, mode }: { hist: HistoryYear[]; mode: Mode } = $props();

  const allSplits = $derived(hist.flatMap((h) => [h.s, ...h.earlier.map((e) => e.s)]));
  /** the excerpt starts with the first month in which any year or plan turned red (in either mode) */
  const startMonth = $derived(
    Math.min(
      10,
      ...allSplits.flatMap((s) => (['vor', 'nach'] as Mode[]).flatMap((m) => {
        const f = firstRed(s, m);
        return f === null ? [] : [dateOf(s.year, f).getMonth()];
      })),
    ),
  );
  const startIdx = (y: number) => Math.round((Date.UTC(y, startMonth, 1) - Date.UTC(y, 0, 1)) / 864e5);
  const span = $derived(daysIn(YEAR) - startIdx(YEAR));
  const maxBuf = $derived(Math.max(...allSplits.map((s) => Math.max(s.buffer, s.bufferAfter))));
  const domain = $derived(span + Math.max(31, maxBuf));
  const x = $derived(linear(domain, 100));
  const off = (y: number, i: number) => i - startIdx(y);
  const ticks = $derived(
    Array.from({ length: 12 - startMonth }, (_, k) => ({ m: startMonth + k, at: Math.round((Date.UTC(YEAR, startMonth + k, 1) - Date.UTC(YEAR, startMonth, 1)) / 864e5) })),
  );
  /** where the year's line point sits: the first red day, or the end of the buffer */
  const stop = (s: HistoryYear['s']) => {
    const f = firstRed(s, mode);
    return f === null ? s.days + bufferOf(s, mode) : f;
  };
  const describe = (year: number, s: HistoryYear['s']) => {
    const f = firstRed(s, mode);
    return f === null ? `Erträge decken das Jahr, + ${days(bufferOf(s, mode))}` : `ab ${shortDate(dateOf(year, f))}, ${days(redCount(s, mode))} rot`;
  };
  const points = $derived(hist.map((h, k) => ({ x: x(off(h.year, stop(h.s))), y: ((k + 0.5) / hist.length) * 100 })));
  const flagged = $derived(hist.filter((h) => h.flags.length));
  const breakFlag = flagObjects(['stadtbetriebe-strukturbruch']);
  const current = $derived(hist.find((h) => h.year === YEAR));
</script>

<div class="shift">
  <div class="chart" aria-hidden="true" style:--n={domain}>
    <div class="row axis">
      <span></span>
      <span class="track">
        {#each ticks as t (t.m)}<span class="tick" style:left="{x(t.at)}%">{MONTHS[t.m]}</span>{/each}
        <span class="tick after" style:left="{x(span)}%">Januar danach</span>
      </span>
      <span></span>
    </div>
    <div class="rows">
      {#each hist as h (h.year)}
        {@const f = firstRed(h.s, mode)}
        {@const buf = bufferOf(h.s, mode)}
        {@const end = off(h.year, h.s.days)}
        <div class="row" class:now={h.year === YEAR} class:brk={h.year === SERIES_BREAK}>
          <span class="yr">{h.year}</span>
          <span class="track">
            <span class="bar ink" style:width="{x(Math.min(end, off(h.year, h.s.covered)))}%"></span>
            {#if mode === 'nach' && h.s.gmaDays > 0}
              <span class="bar gma" style:left="{x(off(h.year, h.s.covered))}%" style:width="{x(h.s.gmaDays)}%"></span>
            {/if}
            {#if f !== null}
              <span class="bar red" style:left="{x(off(h.year, f))}%" style:width="{x(redCount(h.s, mode))}%"></span>
            {:else if buf > 0}
              <span class="bar buffer" style:left="{x(end)}%" style:width="{x(buf)}%"></span>
            {/if}
            <span class="days"></span>
            <span class="sil" style:left="{x(end)}%"></span>
            {#each h.earlier as e (e.budget)}
              <span class="plan" style:left="{x(off(h.year, stop(e.s)))}%"></span>
            {/each}
          </span>
          <span class="res">{f === null ? `+${buf}` : shortDate(dateOf(h.year, f))}</span>
        </div>
      {/each}
      <svg class="line" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#15191e" stroke-width="2" vector-effect="non-scaling-stroke" />
      </svg>
      {#each points as p, k (k)}<span class="dot" style:left="calc(var(--lab) + (100% - var(--lab) - var(--res)) * {p.x / 100})" style:top="{p.y}%"></span>{/each}
    </div>
  </div>
  <ul class="keys">
    <li><span class="k ink"></span>gedeckt</li>
    <li><span class="k red"></span>rot</li>
    {#if mode === 'nach'}<li><span class="k gma"></span>nur durch Minderaufwand</li>{/if}
    <li><span class="k buffer"></span>Puffer nach Silvester</li>
    <li><span class="k plan"></span>früher geplant</li>
  </ul>
  <p class="flags">
    {#each flagged as h (h.year)}<span class="fl">{h.year} <FlagNote flags={h.flags} compact /></span>{/each}
    <span class="fl">{SERIES_BREAK} <FlagNote flags={breakFlag} compact /></span>
  </p>

  <More>
    <p>
      Der Ausschnitt zeigt {MONTHS[startMonth]} bis Januar. Vom 1. Januar bis Ende {MONTHS[startMonth - 1]} waren die Tage in allen Jahren und Plänen gedeckt.
      Jedes Kästchen ist ein gedachter Tag (ein 365stel der Aufwendungen, in Schaltjahren ein 366stel). Ab {SERIES_BREAK} stehen die Stadtbetriebe im Haushalt; Vergleiche über diese Grenze
      sind nur eingeschränkt möglich.
    </p>
    {#if current?.earlier.length}
      {@const last = current.earlier.at(-1)!}
      {@const then = firstRed(last.s, mode)}
      {@const now = firstRed(current.s, mode)}
      <p>
        <strong>Früher geplant:</strong> In unserem Kalendermodell fällt der erste rote Tag {YEAR} mit den Zahlen des Entwurfs {YEAR}
        {now === null ? 'aus' : `auf den ${shortDate(dateOf(YEAR, now))}`}, mit den Zahlen des Haushalts {last.budget}
        {then === null ? 'fiele er aus' : `fiele er auf den ${shortDate(dateOf(YEAR, then))}`}{then === null || !shortDate(dateOf(YEAR, then)).endsWith('.') ? '.' : ''}
      </p>
    {/if}
    <ul class="earlier">
      {#each hist.filter((h) => h.earlier.length) as h (h.year)}
        <li>
          <span class="y">{h.year}</span>
          <span>
            {#each h.earlier as e, i (e.budget)}
              Haushalt {e.budget} ({e.ansatz ? 'Ansatz' : 'Planung'}): {describe(h.year, e.s)} <SourceLink src={e.ref} form="page" />{i < h.earlier.length - 1 ? '; ' : ''}
            {/each}
            <br /><strong>Heute: {describe(h.year, h.s)}</strong> ({STATUS_LABEL[h.status]})
          </span>
        </li>
      {/each}
    </ul>
    <details class="table disclose">
      <summary>Als Tabelle</summary>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>Jahr</th>
              <th>Art</th>
              <th>Erträge</th>
              <th>Aufwendungen</th>
              <th>Ergebnis ohne / mit Minderaufwand</th>
              <th>Tage gedeckt (exakt)</th>
              <th>erster roter Tag ohne / mit Minderaufwand</th>
            </tr>
          </thead>
          <tbody>
            {#each hist as h (h.year)}
              {@const fv = firstRed(h.s, 'vor')}
              {@const fn = firstRed(h.s, 'nach')}
              <tr>
                <th scope="row">{h.year}</th>
                <td><StatusTag status={h.status} /></td>
                <td><Amount value={h.E} /> <SourceLink src={h.E.src} form="short" /></td>
                <td><Amount value={h.A} /></td>
                <td><Amount value={h.ergebnis} format={(c) => signed(c)} /> / <Amount value={h.nach} format={(c) => signed(c)} />{h.gma.v ? ` (${mio(h.gma.v)})` : ''}</td>
                <td>{dec1(h.s.exact.covered)} von {daysIn(h.year)}</td>
                <td class="nw">
                  {fv === null ? `keiner, + ${days(h.s.buffer)}` : shortDate(dateOf(h.year, fv))} /
                  {fn === null ? `keiner, + ${days(h.s.bufferAfter)}` : shortDate(dateOf(h.year, fn))}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </details>
  </More>
</div>

<style>
  .shift {
    --lab: 3.2rem;
    --res: 4.6rem;
  }
  .chart {
    font-size: 0.95rem;
  }
  .rows {
    position: relative;
  }
  .row {
    display: grid;
    grid-template-columns: var(--lab) 1fr var(--res);
    align-items: center;
    height: 2.5rem;
  }
  .row.axis {
    height: 1.8rem;
  }
  .row.brk {
    border-top: 1.5px solid #15191e;
  }
  .yr {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.15rem;
    font-weight: 600;
  }
  .row.now .yr,
  .row.now .res {
    font-weight: 800;
  }
  .track {
    position: relative;
    height: 1.1rem;
  }
  .axis .track {
    height: 1.6rem;
  }
  .tick {
    position: absolute;
    top: 0;
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1rem;
    font-weight: 600;
    padding-left: 4px;
    border-left: 1px solid #15191e;
    line-height: 1.6rem;
    white-space: nowrap;
  }
  .tick.after {
    border-left-width: 2px;
    font-weight: 500;
    color: #4a525d;
  }
  .bar {
    position: absolute;
    top: 0;
    bottom: 0;
  }
  .ink {
    left: 0;
    background: #4a525d;
  }
  .red {
    background: repeating-linear-gradient(45deg, #c8102e 0 2.5px, #fff 2.5px 5px);
    outline: 1.5px solid #c8102e;
    outline-offset: -1.5px;
  }
  .gma {
    background: repeating-linear-gradient(45deg, #5b636e 0 1px, #fff 1px 5px);
    outline: 1px solid #5b636e;
    outline-offset: -1px;
  }
  .buffer {
    background: #b9c0c9;
    outline: 1.5px solid #15191e;
    outline-offset: -1.5px;
  }
  .days {
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(90deg, transparent 0 calc(100% / var(--n) - 1.5px), #fff calc(100% / var(--n) - 1.5px) calc(100% / var(--n)));
  }
  .sil {
    position: absolute;
    top: -0.7rem;
    bottom: -0.7rem;
    border-left: 2px solid #15191e;
  }
  .plan {
    position: absolute;
    top: 100%;
    width: 0.6rem;
    height: 0.6rem;
    margin: 0.15rem 0 0 -0.3rem;
    border: 1.5px solid #15191e;
    background: #fff;
    transform: rotate(45deg);
  }
  .line {
    position: absolute;
    top: 0;
    left: var(--lab);
    width: calc(100% - var(--lab) - var(--res));
    height: 100%;
    pointer-events: none;
    overflow: visible;
  }
  .dot {
    position: absolute;
    width: 0.7rem;
    height: 0.7rem;
    margin: -0.35rem 0 0 -0.35rem;
    border-radius: 50%;
    background: #15191e;
    border: 2px solid #fff;
  }
  .res {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.15rem;
    font-weight: 600;
    white-space: nowrap;
    padding-left: 0.5rem;
  }
  .keys {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 1.1rem;
    list-style: none;
    padding: 0;
    margin: 0.75rem 0 0.25rem;
    font-size: 0.95rem;
    color: #4a525d;
  }
  .keys li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .k {
    display: inline-block;
    width: 1.2rem;
    height: 0.8rem;
    position: relative;
  }
  .k.plan {
    position: static;
    width: 0.6rem;
    height: 0.6rem;
    margin: 0 0.3rem;
  }
  .flags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 1rem;
    font-size: 0.95rem;
    margin: 0.4rem 0 0;
  }
  .fl {
    white-space: nowrap;
  }
  .earlier {
    list-style: none;
    padding: 0;
    margin: 0 0 1rem;
  }
  .earlier li {
    display: flex;
    gap: 0.6rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid #e6e9ed;
  }
  .y {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    min-width: 2.8rem;
  }
  .scroll {
    overflow-x: auto;
  }
  table {
    border-collapse: collapse;
    width: 100%;
  }
  th,
  td {
    text-align: left;
    vertical-align: top;
    padding: 0.4rem 0.6rem 0.4rem 0;
    border-bottom: 1px solid #d9dde3;
  }
  .nw {
    white-space: nowrap;
  }
  @media (max-width: 700px) {
    .days {
      display: none;
    }
  }
  @media (max-width: 600px) {
    .shift {
      --lab: 2.6rem;
      --res: 3.9rem;
    }
    .res {
      font-size: 1rem;
    }
  }
</style>
