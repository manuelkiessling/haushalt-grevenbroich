<!--
  "Die Zahlen": the budget draft in six charts, without a metaphor. First a summary that fits the screen, then every
  beat: a statement as heading, one chart that fills the screen, the rest on demand. The reader estimates before
  seeing (Takt 1, 4 and the Rechenzentrum).
-->
<script lang="ts">
  import SiteFooter from '../../lib/SiteFooter.svelte';
  import Defs from './Defs.svelte';
  import Summary from './Summary.svelte';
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
<Summary />

<main>
  <Glance />
  <Spend />
  <Income />
  <Scissors />
  <Consequences />
  <Build />
</main>

<div class="footer-wrap"><SiteFooter root="./" /></div>

<style>
  .footer-wrap {
    max-width: 1360px;
    margin: 3rem auto 0;
    padding: 2rem clamp(1rem, 4vw, 3rem) 3rem;
    border-top: 1px solid var(--rule);
  }
</style>
