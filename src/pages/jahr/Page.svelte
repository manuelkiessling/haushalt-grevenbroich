<!--
  Entwurf C – Ein Haushaltsjahr. Six beats, each told on a calendar:
  1 the year (and its red days) · 2 who gets which days · 3 where the money comes from · 4 the wandering date
  2019–2030 · 5 the consequences (Dispo, Eigenkapital) · 6 what is built.
  Text per beat: one statement as headline, at most two short sentences; everything else under "Mehr dazu".
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import SiteFooter from '../../lib/SiteFooter.svelte';
  import Amount from '../../lib/Amount.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import { euro, euroExact, mio, percent, signed } from '../../lib/format.ts';
  import { quote, FINANCE_AREA, flagObjects, perCapita, measuresOf, type Flag } from '../../data/site.ts';
  import Calendar, { type Paint } from './Calendar.svelte';
  import TearSheet from './TearSheet.svelte';
  import ModeSwitch from './ModeSwitch.svelte';
  import Shift from './Shift.svelte';
  import Scissors from './Scissors.svelte';
  import Rates from './Rates.svelte';
  import Equity from './Equity.svelte';
  import AreaSheet from './AreaSheet.svelte';
  import Term from './Term.svelte';
  import More from './More.svelte';
  import {
    budgetYear,
    stretches,
    history,
    incomeBands,
    expenseKindBands,
    investments,
    dispo,
    firstRed,
    redCount,
    dateOf,
    shortDate,
    days,
    dec1,
    areaName,
    unitsDays,
    signedPercent,
    YEAR,
    REST_ID,
    MONTHS,
    type Mode,
    type Band,
  } from './data.ts';

  const b = budgetYear();
  const D = b.s.days;
  const { list, byDay, areaDays } = stretches();
  const kinds = expenseKindBands(D);
  const income = incomeBands(b.s.covered);
  const hist = history();
  const inv = investments(b.perDay, 3);
  const dp = dispo();
  const stretchById = new Map(list.map((s) => [s.id, s]));
  const stretchOf = (areaId: string) => stretchById.get(areaDays.get(areaId)!.stretch)!;
  const bandAt = (bands: Band[], i: number) => bands.find((x) => i >= x.start && i < x.start + x.days);
  const longDate = (i: number) => {
    const d = dateOf(YEAR, i);
    return `${d.getDate()}.\u00a0${MONTHS[d.getMonth()]}`;
  };
  const endOf = (x: { start: number; days: number }) => x.start + x.days - 1;
  const monthsFor = (n: number) => Math.min(12, dateOf(YEAR, Math.max(0, n - 1)).getMonth() + 1);

  // beat 1
  const kreis = quote('kreisumlage');
  const kreisNow = kreis.values[String(YEAR)];
  const firstVor = firstRed(b.s, 'vor');
  const firstNach = firstRed(b.s, 'nach');
  const gapHead = perCapita(-b.ergebnis.v, YEAR);
  const expHead = perCapita(b.A.v, YEAR);
  // beat 3
  const taxes = income[0];
  const taxShare = taxes.value.v / b.E.v;
  // beat 4: from which year on every year (without the Minderaufwand) has red days
  const since = (() => {
    let y: number | null = null;
    for (const h of [...hist].reverse()) {
      if (firstRed(h.s, 'vor') === null) break;
      y = h.year;
    }
    return y;
  })();
  const h0 = hist[0];
  const hNow = hist.find((h) => h.year === YEAR)!;
  const growth = (a: number, c: number) => c / a - 1;
  const h2028 = hist.find((h) => h.year === YEAR + 1);
  // beat 5
  const dispoPoints = dp.points.filter((p) => !p.estimate);
  const dLast = dispoPoints.at(-1)!;
  const dEarly = dispoPoints.find((p) => p.date.startsWith(String(YEAR - 3))) ?? dispoPoints[0];
  const dLastDays = unitsDays(dLast.liquiditaetskredite, b.perDay);
  const dEarlyDays = unitsDays(dEarly.liquiditaetskredite, b.perDay);
  const maxBeforeDays = unitsDays(dp.maxBefore.cents, b.perDay);
  const maxNowDays = unitsDays(dp.maxNow.cents, b.perDay);
  const maxBeforeLabel = Object.keys(quote('liquiditaetskredite-hoechstbetrag-bisher').values)[0];
  const dispoValue = { v: dLast.liquiditaetskredite, year: YEAR - 1, src: dLast.src, flags: flagObjects(dLast.flags) };
  const debtFlags: Flag[] = [...new Map(dp.points.flatMap((p) => flagObjects(p.flags)).map((f) => [f.id, f])).values()];
  /** the Ausgleichsrücklage: a verified quote from the draft (the equity sub-rows are balances before the year's result, not used) */
  const reserve = quote('ausgleichsruecklage-2027');
  // beat 6
  /** every measure the page read (measuresOf() reads all of them), flagged ones listed with their flags */
  const invFlagged = measuresOf().filter((m) => m.flags.length);
  const credits = inv.credits.values[String(YEAR)];

  let mode: Mode = $state('vor');
  let view: 'area' | 'kind' = $state('area');
  let phase = $state(0);
  let fill = $state(0);
  let redShown = $state(0);
  let highlight: string | null = $state(null);
  let open: string | null = $state(null);
  let opener: HTMLElement | null = null;

  const red = $derived(firstRed(b.s, mode));
  const redDate = $derived(red === null ? null : dateOf(YEAR, red));

  function pick(id: string) {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    open = id;
  }
  function close() {
    open = null;
    opener?.focus();
  }

  // ------------------------------------------------------------------ the main calendar
  const category = (i: number) => {
    if (view === 'area') {
      const s = stretchOf(byDay[i]);
      return { id: s.id, color: s.color, on: s.on, text: s.start === i ? (s.id === REST_ID ? 'Ü' : s.id) : undefined };
    }
    const k = bandAt(kinds, i)!;
    return { id: k.id, color: k.color, on: k.on, text: undefined };
  };
  function mainPaint(i: number): Paint {
    if (phase < 1 || i >= fill) return { kind: 'empty' };
    const cat = phase >= 2 ? category(i) : null;
    const dim = !!(highlight && cat && cat.id !== highlight);
    if (red !== null && i >= red && i < red + redShown) return { kind: 'red', bar: cat?.color, dim };
    if (mode === 'nach' && redShown > 0 && i >= b.s.covered && i < b.s.covered + b.s.gmaDays) return { kind: 'gma', bar: cat?.color, dim };
    if (!cat) return { kind: 'solid', fill: '#4a525d', on: '#fff' };
    return { kind: 'solid', fill: cat.color, on: cat.on, dim, text: cat.text };
  }
  const mainStarts = $derived(phase < 2 ? [] : view === 'area' ? list.map((s) => s.start) : kinds.map((k) => k.start));
  const mainLabel = $derived(
    `Wandkalender ${YEAR}. ` +
      (view === 'area' ? list.map((s) => `${s.name}: ${days(s.days)}`) : kinds.map((k) => `${k.name}: ${days(k.days)}`)).join('. ') +
      (red === null ? '.' : `. Rot schraffiert ab ${longDate(red)}: ${days(redCount(b.s, mode))}, deren Aufwendungen die Erträge rechnerisch nicht mehr decken.`),
  );

  // ------------------------------------------------------------------ the other calendars
  const incomePaint = (i: number): Paint => {
    const x = bandAt(income, i);
    if (x) return { kind: 'solid', fill: x.color, on: x.on };
    return i < D ? { kind: 'red' } : { kind: 'empty' };
  };
  const dispoPaint = (i: number): Paint => {
    const frame = i === maxBeforeDays - 1 || i === maxNowDays - 1;
    const text = i === maxBeforeDays - 1 ? String(dp.maxBefore.cents / 1e8) : i === maxNowDays - 1 ? String(dp.maxNow.cents / 1e8) : undefined;
    if (i < dEarlyDays) return { kind: 'solid', fill: '#15191e', on: '#fff', frame, text };
    if (i < dLastDays) return { kind: 'solid', fill: '#8d959f', on: '#15191e', frame, text };
    return { kind: 'empty', frame, text };
  };
  const invPaint = (i: number): Paint => {
    const x = bandAt(inv.bands, i);
    return x ? { kind: 'solid', fill: x.color, on: x.on } : { kind: 'empty' };
  };

  // ------------------------------------------------------------------ scroll steps and the one animation
  let steps: HTMLElement[] = $state([]);
  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = (to: number, ms: number, set: (n: number) => void) => {
    if (reduced() || typeof requestAnimationFrame !== 'function') return set(to);
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      set(Math.round(e * to));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  let filling = false;
  let reddening = false;
  $effect(() => {
    if (phase >= 1 && !filling) {
      filling = true;
      animate(D, 2200, (n) => (fill = n));
    }
  });
  $effect(() => {
    if (phase >= 1 && fill >= D && !reddening) {
      reddening = true;
      animate(redCount(b.s, 'vor'), 900, (n) => (redShown = n));
    }
  });
  onMount(() => {
    if (typeof IntersectionObserver !== 'function') {
      phase = 2;
      fill = D;
      redShown = redCount(b.s, 'vor');
      return;
    }
    const seen = new Set<number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = steps.indexOf(e.target as HTMLElement);
          if (e.isIntersecting) seen.add(i);
          else seen.delete(i);
        }
        if (seen.size) phase = Math.max(...seen);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    steps.forEach((s) => s && io.observe(s));
    const after = new IntersectionObserver(([e]) => {
      if (e.boundingClientRect.top < 0) phase = 2;
    });
    const end = document.getElementById('woher');
    if (end) after.observe(end);
    return () => {
      io.disconnect();
      after.disconnect();
    };
  });
</script>

<header class="masthead">
  <a href="../">Zurück zu den Diagrammen</a>
  <span class="brand">Grevenbroichs Haushalt {YEAR}</span>
</header>

<main>
  <div class="story">
    <div class="stage">
      <Calendar year={YEAR} paint={mainPaint} starts={mainStarts} label={mainLabel} onpick={phase >= 2 && view === 'area' ? (i) => pick(stretchOf(byDay[i]).id) : undefined} />
      <p class="cal-note">
        <span class="nw">1 Kästchen = 1/{D} der Aufwendungen = {euro(b.perDay)}</span>
        {#if redShown > 0}<span class="nw"><span class="kred"></span> rechnerisch nicht gedeckt</span>{/if}{#if mode === 'nach' && redShown > 0}<span class="nw"><span class="kgma"></span> nur durch Minderaufwand</span>{/if}
      </p>
    </div>

    <div class="steps">
      <section class="step hero" bind:this={steps[0]}>
        <h1>Ein Jahr Grevenbroich</h1>
        <p class="lead">Die Aufwendungen {YEAR}, gedanklich gleichmäßig auf {D} Tage verteilt. <StatusTag status={b.A.src.s} /></p>
        <p class="model"><strong>Nur ein Modell.</strong> So gibt die Stadt ihr Geld nicht aus: Manches fällt auf einen Schlag an, manches ist gar keine Zahlung. Die Tage machen nur Größen vergleichbar.</p>
        <p class="hint" aria-hidden="true">Scrollen, und das Jahr füllt sich.</p>
      </section>

      <section class="step" bind:this={steps[1]} aria-labelledby="s1">
        <h2 id="s1">{firstVor === null ? 'Die Erträge decken das ganze Jahr' : `Im Modell decken die Erträge das Jahr ab dem ${longDate(firstVor)} nicht mehr`}</h2>
        <div class="yearbox">
        <TearSheet date={redDate} note={mode === 'vor' ? '' : 'mit globalem Minderaufwand'} />
        <dl class="stats">
          <div><dt><Term term="Aufwendungen" /></dt><dd><Amount value={b.A} /><span class="pc">{euro(expHead)} pro Kopf · <SourceLink src={b.A.src} form="page" /></span></dd></div>
          <div><dt><Term term="Erträge" /></dt><dd><Amount value={b.E} /></dd></div>
          <div class="gap">
            <dt>Lücke</dt>
            <dd>
              <Amount value={{ ...b.ergebnis, v: -b.ergebnis.v }} /><span class="pc">{euro(gapHead)} pro Kopf</span>
            </dd>
          </div>
        </dl>
        </div>
        <More>
          <p>
            Mit <Term term="globaler Minderaufwand">globalem Minderaufwand</Term> beträgt die Lücke {mio(-b.nach.v)}. Ein Tag entspricht {euro(b.perDay)} Aufwendungen, pro Kopf {euroExact(b.perHead)}. Die Erträge decken rechnerisch {days(b.s.covered)}. Rot heißt nicht,
            dass die Stadt ab dann nicht mehr zahlt: Sie zahlt weiter, mit Krediten und zulasten des Eigenkapitals.
          </p>
          {#if b.gma.v > 0 && firstNach !== null}
            <p>
              Mit dem globalen Minderaufwand von <Amount value={b.gma} /> bleiben {days(redCount(b.s, 'nach'))} rot, ab dem {longDate(firstNach)}. Das
              Jahresergebnis beträgt dann <Amount value={b.nach} format={(c) => signed(c)} /> statt <Amount value={b.ergebnis} format={(c) => signed(c)} />.
            </p>
            <ModeSwitch bind:mode />
          {/if}
          <p>
            Der Kalender zeigt keinen Kassenstand: Der Ergebnisplan zählt Aufwand und Ertrag eines Jahres, keine Zahlungen. Gerundet ist auf ganze Tage nach dem
            Verfahren der größten Reste (exakt {dec1(b.s.exact.covered)} gedeckt, {dec1(b.s.exact.gma)} Minderaufwand, {dec1(b.s.exact.red)} danach), zusammen genau {D}.
            Die Pro-Kopf-Werte sind zur Veranschaulichung durch {b.pop.value.toLocaleString('de-DE')} Menschen (31.12.{b.pop.year}) geteilt.
          </p>
          <details class="table disclose">
            <summary>Als Tabelle</summary>
            <table>
              <thead><tr><th>Teil des Jahres</th><th>Betrag</th><th>Tage exakt</th><th>im Kalender</th></tr></thead>
              <tbody>
                <tr><th scope="row">gedeckt durch Erträge</th><td><Amount value={b.E} /></td><td>{dec1(b.s.exact.covered)}</td><td>{b.s.covered}</td></tr>
                <tr><th scope="row">globaler Minderaufwand</th><td><Amount value={b.gma} /></td><td>{dec1(b.s.exact.gma)}</td><td>{b.s.gmaDays}</td></tr>
                <tr><th scope="row">danach nicht gedeckt</th><td><Amount value={{ ...b.nach, v: -b.nach.v }} /></td><td>{dec1(b.s.exact.red)}</td><td>{b.s.red}</td></tr>
                <tr><th scope="row">Aufwendungen</th><td><Amount value={b.A} /></td><td>{D}</td><td>{D}</td></tr>
              </tbody>
            </table>
          </details>
        </More>
      </section>

      <section class="step last" bind:this={steps[2]} aria-labelledby="s2">
        <h2 id="s2">Die ersten {list[0].days} Tage gehen an {list[0].short}</h2>
        <p>
          Die nächsten {list[1].days} an {list[1].short}{#if list[1].id === FINANCE_AREA && kreisNow && kreisNow.cents * 2 > list[1].exp}, vor allem an die <Term term="Kreisumlage" />{/if}.
        </p>
        <div class="switch" role="group" aria-label="Kalender einfärben">
          <button type="button" aria-pressed={view === 'area'} onclick={() => (view = 'area')}>nach Aufgabe</button>
          <button type="button" aria-pressed={view === 'kind'} onclick={() => (view = 'kind')}>nach Art</button>
        </div>
        {#if view === 'area'}
          <ul class="legend">
            {#each list as s (s.id)}
              <li>
                <button
                  type="button"
                  onclick={() => pick(s.id)}
                  onmouseenter={() => (highlight = s.id)}
                  onmouseleave={() => (highlight = null)}
                  onfocus={() => (highlight = s.id)}
                  onblur={() => (highlight = null)}
                >
                  <span class="sw" style:background={s.color} style:color={s.on}>{s.id === REST_ID ? 'Ü' : s.id}</span>
                  <span class="nm">{s.short}</span>
                  <span class="dd">{s.days}</span>
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <ul class="legend kinds">
            {#each kinds as k (k.id)}
              <li>
                <span class="sw" style:background={k.color}></span>
                <span class="nm">{#if k.id === 'transfer'}<Term term="Transferaufwendungen" />{:else}{k.name}{/if}</span>
                <span class="dd"><Amount value={k.value} /></span>
              </li>
            {/each}
          </ul>
        {/if}
        <More>
          <p>
            Wählen Sie einen Bereich in der Liste oder ein Kästchen, um ihn im Einzelnen zu sehen. Die Reihenfolge folgt nur der Größe; das Defizit betrifft alle Tage
            gleichermaßen. {#if kreisNow}Die Kreisumlage {YEAR} beträgt {kreisNow.printed} <SourceLink src={kreis.ref} form="short" />, rechnerisch
              {days(Math.round(kreisNow.cents / b.perDay))}.{/if}
          </p>
          <details class="table disclose">
            <summary>Als Tabelle, alle 16 Bereiche</summary>
            {@render areaTable()}
          </details>
          <details class="disclose sub">
            <summary>Weiterlesen: Kreisumlage</summary>
            <ReadingList topic="kreisumlage" heading="Quellen" />
          </details>
        </More>
      </section>
    </div>
  </div>

  <section class="beat" id="woher" aria-labelledby="h3">
    <div class="text">
      <h2 id="h3">Die Steuern decken die Aufwendungen bis zum {longDate(endOf(taxes))}</h2>
      <p class="figure"><Amount value={taxes.value} /> <span class="unit">{percent(taxShare, 0)} der Erträge</span></p>
      <p>Danach folgen {income[1].name}.</p>
      <More>
        <p>
          Die Erträge sind hier in Tagen gemessen: Ein Tag entspricht den Aufwendungen eines Tages. Zusammen reichen sie für {days(b.s.covered)},
          danach beginnen die roten Tage. Gerundet auf ganze Tage nach dem Verfahren der größten Reste.
        </p>
        <details class="table disclose">
          <summary>Als Tabelle</summary>
          <table>
            <thead><tr><th>Ertragsart</th><th>Betrag</th><th>Tage</th><th>Zeitraum</th></tr></thead>
            <tbody>
              {#each income as x (x.id)}
                <tr>
                  <th scope="row">{x.name}</th>
                  <td><Amount value={x.value} /> <SourceLink src={x.value.src} form="page" /></td>
                  <td>{dec1(x.value.v / b.perDay)}</td>
                  <td class="nw">{shortDate(dateOf(YEAR, x.start))} – {shortDate(dateOf(YEAR, endOf(x)))}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </details>
        <details class="disclose sub">
          <summary>Weiterlesen: Grundsteuer und Gewerbesteuer</summary>
          <ReadingList topic="steuern" heading="Quellen" />
        </details>
      </More>
    </div>
    <div class="visual">
      <Calendar year={YEAR} paint={incomePaint} starts={income.map((x) => x.start)} tall={false} label="Ertragskalender {YEAR}: {income.map((x) => `${x.name} ${days(x.days)}`).join(', ')}, danach rot schraffiert." />
      <ul class="legend inline">
        {#each income as x (x.id)}
          <li><span class="sw" style:background={x.color}></span>{x.name} <span class="dd">{x.days}</span>{#if x.value.flags.length}<FlagNote flags={x.value.flags} compact />{/if}</li>
        {/each}
        <li><span class="sw kred-sw"></span>rechnerisch nicht gedeckt <span class="dd">{D - b.s.covered}</span></li>
      </ul>
      <Rates />
    </div>
  </section>

  <section class="beat wide" aria-labelledby="h4">
    <div class="text">
      <h2 id="h4">{since ? `Seit ${since} reichen die Erträge nicht mehr bis Silvester` : 'Mal decken die Erträge das Jahr, mal nicht'}</h2>
      <div class="pair">
        <p class="figure">{signedPercent(growth(h0.A.v, hNow.A.v))}<span class="unit">Aufwendungen</span></p>
        <p class="figure">{signedPercent(growth(h0.E.v, hNow.E.v))}<span class="unit">Erträge</span></p>
      </div>
      <p class="fine">{h0.year} bis {YEAR}{#if h2028 && redCount(h2028.s, 'vor') < 7}. {h2028.year} hilft ein einmaliger Grundstücksverkauf <FlagNote flags={h2028.flags} compact />{/if}.</p>
      <Scissors {hist} />
    </div>
    <div class="visual">
      <ModeSwitch bind:mode label="Ergebnis" />
      <Shift {hist} {mode} />
      <details class="disclose sub">
        <summary>Weiterlesen: Stadtbetriebe und Rechenzentrum</summary>
        <ReadingList topic="stadtbetriebe" heading="Quellen" />
        <ReadingList topic="rechenzentrum" heading="Quellen" />
      </details>
    </div>
  </section>

  <section class="beat" aria-labelledby="h5">
    <div class="text">
      <h2 id="h5">Der <Term term="Liquiditätskredite">Dispo</Term> entspricht den Aufwendungen von {dLastDays} Tagen</h2>
      <p class="figure"><Amount value={dispoValue} /> <span class="unit">{dLast.label}</span></p>
      <p>Erlaubt sind künftig {dp.maxNow.printed} statt {dp.maxBefore.printed}.</p>
    </div>
    <div class="visual">
      <Calendar
        year={YEAR}
        months={monthsFor(maxNowDays)}
        paint={dispoPaint}
        tall={false}
        label="Liquiditätskredite in Tagen: {dEarly.label} {days(dEarlyDays)}, {dLast.label} {days(dLastDays)}; Höchstbetrag {dp.maxBefore.printed} = {days(maxBeforeDays)}, {dp.maxNow.printed} = {days(maxNowDays)}."
      />
      <ul class="legend inline">
        <li><span class="sw" style:background="#15191e"></span>{dEarly.label}: {days(dEarlyDays)}</li>
        <li><span class="sw" style:background="#8d959f"></span>{dLast.label}: {days(dLastDays)}</li>
        <li><span class="sw framed"></span>Höchstbetrag bisher und ab {YEAR}</li>
      </ul>
      <p class="fine"><Term term="Bezugsgröße" />: 1 Kästchen = Aufwendungen eines Tages {YEAR}</p>
      <More label="Mehr zum Dispo">
        <p>„{dp.maxBefore.verbatim}“ „{dp.maxNow.verbatim}“ <SourceLink src={dp.maxNow.ref} form="short" /></p>
        <details class="table disclose">
          <summary>Als Tabelle</summary>
          <table>
            <thead><tr><th>Stichtag</th><th>Liquiditätskredite</th><th>in Tagen</th><th>Investitionskredite</th></tr></thead>
            <tbody>
              {#each dp.points as p (p.date)}
                <tr>
                  <th scope="row">{p.label}</th>
                  <td>{mio(p.liquiditaetskredite)} <SourceLink src={p.src} form="page" />{#if p.flags.length}<FlagNote flags={flagObjects(p.flags)} compact />{/if}</td>
                  <td>{p.estimate ? '–' : unitsDays(p.liquiditaetskredite, b.perDay)}</td>
                  <td>{mio(p.investitionskredite)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </details>
        {#if debtFlags.length}<p class="fine">Markierungen: <FlagNote flags={debtFlags} compact /></p>{/if}
        <p class="fine">Höchstbetrag bisher: {dp.maxBefore.printed} ({maxBeforeLabel.replace('-', '–')}).</p>
      </More>
      <h3>Das <Term term="Eigenkapital" /> schrumpft</h3>
      <p class="reserve">
        <span title="„{reserve.verbatim}“">Die <Term term="Ausgleichsrücklage" /> ist seit Anfang {YEAR} leer.</span>
        <SourceLink src={reserve.ref} form="short" />
      </p>
      <Equity />
    </div>
  </section>

  <section class="beat" aria-labelledby="h6">
    <div class="text">
      <h2 id="h6">{YEAR} will die Stadt <span class="nw">{mio(inv.total.v)}</span> investieren</h2>
      <p class="figure">{inv.units} Tage <span class="unit">gemessen in Aufwendungen eines Tages</span></p>
      <p>
        {#if credits}{credits.printed} sollen Kredite decken.{/if}
        <Term term="Investitionen">Was zählt dazu?</Term>
      </p>
      <More label="Mehr zu den Investitionen">
        <p>
          Investitionsauszahlungen laut Finanzplan: <Amount value={inv.total} source />. {#if credits}Kreditaufnahme: „{inv.credits.verbatim}“
            <SourceLink src={inv.credits.ref} form="short" />.{/if}
        </p>
        <details class="table disclose">
          <summary>Als Tabelle, die größten 15 Maßnahmen</summary>
          <table>
            <thead><tr><th>Maßnahme</th><th>Auszahlung {YEAR}</th></tr></thead>
            <tbody>
              {#each inv.all.slice(0, 15) as m (m.produkt + m.name)}
                <tr><th scope="row">{m.name}</th><td class="nw">{mio(m.out[YEAR])} <SourceLink src={m.ref} form="page" /></td></tr>
              {/each}
            </tbody>
          </table>
        </details>
        <p class="fine">Markierungen bei einzelnen Maßnahmen:</p>
        <ul class="flaglist">
          {#each invFlagged as m (m.produkt + m.name)}<li>{m.name} <FlagNote flags={flagObjects(m.flags)} compact /></li>{/each}
        </ul>
        <details class="disclose sub">
          <summary>Weiterlesen: Gesamtschule</summary>
          <ReadingList topic="gesamtschule" heading="Quellen" />
        </details>
      </More>
    </div>
    <div class="visual">
      <Calendar
        year={YEAR}
        months={monthsFor(inv.units)}
        paint={invPaint}
        starts={inv.bands.map((x) => x.start)}
        tall={false}
        label="Investitionen in Tagen: {inv.bands.map((x) => `${x.name} ${days(x.days)}`).join(', ')}."
      />
      <ul class="legend rows">
        {#each inv.bands as x (x.id)}
          <li><span class="sw" style:background={x.color}></span><span>{x.name}</span> <span class="dd"><Amount value={x.value} /></span></li>
        {/each}
      </ul>
    </div>
  </section>

  <section class="beat closing" aria-labelledby="h7">
    <div class="text">
      <h2 id="h7">Weiterlesen</h2>
    </div>
    <div class="visual">
      <ReadingList topic="haushalt-2027" heading="Zum Entwurf {YEAR}" />
    </div>
  </section>
</main>

<div class="footer">
  <SiteFooter />
</div>

{#if open}
  {#key open}
    <AreaSheet id={open} {list} {areaDays} perDay={b.perDay} onclose={close} onpick={(id) => (open = id)} />
  {/key}
{/if}

{#snippet areaTable()}
  <div class="scroll">
    <table class="areas">
      <thead>
        <tr><th>Bereich</th><th>Aufwendungen {YEAR}</th><th>Tage exakt</th><th>im Kalender</th></tr>
      </thead>
      <tbody>
        {#each list as s (s.id)}
          {#each s.areas as a (a.area.id)}
            <tr>
              <th scope="row">
                <button type="button" class="arealink" onclick={() => pick(a.area.id)}>
                  <span class="sw small" style:background={s.color}></span>{a.area.id}
                  {areaName(a.area)}
                </button>
              </th>
              <td class="nw"><Amount value={a.exp} /> <SourceLink src={a.exp.src} form="page" /></td>
              <td>{dec1(a.exp.v / b.perDay)}</td>
              <td>{a.days}</td>
            </tr>
          {/each}
        {/each}
        <tr class="sum"><th scope="row">Zusammen</th><td class="nw"><Amount value={b.A} /> <SourceLink src={b.A.src} form="page" /></td><td>{D}</td><td>{D}</td></tr>
      </tbody>
    </table>
  </div>
{/snippet}

<style>
  .masthead {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    max-width: 90rem;
    margin: 0 auto;
    padding: 0.4rem 1.5rem;
    border-bottom: 1.5px solid var(--ink);
    font-size: 1rem;
  }
  .masthead a {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
  }
  .brand {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    font-size: 1.15rem;
  }
  main {
    max-width: 90rem;
    margin: 0 auto;
    padding: 0 1.5rem;
  }
  .story {
    display: grid;
    grid-template-columns: minmax(19rem, 25rem) minmax(0, 1fr);
    grid-template-areas: 'steps stage';
    column-gap: clamp(2rem, 4vw, 4rem);
    align-items: start;
  }
  .steps {
    grid-area: steps;
  }
  .stage {
    grid-area: stage;
    position: sticky;
    top: 0;
    padding: 1.25rem 0 0.5rem;
    background: var(--paper);
    z-index: 2;
  }
  .step {
    min-height: 95svh;
    padding: 2.5rem 0 3rem;
  }
  .step.hero {
    min-height: 75svh;
  }
  h1 {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
    font-size: clamp(3rem, 6vw, 4.6rem);
    line-height: 0.95;
    margin: 0 0 1rem;
  }
  h2 {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    font-size: clamp(1.9rem, 3.2vw, 2.6rem);
    line-height: 1.05;
    margin: 0 0 1rem;
  }
  h3 {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    font-size: 1.6rem;
    margin: 2rem 0 0.6rem;
  }
  .lead {
    font-size: 1.3rem;
    line-height: 1.45;
  }
  .model {
    margin: 1rem 0 0;
    padding: 0.7rem 0.9rem;
    border-left: 4px solid currentColor;
    background: color-mix(in srgb, currentColor 7%, transparent);
    font-size: 1.02rem;
    line-height: 1.45;
    max-width: 34em;
  }
  .hint {
    margin-top: 2rem;
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.2rem;
    color: var(--ink-soft);
    border-top: 1.5px solid var(--ink);
    padding-top: 0.5rem;
    display: inline-block;
  }
  .fine {
    font-size: 1rem;
    color: var(--ink-soft);
  }
  .cal-note {
    font-size: 0.95rem;
    color: var(--ink-soft);
    margin: 0.5rem 0 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
  }
  .kred,
  .kgma,
  .kred-sw {
    display: inline-block;
    width: 1.1rem;
    height: 0.8rem;
    background: repeating-linear-gradient(45deg, var(--red) 0 2px, #fff 2px 4.5px);
    outline: 1.5px solid var(--red);
    outline-offset: -1.5px;
  }
  .kgma {
    background: repeating-linear-gradient(45deg, #5b636e 0 1px, #fff 1px 4.5px);
    outline-color: #5b636e;
  }
  /* beat 1: the numbers of the year */
  .stats {
    margin: 1.5rem 0 0;
  }
  .cal-note .nw {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .stats > div {
    display: grid;
    grid-template-columns: 7.5rem 1fr;
    gap: 0.5rem;
    padding: 0.45rem 0;
    border-top: 1px solid var(--rule);
  }
  .stats dt {
    font-size: 1rem;
    padding-top: 0.35rem;
  }
  .stats dd {
    margin: 0;
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 1.7rem;
    font-weight: 600;
    line-height: 1.15;
  }
  .stats .gap dd {
    font-weight: 700;
  }
  .pc {
    display: block;
    font-family: 'Barlow', sans-serif;
    font-size: 0.95rem;
    font-weight: 400;
    color: var(--ink-soft);
  }
  .stats :global(.source) {
    display: block;
    font-family: 'Barlow', sans-serif;
    font-weight: 400;
  }
  /* beat 2 */
  .switch {
    display: inline-grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5px;
    background: var(--ink);
    border: 1.5px solid var(--ink);
    margin: 0.25rem 0 1rem;
  }
  .switch button {
    font: inherit;
    font-size: 1rem;
    min-height: 44px;
    padding: 0.3rem 1rem;
    border: 0;
    background: #fff;
    color: var(--ink);
    cursor: pointer;
  }
  .switch button[aria-pressed='true'] {
    background: var(--ink);
    color: #fff;
    font-weight: 600;
  }
  .legend {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: 1fr;
    border-top: 1px solid var(--rule);
  }
  .legend button,
  .legend.kinds li {
    font: inherit;
    width: 100%;
    min-height: 44px;
    display: grid;
    grid-template-columns: 2.2rem 1fr auto;
    column-gap: 0.6rem;
    align-items: center;
    text-align: left;
    padding: 0.25rem 0.3rem;
    border: 0;
    border-bottom: 1px solid var(--rule);
    background: #fff;
    color: var(--ink);
    cursor: pointer;
  }
  .legend.kinds li {
    cursor: default;
  }
  .legend button:hover {
    background: #f1f3f5;
  }
  .legend .sw {
    width: 2.2rem;
    height: 1.7rem;
    display: grid;
    place-items: center;
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
    font-size: 1.05rem;
  }
  .legend .nm {
    line-height: 1.2;
  }
  .legend .dd {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    font-size: 1.15rem;
  }
  .legend.inline {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 1.1rem;
    border: 0;
    margin: 0.6rem 0 1.2rem;
    font-size: 0.95rem;
  }
  .legend.inline li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .legend.inline .sw {
    width: 1rem;
    height: 1rem;
    flex: none;
  }
  .legend.inline .sw.framed {
    border: 2.5px solid var(--ink);
    background: #fff;
  }
  .legend.rows {
    border: 0;
    margin: 0.6rem 0 1.2rem;
    font-size: 0.95rem;
  }
  .legend.rows li {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr) auto;
    column-gap: 0.6rem;
    align-items: baseline;
    padding: 0.3rem 0;
    border-bottom: 1px solid var(--rule);
  }
  .legend.rows .sw {
    width: 1rem;
    height: 1rem;
    align-self: center;
  }
  .legend.rows .dd {
    font-size: 1.05rem;
    white-space: nowrap;
    text-align: right;
  }
  .legend.inline .dd {
    font-size: 1.05rem;
  }
  .reserve {
    margin: 0 0 1rem;
    padding-left: 0.7rem;
    border-left: 4px solid var(--ink);
    font-weight: 600;
  }
  .reserve :global(.source) {
    font-weight: 400;
  }
  /* beats 3–6 */
  .beat {
    display: grid;
    grid-template-columns: minmax(19rem, 25rem) minmax(0, 1fr);
    column-gap: clamp(2rem, 4vw, 4rem);
    align-items: start;
    padding: 3.5rem 0 2.5rem;
    border-top: 1.5px solid var(--ink);
  }
  .beat.wide {
    grid-template-columns: minmax(19rem, 30rem) minmax(0, 1fr);
  }
  .text {
    position: sticky;
    top: 1rem;
  }
  .figure {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: clamp(2.4rem, 5vw, 3.4rem);
    font-weight: 700;
    line-height: 1;
    margin: 0 0 0.8rem;
  }
  .figure .unit {
    display: block;
    font-family: 'Barlow', sans-serif;
    font-size: 1rem;
    font-weight: 400;
    color: var(--ink-soft);
    margin-top: 0.3rem;
  }
  .pair {
    display: flex;
    gap: 2.5rem;
  }
  details.sub {
    margin-top: 0.5rem;
  }
  details.sub > summary,
  details.table > summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    font-weight: 600;
    font-size: 1rem;
  }
  .flaglist {
    list-style: none;
    padding: 0;
    margin: 0 0 0.75rem;
  }
  .flaglist li {
    padding: 0.2rem 0;
  }
  .scroll {
    overflow-x: auto;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    font-size: 1rem;
  }
  th,
  td {
    text-align: left;
    vertical-align: top;
    padding: 0.4rem 0.6rem 0.4rem 0;
    border-bottom: 1px solid var(--rule);
  }
  thead th {
    font-weight: 600;
    border-bottom: 1.5px solid var(--ink);
  }
  tbody th {
    font-weight: 400;
  }
  .sum th,
  .sum td {
    font-weight: 700;
    border-top: 1.5px solid var(--ink);
  }
  .nw {
    white-space: nowrap;
  }
  .sw.small {
    display: inline-block;
    width: 0.9rem;
    height: 0.9rem;
    margin-right: 0.45rem;
    vertical-align: -0.05em;
  }
  .arealink {
    font: inherit;
    color: var(--link);
    text-decoration: underline;
    text-underline-offset: 0.15em;
    background: none;
    border: 0;
    padding: 0.3rem 0;
    min-height: 44px;
    text-align: left;
    cursor: pointer;
  }
  .footer {
    max-width: 90rem;
    margin: 3rem auto 0;
    padding: 1.5rem 1.5rem 3rem;
    border-top: 1.5px solid var(--ink);
  }
  @media (max-width: 1099px) {
    .story,
    .beat,
    .beat.wide {
      grid-template-columns: minmax(0, 1fr);
    }
    .story {
      grid-template-areas: 'stage' 'steps';
    }
    .steps,
    .text {
      max-width: 40rem;
    }
    .text {
      position: static;
    }
    .stage {
      padding-top: 0.5rem;
      border-bottom: 1px solid var(--rule);
    }
    .step {
      min-height: 70svh;
    }
    .visual {
      margin-top: 1rem;
    }
  }
  @media (max-width: 600px) {
    main,
    .masthead {
      padding-left: 1rem;
      padding-right: 1rem;
    }
    .step {
      padding-top: 1.5rem;
    }
    .beat {
      padding-top: 2.5rem;
    }
    .legend:not(.inline):not(.kinds):not(.rows) {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      column-gap: 0.75rem;
    }
    .legend li {
      min-width: 0;
    }
    .legend button {
      grid-template-columns: 1.8rem minmax(0, 1fr) auto;
      column-gap: 0.4rem;
      font-size: 0.9rem;
      padding: 0.2rem 0.1rem;
    }
    .legend .nm {
      hyphens: auto;
      overflow-wrap: anywhere;
    }
    .legend .sw {
      width: 1.8rem;
    }
    .yearbox {
      display: grid;
      grid-template-columns: 9.5rem minmax(0, 1fr);
      gap: 1rem;
      align-items: start;
    }
    .yearbox :global(.sheet .day) {
      font-size: 4.6rem;
    }
    .yearbox :global(.sheet .month) {
      font-size: 1.6rem;
    }
    .yearbox .stats {
      margin: 0;
    }
    .yearbox .stats > div {
      grid-template-columns: 1fr;
      gap: 0;
    }
    .yearbox .stats dt {
      padding-top: 0;
    }
    .yearbox .stats dd {
      font-size: 1.45rem;
    }
  }
</style>
