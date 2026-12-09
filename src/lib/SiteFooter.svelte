<!-- Footer of every page: how this was made, where the numbers come from, how they were checked. -->
<script lang="ts">
  import { site } from '../data/site.ts';
  import { integer } from './format.ts';
  import { REPO_URL, ZAHLEN_URL } from '../config.ts';

  /** relative path to the site root from the page ("../" for pages in a folder) */
  let { root = '../' }: { root?: string } = $props();
  const used = site.generatedFrom.map((g) => ({ id: g.id, ...site.sources[g.id] }));
  const v = site.verification;
</script>

<footer class="site-footer">
  <p>
    Alle Zahlen stammen aus Veröffentlichungen der Stadt Grevenbroich. Ein Programm hat sie ausgelesen und in
    {integer(v.comparisons)} Einzelvergleichen gegeneinander geprüft; {v.documented} Widersprüche in den Dokumenten und {v.caveats} unklare Stellen
    sind erklärt und an den betroffenen Zahlen markiert.
  </p>
  <p class="links">
    <a href="{root}kleingedrucktes/">Das Kleingedruckte: wie wir die Zahlen lesen</a>
    <a href="{root}pruefprotokoll/">Prüfprotokoll</a>
    <a href="{root}making-of/">Making of: mit KI gebaut, maschinell geprüft</a>
    {#if REPO_URL}<a href={REPO_URL}>Quelltext und Daten</a>{/if}
    <a href="{root}impressum/">Impressum und Datenschutz</a>
  </p>
  <p>
    Mehr offene Daten der Stadt, von Geburten bis zu Spielplätzen, und ein Flug über die Orte der großen Vorhaben:
    <a href={ZAHLEN_URL}>Grevenbroich in Zahlen</a>
  </p>
  <details>
    <summary>Quellen</summary>
    <ul>
      {#each used as s (s.id)}
        <li><a href={s.url} target="_blank" rel="noopener">{s.title}</a> ({s.publisher}, abgerufen am {s.retrieved.split('-').reverse().join('.')}{s.license ? `, ${s.license}` : ''})</li>
      {/each}
    </ul>
  </details>
  <p class="small">Ein Projekt von Manuel Kießling, mit KI-Unterstützung gebaut. Kein Angebot der Stadt Grevenbroich. Keine Cookies, kein Tracking, nichts von fremden Servern. Quelltext unter MIT-Lizenz.</p>
</footer>

<style>
  .site-footer {
    font-size: 0.95rem;
    line-height: 1.55;
    max-width: 44rem;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.5rem;
  }
  a {
    color: var(--footer-link, inherit);
  }
  summary {
    cursor: pointer;
    min-height: 44px;
    display: flex;
    align-items: center;
  }
  .small {
    font-size: 0.85rem;
    opacity: 0.8;
  }
</style>
