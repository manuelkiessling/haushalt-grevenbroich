<!--
  "Die Zahlen": the budget draft in six charts, without a metaphor. Every beat: a statement as heading, one chart
  that fills the screen, the rest on demand. The reader estimates before seeing (Takt 1 and 4).
-->
<script lang="ts">
  import SiteFooter from '../../lib/SiteFooter.svelte';
  import { YEAR } from './data.ts';
  import Defs from './Defs.svelte';
  import Glance from './Glance.svelte';
  import Spend from './Spend.svelte';
  import Income from './Income.svelte';
  import Scissors from './Scissors.svelte';
  import Consequences from './Consequences.svelte';
  import Build from './Build.svelte';

  // an open flag explanation closes with Escape or a tap elsewhere
  function closeFlags(e: Event) {
    const t = e.target as Element | null;
    for (const d of document.querySelectorAll<HTMLDetailsElement>('details.flag[open]')) if (!t || !d.contains(t)) d.open = false;
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && closeFlags(e)} onpointerdown={closeFlags} />

<Defs />
<header class="top">
  <a class="back" href="../">Alle Entwürfe</a>
  <h1>Grevenbroichs Haushalt {YEAR}</h1>
  <p class="sub">Der Entwurf in sechs Diagrammen. Erst schätzen, dann nachsehen.</p>
</header>

<main>
  <Glance />
  <Spend />
  <Income />
  <Scissors />
  <Consequences />
  <Build />
</main>

<div class="footer-wrap"><SiteFooter /></div>

<style>
  .top {
    max-width: 1360px;
    margin: 0 auto;
    padding: 1rem clamp(1rem, 4vw, 3rem) 0;
  }
  .back {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-size: 1rem;
  }
  h1 {
    font-family: var(--display);
    font-variation-settings: 'opsz' 40;
    font-weight: 700;
    font-size: clamp(1.3rem, 2.2vw, 1.6rem);
    margin: 0.6rem 0 0;
    letter-spacing: -0.005em;
  }
  .sub {
    margin: 0.1rem 0 1.2rem;
    color: var(--ink-soft);
    font-size: 1.05rem;
  }
  .footer-wrap {
    max-width: 1360px;
    margin: 3rem auto 0;
    padding: 2rem clamp(1rem, 4vw, 3rem) 3rem;
    border-top: 1px solid var(--rule);
  }
</style>
