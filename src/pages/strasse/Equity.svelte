<!-- Summe Eigenkapital at each year's end as plain bars from zero; the budget year stands out. Values in the table under "Mehr dazu". -->
<script lang="ts">
  import { mio } from '../../lib/format.ts';
  import { equityValues, YEAR } from './model.ts';

  const max = Math.max(...equityValues.map((v) => v.v));
  const H = 96;
  const h = (v: number) => (Math.max(0, v) / max) * H;
</script>

<figure class="eq">
  <figcaption>Eigenkapital am Jahresende, Mio. €</figcaption>
  <div class="cols" aria-hidden="true" style:--h="{H}px">
    {#each equityValues as e (e.year)}
      <div class="col" class:now={e.year === YEAR}>
        <span class="val">{mio(e.v, 0).replace(' Mio. €', '')}</span>
        <span class="bar" style:height="{h(e.v)}px"></span>
        <span class="yr">{e.year}</span>
      </div>
    {/each}
  </div>
</figure>

<style>
  .eq {
    margin: 0.6rem 0;
    max-width: 26rem;
  }
  figcaption {
    font-size: 0.85rem;
    color: #b9c2d0;
    margin-bottom: 0.3rem;
  }
  .cols {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: 0.3rem;
    align-items: end;
    height: calc(var(--h) + 2.6rem);
    border-bottom: 1px solid #9aa6b8;
    padding-bottom: 0;
  }
  .col {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    font-family: var(--mono);
    font-stretch: 75%;
    font-size: 0.72rem;
    color: #b9c2d0;
    position: relative;
  }
  .bar {
    display: block;
    width: 100%;
    max-width: 2.2rem;
    background: #7d8794;
  }
  .now .bar {
    background: #eef1f6;
  }
  .now {
    color: #eef1f6;
    font-weight: 700;
  }
  .yr {
    position: absolute;
    top: 100%;
    padding-top: 0.2rem;
  }
  .eq {
    padding-bottom: 1.3rem;
  }
</style>
