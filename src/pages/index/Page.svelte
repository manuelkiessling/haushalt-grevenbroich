<script lang="ts">
  import SiteFooter from '../../lib/SiteFooter.svelte';
  import { site } from '../../data/site.ts';

  const drafts = [
    { href: 'strasse/', title: 'Die Haushaltsstraße', text: 'Jeder Aufgabenbereich ist ein Haus, jedes Fenster eine Million Euro. Dunkle Fenster sind nicht gedeckt. Man sieht Jahre kommen und gehen und schaut in einzelne Häuser hinein.' },
    { href: 'diagramme/', title: 'Die Zahlen', text: 'Ohne Bild drumherum: Torten, Balken, Verläufe – zum Antippen, Schätzen und Vergleichen.' },
    { href: 'jahr/', title: 'Ein Haushaltsjahr', text: 'Die Aufwendungen eines Jahres verteilt auf 365 Tage. Bis zu welchem Tag decken die Erträge sie – und wie hat sich dieser Tag seit 2019 verschoben?' },
  ];
</script>

<main class="doc">
  <h1>Grevenbroichs Haushalt {site.budgetYear}: drei Entwürfe</h1>
  <p>
    Drei Wege, denselben Haushalt zu erzählen. Alle drei verwenden dieselben, geprüften Zahlen; sie unterscheiden sich nur darin, wie sie
    sie zeigen.
  </p>
  <ul class="drafts">
    {#each drafts as d (d.href)}
      <li><a href={d.href}>{d.title}</a><p>{d.text}</p></li>
    {/each}
  </ul>
  <hr />
  <SiteFooter root="./" />
</main>

<style>
  .drafts {
    list-style: none;
    padding: 0;
  }
  .drafts li {
    padding: 1.2rem 0;
    border-bottom: 1px solid var(--rule);
  }
  .drafts a {
    font-size: 1.4rem;
    font-weight: 700;
  }
  .drafts p {
    margin: 0.3rem 0 0;
    color: var(--ink-soft);
  }
</style>
