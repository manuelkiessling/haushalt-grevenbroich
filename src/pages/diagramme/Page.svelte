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
  <h1>Grevenbroichs Haushalt {YEAR}</h1>
  <p class="sub">Der Entwurf in sechs Diagrammen. Erst schätzen, dann nachsehen.</p>
  <nav class="play" aria-label="Dieselben Zahlen, spielerisch erzählt">
    <span>Lieber spielerisch?</span>
    <a href="strasse/"
      ><svg viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M3 21V11l5-4 5 4v10M13 21V8l4-3 4 3v13M2 21h20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" /><path
          d="M6.5 14h3M6.5 17h3M15.5 11h3M15.5 14h3M15.5 17h3"
          stroke="currentColor"
          stroke-width="1.8"
        /></svg
      >Als Straße</a
    >
    <a href="jahr/"
      ><svg viewBox="0 0 24 24" aria-hidden="true"
        ><rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.8" /><path
          d="M3 10h18M8 3v4M16 3v4"
          stroke="currentColor"
          stroke-width="1.8"
        /><path d="M7 14h2M11 14h2M15 14h2M7 17h2M11 17h2" stroke="currentColor" stroke-width="1.8" /></svg
      >Als Kalenderjahr</a
    >
  </nav>
</header>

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
  .top {
    max-width: 1360px;
    margin: 0 auto;
    padding: 1rem clamp(1rem, 4vw, 3rem) 0;
  }
  .play {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.6rem;
    margin: -0.4rem 0 1.4rem;
  }
  .play span {
    color: var(--ink-soft);
    margin-right: 0.2rem;
  }
  .play a {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 44px;
    padding: 0 1rem 0 0.8rem;
    border: 1.5px solid var(--rule);
    border-radius: 999px;
    color: var(--ink);
    text-decoration: none;
    font-weight: 600;
  }
  .play a:hover {
    border-color: var(--ink);
  }
  .play svg {
    width: 1.3rem;
    height: 1.3rem;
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
