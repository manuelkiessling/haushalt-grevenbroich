<!--
  Takt 5 – the consequences. Left chart: Eigenkapital ("Summe Eigenkapital" only – the reserve sub-rows are not
  comparable across budgets, see docs/kleingedrucktes.md) at the end of each year as columns from zero; the state of
  the Ausgleichsrücklage is quoted from the Vorbericht. Right chart: Liquiditätskredite (the city's overdraft) at the
  reference days the budgets report, against the Höchstbetrag of each year. The estimate for the end of 2027 is drawn
  as a placeholder only.
-->
<script lang="ts">
  import { reveal } from './reveal.ts';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio, integer } from '../../lib/format.ts';
  import { linear } from '../../lib/scale.ts';
  import { STATUS_LABEL } from '../../data/site.ts';
  import { YEAR, equityPoints, debtPoints, limits, flagObjects, uniqFlags, quote } from './data.ts';
  import { paint } from './paint.ts';
  import Fold from './Fold.svelte';
  import Term from './Term.svelte';
  import StatusKey from './StatusKey.svelte';
  import StatusStrip from './StatusStrip.svelte';
  import FlagLines from './FlagLines.svelte';

  const MIO = 1e8;
  const eq = equityPoints();
  const peak = eq.reduce((a, b) => (b.total > a.total ? b : a));
  const lastEq = eq.at(-1)!;
  const shrinks = lastEq.total < peak.total;
  const reserve = quote('ausgleichsruecklage-2027');
  /** the reserve is refilled once and used up again (Vorbericht): the two years and the amount from the quote */
  const refill = quote('ausgleichsruecklage-2028-2029');
  const [refillYear, emptyYear] = Object.keys(refill.values).sort();
  /** the drop from the highest equity to the last year: as the table states it, and with the loss carried forward */
  const drop = peak.total - lastEq.total;
  const dropCarry = lastEq.verlustvortrag ? peak.total - (lastEq.total + lastEq.verlustvortrag) : null;
  const eqFlags = uniqFlags(...eq.map((p) => flagObjects(p.flags)));

  const dbt = debtPoints();
  const lim = limits();
  /** the Höchstbetrag in force in the year of a reference day */
  const limitFor = (y: number) => lim.find((l) => l.from <= y && y <= l.to) ?? null;
  const limQuotes = [...new Map(lim.map((l) => [l.id, l])).values()];
  /** one link per cited page (both quotes stand on the same page) */
  const limRefs = [...new Map(lim.map((l) => [`${l.ref.doc}:${l.ref.page}`, l.ref])).values()];
  const firm = dbt.filter((d) => !d.estimate);
  const lastFirm = firm.at(-1)!;
  const low = firm.reduce((a, b) => (b.liquiditaetskredite < a.liquiditaetskredite ? b : a));
  const grows = lastFirm.liquiditaetskredite > low.liquiditaetskredite;
  const dFlags = uniqFlags(...dbt.map((d) => flagObjects(d.flags)));

  /* shared geometry */
  let w1 = $state(0);
  let w2 = $state(0);
  const H = 330;
  const T = 36;
  const Bm = 74;
  const ph = H - T - Bm;

  const eqMax = Math.ceil(peak.total / (20 * MIO)) * 20 * MIO;
  const eW = $derived(Math.max(w1 || 520, 280));
  const eL = 40;
  const eBand = $derived((eW - eL - 4) / eq.length);
  const eBw = $derived(Math.min(26, eBand * 0.62));
  const ey = linear(eqMax, ph);
  const ex = (i: number) => eL + i * eBand + eBand / 2;
  const eTicks = Array.from({ length: Math.round(eqMax / (20 * MIO)) + 1 }, (_, i) => i * 20 * MIO);

  const dMax = Math.ceil(Math.max(...dbt.map((d) => limitFor(Number(d.date.slice(0, 4)))?.cents ?? 0), ...dbt.map((d) => d.liquiditaetskredite)) / (20 * MIO)) * 20 * MIO;
  const dW = $derived(Math.max(w2 || 520, 280));
  const dL = 40;
  const dBand = $derived((dW - dL - 4) / dbt.length);
  const dBw = $derived(Math.min(26, dBand * 0.62));
  const dy = linear(dMax, ph);
  const dx = (i: number) => dL + i * dBand + dBand / 2;
  const dTicks = Array.from({ length: Math.floor(dMax / (40 * MIO)) + 1 }, (_, i) => i * 40 * MIO);
  const yearOf = (d: (typeof dbt)[number]) => Number(d.date.slice(0, 4));
  const debtStatus = (d: (typeof dbt)[number]) => d.src.s;
  /** the axis label: the year for a year-end balance, the day for a balance at a cut-off date */
  const dayOf = (d: (typeof dbt)[number]) => (d.date.endsWith('-12-31') ? null : d.date.split('-').reverse().join('.'));
  const tickOf = (d: (typeof dbt)[number], narrow: boolean) => {
    const day = dayOf(d);
    if (day) return narrow ? day.slice(0, 6) : day;
    return narrow ? `’${String(yearOf(d)).slice(2)}` : String(yearOf(d));
  };
  /** runs of neighbouring bars under the same Höchstbetrag: one line each, labelled once */
  const limRuns = $derived.by(() => {
    const runs: Array<{ l: (typeof lim)[number]; i0: number; i1: number }> = [];
    dbt.forEach((d, i) => {
      const l = limitFor(yearOf(d));
      if (!l) return;
      const last = runs.at(-1);
      if (last && last.l === l && last.i1 === i - 1) last.i1 = i;
      else runs.push({ l, i0: i, i1: i });
    });
    return runs;
  });
</script>

<section class="beat conseq" id="takt-5" aria-labelledby="t5">
  <div class="stage">
    <div class="copy">
      <h2 id="t5">{shrinks ? 'Das Eigenkapital sinkt' : 'Das Eigenkapital hält'}{grows ? ', die Kredite für laufende Zahlungen steigen' : ''}</h2>
      <p class="lede">
        Jedes Minus wird vom <Term term="Eigenkapital">Vermögen minus Schulden: ein rechnerischer Wert, kein Geld auf dem Konto. Jedes Minus wird davon abgezogen.</Term> abgezogen. Für laufende Zahlungen leiht sich die Stadt außerdem Geld, die <Term term="Kassenkredite">Kurzfristige Kredite, mit denen die Stadt laufende Zahlungen leistet, wenn das Geld auf dem Konto nicht reicht, ähnlich wie ein Dispokredit. Im Haushalt heißen sie Liquiditätskredite.</Term>.
      </p>
    </div>

    <div class="charts">
      <figure class="chart" aria-labelledby="c5a">
        <p class="cap" id="c5a">Eigenkapital am Jahresende</p>
        <p class="fig">
          <span class="num">−{mio(drop, 0)}</span>
          <span class="fig-l">von {peak.year} bis {lastEq.year}, laut Übersicht im Haushalt</span>
          {#if dropCarry !== null}
            <span class="num alt">−{mio(dropCarry, 0)}</span>
            <span class="fig-l">mit dem Minus, das die Stadt in spätere Jahre schiebt <FlagNote flags={flagObjects(lastEq.flags)} compact /></span>
          {/if}
        </p>
        <div bind:clientWidth={w1} use:reveal>
          <svg width={eW} height={H} role="img" aria-label="Eigenkapital {eq[0].year} bis {lastEq.year}, Werte in der Tabelle">
            {#each eTicks as v (v)}
              <line x1={eL} x2={eW} y1={T + ph - ey(v)} y2={T + ph - ey(v)} stroke={v === 0 ? 'var(--ink)' : 'var(--grid)'} />
              <text x={eL - 6} y={T + ph - ey(v) + 4} text-anchor="end" class="tk">{integer(v / MIO)}</text>
            {/each}
            {#each eq as p, i (p.year)}
              <rect class="rv-y" style:--rv-d="{i * 90}ms" x={ex(i) - eBw / 2} y={T + ph - ey(p.total)} width={eBw} height={ey(p.total)} rx="2" {...paint(p.src.s, 'in', 1.5)} />
              {#if p.verlustvortrag}
                {@const alt = p.total + p.verlustvortrag}
                <line class="rv-x" style:--rv-d="{eq.length * 90 + 900}ms" x1={ex(i) - eBw / 2 - 4} x2={ex(i) + eBw / 2 + 4} y1={T + ph - ey(alt)} y2={T + ph - ey(alt)} stroke="var(--gap)" stroke-width="3" />
              {/if}
              {#if i === 0 || i === eq.length - 1 || p.year === peak.year}
                <text x={ex(i)} y={T + ph - ey(p.total) - 8} text-anchor="middle" class="v rv-fade" style:--rv-d="{i * 90 + 700}ms">{mio(p.total, 0).replace(' Mio. €', '')}</text>
              {/if}
              <text x={ex(i)} y={T + ph + 18} text-anchor="middle" class="yr">{eW < 420 ? `’${String(p.year).slice(2)}` : p.year}</text>
            {/each}
            <path class="rv-draw" style:--rv-d="{eq.length * 90 + 300}ms" d="M{eq.map((p, i) => `${ex(i)},${T + ph - ey(p.total)}`).join(' L')}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" />
            <StatusStrip points={eq.map((p, i) => ({ year: p.year, x: ex(i), status: p.src.s }))} y={T + ph + 26} band={eBand} />
            <text x={eL - 6} y={T - 20} text-anchor="end" class="tk">Mio. €</text>
          </svg>
        </div>
        <ul class="legend">
          <li><span class="sw teal"></span>Eigenkapital</li>

          {#if lastEq.verlustvortrag}<li><span class="sw red"></span>{lastEq.year} mit dem verschobenen Minus: {mio(lastEq.total + lastEq.verlustvortrag)}</li>{/if}
        </ul>
        <p class="reserve">
          Die <Term term="Ausgleichsrücklage">Ein Polster im Eigenkapital für Jahre mit Minus. Solange es reicht, gilt der Haushalt trotz Minus als ausgeglichen. Im Haushalt: „{reserve.verbatim}“</Term>
          ist Anfang {YEAR} leer. Das geplante Plus {refillYear} nach dem pauschalen Abzug füllt sie mit rund {refill.values[refillYear].printed} wieder auf, {emptyYear} ist sie wieder aufgebraucht.
          <SourceLink src={reserve.ref} form="short" />
        </p>
        <FlagLines items={eq.flatMap((p) => flagObjects(p.flags).map((flag) => ({ years: [p.year], flag })))} />
      </figure>

      <figure class="chart" aria-labelledby="c5b">
        <p class="cap" id="c5b">Kassenkredite (Liquiditätskredite)</p>
        <p class="fig">
          <span class="num">{mio(lastFirm.liquiditaetskredite, 0)}</span>
          <span class="fig-l">{lastFirm.label}</span>
        </p>
        <div bind:clientWidth={w2} use:reveal>
          <svg width={dW} height={H} role="img" aria-label="Kassenkredite {dbt[0].label} bis {dbt.at(-1)?.label}, Höchstbeträge {limRuns.map((r) => `${r.l.key}: ${r.l.printed}`).join(', ')}">
            {#each dTicks as v (v)}
              <line x1={dL} x2={dW} y1={T + ph - dy(v)} y2={T + ph - dy(v)} stroke={v === 0 ? 'var(--ink)' : 'var(--grid)'} />
              <text x={dL - 6} y={T + ph - dy(v) + 4} text-anchor="end" class="tk">{integer(v / MIO)}</text>
            {/each}
            {#each dbt as d, i (d.date)}
              <rect class="rv-y" style:--rv-d="{i * 90}ms" x={dx(i) - dBw / 2} y={T + ph - dy(d.liquiditaetskredite)} width={dBw} height={dy(d.liquiditaetskredite)} rx="2" {...paint(debtStatus(d), 'out', 1.5)} />
              {#if d === lastFirm || i === 0}
                <text x={dx(i)} y={T + ph - dy(d.liquiditaetskredite) - 8} text-anchor="middle" class="v rv-fade" style:--rv-d="{i * 90 + 700}ms">{integer(Math.round(d.liquiditaetskredite / MIO))}</text>
              {/if}
              {#if d.estimate}
                <!-- right-aligned to the bar: the last bar sits at the edge, a centred label would run out of the chart -->
                <text x={dx(i) + dBw / 2} y={T + ph - dy(d.liquiditaetskredite) - 8} text-anchor="end" class="v soft rv-fade" style:--rv-d="{i * 90 + 700}ms">Schätzung</text>
              {/if}
              <text x={dx(i)} y={T + ph + 18} text-anchor="middle" class="yr">{tickOf(d, dW < 420)}</text>
            {/each}
            <!-- the Höchstbetrag of each year, as a step: a line over the bars of the years it applied to -->
            {#each limRuns as r, k (r.i0)}
              {@const x0 = dx(r.i0) - dBand / 2 + 2}
              {@const x1 = dx(r.i1) + dBand / 2 - 2}
              <line class="rv-x" style:--rv-d="{dbt.length * 90 + 500 + k * 250}ms" x1={x0} x2={x1} y1={T + ph - dy(r.l.cents)} y2={T + ph - dy(r.l.cents)} stroke="var(--gap)" stroke-width="2.5" />
              <text x={k === limRuns.length - 1 ? x1 : x0 + 2} y={T + ph - dy(r.l.cents) - 7} text-anchor={k === limRuns.length - 1 ? 'end' : 'start'} class="lim rv-fade" style:--rv-d="{dbt.length * 90 + 900 + k * 250}ms">{r.l.printed}</text>
            {/each}
            <StatusStrip points={dbt.map((d, i) => ({ year: yearOf(d), x: dx(i), status: debtStatus(d) }))} y={T + ph + 26} band={dBand} />
            <text x={dL - 6} y={T - 20} text-anchor="end" class="tk">Mio. €</text>
          </svg>
        </div>
        <p class="src">
          Rote Linie: so viel Kassenkredit durfte die Stadt im jeweiligen Jahr höchstens aufnehmen, {#each limRefs as r, k (`${r.doc}:${r.page}`)}<SourceLink src={r} form="short" />{k < limRefs.length - 1 ? ', ' : ''}{/each}.
          {dbt.at(-1)!.label} ist nur ein Platzhalter.
        </p>
        <FlagLines items={dbt.flatMap((d) => flagObjects(d.flags).map((flag) => ({ years: [d.label], flag })))} />
      </figure>
      <div class="key"><StatusKey used={[...new Set([...eq.map((p) => p.src.s), ...dbt.map(debtStatus)])]} /></div>
    </div>
  </div>

  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>Eigenkapital am Jahresende</caption>
      <thead><tr><th>Jahr</th><th class="n">Eigenkapital</th><th class="n">verschobenes Minus (Verlustvortrag)</th><th>Art</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each eq as p (p.year)}
          <tr>
            <td>{p.year}</td>
            <td class="n">{mio(p.total)}</td>
            <td class="n">{p.verlustvortrag ? mio(p.verlustvortrag) : ''}</td>
            <td>{STATUS_LABEL[p.src.s]}</td>
            <td><SourceLink src={p.src} form="short" /> {#if p.flags.length}<FlagNote flags={flagObjects(p.flags)} compact />{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <table>
      <caption>Kredite an den Stichtagen</caption>
      <thead><tr><th>Stichtag</th><th class="n">Kassenkredite (Liquiditätskredite)</th><th class="n">Kredite für Investitionen</th><th>Art</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each dbt as d (d.date)}
          <tr>
            <td>{d.label}</td>
            <td class="n">{mio(d.liquiditaetskredite)}</td>
            <td class="n">{mio(d.investitionskredite)}</td>
            <td>{d.estimate ? 'Schätzung' : STATUS_LABEL[d.src.s]}</td>
            <td><SourceLink src={d.src} form="short" /> {#if d.flags.length}<FlagNote flags={flagObjects(d.flags)} compact />{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p>„{reserve.verbatim}“ <SourceLink src={reserve.ref} form="short" /></p>
    <p>„{refill.verbatim}“ <SourceLink src={refill.ref} form="short" /></p>
    {#each limQuotes as l (l.id)}<p>„{l.verbatim}“ <SourceLink src={l.ref} form="short" /></p>{/each}
  </Fold>
  <Fold label="Hinweise zu diesen Zahlen" kind="notes"><FlagNote flags={uniqFlags(eqFlags, dFlags)} /></Fold>
</section>

<style>
  .charts {
    display: grid;
    gap: 2.4rem 2.5rem;
  }
  @media (min-width: 1240px) {
    .charts {
      grid-template-columns: 1fr 1fr;
    }
    .key {
      grid-column: 1 / -1;
    }
  }
  .cap {
    margin: 0;
    font-weight: 700;
    font-size: 1.1rem;
  }
  .fig {
    margin: 0.2rem 0 0.8rem;
    display: flex;
    align-items: baseline;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  .fig .num {
    font-size: clamp(2.6rem, 7vw, 4rem);
  }
  .fig .num.alt {
    font-size: clamp(1.6rem, 4vw, 2.2rem);
    color: var(--gap);
    margin-left: 0.6rem;
  }
  .fig-l {
    font-weight: 600;
    color: var(--ink-soft);
  }
  svg {
    display: block;
    overflow: visible;
  }
  .tk,
  .yr {
    font-size: 13px;
    fill: var(--ink-soft);
  }
  .v {
    font-size: 14px;
    font-weight: 700;
    fill: var(--ink);
  }
  .v.soft {
    font-weight: 500;
    fill: var(--ink-soft);
  }
  .lim {
    font-size: 13px;
    font-weight: 600;
    fill: var(--ink);
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 4px;
  }
  .legend {
    list-style: none;
    padding: 0;
    margin: 0.6rem 0 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 1.2rem;
    font-size: 0.95rem;
  }
  .sw {
    display: inline-block;
    width: 12px;
    height: 12px;
    margin-right: 0.4rem;
    vertical-align: -1px;
    border-radius: 2px;
  }
  .sw.teal {
    background: var(--in);
  }
  .sw.red {
    height: 3px;
    vertical-align: 3px;
    background: var(--gap);
  }
  .reserve {
    margin: 0.6rem 0 0;
    font-size: 1rem;
    font-weight: 600;
  }
  .src {
    font-size: 0.95rem;
    color: var(--ink-soft);
    margin: 0.4rem 0 0;
  }
</style>
