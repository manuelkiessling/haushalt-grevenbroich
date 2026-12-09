<!--
  Takt 3 – where the money comes from, as a flow. Left: who pays (a pictogram per source); right: the Aufwendungen of
  the year as one bar. Every stream is exactly as thick as its amount. What no source covers – the Fehlbetrag – comes
  in as an empty, dashed red stream. All amounts are the Ansatz of each year's own budget (the tax table exists only
  as Ansatz), so the year switch compares plans with plans, never with an Ist.
-->
<script lang="ts">
  import { reveal } from './reveal.ts';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio, euro, percent, integer } from '../../lib/format.ts';
  import { STATUS_LABEL, perCapita, population, sourceUrl } from '../../data/site.ts';
  import {
    YEAR,
    COLOR,
    CAT_LABEL,
    flow,
    flowYears,
    sourceByArea,
    rates,
    uniqFlags,
    site,
    type FlowYear,
    type FlowSource,
    type Cat,
    type Pic as PicId,
    type Value,
    type Flag,
  } from './data.ts';
  import { paint } from './paint.ts';
  import { linear } from '../../lib/scale.ts';
  import { layoutFlow, rowHeight } from './flowLayout.ts';
  import Fold from './Fold.svelte';
  import Seg from './Seg.svelte';
  import Term from './Term.svelte';
  import Pic from './Pic.svelte';
  import StatusKey from './StatusKey.svelte';
  import MiniCols from './MiniCols.svelte';
  import FlagLines from './FlagLines.svelte';

  /* ---------- data ---------- */
  const yearList = flowYears();
  const flows = new Map(yearList.map((y) => [y, flow(y)]));

  /** a row on the left: a source, or the Fehlbetrag that no source covers */
  interface Row {
    id: string;
    payer: string;
    what: string;
    pic: PicId;
    who: string;
    value: Value;
    parts: Array<{ label: string; cat: Cat; value: Value }>;
    items: Array<{ label: string; value: Value }>;
    src?: FlowSource;
    gap?: boolean;
  }
  const rowsOf = (fy: FlowYear): Row[] => [
    ...(fy.gap
      ? [
          {
            id: 'gap',
            payer: 'Nicht gedeckt',
            what: 'Minus',
            pic: 'gap' as const,
            who: 'So viel fehlt im Plan, damit die Einnahmen für die Ausgaben reichen. Dieses Geld bringt keine Quelle.',
            value: fy.gap,
            parts: [{ label: 'Minus', cat: 'gap' as const, value: fy.gap }],
            items: [
              { label: 'Ausgaben', value: fy.aufwendungen },
              { label: 'Einnahmen', value: fy.ertraege },
            ],
            gap: true,
          },
        ]
      : []),
    ...fy.sources.map((s) => ({ ...s, src: s })),
  ];

  /* the headline is about the draft year, computed from it */
  const main = flows.get(YEAR)!;
  const taxShare = main.cats.find((c) => c.id === 'steuern')!.value.v / main.ertraege.v;
  const PRE: Record<string, [string, string]> = {
    gewerbe: ['Gewerbe-', 'Gewerbesteuer'],
    est: ['Einkommen-', 'Einkommensteuer'],
    grund: ['Grund-', 'Grundsteuer'],
    ust: ['Umsatz-', 'Umsatzsteuer'],
  };
  const topTax = main.sources.filter((s) => s.id in PRE).sort((a, b) => b.value.v - a.value.v);
  const mostly = `${PRE[topTax[0].id][0]} und ${PRE[topTax[1].id][1]}`;

  /* ---------- state ---------- */
  let year = $state(String(YEAR));
  let unit = $state<'total' | 'head'>('total');
  let sel = $state<string | null>(null);
  const fy = $derived(flows.get(Number(year))!);
  const rows = $derived(rowsOf(fy));
  const active = $derived(rows.find((r) => r.id === sel) ?? null);

  const shown = (v: number, y: number) => (unit === 'head' ? perCapita(v, y) : v);
  const bare = (v: number, y: number) => (unit === 'head' ? integer(Math.round(perCapita(v, y) / 100)) : mio(v).replace(' Mio. €', ''));
  const full = (v: number, y: number) => (unit === 'head' ? euro(perCapita(v, y)) : mio(v));
  const unitText = $derived(unit === 'head' ? '€ pro Kopf' : 'Mio. €');

  /* ---------- geometry ---------- */
  let w = $state(0);
  const W = $derived(Math.max(w, 300));
  const narrow = $derived(W < 560);
  const labelW = $derived(narrow ? 158 : 236);
  const nodeX = $derived(labelW + 4);
  const NODE = 6;
  const barW = $derived(narrow ? 94 : 136);
  const barX = $derived(W - barW);
  const minRow = $derived(narrow ? 54 : 50);
  const maxA = $derived(Math.max(...yearList.map((y) => shown(flows.get(y)!.aufwendungen.v, y))));
  const EXTENT = $derived(narrow ? 430 : 470);
  const TOP = 6;
  /** the geometry lives in flowLayout.ts (tested): one linear scale from zero for every stream and the bar */
  const inputOf = (f: FlowYear, height: number) => ({
    rows: rowsOf(f).map((r) => ({ value: shown(r.value.v, f.year), parts: r.parts.map((p) => ({ value: shown(p.value.v, f.year), cat: p.cat })) })),
    bar: shown(f.aufwendungen.v, f.year),
    segs: [...(f.gap ? [{ id: 'gap' as Cat, value: shown(f.gap.v, f.year) }] : []), ...f.cats.map((c) => ({ id: c.id, value: shown(c.value.v, f.year) }))],
    max: maxA,
    extent: EXTENT,
    minRow,
    height,
    top: TOP,
  });
  /** one height for all years, so the switch does not move the page */
  const Hin = $derived(
    Math.max(
      ...yearList.map((y) => {
        const f = flows.get(y)!;
        const scale = linear(maxA, EXTENT);
        const rowH = rowHeight(scale, minRow);
        return Math.max(rowsOf(f).reduce((t, r) => t + rowH(shown(r.value.v, y)), 0), scale(shown(f.aufwendungen.v, y)));
      }),
    ),
  );
  const geo = $derived.by(() => {
    const g = layoutFlow(inputOf(fy, Hin));
    return {
      ...g,
      rows: g.rows.map((x) => ({ ...x, r: rows[x.i], parts: x.parts.map((p, j) => ({ ...p, label: rows[x.i].parts[j].label })) })),
      segs: g.segs.map((x) => ({ ...x, value: x.id === 'gap' ? fy.gap! : fy.cats.find((c) => c.id === x.id)!.value })),
    };
  });
  const H = $derived(TOP + Hin + 6);

  const band = (x0: number, x1: number, l0: number, r0: number, t: number) => {
    const xm = (x0 + x1) / 2;
    return `M${x0},${l0} C${xm},${l0} ${xm},${r0} ${x1},${r0} L${x1},${r0 + t} C${xm},${r0 + t} ${xm},${l0 + t} ${x0},${l0 + t} Z`;
  };
  const edge = (x0: number, x1: number, l: number, r: number) => {
    const xm = (x0 + x1) / 2;
    return `M${x0},${l} C${xm},${l} ${xm},${r} ${x1},${r}`;
  };

  /* ---------- the one motion: the streams flow in once, when the chart comes into view ---------- */
  let box: HTMLDivElement | undefined = $state();
  let go = $state(false);
  $effect(() => {
    if (!box || go) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || typeof IntersectionObserver !== 'function') {
      go = true;
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          go = true;
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(box);
    return () => io.disconnect();
  });

  /* ---------- detail ---------- */
  const r = rates();
  const rateOf = (y: number) => r.find((x) => x.year === y);
  const trend = (id: string) =>
    yearList.map((y) => ({ year: y, value: rowsOf(flows.get(y)!).find((x) => x.id === id)?.value ?? null }));
  const areasOf = $derived(active?.src && fy.year === YEAR ? sourceByArea(active.src) : []);
  const areaMax = $derived(Math.max(1, ...areasOf.map((a) => a.value.v)));
  const areaX = $derived(linear(areaMax, 100));

  /* flags: every flag of every value read, with its years, under the chart */
  const flagItems = yearList.flatMap((y) => {
    const f = flows.get(y)!;
    const all: Flag[] = uniqFlags(
      ...rowsOf(f).flatMap((x) => [x.value.flags, ...x.items.map((i) => i.value.flags), ...x.parts.map((p) => p.value.flags)]),
      f.ertraege.flags,
      f.aufwendungen.flags,
    );
    return all.map((flag) => ({ years: [y], flag }));
  });
  const rowFlags = (x: Row) => uniqFlags(x.value.flags, ...x.parts.map((p) => p.value.flags));

  const pop = $derived(population(fy.year));
  const popRef = { doc: site.population.at(-1)!.ref.doc };
  const pick = (id: string) => (sel = sel === id ? null : id);
</script>

{#snippet detail()}
  <div class="panel" aria-live="polite">
    {#if active}
      {@const y = fy.year}
      <div class="p-head">
        <span class="p-pic" class:gap={active.gap}><Pic pic={active.pic} size={34} /></span>
        <div>
          <p class="p-payer">{active.payer}</p>
          <p class="p-what">{active.what}</p>
        </div>
        <button type="button" class="close" aria-label="Schließen" onclick={() => (sel = null)}>×</button>
      </div>
      <p class="p-num">
        <span class="num">{full(active.value.v, y)}</span>
        {#if !active.gap}<span class="p-share">{percent(active.value.v / fy.ertraege.v, 0)} der Einnahmen</span>{/if}
      </p>
      <p class="p-plan">
        {y}, geplant · {STATUS_LABEL[active.value.src.s]} · <SourceLink src={active.value.src} form="short" />
        {#if active.value.flags.length}<FlagNote flags={active.value.flags} compact />{/if}
      </p>
      <p class="p-who">{active.who}</p>

      {#if active.items.length > 1}
        <ul class="items">
          {#each active.items as it (it.label)}
            <li>
              <span>{it.label}</span>
              <span class="n"><Amount value={it.value} format={(c) => full(c, y)} /></span>
              <SourceLink src={it.value.src} form="page" />
              {#if it.value.flags.length}<FlagNote flags={it.value.flags} compact />{/if}
            </li>
          {/each}
        </ul>
      {/if}

      {#if active.src?.rate}
        {@const now = rateOf(y)}
        {@const before = rateOf(y - 1)}
        {#if now}
          {@const key = active.src.rate}
          <p class="rate">
            <Term term="Hebesatz">Der Prozentsatz, mit dem die Stadt selbst festlegt, wie hoch die Steuer ausfällt. Je höher der Hebesatz, desto mehr zahlen Unternehmen oder Grundbesitzer. Ihn beschließt der Rat.</Term> {active.src.rate === 'gewerbesteuer' ? 'Gewerbesteuer' : 'Grundsteuer B'}:
            <strong>{integer(now[key])} %</strong>{#if before}
              {#if now[key] > before[key]}, höher als {y - 1} ({integer(before[key])} %){:else if now[key] < before[key]}, niedriger als {y - 1} ({integer(before[key])} %){:else}, wie {y - 1}{/if}
            {/if}
            · <SourceLink src={now.src} form="page" />
          </p>
        {/if}
      {/if}

      {#if areasOf.length}
        <p class="sub">Wofür {YEAR}, nach Bereichen</p>
        <ul class="areas" use:reveal>
          {#each areasOf.slice(0, 5) as a, i (a.id)}
            <li>
              <span class="a-l">{a.label}</span>
              <span class="a-bar"><span class="mk in rv-x" style:--rv-d="{i * 90}ms" data-status={a.value.src.s} style:width="{areaX(a.value.v)}%"></span></span>
              <span class="a-n">{bare(a.value.v, YEAR)}</span>
              {#if a.value.flags.length}<FlagNote flags={a.value.flags} compact />{/if}
            </li>
          {/each}
        </ul>
        <p class="a-src">
          in {unitText}{#if areasOf.length > 5}; {areasOf.length - 5} weitere Bereiche in der Tabelle{/if} · <SourceLink src={areasOf[0].value.src} form="short" />
        </p>
      {/if}

      <p class="sub">{active.what}, wie jeweils geplant</p>
      <MiniCols points={trend(active.id)} hue={active.gap ? 'gap' : 'in'} label="{active.what}, wie jeweils geplant" />
      {#if active.gap}<p class="p-who"><a href="#takt-4">Wie es in den nächsten Jahren weitergeht</a></p>{/if}
    {:else}
      <p class="hint">Tippen Sie links auf eine Quelle, dann sehen Sie, wer zahlt, wie viel und wie sich der Betrag entwickelt.</p>
    {/if}
  </div>
{/snippet}

<section class="beat income" id="takt-3" aria-labelledby="t3">
  <div class="stage">
    <div class="copy">
      <h2 id="t3">Steuern bringen {percent(taxShare, 0).replace(' ', ' ')} der Einnahmen</h2>
      <p class="lede">Am meisten bringen {mostly}. Jeder Strom ist so breit wie sein Betrag. Rot gestrichelt ist das Minus, also Geld, das keine Quelle bringt.</p>
      {#if !narrow}{@render detail()}{/if}
    </div>

    <figure class="chart">
      <div class="controls">
        <Seg label="Jahr" options={yearList.map((y) => ({ id: String(y), label: String(y) }))} bind:value={year} />
        <Seg
          label="Einheit"
          options={[
            { id: 'total', label: 'Insgesamt' },
            { id: 'head', label: 'Pro Kopf' },
          ]}
          bind:value={unit}
        />
      </div>

      <div class="heads" style:--bar="{barW}px">
        <p>Woher · in {unitText}</p>
        <p class="to">Ausgaben {fy.year}<strong>{bare(fy.aufwendungen.v, fy.year)}</strong></p>
      </div>

      <div class="flow" class:go class:picked={!!sel} bind:clientWidth={w} bind:this={box} style:height="{H}px">
        <svg width={W} height={H} aria-hidden="true">
          <!-- the streams -->
          {#each geo.rows as g (g.r.id)}
            {#each g.parts as p, j (p.label)}
              {#if g.r.gap}
                <path class="stream gapstream" style:--d="0ms" d={band(nodeX + NODE, barX, p.l0, p.r0, p.t)} fill={COLOR.gap} fill-opacity="0.06" />
                <path class="stream" style:--d="0ms" d={edge(nodeX + NODE, barX, p.l0, p.r0)} fill="none" stroke={COLOR.gap} stroke-width="1.6" stroke-dasharray="5 4" />
                <path class="stream" style:--d="0ms" d={edge(nodeX + NODE, barX, p.l0 + p.t, p.r0 + p.t)} fill="none" stroke={COLOR.gap} stroke-width="1.6" stroke-dasharray="5 4" />
              {:else}
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                <path
                  class="stream band"
                  class:on={sel === g.r.id}
                  style:--d="{120 + g.i * 70 + j * 30}ms"
                  d={band(nodeX + NODE, barX, p.l0, p.r0, p.t)}
                  fill={COLOR.in}
                  onclick={() => pick(g.r.id)}
                />
              {/if}
            {/each}
            <!-- the node at the source -->
            {#if g.r.gap}
              <rect x={nodeX} y={g.nodeTop} width={NODE} height={Math.max(g.thick, 1)} fill="#fff" stroke={COLOR.gap} stroke-width="1.4" stroke-dasharray="3 2" />
            {:else}
              <rect x={nodeX} y={g.nodeTop} width={NODE} height={Math.max(g.thick, 1)} fill={COLOR.in} />
            {/if}
            {@const fl = rowFlags(g.r)}
            <text class="amt" class:red={g.r.gap} x={nodeX + NODE + 6} y={g.top + g.h / 2 + 5}
              >{bare(g.r.value.v, fy.year)}{#if fl.length}<tspan class="fg" dx="4">{fl.some((f) => f.type === 'abweichung') ? '≠' : '?'}</tspan>{/if}</text
            >
          {/each}

          <!-- the bar: Aufwendungen of the year; what the sources bring, and on top what none covers -->
          {#each geo.segs as s (s.id)}
            {#if s.id === 'gap'}
              <rect class="seg" x={barX + 0.8} y={s.top + 0.8} width={barW - 1.6} height={Math.max(s.h - 1.6, 0.5)} fill="#fff" stroke={COLOR.gap} stroke-width="1.6" stroke-dasharray="5 4" />
            {:else}
              <rect class="seg" x={barX} y={s.top} width={barW} height={s.h} {...paint(fy.status, 'in', 1.5)} />
            {/if}
            {#if s.h >= 36}
              <text class="cat" class:red={s.id === 'gap'} x={barX + 6} y={s.top + s.h / 2 - 3}>{CAT_LABEL[s.id]}</text>
              {#if s.id !== 'gap'}<text class="cat pct" x={barX + 6} y={s.top + s.h / 2 + 14}>{percent(s.value.v / fy.ertraege.v, 0)}</text>{/if}
            {:else if s.h >= 18}
              <text class="cat" class:red={s.id === 'gap'} x={barX + 6} y={s.top + s.h / 2 + 5}>{CAT_LABEL[s.id]}</text>
            {/if}
          {/each}
        </svg>

        <!-- the sources: real buttons, at least 50 px tall, over their rows -->
        {#each geo.rows as g (g.r.id)}
          <button
            type="button"
            class="src"
            class:gap={g.r.gap}
            class:on={sel === g.r.id}
            aria-pressed={sel === g.r.id}
            aria-label="{g.r.payer}, {g.r.what}: {full(g.r.value.v, fy.year)}"
            style:top="{g.top + 1}px"
            style:height="{g.h - 2}px"
            style:width="{labelW - 2}px"
            onclick={() => pick(g.r.id)}
          >
            <Pic pic={g.r.pic} size={narrow ? 24 : 28} />
            <span class="txt"><b>{g.r.payer}</b><span>{g.r.what}</span></span>
          </button>
        {/each}
      </div>

      <div class="below">
        <p class="plan">
          Alle Beträge für {fy.year} sind geplant. Die Einnahmen zusammen: <strong>{full(fy.ertraege.v, fy.year)}</strong>.
        </p>
        <StatusKey used={[fy.status]} hue="in" />
        {#if unit === 'head'}
          <p class="plan">
            Geteilt durch {integer(pop.value)} Einwohnerinnen und Einwohner (Stand 31.12.{pop.year},
            <a href={sourceUrl(popRef)} target="_blank" rel="noopener">Rhein-Kreis Neuss</a>).
          </p>
        {/if}
        <FlagLines items={flagItems} />
      </div>
      {#if narrow}{@render detail()}{/if}
    </figure>
  </div>

  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>Woher das Geld {fy.year} kommt (geplant)</caption>
      <thead>
        <tr><th>Quelle</th><th>Im Haushalt</th><th class="n">Betrag</th><th class="n">Anteil an den Einnahmen</th><th class="n">Pro Kopf</th><th>Art der Zahl</th><th>Quelle</th></tr>
      </thead>
      <tbody>
        {#each rows as x (x.id)}
          {#each x.gap ? [] : x.parts as p (p.label)}
            <tr>
              <td>{x.payer}</td>
              <td>{p.label}</td>
              <td class="n"><Amount value={p.value} /></td>
              <td class="n">{percent(p.value.v / fy.ertraege.v, 1)}</td>
              <td class="n">{euro(perCapita(p.value.v, fy.year))}</td>
              <td>{STATUS_LABEL[p.value.src.s]}</td>
              <td><SourceLink src={p.value.src} form="short" /></td>
            </tr>
          {/each}
        {/each}
        <tr class="sum">
          <td colspan="2">Einnahmen (Erträge)</td>
          <td class="n"><Amount value={fy.ertraege} /></td>
          <td class="n">{percent(1, 0)}</td>
          <td class="n">{euro(perCapita(fy.ertraege.v, fy.year))}</td>
          <td>{STATUS_LABEL[fy.ertraege.src.s]}</td>
          <td><SourceLink src={fy.ertraege.src} form="short" /></td>
        </tr>
        <tr>
          <td colspan="2">Ausgaben (Aufwendungen)</td>
          <td class="n"><Amount value={fy.aufwendungen} /></td>
          <td></td>
          <td class="n">{euro(perCapita(fy.aufwendungen.v, fy.year))}</td>
          <td>{STATUS_LABEL[fy.aufwendungen.src.s]}</td>
          <td><SourceLink src={fy.aufwendungen.src} form="short" /></td>
        </tr>
        {#if fy.gap}
          <tr>
            <td colspan="2">Minus (Fehlbetrag)</td>
            <td class="n"><Amount value={fy.gap} /></td>
            <td></td>
            <td class="n">{euro(perCapita(fy.gap.v, fy.year))}</td>
            <td>{STATUS_LABEL[fy.gap.src.s]}</td>
            <td><SourceLink src={fy.gap.src} form="short" /></td>
          </tr>
        {/if}
      </tbody>
    </table>
    <table>
      <caption>Alle Jahre, wie der Haushalt des jeweiligen Jahres sie geplant hat (Mio. €)</caption>
      <thead>
        <tr><th>Quelle</th>{#each yearList as y (y)}<th class="n">{y}</th>{/each}</tr>
      </thead>
      <tbody>
        {#each rowsOf(main) as x (x.id)}
          <tr>
            <td>{x.payer}: {x.what}</td>
            {#each yearList as y (y)}
              {@const v = rowsOf(flows.get(y)!).find((z) => z.id === x.id)?.value}
              <td class="n">{v ? mio(v.v).replace(' Mio. €', '') : '–'}</td>
            {/each}
          </tr>
        {/each}
        <tr>
          <td>Art der Zahl</td>
          {#each yearList as y (y)}<td class="n">{STATUS_LABEL[flows.get(y)!.status]}</td>{/each}
        </tr>
        <tr>
          <td>Quelle</td>
          {#each yearList as y (y)}<td class="n"><SourceLink src={flows.get(y)!.ertraege.src} form="page" /></td>{/each}
        </tr>
      </tbody>
    </table>
    <table>
      <caption>Hebesätze: so hoch setzt die Stadt ihre Steuern an (in Prozent)</caption>
      <thead><tr><th>Jahr</th><th class="n">Grundsteuer A</th><th class="n">Grundsteuer B</th><th class="n">Gewerbesteuer</th><th>Art</th><th>Quelle</th></tr></thead>
      <tbody>
        {#each r as x (x.year)}
          <tr>
            <td>{x.year}</td>
            <td class="n">{integer(x.grundsteuerA)}</td>
            <td class="n">{integer(x.grundsteuerB)}</td>
            <td class="n">{integer(x.gewerbesteuer)}</td>
            <td>{STATUS_LABEL[x.src.s]}</td>
            <td><SourceLink src={x.src} form="short" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p>
      Die einzelnen Steuern nennt jeder Haushalt nur als Plan für sein eigenes Jahr. Damit überall Plan mit Plan verglichen wird, zeigt
      dieser Abschnitt für jedes Jahr den Plan aus dem Haushalt dieses Jahres. Das gilt auch für die Schlüsselzuweisungen des Landes, die der
      Haushalt zusätzlich für das Vorjahr und die folgenden Jahre nennt. „Zuschüsse für Aufgaben“ sind alle Zuwendungen ohne die
      Schlüsselzuweisungen.
    </p>
  </Fold>
  <Fold label="Weiterlesen: Steuern und Hebesätze"><ReadingList topic="steuern" /></Fold>
</section>

<style>
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem 1rem;
    margin-bottom: 1rem;
  }
  .heads {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    font-size: 0.95rem;
    color: var(--ink-soft);
    margin-bottom: 0.3rem;
  }
  .heads p {
    margin: 0;
  }
  .heads .to {
    text-align: right;
    color: var(--ink);
    font-weight: 600;
    line-height: 1.15;
  }
  .heads strong {
    display: block;
    font-family: var(--display);
    font-size: 1.6rem;
    font-weight: 700;
  }
  .flow {
    position: relative;
  }
  .flow svg {
    position: absolute;
    inset: 0;
    display: block;
    overflow: visible;
  }
  .band {
    fill-opacity: 0.26;
    cursor: pointer;
    transition: fill-opacity 0.2s;
  }
  .picked .band {
    fill-opacity: 0.13;
  }
  .band.on,
  .picked .band.on {
    fill-opacity: 0.62;
  }
  /* the orchestrated motion: each stream runs from its source to the bar, one after the other */
  .stream {
    clip-path: inset(0 100% 0 0);
    transition: clip-path 0.9s cubic-bezier(0.3, 0.7, 0.2, 1) var(--d);
  }
  .seg,
  .cat {
    opacity: 0;
    transition: opacity 0.4s ease 0.9s;
  }
  .go .stream {
    clip-path: inset(0 0 0 0);
  }
  .go .seg,
  .go .cat {
    opacity: 1;
  }
  .gapstream {
    transition-delay: 0.95s;
  }
  @media (prefers-reduced-motion: reduce) {
    .stream,
    .seg,
    .cat {
      transition: none;
    }
  }
  .amt {
    font-size: 13.5px;
    font-weight: 700;
    fill: var(--ink);
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 4px;
    stroke-linejoin: round;
    pointer-events: none;
  }
  .red {
    fill: #b3241d;
  }
  .cat {
    font-size: 13px;
    font-weight: 700;
    fill: var(--ink);
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 4px;
    stroke-linejoin: round;
  }
  .cat.pct {
    font-weight: 500;
  }
  .src {
    position: absolute;
    left: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.4rem 0 0.2rem;
    border: 0;
    border-radius: 0.4rem;
    background: transparent;
    color: var(--ink);
    text-align: left;
    cursor: pointer;
    font: inherit;
  }
  .src:hover {
    background: var(--mist);
  }
  .src.on {
    background: var(--mist);
    box-shadow: inset 3px 0 0 var(--in);
  }
  .src.gap {
    color: #b3241d;
  }
  .src.gap.on {
    box-shadow: inset 3px 0 0 var(--gap);
  }
  .txt {
    hyphens: auto;
    overflow-wrap: anywhere;
    display: flex;
    flex-direction: column;
    line-height: 1.12;
    min-width: 0;
  }
  .txt b {
    font-size: 0.92rem;
  }
  .txt span {
    font-size: 0.8rem;
    color: var(--ink-soft);
  }
  .src.gap .txt span {
    color: #b3241d;
  }
  .fg {
    font-weight: 700;
    fill: var(--ink);
  }
  .below {
    margin-top: 0.8rem;
  }
  .plan {
    font-size: 0.95rem;
    color: var(--ink-soft);
    margin: 0 0 0.4rem;
  }
  .panel {
    margin-top: 1.4rem;
    padding: 1rem 1.1rem 0.6rem;
    background: var(--mist);
    border-radius: 0.5rem;
  }
  .hint {
    margin: 0 0 0.4rem;
    font-size: 1rem;
  }
  .p-head {
    display: flex;
    gap: 0.7rem;
    align-items: center;
  }
  .p-head > div {
    flex: 1;
  }
  .p-pic {
    color: var(--in);
  }
  .p-pic.gap {
    color: var(--gap);
  }
  .p-payer {
    margin: 0;
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.3rem;
    line-height: 1.1;
  }
  .p-what {
    margin: 0;
    color: var(--ink-soft);
    font-size: 0.95rem;
  }
  .close {
    min-width: 44px;
    min-height: 44px;
    border: 0;
    background: transparent;
    font-size: 1.6rem;
    cursor: pointer;
    color: var(--ink);
  }
  .p-num {
    margin: 0.6rem 0 0.1rem;
  }
  .p-num .num {
    font-size: clamp(2rem, 5vw, 2.8rem);
  }
  .p-share {
    font-weight: 600;
    margin-left: 0.4rem;
  }
  .p-plan {
    font-size: 0.9rem;
    color: var(--ink-soft);
    margin: 0 0 0.6rem;
  }
  .p-who {
    font-size: 1rem;
    margin: 0 0 0.6rem;
    max-width: 46ch;
  }
  .items {
    list-style: none;
    padding: 0;
    margin: 0 0 0.6rem;
    font-size: 0.95rem;
  }
  .items li {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.5rem;
    padding: 0.25rem 0;
    border-top: 1px solid var(--rule);
  }
  .items li > span:first-child {
    flex: 1 1 12rem;
  }
  .rate {
    font-size: 1rem;
    margin: 0 0 0.6rem;
  }
  .sub {
    font-weight: 600;
    font-size: 0.95rem;
    margin: 0.8rem 0 0.3rem;
  }
  .areas {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .areas li {
    display: grid;
    grid-template-columns: minmax(7rem, 9.5rem) 1fr auto auto;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.9rem;
    min-height: 28px;
  }
  .a-bar {
    height: 14px;
  }
  .a-bar .mk {
    display: block;
    height: 100%;
    border-radius: 2px;
  }
  .a-n {
    font-weight: 700;
    min-width: 2.6rem;
    text-align: right;
  }
  .a-src {
    font-size: 0.85rem;
    color: var(--ink-soft);
    margin: 0.3rem 0 0;
  }
  tr.sum td {
    font-weight: 700;
  }
</style>
