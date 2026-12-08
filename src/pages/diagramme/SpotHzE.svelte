<!--
  Spotlight in Takt 2: Hilfe zur Erziehung. The headline compares the verified Aufwendungen of product 06022: the
  draft year against the earliest year that was spent (Ist or Ist, vorläufig), each with its status and flags. The
  administration's own figure (payments, not the product's Aufwendungen) stays visible below, marked as its statement.
-->
<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import FlagNote from '../../lib/FlagNote.svelte';
  import StatusTag from '../../lib/StatusTag.svelte';
  import { percent, mio } from '../../lib/format.ts';
  import { YEAR, quote, areaHistory, products, type Value } from './data.ts';
  import Spotlight from './Spotlight.svelte';
  import MiniCols from './MiniCols.svelte';

  const PRODUCT = '06022';
  const q = quote('hilfen-zur-erziehung');
  const [y0, y1] = Object.keys(q.values).map(Number).sort((a, b) => a - b);
  const a = q.values[String(y0)];
  const b = q.values[String(y1)];
  const name = products('06').find((p) => p.id === PRODUCT)?.name ?? 'Hilfe zur Erziehung';
  const history = areaHistory(PRODUCT).map((p) => ({ year: p.year, value: p.aufwendungen }));
  const spent = history.find((p): p is { year: number; value: Value } => !!p.value && (p.value.src.s === 'ist' || p.value.src.s === 'ist-vorlaeufig'));
  const now = history.find((p) => p.year === YEAR)?.value ?? null;
  const rise = spent && now ? now.v / spent.value.v - 1 : null;
  const title =
    spent && now && rise !== null
      ? `Hilfe zur Erziehung: ${YEAR} sind ${percent(Math.abs(rise), 0)} ${rise >= 0 ? 'mehr' : 'weniger'} eingeplant als ${spent.year} ausgegeben`
      : `Hilfe zur Erziehung`;
</script>

<Spotlight id="spot-hze" art="familie" {title}>
  {#snippet figures()}
    {#if now}
      <p class="fig">
        <b>{mio(now.v)}</b><span>{YEAR} <StatusTag status={now.src.s} /> <SourceLink src={now.src} form="short" />{#if now.flags.length}<FlagNote flags={now.flags} compact />{/if}</span>
      </p>
    {/if}
    {#if spent}
      <p class="fig">
        <b>{mio(spent.value.v)}</b><span>{spent.year} <StatusTag status={spent.value.src.s} /> <SourceLink src={spent.value.src} form="short" />{#if spent.value.flags.length}<FlagNote flags={spent.value.flags} compact />{/if}</span>
      </p>
    {/if}
  {/snippet}
  {#snippet chart()}
    <p class="cap">{name} (Produkt {PRODUCT}): Ausgaben je Jahr, ohne Ausgleich der Inflation</p>
    <MiniCols points={history} hue="out" label="{name}: Ausgaben je Jahr" />
    <p class="said">
      Laut Verwaltung stieg das <strong>ausgezahlte Geld</strong> von {a.printed} ({y0}) auf {b.printed} ({y1}). <SourceLink src={q.ref} form="short" />
      Das Diagramm zeigt dagegen die Ausgaben im Haushalt (Aufwendungen). Sie werden anders abgegrenzt, deshalb weichen die Beträge voneinander ab.
    </p>
  {/snippet}
  {#snippet more()}
    <p>
      Hilfe zur Erziehung bekommen Familien, wenn Eltern die Erziehung allein nicht schaffen. Dazu gehören Beratung, Hilfe im Alltag,
      Pflegefamilien und Wohngruppen.
    </p>
    <p>Im Entwurf heißt es: „{q.verbatim}“ <SourceLink src={q.ref} form="short" /></p>
  {/snippet}
</Spotlight>

<style>
  .cap {
    margin: 0 0 0.3rem;
    font-size: 0.92rem;
    font-weight: 600;
  }
  .said {
    margin: 0.8rem 0 0;
    padding: 0.5rem 0.8rem;
    border-left: 3px solid var(--ink-soft);
    background: var(--mist);
    font-size: 0.95rem;
  }
</style>
