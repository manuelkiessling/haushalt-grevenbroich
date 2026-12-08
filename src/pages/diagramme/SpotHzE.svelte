<!-- Spotlight in Takt 2: Hilfe zur Erziehung – the jump the draft names, and product 06022 over the years. -->
<script lang="ts">
  import SourceLink from '../../lib/SourceLink.svelte';
  import { percent } from '../../lib/format.ts';
  import { YEAR, quote, areaHistory, products } from './data.ts';
  import Spotlight from './Spotlight.svelte';
  import MiniCols from './MiniCols.svelte';
  import Amount from '../../lib/Amount.svelte';

  const PRODUCT = '06022';
  const q = quote('hilfen-zur-erziehung');
  const [y0, y1] = Object.keys(q.values).map(Number).sort((a, b) => a - b);
  const a = q.values[String(y0)];
  const b = q.values[String(y1)];
  const rise = b.cents / a.cents - 1;
  const name = products('06').find((p) => p.id === PRODUCT)?.name ?? 'Hilfe zur Erziehung';
  const history = areaHistory(PRODUCT).map((p) => ({ year: p.year, value: p.aufwendungen }));
  const now = history.find((p) => p.year === YEAR)?.value ?? null;
</script>

<Spotlight
  id="spot-hze"
  art="familie"
  title="Hilfe zur Erziehung: {percent(Math.abs(rise), 0)} {rise >= 0 ? 'mehr' : 'weniger'} in einem Jahr"
>
  {#snippet figures()}
    <p class="fig"><b>{a.printed} → {b.printed}</b><span>{y0} zu {y1}, laut Entwurf <SourceLink src={q.ref} form="short" /></span></p>
    {#if now}<p class="fig"><b><Amount value={now} /></b><span>Produkt {PRODUCT}, geplant für {YEAR}</span></p>{/if}
  {/snippet}
  {#snippet chart()}
    <p class="cap">{name}: Aufwendungen je Jahr</p>
    <MiniCols points={history} hue="out" label="{name}: Aufwendungen je Jahr" />
  {/snippet}
  {#snippet more()}
    <p>
      Hilfe zur Erziehung bekommen Familien, wenn Eltern die Erziehung allein nicht schaffen. Dazu gehören Beratung, Hilfe im Alltag,
      Pflegefamilien und Wohngruppen.
    </p>
    <p>Im Entwurf heißt es: „{q.verbatim}“ <SourceLink src={q.ref} form="short" /></p>
    <p>Die Beträge im Zitat sind andere als die des Produkts {PRODUCT} im Diagramm.</p>
  {/snippet}
</Spotlight>

<style>
  .cap {
    margin: 0 0 0.3rem;
    font-size: 0.92rem;
    font-weight: 600;
  }
</style>
