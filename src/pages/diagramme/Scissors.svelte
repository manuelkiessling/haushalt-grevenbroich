<!--
  Takt 4 – the centrepiece. First the reader draws the Jahresergebnis from 2025 on (tap or drag in the chart,
  arrow keys on each column, or the − / + stepper below), then the real results grow in. Then the one orchestrated
  motion of the page: every result column lifts off the zero line and becomes the gap between two lines,
  Erträge and Aufwendungen – the same numbers, seen as their difference. A year scrubber shows each year large.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Amount from '../../lib/Amount.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { mio, signed, percent, integer } from '../../lib/format.ts';
  import { STATUS_LABEL } from '../../data/site.ts';
  import { linear, linearFrom } from '../../lib/scale.ts';
  import { YEAR, SERIES_BREAK, years, ghosts, uniqFlags, quote } from './data.ts';
  import { paint } from './paint.ts';
  import Seg from './Seg.svelte';
  import Fold from './Fold.svelte';
  import StatusKey from './StatusKey.svelte';
  import StatusStrip from './StatusStrip.svelte';
  import Term from './Term.svelte';

  const GUESS_FROM = 2025;
  const MIO = 1e8; // cents per Mio. €
  const rows = years();
  const ys = rows.map((r) => r.year);
  const guessYears = ys.filter((y) => y >= GUESS_FROM);
  const plans = ghosts();
  const allFlags = uniqFlags(...rows.map((r) => r.flags));
  const breakFlags = rows.find((r) => r.year === SERIES_BREAK)?.flags.filter((f) => f.id === 'stadtbetriebe-strukturbruch') ?? [];
  const landSale = quote('rechenzentrum-grundstuecke-2028');
  const saleYear = Number(Object.keys(landSale.values)[0]);
  const saleFlags = rows.find((r) => r.year === saleYear)?.flags ?? [];

  /* the headline is computed: the first year from which every result through the end is negative */
  const runStart = (() => {
    let y: number | null = null;
    for (let i = rows.length - 1; i >= 0 && rows[i].ergebnis.v < 0; i--) y = rows[i].year;
    return y;
  })();
  /* the headline must not pass a provisional Ist or a plan off as settled: it names what kind of number the run starts with */
  const isPlan = (st: (typeof rows)[number]['status']) => st === 'beschlossen' || st === 'entwurf' || st === 'planung';
  const span = (list: number[]) => (list.length === 1 ? String(list[0]) : `${list[0]} bis ${list.at(-1)}`);
  const lastYear = rows.at(-1)!.year;
  const headline = (() => {
    if (runStart === null) return 'Mal Plus, mal Minus';
    const st = rows.find((r) => r.year === runStart)!.status;
    const tail = 'reichen die Einnahmen nicht für die Ausgaben';
    if (isPlan(st)) return `In allen Plänen ab ${runStart} ${tail}`;
    if (st === 'ist-vorlaeufig') return `${runStart} (vorläufig) und in allen Plänen bis ${lastYear} ${tail}`;
    return `Seit ${runStart} reichen die Einnahmen nicht mehr für die Ausgaben, auch in den Plänen bis ${lastYear}`;
  })();
  /** years whose sign flips with the globaler Minderaufwand: the chart shows the result before it, so they are named */
  const flips = rows.filter((r) => r.nachGMA && Math.sign(r.nachGMA.v) !== Math.sign(r.ergebnis.v) && r.nachGMA.v !== 0);
  const kreisFlags = uniqFlags(...rows.map((r) => r.flags.filter((f) => f.id === 'kreisumlage-erhoehung-angekuendigt')));
  const kreisYears = rows.filter((r) => r.flags.some((f) => f.id === 'kreisumlage-erhoehung-angekuendigt')).map((r) => r.year);
  const first = rows[0];
  const atYear = rows.find((r) => r.year === YEAR)!;
  const growth = (a: number, b: number) => b / a - 1;
  const gOut = growth(first.aufwendungen.v, atYear.aufwendungen.v);
  const gIn = growth(first.ertraege.v, atYear.ertraege.v);

  /* scales: result view ±M, lines view 0..B – both from data, rounded up */
  const step10 = 10 * MIO;
  const M = Math.ceil(Math.max(...rows.map((r) => Math.abs(r.ergebnis.v)), ...plans.flatMap((p) => p.points.map((x) => Math.abs(x.v)))) / step10) * step10;
  const step50 = 50 * MIO;
  const B = Math.ceil(Math.max(...rows.flatMap((r) => [r.ertraege.v, r.aufwendungen.v])) / step50) * step50;
  /** the lines view starts below the smallest value, not at zero (said under the chart); the gap between the lines keeps its true size */
  const B0 = Math.max(0, Math.floor(Math.min(...rows.flatMap((r) => [r.ertraege.v, r.aufwendungen.v])) / step50) * step50);

  /* state */
  let guesses = $state<Record<number, number | null>>(Object.fromEntries(guessYears.map((y) => [y, null])));
  let phase = $state<'guess' | 'shown'>('guess');
  let view = $state<'ergebnis' | 'schere'>('ergebnis');
  let showPlans = $state(false);
  let sel = $state(YEAR);
  let cur = $state(GUESS_FROM);
  let t = $state(0); // 0 result view … 1 lines view
  let reveal = $state(1); // growth of the revealed columns
  let readout = $state<HTMLElement>();

  const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const runs: Record<string, number> = {};
  /** one running tween per name; a new one replaces the old */
  function tween(name: string, from: number, to: number, ms: number, set: (v: number) => void) {
    const id = (runs[name] = (runs[name] ?? 0) + 1);
    if (reduce() || typeof requestAnimationFrame !== 'function') return set(to);
    const t0 = performance.now();
    const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    const frame = (now: number) => {
      if (runs[name] !== id) return;
      const k = Math.min(1, (now - t0) / ms);
      set(from + (to - from) * ease(k));
      if (k < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  $effect(() => {
    const target = view === 'schere' ? 1 : 0;
    const now = untrack(() => t);
    if (now !== target) tween('morph', now, target, 1500, (v) => (t = v));
  });
  // the text above the chart grows when the result is shown (headline, switch, checkbox); the chart must stay exactly
  // where the reader is looking, so the page is shifted by that growth, instantly and without any visible motion
  let plotEl = $state<HTMLElement>();
  async function show() {
    const before = plotEl?.getBoundingClientRect().top;
    phase = 'shown';
    reveal = 0;
    tween('reveal', 0, 1, 1300, (v) => (reveal = v));
    await tick();
    readout?.focus({ preventScroll: true });
    const after = plotEl?.getBoundingClientRect().top;
    if (before !== undefined && after !== undefined && Math.abs(after - before) > 1) window.scrollBy({ top: after - before, behavior: 'instant' });
  }

  /* geometry */
  let w = $state(0);
  const W = $derived(Math.max(w || 680, 300));
  const narrow = $derived(W < 560);
  const H = $derived(narrow ? 380 : 470);
  const L = 46;
  const R = 8;
  const T = 26;
  const Bm = 80;
  const pw = $derived(W - L - R);
  const ph = $derived(H - T - Bm);
  const band = $derived(pw / ys.length);
  const bw = $derived(Math.min(26, band * 0.58));
  const xOf = (i: number) => L + i * band + band / 2;
  /** result view: columns up or down from the zero line in the middle, on one linear scale from zero */
  const half = $derived(linear(M, ph / 2));
  const yA = (v: number) => T + ph / 2 - Math.sign(v) * half(v);
  /** lines view: from B0 (said under the chart); differences, and so the gap between the lines, stay proportional */
  const from = $derived(linearFrom(B0, B, ph));
  const yB = (v: number) => T + ph - from(v);
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  const ticksA = $derived([-M, -M / 2, 0, M / 2, M]);
  const ticksB = Array.from({ length: Math.round((B - B0) / step50) + 1 }, (_, i) => B0 + i * step50);
  const label = (v: number) => (v === 0 ? '0' : `${v > 0 ? '+' : '−'}${integer(Math.abs(v) / MIO)}`);

  /** progress of the reveal for a guessed year (left to right) */
  const grown = (y: number) => {
    if (y < GUESS_FROM) return 1;
    if (phase === 'guess') return 0;
    const i = guessYears.indexOf(y);
    const k = Math.min(1, Math.max(0, (reveal - i * 0.08) / 0.55));
    return 1 - Math.pow(1 - k, 3);
  };

  function column(r: (typeof rows)[number], i: number) {
    const g = grown(r.year);
    const v = r.ergebnis.v * g;
    const aTop = yA(Math.max(0, v));
    const aBot = yA(Math.min(0, v));
    const bTop = yB(Math.max(r.ertraege.v, r.aufwendungen.v));
    const bBot = yB(Math.min(r.ertraege.v, r.aufwendungen.v));
    const top = lerp(aTop, bTop, t);
    const bot = lerp(aBot, bBot, t);
    const cw = lerp(bw, band - 2, t);
    return { x: xOf(i) - cw / 2, y: top, w: cw, h: Math.max(bot - top, g > 0 ? 1 : 0), hue: r.ergebnis.v < 0 ? ('gap' as const) : ('in' as const) };
  }
  const line = (get: (r: (typeof rows)[number]) => number) => rows.map((r, i) => `${i ? 'L' : 'M'}${xOf(i)},${yB(get(r))}`).join(' ');
  const lineK = $derived(Math.max(0, Math.min(1, (t - 0.55) / 0.45)));
  const planIndex = (y: number) => ys.indexOf(y);

  /* drawing the guess: tap or drag in the plot; each column also takes the arrow keys */
  let drawing = false;
  let svgEl = $state<SVGSVGElement>();
  function fromPointer(e: PointerEvent) {
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const py = ((e.clientY - rect.top) / rect.height) * H;
    const i = Math.floor((px - L) / band);
    const y = ys[i];
    if (y === undefined) return;
    if (phase === 'shown') {
      sel = y;
      return;
    }
    if (y < GUESS_FROM) return;
    const v = M - ((py - T) / ph) * 2 * M;
    guesses[y] = Math.max(-M, Math.min(M, Math.round(v / MIO) * MIO));
    cur = y;
  }
  function nudge(y: number, d: number) {
    const v = (guesses[y] ?? 0) + d * MIO;
    guesses[y] = Math.max(-M, Math.min(M, v));
  }
  function keyOn(e: KeyboardEvent, y: number) {
    const d = { ArrowUp: 1, ArrowRight: 0, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') return; // tab order moves between years
    if (d === undefined) return;
    e.preventDefault();
    nudge(y, d);
    cur = y;
  }
  const guessed = $derived(guessYears.filter((y) => guesses[y] !== null));
  const guessedMinus = $derived(guessed.filter((y) => (guesses[y] ?? 0) < 0).length);
  const realMinus = guessYears.filter((y) => rows[ys.indexOf(y)].ergebnis.v < 0).length;
  const doneYears = guessYears.filter((y) => !isPlan(rows[ys.indexOf(y)].status));
  const planYears = guessYears.filter((y) => isPlan(rows[ys.indexOf(y)].status));
  const realText = `Im Minus sind ${realMinus}${
    doneYears.length
      ? ` (${span(doneYears)} ${doneYears.every((y) => rows[ys.indexOf(y)].status === 'ist') ? 'abgerechnet' : 'vorläufig abgerechnet'}${planYears.length ? `, ${span(planYears)} geplant` : ''})`
      : ' (alle geplant)'
  }.`;

  const selRow = $derived(rows[ys.indexOf(sel)]);
  const plansFor = (y: number) => plans.map((p) => ({ p, v: p.points.find((x) => x.year === y)?.v })).filter((x) => x.v !== undefined);
  import SpotRechenzentrum from './SpotRechenzentrum.svelte';
</script>

<section class="beat scissors" id="takt-4" aria-labelledby="t4">
  <div class="stage">
    <div class="copy">
      {#if phase === 'guess'}
        <h2 id="t4">Plus oder Minus: Wie geht es ab {GUESS_FROM} weiter?</h2>
        <p class="lede">Zeichnen Sie Ihre Schätzung ein, indem Sie für jedes Jahr in die Grafik tippen.</p>
      {:else}
        <h2 id="t4">{headline}</h2>
        <p class="lede">
          {#if guessed.length}Sie haben {guessedMinus} von {guessYears.length} Jahren im Minus geschätzt. {realText}{/if}
          Gezeigt ist das Ergebnis vor dem <Term term="pauschalen Abzug">Die Stadt darf annehmen, dass im Lauf des Jahres nicht alles ausgegeben wird, was eingeplant ist, und diesen Betrag vorab abziehen. Wo gespart wird, steht nicht fest. Im Haushalt heißt das globaler Minderaufwand.</Term>{#if flips.length}. Mit dem Abzug steht {flips.map((r) => `${r.year} bei ${signed(r.nachGMA!.v)}`).join(', ')}{/if}.
          {view === 'ergebnis' ? 'Wie entsteht das Minus?' : 'Die Lücke zwischen den Linien ist das Ergebnis.'}
        </p>
        <Seg
          label="Ansicht"
          options={[
            { id: 'ergebnis', label: 'Ergebnis' },
            { id: 'schere', label: 'Einnahmen und Ausgaben' },
          ]}
          bind:value={view}
        />
        {#if view === 'schere'}
          <dl class="growth">
            <div>
              <dt><span class="key-line out"></span>Ausgaben {first.year}–{YEAR}</dt>
              <dd class="num">{gOut >= 0 ? '+' : '−'}{percent(Math.abs(gOut), 0)}</dd>
            </div>
            <div>
              <dt><span class="key-line in"></span>Einnahmen {first.year}–{YEAR}</dt>
              <dd class="num">{gIn >= 0 ? '+' : '−'}{percent(Math.abs(gIn), 0)}</dd>
            </div>
          </dl>
          <p class="small">
            Die Werte sind ohne Ausgleich der Inflation. Ab {SERIES_BREAK} enthalten sie die Stadtbetriebe <FlagNote flags={breakFlags} compact />. Die Achse beginnt hier bei {mio(B0, 0)}.
          </p>
        {:else}
          <button type="button" class="toggle" aria-pressed={showPlans} onclick={() => (showPlans = !showPlans)}>
            <span class="tick" aria-hidden="true"></span>Was frühere Haushalte geplant hatten
          </button>
        {/if}
      {/if}
    </div>

    <figure class="chart">
      <div class="plot" bind:this={plotEl} bind:clientWidth={w}>
        <svg
          bind:this={svgEl}
          width={W}
          height={H}
          viewBox="0 0 {W} {H}"
          role="group"
          aria-label={phase === 'guess' ? `Ergebnis ${ys[0]}–${ys.at(-1)}. Ab ${GUESS_FROM} Ihre Schätzung.` : `Ergebnis ${ys[0]}–${ys.at(-1)}. Werte in der Tabelle unter der Grafik.`}
          class:drawing={phase === 'guess'}
          onpointerdown={(e) => {
            drawing = true;
            (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
            fromPointer(e);
          }}
          onpointermove={(e) => drawing && phase === 'guess' && fromPointer(e)}
          onpointerup={() => (drawing = false)}
          onpointercancel={() => (drawing = false)}
        >
          <!-- axes: result view fades out, lines view fades in -->
          <g opacity={1 - t} aria-hidden="true">
            {#each ticksA as v (v)}
              <line x1={L} x2={W - R} y1={yA(v)} y2={yA(v)} stroke={v === 0 ? 'var(--ink)' : 'var(--grid)'} stroke-width={v === 0 ? 1.5 : 1} />
              <text x={L - 8} y={yA(v) + 5} text-anchor="end" class="tk">{label(v)}</text>
            {/each}
          </g>
          <g opacity={t} aria-hidden="true">
            {#each ticksB as v (v)}
              <line x1={L} x2={W - R} y1={yB(v)} y2={yB(v)} stroke="var(--grid)" />
              <text x={L - 8} y={yB(v) + 5} text-anchor="end" class="tk">{integer(v / MIO)}</text>
            {/each}
          </g>
          <text x={L - 8} y={T - 12} text-anchor="end" class="tk unit" aria-hidden="true">Mio. €</text>
          {#if B0 > 0}
            <!-- axis break: the lines view does not start at zero -->
            <path d="M{L - 7},{T + ph + 2} l8,-5 M{L - 7},{T + ph + 7} l8,-5" stroke="var(--ink)" stroke-width="1.5" opacity={t} aria-hidden="true" />
          {/if}

          <!-- the guessing zone -->
          {#if phase === 'guess'}
            <rect x={xOf(ys.indexOf(GUESS_FROM)) - band / 2} y={T} width={band * guessYears.length} height={ph} fill="var(--mist)" />
          {/if}

          <!-- the selected year -->
          {#if phase === 'shown'}
            <rect x={xOf(ys.indexOf(sel)) - band / 2} y={T} width={band} height={ph} fill="var(--mist)" />
          {/if}

          <!-- the break -->
          <line x1={xOf(ys.indexOf(SERIES_BREAK)) - band / 2} x2={xOf(ys.indexOf(SERIES_BREAK)) - band / 2} y1={T - 6} y2={T + ph} stroke="var(--ink)" stroke-width="1.5" />

          {#if phase === 'guess'}
            <text x={xOf(ys.indexOf(GUESS_FROM)) - band / 2 + 6} y={T + 18} class="zone" aria-hidden="true">Ihre Schätzung</text>
          {/if}

          <!-- columns: results, morphing into the gap between the lines -->
          {#each rows as r, i (r.year)}
            {@const c = column(r, i)}
            {#if c.h > 0}
              <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={2 + 2 * (1 - t)} {...paint(r.status, c.hue, 1.5)} />
            {/if}
          {/each}

          <!-- earlier plans as faint lines -->
          {#if phase === 'shown' && showPlans && t < 1}
            <g opacity={0.9 * (1 - t)}>
              {#each plans as p (p.budget)}
                {@const pts = p.points.filter((x) => planIndex(x.year) >= 0)}
                <path d={pts.map((x, k) => `${k ? 'L' : 'M'}${xOf(planIndex(x.year))},${yA(x.v)}`).join(' ')} fill="none" stroke="var(--ink-soft)" stroke-width="1.5" />
                {#each pts as x (x.year)}<circle cx={xOf(planIndex(x.year))} cy={yA(x.v)} r="3" fill="var(--ink-soft)" />{/each}
                {@const lastP = pts.at(-1)}
                {#if lastP}<text x={xOf(planIndex(lastP.year)) + 6} y={yA(lastP.v) + 4} class="ghost">{p.budget}</text>{/if}
              {/each}
            </g>
          {/if}

          <!-- the reader's guesses -->
          {#snippet lid(y: number, i: number, g: number | null)}
            {#if g === null}
              <circle cx={xOf(i)} cy={yA(0)} r="11" fill="#fff" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 3" />
              <text x={xOf(i)} y={yA(0) + 5} text-anchor="middle" class="q">?</text>
            {:else}
              <rect x={xOf(i) - bw / 2 - 3} y={Math.min(yA(0), yA(g))} width={bw + 6} height={Math.max(2, Math.abs(yA(g) - yA(0)))} fill="none" stroke="var(--ink)" stroke-width="2.5" rx="2" />
              {#if phase === 'guess'}<circle cx={xOf(i)} cy={yA(g)} r="9" fill="var(--ink)" stroke="#fff" stroke-width="2.5" />{/if}
            {/if}
          {/snippet}
          {#each guessYears as y (y)}
            {@const i = ys.indexOf(y)}
            {@const g = guesses[y]}
            {#if phase === 'guess'}
              <g
                class="handle"
                class:cur={cur === y}
                role="slider"
                tabindex="0"
                aria-label="Ihre Schätzung für {y}, in Millionen Euro"
                aria-valuemin={-M / MIO}
                aria-valuemax={M / MIO}
                aria-valuenow={(g ?? 0) / MIO}
                aria-valuetext={g === null ? 'noch offen' : signed(g, (c) => mio(c, 0))}
                onkeydown={(e) => keyOn(e, y)}
                onfocus={() => (cur = y)}>{@render lid(y, i, g)}</g
              >
            {:else if g !== null && t < 1}
              <g opacity={1 - t} aria-hidden="true">{@render lid(y, i, g)}</g>
            {/if}
          {/each}

          <!-- the two lines -->
          {#if t > 0.5}
            <g opacity={lineK}>
              <path d={line((r) => r.aufwendungen.v)} fill="none" stroke="var(--out)" stroke-width="2.5" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset={1 - lineK} />
              <path d={line((r) => r.ertraege.v)} fill="none" stroke="var(--in)" stroke-width="2.5" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset={1 - lineK} />
              {#each rows as r, i (r.year)}
                <circle cx={xOf(i)} cy={yB(r.aufwendungen.v)} r="4" fill="var(--out)" stroke="#fff" stroke-width="1.5" />
                <circle cx={xOf(i)} cy={yB(r.ertraege.v)} r="4" fill="var(--in)" stroke="#fff" stroke-width="1.5" />
              {/each}
              <text x={xOf(0) - 4} y={yB(Math.max(rows[0].ertraege.v, rows[0].aufwendungen.v)) - 14} class="lname">{rows[0].ertraege.v > rows[0].aufwendungen.v ? 'Einnahmen' : 'Ausgaben'}</text>
              <text x={xOf(0) - 4} y={yB(Math.min(rows[0].ertraege.v, rows[0].aufwendungen.v)) + 24} class="lname">{rows[0].ertraege.v > rows[0].aufwendungen.v ? 'Ausgaben' : 'Einnahmen'}</text>
            </g>
          {/if}

          <!-- marker for the year of the land sale -->
          <path d="M{xOf(ys.indexOf(saleYear))},{T + ph + 4} l5,6 l-5,6 l-5,-6 z" fill="var(--ink)" aria-hidden="true" />

          <!-- years and status -->
          {#each rows as r, i (r.year)}
            {#if !narrow || i % 2 === 0 || r.year === SERIES_BREAK}
              <text x={xOf(i)} y={T + ph + 30} text-anchor="middle" class="yr" class:sel={phase === 'shown' && r.year === sel}>{narrow ? `’${String(r.year).slice(2)}` : r.year}</text>
            {/if}
          {/each}
          <StatusStrip points={rows.map((r, i) => ({ year: r.year, x: xOf(i), status: r.status }))} y={T + ph + 38} {band} />
        </svg>
      </div>

      {#if phase === 'guess'}
        <div class="stepper" role="group" aria-label="Schätzung Jahr für Jahr">
          <span class="grp">
          <button type="button" class="round" aria-label="Jahr davor" disabled={cur === guessYears[0]} onclick={() => (cur = guessYears[Math.max(0, guessYears.indexOf(cur) - 1)])}>‹</button>
          <span class="cur-year">{cur}</span>
          <button type="button" class="round" aria-label="Jahr danach" disabled={cur === guessYears.at(-1)} onclick={() => (cur = guessYears[Math.min(guessYears.length - 1, guessYears.indexOf(cur) + 1)])}>›</button>
          </span>
          <span class="grp">
          <button type="button" class="round" aria-label="Schätzung {cur}: 1 Million weniger" onclick={() => nudge(cur, -1)}>−</button>
          <output class="cur-val">{guesses[cur] === null ? '?' : signed(guesses[cur]!, (c) => mio(c, 0))}</output>
          <button type="button" class="round" aria-label="Schätzung {cur}: 1 Million mehr" onclick={() => nudge(cur, 1)}>+</button>
          </span>
        </div>
        <div class="actions">
          <button type="button" class="go" disabled={!guessed.length} onclick={show}>Auflösen</button>
          <button type="button" class="skip" onclick={show}>Gleich zeigen</button>
        </div>
      {:else}
        <div class="scrub">
          <button type="button" class="round" aria-label="Jahr davor" disabled={sel === ys[0]} onclick={() => (sel = ys[ys.indexOf(sel) - 1])}>‹</button>
          <label class="range"
            ><span class="vh">Jahr wählen</span><input type="range" min={ys[0]} max={ys.at(-1)} step="1" bind:value={sel} aria-valuetext="{sel}, {STATUS_LABEL[selRow.status]}" /></label
          >
          <button type="button" class="round" aria-label="Jahr danach" disabled={sel === ys.at(-1)} onclick={() => (sel = ys[ys.indexOf(sel) + 1])}>›</button>
        </div>
        <div class="readout" bind:this={readout} tabindex="-1" aria-live="polite">
          <p class="r-year"><span class="num">{sel}</span> <StatusTag status={selRow.status} /></p>
          <dl>
            <div class="r-main">
              <dt>{selRow.ergebnis.v < 0 ? 'Minus' : 'Plus'} vor dem pauschalen Abzug</dt>
              <dd><span class="num big">{signed(selRow.ergebnis.v)}</span>{#if selRow.ergebnis.flags.length}<FlagNote flags={selRow.ergebnis.flags} compact />{/if}</dd>
            </div>
            <div><dt><span class="key-line in"></span>Einnahmen</dt><dd><Amount value={selRow.ertraege} /></dd></div>
            <div><dt><span class="key-line out"></span>Ausgaben</dt><dd><Amount value={selRow.aufwendungen} /></dd></div>
            {#if selRow.gma && selRow.gma.v !== 0 && selRow.nachGMA}
              <div><dt>Nach dem pauschalen Abzug</dt><dd><Amount value={selRow.nachGMA} format={(c) => signed(c)} /></dd></div>
            {/if}
            {#if showPlans && view === 'ergebnis'}
              {#each plansFor(sel) as x (x.p.budget)}
                <div class="plan"><dt>Geplant im Haushalt {x.p.budget}</dt><dd>{signed(x.v!)} <SourceLink src={x.p.ref} form="page" /></dd></div>
              {/each}
            {/if}
          </dl>
          <p class="r-src"><SourceLink src={selRow.ergebnis.src} form="short" /> {#each selRow.flags.filter((f) => !selRow.ergebnis.flags.some((g) => g.id === f.id)) as f (f.id)}<FlagNote flags={[f]} compact />{' '}{/each}</p>
        </div>
      {/if}

      <ul class="marks">
        <li><span class="m-break" aria-hidden="true"></span>Ab {SERIES_BREAK}: Stadtbetriebe wieder in der Verwaltung <FlagNote flags={breakFlags} compact /></li>
        {#if kreisYears.length}
          <li><span class="m-kreis" aria-hidden="true"></span>{span(kreisYears)}: Der Kreis hat eine höhere Kreisumlage angekündigt, sie steht nicht im Plan <FlagNote flags={kreisFlags} compact /></li>
        {/if}
        {#if phase === 'shown'}
          <li>
            <span class="m-sale" aria-hidden="true"></span>{saleYear}: Grundstücksverkauf für ein Rechenzentrum <FlagNote flags={saleFlags.filter((f) => f.id === 'rechenzentrum-2028')} compact />
            <SourceLink src={landSale.ref} form="page" />
          </li>
        {/if}
      </ul>
      <StatusKey used={[...new Set(rows.map((r) => r.status))]} />
    </figure>
  </div>

  <SpotRechenzentrum />

  <Fold label="Als Tabelle" kind="table">
    <table>
      <caption>Einnahmen, Ausgaben und Ergebnis je Jahr (im Haushalt: Gesamtergebnisplan)</caption>
      <thead>
        <tr><th>Jahr</th><th class="n">Einnahmen (Erträge)</th><th class="n">Ausgaben (Aufwendungen)</th><th class="n">Ergebnis vor dem pauschalen Abzug</th><th class="n">nach dem Abzug (globaler Minderaufwand)</th><th>Art</th><th>Quelle</th></tr>
      </thead>
      <tbody>
        {#each rows as r (r.year)}
          <tr>
            <td>{r.year}</td>
            <td class="n"><Amount value={r.ertraege} /></td>
            <td class="n"><Amount value={r.aufwendungen} /></td>
            <td class="n"><Amount value={r.ergebnis} format={(c) => signed(c)} /></td>
            <td class="n">{#if r.nachGMA}<Amount value={r.nachGMA} format={(c) => signed(c)} />{/if}</td>
            <td>{STATUS_LABEL[r.status]}</td>
            <td><SourceLink src={r.ergebnis.src} form="short" /> {#each r.flags as f (f.id)}<FlagNote flags={[f]} compact />{' '}{/each}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <table>
      <caption>Was frühere Haushalte für das Ergebnis (vor dem pauschalen Abzug) geplant hatten</caption>
      <thead><tr><th>Haushalt</th>{#each ys.filter((y) => plans.some((p) => p.points.some((x) => x.year === y))) as y (y)}<th class="n">{y}</th>{/each}<th>Quelle</th></tr></thead>
      <tbody>
        {#each plans as p (p.budget)}
          <tr>
            <td>{p.budget}</td>
            {#each ys.filter((y) => plans.some((q) => q.points.some((x) => x.year === y))) as y (y)}
              {@const x = p.points.find((q) => q.year === y)}
              <td class="n">{x ? signed(x.v) : ''}</td>
            {/each}
            <td><SourceLink src={p.ref} form="short" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </Fold>
  <Fold label="Weiterlesen"><ReadingList topic="haushalt-2027" /><ReadingList topic="rechenzentrum" /><ReadingList topic="stadtbetriebe" /></Fold>
  <Fold label="Hinweise zu den Zahlen" kind="notes"><FlagNote flags={allFlags} /></Fold>
</section>

<style>
  .plot {
    width: 100%;
  }
  svg {
    display: block;
    overflow: visible;
    user-select: none;
    -webkit-user-select: none;
  }
  svg.drawing {
    touch-action: none;
    cursor: crosshair;
  }
  .tk {
    font-size: 13px;
    fill: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  .zone {
    font-size: 14px;
    font-weight: 600;
    fill: var(--ink-soft);
    paint-order: stroke;
    stroke: var(--mist);
    stroke-width: 5px;
  }
  .q {
    font: 700 14px var(--sans);
    fill: var(--ink);
    pointer-events: none;
  }
  .yr {
    font-size: 13px;
    fill: var(--ink-soft);
  }
  .yr.sel {
    fill: var(--ink);
    font-weight: 700;
  }
  .ghost {
    font-size: 12px;
    fill: var(--ink-soft);
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 3px;
  }
  .lname {
    font: 700 15px var(--sans);
    fill: var(--ink);
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 4px;
  }
  .handle {
    cursor: ns-resize;
  }
  .handle:focus {
    outline: none;
  }
  .handle:focus-visible circle,
  .handle.cur circle {
    stroke: var(--ink);
    stroke-width: 3;
  }
  .handle:focus-visible rect {
    stroke-width: 4;
  }
  .stepper,
  .scrub {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin: 0.8rem 0 0;
  }
  .round {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    border: 2px solid var(--ink);
    background: var(--paper);
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1;
    cursor: pointer;
    flex: none;
  }
  .round:disabled {
    opacity: 0.3;
    cursor: default;
  }
  .stepper {
    gap: 0.6rem 1.4rem;
  }
  .grp {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .cur-year {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.25rem;
    min-width: 3rem;
    text-align: center;
  }
  .cur-val {
    font-weight: 700;
    font-size: 1.15rem;
    min-width: 4.8rem;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.8rem;
    flex-wrap: wrap;
  }
  .go,
  .skip {
    min-height: 48px;
    padding: 0 1.3rem;
    border-radius: 999px;
    font-weight: 700;
    cursor: pointer;
  }
  .go {
    background: var(--ink);
    color: #fff;
    border: 2px solid var(--ink);
  }
  .go:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  .skip {
    background: none;
    border: 2px solid transparent;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .range {
    flex: 1;
    min-width: 8rem;
    display: flex;
  }
  .range input {
    width: 100%;
    height: 48px;
    accent-color: var(--ink);
    cursor: pointer;
  }
  .readout {
    margin-top: 0.8rem;
    padding: 1rem 0 0.2rem;
    border-top: 3px solid var(--ink);
  }
  .readout:focus {
    outline: none;
  }
  .r-year {
    margin: 0 0 0.4rem;
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .r-year .num {
    font-size: 2rem;
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    gap: 0.6rem 1.4rem;
  }
  dt {
    font-size: 0.95rem;
    color: var(--ink-soft);
  }
  dd {
    margin: 0;
    font-weight: 700;
    font-size: 1.2rem;
  }
  .r-main {
    grid-column: 1 / -1;
  }
  .big {
    font-size: clamp(2.6rem, 8vw, 4.2rem);
    margin-right: 0.4rem;
  }
  .plan dd {
    font-weight: 500;
  }
  .r-src {
    margin: 0.6rem 0 0;
    font-size: 1rem;
  }
  .key-line {
    display: inline-block;
    width: 18px;
    height: 3px;
    vertical-align: middle;
    margin-right: 0.4rem;
    border-radius: 2px;
  }
  .key-line.in {
    background: var(--in);
  }
  .key-line.out {
    background: var(--out);
  }
  .marks {
    list-style: none;
    padding: 0;
    margin: 1rem 0 0.6rem;
    display: grid;
    gap: 0.3rem;
    font-size: 1rem;
  }
  .m-break,
  .m-sale {
    display: inline-block;
    margin-right: 0.5rem;
    vertical-align: middle;
  }
  .m-break {
    width: 2px;
    height: 1.1em;
    background: var(--ink);
  }
  .m-kreis {
    display: inline-block;
    width: 16px;
    height: 10px;
    margin-right: 0.5rem;
    border: 2px dashed var(--out);
    vertical-align: middle;
  }
  .m-sale {
    width: 9px;
    height: 9px;
    background: var(--ink);
    rotate: 45deg;
  }
  .growth {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin: 1.4rem 0 0.4rem;
  }
  .growth dd {
    font-size: clamp(2.4rem, 5vw, 3.6rem);
  }
  .small {
    font-size: 1rem;
    color: var(--ink-soft);
    margin: 0;
  }
  .toggle {
    margin-top: 1rem;
    min-height: 48px;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    border: 0;
    background: none;
    padding: 0;
    cursor: pointer;
    font-weight: 600;
    text-align: left;
  }
  .tick {
    width: 1.4rem;
    height: 1.4rem;
    border: 2px solid var(--ink);
    border-radius: 4px;
    flex: none;
    display: grid;
    place-items: center;
  }
  .toggle[aria-pressed='true'] .tick {
    background: var(--ink);
  }
  .toggle[aria-pressed='true'] .tick::after {
    content: '';
    width: 0.4rem;
    height: 0.7rem;
    border: solid #fff;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -2px;
  }
</style>
