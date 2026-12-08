<!--
  Entwurf A: Die Haushaltsstraße. The budget as a street: every window is one million euros of Aufwendungen, lit
  where Erträge cover it; the Erträge stand at the start of the street in the same units. The picture carries
  proportions only. Six beats along the street; the picture tells, the text labels. Everything else on request.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { site, type Value, type Flag } from '../../data/site.ts';
  import Amount from '../../lib/Amount.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import SourceLink from '../../lib/SourceLink.svelte';
  import ReadingList from '../../lib/ReadingList.svelte';
  import SiteFooter from '../../lib/SiteFooter.svelte';
  import { mio, euro, integer, percent, signed } from '../../lib/format.ts';
  import { unitsOf } from '../../lib/scale.ts';
  import Street, { type Mode } from './Street.svelte';
  import { INCOME_KEY } from './street.ts';
  import type { Look } from './Units.svelte';
  import HouseDialog from './HouseDialog.svelte';
  import Bars from './Bars.svelte';
  import Units from './Units.svelte';
  import Scissors from './Scissors.svelte';
  import Gauge from './Gauge.svelte';
  import Equity from './Equity.svelte';
  import IncomeBar from './IncomeBar.svelte';
  import Term from './Term.svelte';
  import {
    UNIT,
    YEAR,
    HOUSE_YEARS,
    ALL_YEARS,
    STRUCTURE_BREAK,
    SALE_YEAR,
    houses,
    houseByKey,
    years,
    now,
    pop,
    perHead,
    incomeRows,
    expenseRows,
    incomeFinance,
    incomeHouses,
    ratesNow,
    ratesBefore,
    equityValues,
    qAusgleich,
    debtKnown,
    debtEstimate,
    liquidity,
    debtYear,
    investCredit,
    qMax,
    qMaxBefore,
    qInvestKredit,
    qKreisumlage,
    qHzE,
    qSale,
    investNow,
    measureCount,
    investRef,
    investFlags,
    biggestMeasure,
    measureValue,
    plannedFor,
    allReadFlags,
    type House,
  } from './model.ts';
  import { taxRates } from '../../data/site.ts';

  /* ---------- what the story says, computed ---------- */
  const winNow = (h: House, y = YEAR) => years[y].counts?.[h.key] ?? 0;
  const darkNow = now.gmaWin + now.reserve;
  const top3 = [...houses].sort((a, b) => b.years[YEAR].aufw.v - a.years[YEAR].aufw.v).slice(0, 3);
  const top3Share = top3.reduce((t, h) => t + h.years[YEAR].aufw.v, 0) / now.aufw.v;
  const biggestKind = expenseRows[0];
  const taxes = incomeRows[0];
  const first = ALL_YEARS[0];
  const growth = (a: Value, b: Value) => b.v / a.v - 1;
  const growA = growth(years[first].aufw, now.aufw);
  const growE = growth(years[first].ertr, now.ertr);
  const deficitSince = (() => {
    let y = YEAR;
    while (years[y - 1] && years[y - 1].nachGMA.v < 0) y--;
    return y;
  })();
  const eqNow = equityValues.find((e) => e.year === YEAR)!;
  const eqFirst = equityValues[0];
  const eqLast = equityValues.at(-1)!;
  const liqLast = debtKnown.at(-1)!;
  const maxKey = Object.keys(qMax.values)[0];
  const beforeKey = Object.keys(qMaxBefore.values)[0];
  const maxNew = qMax.values[maxKey].cents;
  const maxOld = qMaxBefore.values[beforeKey].cents;
  const rateHistory = taxRates();
  const rateMax = Math.ceil(Math.max(...rateHistory.map((r) => Math.max(r.grundsteuerB, r.gewerbesteuer))) / 100) * 100;
  /** keep "54 %" together in headlines */
  const nb = (t: string) => t.replace(/ (%|€|Mio\.)/g, '\u00a0$1');
  const rises = (a: number, b: number) => (b > a ? 'steigen' : b < a ? 'sinken' : 'bleiben');
  const investValue: Value = { v: investNow, year: YEAR, src: { ...investRef, s: now.status }, flags: [] };
  const firstThen = (h: House) => winNow(h, HOUSE_YEARS[0]);

  /* ---------- the scroll story ---------- */
  interface StepState {
    mode: Mode;
    focus: string[] | null;
    scaffolds?: boolean;
    income?: boolean;
    travel?: boolean;
    counts?: boolean;
  }
  const STEPS: StepState[] = [
    { mode: 'gap', focus: null },
    { mode: 'gap', focus: top3.map((h) => h.key), counts: true },
    { mode: 'gap', focus: [INCOME_KEY], income: true, counts: true },
    { mode: 'gap', focus: null, travel: true },
    { mode: 'split', focus: null },
    { mode: 'split', focus: null },
    { mode: 'gap', focus: null, scaffolds: true },
  ];
  let active = $state(0);
  const st = $derived(STEPS[active]);

  function step(node: HTMLElement, i: number) {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (active = i)), { rootMargin: '-64% 0px -35% 0px' });
    io.observe(node);
    return { destroy: () => io.disconnect() };
  }

  /* ---------- beat 4: scrolling (or tapping) through the years ---------- */
  let ty = $state(HOUSE_YEARS[0]);
  const tst = $derived(years[ty]);
  let travelEl: HTMLElement;
  let lastIdx = -1;
  onMount(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (!travelEl) return;
        const r = travelEl.getBoundingClientRect();
        const span = r.height - innerHeight * 0.5;
        if (span <= 0) return;
        const p = Math.min(1 - 1e-9, Math.max(0, (innerHeight * 0.5 - r.top) / span));
        const idx = Math.floor(p * HOUSE_YEARS.length);
        if (idx !== lastIdx) {
          lastIdx = idx;
          ty = HOUSE_YEARS[idx];
        }
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  });
  const pickYear = (y: number) => {
    if (HOUSE_YEARS.includes(y)) ty = y;
  };
  const stageYear = $derived(st.travel ? ty : YEAR);

  /* ---------- the house dialog ---------- */
  let open = $state<House | null>(null);
  let returnTo: HTMLElement | null = null;
  function openHouse(key: string) {
    returnTo = document.activeElement as HTMLElement | null;
    open = houseByKey(key);
  }
  $effect(() => {
    if (!open && returnTo) {
      returnTo.focus?.();
      returnTo = null;
    }
  });

  /* ---------- stage size ---------- */
  let narrow = $state(true);
  onMount(() => {
    const mq = window.matchMedia?.('(min-width: 960px)');
    const upd = () => (narrow = !mq?.matches);
    upd();
    mq?.addEventListener?.('change', upd);
    return () => mq?.removeEventListener?.('change', upd);
  });

  const legendFor = (s: StepState) => {
    if (s.income) return [{ look: 'inc0' as Look, text: `1 Kästchen = ${mio(UNIT, 0)}` }];
    const l: Array<{ look: Look; text: string }> = [{ look: 'lit', text: 'gedeckt' }];
    if (s.mode === 'gap') l.push({ look: 'dark', text: 'nicht gedeckt' });
    if (s.mode === 'split') l.push({ look: 'gma', text: 'Minderaufwand' }, { look: 'res', text: 'zulasten Eigenkapital' });
    if (s.scaffolds) l.push({ look: 'bay', text: 'Investition' });
    return l;
  };
  const breakFlag = site.flags['stadtbetriebe-strukturbruch'];
  const saleFlag = site.flags['rechenzentrum-2028'];
  const pageFlags: Flag[] = allReadFlags();
</script>

<a class="skip" href="#haeuser">Zu den Häusern springen</a>
<header class="top">
  <a href="../">Zurück zu den Diagrammen</a>
</header>

<main>
  <section class="scrolly" aria-label="Die Straße im Jahr {YEAR}">
    <div class="stage">
      <Street
        year={stageYear}
        mode={st.mode}
        focus={st.focus}
        scaffolds={!!st.scaffolds}
        reserveScaffolds
        tagCounts={!!st.counts}
        tags={narrow ? 'focus' : 'all'}
        padTop={narrow ? 78 : 150}
        intro
        label="Die Haushaltsstraße {stageYear}: Am Anfang eine Säule mit den Erträgen, dann {houses.length} Häuser mit zusammen {years[stageYear].n} Fenstern. Ein Kästchen steht für {mio(UNIT, 0)}. Helle Fenster sind durch Erträge gedeckt, dunkle nicht. Die Zahlen stehen in den Tabellen unter „Mehr dazu“."
        onopen={openHouse}
      />
      <div class="keyfig" aria-live="polite">
        {#if active === 0}
          <p class="big"><Amount value={now.ergebnis} format={(c) => signed(c)} /></p>
          <p class="cap">Fehlbetrag {YEAR} <StatusTag status={now.status} /></p>
        {:else if active === 1}
          <p class="big">{percent(top3Share, 0)}</p>
          <p class="cap">aller Fenster in drei Häusern</p>
        {:else if active === 2}
          <p class="big"><Amount value={taxes.value} /></p>
          <p class="cap">Steuern {YEAR}, {percent(taxes.value.v / now.ertr.v, 0)} der Erträge</p>
        {:else if active === 3}
          <p class="big">{ty} <span class="res"><Amount value={tst.nachGMA} format={(c) => signed(c)} /></span></p>
          <p class="cap">Jahresergebnis <StatusTag status={tst.status} /></p>
        {:else if active === 4}
          <p class="big"><Amount value={eqNow} /></p>
          <p class="cap">Eigenkapital Ende {YEAR}</p>
        {:else if active === 5}
          <p class="big"><Amount value={liquidity(liqLast)} /></p>
          <p class="cap">Liquiditätskredite {liqLast.label}</p>
        {:else}
          <p class="big"><Amount value={investValue} /></p>
          <p class="cap">Investitionen {YEAR}</p>
        {/if}
      </div>
      <ul class="legend" aria-label="Legende">
        {#each legendFor(st) as l (l.look)}
          <li><Units count={1} look={l.look} size={11} /><span>{l.text}</span></li>
        {/each}
      </ul>
    </div>

    <div class="steps">
      <!-- 1: the year at a glance -->
      <section class="step first" use:step={0}>
        <h1>Die Haushalts&shy;straße</h1>
        <h2>{YEAR} sind {darkNow} Fenster nicht gedeckt</h2>
        <p>
          Jedes Fenster steht für {mio(UNIT, 0)} <Term word="Aufwendungen">Der Werteverbrauch eines Jahres: Personal, Sach- und Dienstleistungen, Transfers wie Sozialleistungen und Umlagen, dazu der Wertverlust von Gebäuden und Anlagen. Mehr im <a href="../kleingedrucktes/">Kleingedruckten</a>.</Term>.
          Helle Fenster sind von <Term word="Erträgen">Was der Stadt in einem Jahr zusteht: Steuern, Zuwendungen, Gebühren und anderes. Sie stehen links als Säule, im selben Maß.</Term> gedeckt, dunkle nicht.
        </p>
        <p class="percap"><b>{euro(perHead(now.aufw.v))}</b> pro Kopf, davon <b>{euro(perHead(-now.ergebnis.v))}</b> ungedeckt</p>
        <details class="more">
          <summary>Mehr dazu</summary>
          <p>
            Aufwendungen <Amount value={now.aufw} status /> <SourceLink src={now.aufw.src} form="short" />, Erträge <Amount value={now.ertr} />. Es fehlen
            <Amount value={now.ergebnis} format={(c) => signed(c)} />; nach dem globalen Minderaufwand <Amount value={now.nachGMA} format={(c) => signed(c)} />. Pro Kopf gerechnet
            mit {integer(pop.value)} Menschen (Ende {pop.year}); niemand zahlt das selbst.
          </p>
          <p>
            Das Bild zeigt nur Größenverhältnisse: Erträge sind nicht für bestimmte Aufgaben reserviert. Welche Fenster dunkel bleiben, sagt der Haushalt deshalb nicht; wir
            verteilen sie nach einem festen Zufallsmuster. Der Haushalt {YEAR} ist ein Entwurf, eingebracht am 3. Dezember 2026 und noch nicht beschlossen.
          </p>
          <details class="table">
            <summary>Als Tabelle: alle Häuser {YEAR}</summary>
            <div class="tablewrap">
              <table>
                <thead><tr><th>Haus (Produktbereich)</th><th class="n">Fenster</th><th class="n">Aufwendungen</th></tr></thead>
                <tbody>
                  {#each houses as h (h.key)}
                    <tr>
                      <td>{h.name}{#if h.areas.length > 1}<br /><span class="muted">{h.areas.map((a) => a.name).join(', ')}</span>{/if}</td>
                      <td class="n">{winNow(h)}</td>
                      <td class="n"><Amount value={h.years[YEAR].aufw} format={(c) => mio(c, 2)} /> <SourceLink src={h.years[YEAR].aufw.src} form="page" /></td>
                    </tr>
                  {/each}
                  <tr class="sum"><td>Ganze Straße</td><td class="n">{now.n}</td><td class="n"><Amount value={now.aufw} format={(c) => mio(c, 2)} /></td></tr>
                </tbody>
              </table>
            </div>
            <p class="small">
              Gerundet auf ganze Fenster nach dem Verfahren der größten Reste, damit die Häuser zusammen genau die Fenster der Straße ergeben. Aufwendungen je Bereich vor internen Verrechnungen.
            </p>
          </details>
          <ReadingList topic="haushalt-2027" heading="Weiterlesen" />
        </details>
      </section>

      <!-- 2: where the money goes -->
      <section class="step" use:step={1}>
        <h2>Drei Häuser haben {nb(percent(top3Share, 0))} aller Fenster</h2>
        <p>
          {top3.slice(0, -1).map((h) => h.name).join(', ')} und {top3.at(-1)!.name}. Größter Block nach Art:
          {biggestKind.label}, <Amount value={biggestKind.value} />.
        </p>
        <button type="button" class="action" onclick={() => openHouse(top3[0].key)}>Ins Haus schauen: {top3[0].short}</button>
        <details class="more">
          <summary>Mehr dazu</summary>
          <p>
            Im größten Haus stehen vor allem {top3[0].products[0]?.name} ({top3[0].products[0]?.windows} Fenster) und {top3[0].products[1]?.name} ({top3[0].products[1]?.windows}).
            {HOUSE_YEARS[0]} hatte es {firstThen(top3[0])} Fenster.
          </p>
          <blockquote><p>„{qHzE.verbatim}“</p><footer><SourceLink src={qHzE.ref} form="short" /></footer></blockquote>
          <p>Die Finanzwirtschaft bezahlt vor allem die Kreisumlage an den Rhein-Kreis Neuss:</p>
          <blockquote><p>„{qKreisumlage.verbatim}“</p><footer><SourceLink src={qKreisumlage.ref} form="short" /></footer></blockquote>
          <h3>Aufwendungen {YEAR} nach Art</h3>
          <Bars label="Aufwendungen nach Art" rows={expenseRows.map((r) => ({ key: r.row, label: r.label, value: r.value }))} status={false} />
          <ReadingList topic="kreisumlage" heading="Weiterlesen" />
        </details>
      </section>

      <!-- 3: where it comes from -->
      <section class="step" use:step={2}>
        <h2>Steuern decken {nb(percent(taxes.value.v / now.aufw.v, 0))} der Aufwendungen</h2>
        <IncomeBar />
        <p class="small muted">Erträge {YEAR} nach Art, wie die Säule am Anfang der Straße</p>
        <p>Die <Term word="Hebesätze">Der Hebesatz bestimmt, wie hoch Grundsteuer und Gewerbesteuer in einer Stadt sind. Der Rat legt ihn fest.</Term> sollen {rises(ratesBefore.grundsteuerB, ratesNow.grundsteuerB)}:</p>
        <div class="gauges">
          <Gauge
            max={rateMax}
            needles={rateHistory.map((r) => ({ v: r.grundsteuerB, strong: r.year === YEAR }))}
            big="{ratesNow.grundsteuerB} %"
            caption="Grundsteuer B, vorher {[...new Set(rateHistory.filter((r) => r.year < YEAR).map((r) => r.grundsteuerB))].join(', ')}"
          />
          <Gauge
            max={rateMax}
            needles={rateHistory.map((r) => ({ v: r.gewerbesteuer, strong: r.year === YEAR }))}
            big="{ratesNow.gewerbesteuer} %"
            caption="Gewerbesteuer, vorher {[...new Set(rateHistory.filter((r) => r.year < YEAR).map((r) => r.gewerbesteuer))].join(', ')}"
          />
        </div>
        <p class="small muted">Hebesätze {YEAR}: <StatusTag status={ratesNow.src.s} /> <SourceLink src={ratesNow.src} form="short" /></p>
        <details class="more">
          <summary>Mehr dazu</summary>
          <p>
            Erträge {YEAR}: <Amount value={now.ertr} status />. Davon kommen <Amount value={incomeFinance} /> über die Allgemeine Finanzwirtschaft (Steuern, Schlüsselzuweisungen),
            <Amount value={incomeHouses} /> nehmen die Häuser selbst ein.
          </p>
          <Bars label="Erträge nach Art" rows={incomeRows.map((r) => ({ key: r.row, label: r.label, value: r.value }))} status={false} />
          <div class="tablewrap">
            <table>
              <thead><tr><th>Jahr</th><th class="n">Grundsteuer B</th><th class="n">Gewerbesteuer</th><th>Quelle</th></tr></thead>
              <tbody>
                {#each rateHistory as r (r.year)}
                  <tr><td>{r.year} <StatusTag status={r.src.s} /></td><td class="n">{r.grundsteuerB} %</td><td class="n">{r.gewerbesteuer} %</td><td><SourceLink src={r.src} form="short" /></td></tr>
                {/each}
              </tbody>
            </table>
          </div>
          <ReadingList topic="steuern" heading="Weiterlesen" />
        </details>
      </section>

      <!-- 4: the scissors -->
      <section class="step travel" use:step={3} bind:this={travelEl} style:--years={HOUSE_YEARS.length}>
        <div class="travel-inner">
          <h2>Seit {deficitSince} reichen die Erträge nicht mehr</h2>
          <Scissors selected={ty} onselect={pickYear} />
          <p>
            Von {first} bis {YEAR} wuchsen die Aufwendungen um <b>{percent(growA, 0)}</b>, die Erträge nur um <b>{percent(growE, 0)}</b>.{#if years[SALE_YEAR]?.nachGMA.v > 0}{' '}{SALE_YEAR} trägt ein geplanter Grundstücksverkauf das Ergebnis.{/if}
          </p>
          <p class="yearnote small">
            {#if ty === SALE_YEAR}Fast ausgeglichen nur dank Grundstücksverkauf fürs Rechenzentrum <FlagNote flags={[saleFlag]} compact />
            {:else if ty === STRUCTURE_BREAK}Ab hier mit den Stadtbetrieben im Haushalt <FlagNote flags={[breakFlag]} compact />
            {/if}
          </p>
          <details class="more">
            <summary>Mehr dazu</summary>
            <p>
              Scrollen Sie langsam: Die Straße zeigt nacheinander die Jahre {HOUSE_YEARS[0]} bis {HOUSE_YEARS.at(-1)}. Häuser und die Säule der Erträge wachsen und schrumpfen. Für
              {first} bis {HOUSE_YEARS[0] - 1} gibt es nur Zahlen für die ganze Stadt.
            </p>
            <p>
              Ab {STRUCTURE_BREAK} stehen Personal und Kosten der Stadtbetriebe direkt im Haushalt; manche Häuser springen deshalb, ohne dass sich die Aufgaben ändern.
              <FlagNote flags={[breakFlag]} compact />
            </p>
            <p>„{qSale.verbatim}“ <SourceLink src={qSale.ref} form="short" /> <FlagNote flags={[saleFlag]} compact /></p>
            <p>Blaue Striche: was frühere Haushalte für dasselbe Jahr als Ergebnis erwartet hatten.</p>
            <details class="table">
              <summary>Als Tabelle: alle Jahre</summary>
              <div class="tablewrap">
                <table>
                  <thead><tr><th>Jahr</th><th class="n">Aufwendungen</th><th class="n">Erträge</th><th class="n">Ergebnis</th><th>damals geplant</th></tr></thead>
                  <tbody>
                    {#each ALL_YEARS as y (y)}
                      {@const ys = years[y]}
                      <tr>
                        <td>{y} <StatusTag status={ys.status} /></td>
                        <td class="n"><Amount value={ys.aufw} /></td>
                        <td class="n"><Amount value={ys.ertr} /></td>
                        <td class="n"><Amount value={ys.nachGMA} format={(c) => signed(c)} /> <SourceLink src={ys.src} form="page" /></td>
                        <td>
                          {#each plannedFor(y) as p (p.budget)}<span class="nowrap">{p.budget}: {p.result != null ? signed(p.result) : '–'} <SourceLink src={p.ref} form="page" /></span><br />{/each}
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
              <p class="small">Ergebnis nach globalem Minderaufwand. Keine Inflationsbereinigung.</p>
            </details>
            <details class="table">
              <summary>Als Tabelle: alle Häuser, alle Jahre</summary>
              <div class="tablewrap">
                <table>
                  <thead><tr><th>Haus</th>{#each HOUSE_YEARS as y (y)}<th class="n">{y}</th>{/each}</tr></thead>
                  <tbody>
                    {#each houses as h (h.key)}
                      <tr>
                        <td>{h.name}</td>
                        {#each HOUSE_YEARS as y (y)}<td class="n"><Amount value={h.years[y].aufw} /></td>{/each}
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            </details>
            <ReadingList topic="rechenzentrum" heading="Weiterlesen" />
          </details>
        </div>
      </section>

      <!-- 5a: reserves -->
      <section class="step" use:step={4}>
        <h2>Fehlbeträge verringern das Eigenkapital</h2>
        <Equity />
        <p>
          <Term word="Eigenkapital">Was in der Bilanz vom Vermögen bleibt, wenn Schulden, Rückstellungen und Sonderposten abgezogen sind. Eine Rechengröße, kein Geld auf einem Konto.</Term> sinkt. Die
          <Term word="Ausgleichsrücklage">Der Teil des Eigenkapitals, der Fehlbeträge ohne Folgen auffangen darf. Danach geht es an die Allgemeine Rücklage; schrumpft sie zu stark, braucht die Stadt ein Haushaltssicherungskonzept.</Term> ist seit Anfang {YEAR} leer. <SourceLink src={qAusgleich.ref} form="short" />
        </p>
        <details class="more">
          <summary>Mehr dazu</summary>
          <p>
            Blau mit Querbalken: nicht gedeckte Fenster, die als Fehlbetrag das Eigenkapital verringern ({now.reserve}). Umrandet: der <b>globale Minderaufwand</b> ({now.gmaWin} Fenster,
            <Amount value={now.gma ?? now.ergebnis} />), die erlaubte Annahme, dass nicht alles Geplante ausgegeben wird.
          </p>
          <blockquote><p>„{qAusgleich.verbatim}“</p><footer><SourceLink src={qAusgleich.ref} form="short" /></footer></blockquote>
          <Bars label="Eigenkapital am Jahresende" rows={equityValues.map((v) => ({ key: v.year, label: `Ende ${v.year}`, value: v, tone: 'res' as const }))} />
          <p class="small">Von {mio(eqFirst.v)} ({eqFirst.year}) auf {mio(eqLast.v)} ({eqLast.year}). Zeile „Summe Eigenkapital“.</p>
        </details>
      </section>

      <!-- 5b: credit -->
      <section class="step" use:step={5}>
        <h2>Der Dispo wächst, die Grenze steigt</h2>
        <Gauge
          max={maxNew}
          needles={debtKnown.map((d) => ({ v: d.liquiditaetskredite, strong: d === liqLast }))}
          marks={[
            { v: maxOld, label: 'alt' },
            { v: maxNew, label: 'neu' },
          ]}
          big={qMax.values[maxKey].printed}
          caption="erlaubt ab {maxKey}, bisher {qMaxBefore.values[beforeKey].printed} (Striche). Zeiger: Stand am Jahresende"
        />
        <p>
          <Term word="Liquiditätskredite">Kurzfristige Kredite für laufende Rechnungen, wenn gerade nicht genug Geld auf dem Konto ist. Für Bauten sind sie nicht gedacht.</Term> sind der Dispo der Stadt. {maxKey} soll die
          Grenze steigen. <SourceLink src={qMax.ref} form="short" />
        </p>
        <details class="more">
          <summary>Mehr dazu</summary>
          <Bars label="Liquiditätskredite am Jahresende" max={maxNew} rows={debtKnown.map((d) => ({ key: d.date, label: d.label, value: liquidity(d) }))} />
          <p>„{qMax.verbatim}“ <SourceLink src={qMax.ref} form="short" /> „{qMaxBefore.verbatim}“ <SourceLink src={qMaxBefore.ref} form="short" /></p>
          <p class="small">
            Für Ende {YEAR} nennt der Entwurf nur einen Platzhalter; wir zeigen ihn nicht.
            {#each debtEstimate as d (d.date)}<FlagNote flags={liquidity(d).flags} compact />{/each}
            Investitionskredite Ende {debtYear(liqLast)}: <Amount value={investCredit(liqLast)} status />.
          </p>
        </details>
      </section>

      <!-- 6: scaffolding -->
      <section class="step" use:step={6}>
        <h2>Gerüste zeigen die Investitionen {YEAR}</h2>
        <p>
          Ein Gerüstfeld steht für {mio(UNIT, 0)} geplante Auszahlungen, etwa für Bauten oder Grundstücke; Investitionen zählen nicht zu den Aufwendungen. Größter Posten: {biggestMeasure.name}, <Amount value={measureValue(biggestMeasure)} />. <Amount
            value={{ v: Object.values(qInvestKredit.values)[0].cents, year: YEAR, src: { ...qInvestKredit.ref, s: now.status }, flags: [] }}
          /> sollen aus Krediten kommen.
        </p>
        <details class="more">
          <summary>Mehr dazu</summary>
          <p>
            {measureCount} Vorhaben, zusammen {mio(investNow)} Auszahlungen <SourceLink src={investRef} form="short" />. Ein Neubau verliert über Jahrzehnte an Wert; nur dieser Wertverlust
            (Abschreibung) erscheint jedes Jahr als Aufwand, also als Fenster.
          </p>
          <p>„{qInvestKredit.verbatim}“ <SourceLink src={qInvestKredit.ref} form="short" /></p>
          {#if investFlags.length}<p class="small">Hinweise zur Investitionsliste: <FlagNote flags={investFlags} compact /></p>{/if}
          <ReadingList topic={biggestMeasure.reading[0] ?? 'haushalt-2027'} heading="Weiterlesen" />
        </details>
      </section>
    </div>
  </section>

  <!-- Inside the houses -->
  <section id="haeuser" class="band" aria-labelledby="haus-title">
    <div class="wrap">
      <h2 id="haus-title">Ins Haus schauen</h2>
      <p class="intro">Stockwerke, Gerüste und Hintergründe zu jedem Haus.</p>
      <ul class="houselist">
        {#each houses as h (h.key)}
          <li>
            <button type="button" onclick={() => openHouse(h.key)}>
              <span class="hname">{h.name}</span>
              <span class="hmeta">{winNow(h)} Fenster</span>
              <Units count={winNow(h)} cols={34} size={8} />
            </button>
          </li>
        {/each}
      </ul>
      <details class="more hints">
        <summary>Alle Hinweise zu den Zahlen ({pageFlags.length})</summary>
        <ul class="flags">
          {#each pageFlags as f (f.id)}
            <li><span class="ftitle">{f.title}</span> <FlagNote flags={[f]} compact /></li>
          {/each}
        </ul>
      </details>
    </div>
  </section>

  <div class="wrap foot">
    <SiteFooter />
  </div>
</main>

<HouseDialog bind:house={open} />
