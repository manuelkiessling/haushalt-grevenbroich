<script lang="ts">
  import protocol from '../../../data/budget/verification.json';
  import SiteFooter from '../../lib/SiteFooter.svelte';
  import { integer, euroExact } from '../../lib/format.ts';
  import { site, sourceUrl, sourceTitle } from '../../data/site.ts';

  type Failure = { text: string; known: string | null; explanation: string | null };
  type Check = { id: string; group: string; description: string; comparisons: number; failures: Failure[] };
  type Year = { year: number; draft: boolean; source: { id: string; title: string; url: string }; comparisons: number; checks: Check[] };
  const p = protocol as unknown as {
    comparisons: number;
    years: Year[];
    accounts: Check[];
    revisions: Array<{ year: number; budget: number; row: string; label: string; provisional: number; audited: number }>;
    known: Array<{ id: string; year: number; title: string; explanation: string; failures: Array<{ check: string; text: string }> }>;
    caveats: Array<{ id: string; year: number; title: string; explanation: string }>;
  };
  const byKnown = (y: Year) => p.known.filter((k) => k.year === y.year);
  const revisions = p.revisions.filter((r) => ['10', '17', '26'].includes(r.row));
</script>

<main class="doc">
  <a class="back" href="../">Zur Startseite</a>
  <h1>Prüfprotokoll</h1>
  <p>
    Vor jeder Veröffentlichung dieser Website vergleicht ein Programm alle ausgelesenen Zahlen miteinander: Summen mit ihren
    Teilen, Produkte mit ihren Bereichen, Bereiche mit dem Gesamtplan, Haushalte mit ihren Vorgängern. Dieses Mal waren es
    <strong>{integer(p.comparisons)} Einzelvergleiche</strong>. Wie die Prüfung funktioniert und was sie nicht leisten kann, steht im
    <a href="../kleingedrucktes/">Kleingedruckten</a>.
  </p>
  <p>
    Jede Abweichung muss erklärt sein, sonst lässt sich die Website nicht bauen. Alle hier aufgeführten Abweichungen stehen so in den
    Dokumenten der Stadt; an den betroffenen Zahlen ist das auf der Website markiert.
  </p>

  {#each p.years as y (y.year)}
    <h2>{y.draft ? 'Entwurf des Haushalts' : 'Haushalt'} {y.year}</h2>
    <p><a href={y.source.url} target="_blank" rel="noopener">{y.source.title}</a> · {integer(y.comparisons)} Vergleiche</p>
    <table>
      <thead><tr><th>Prüfung</th><th>Vergleiche</th><th>Ergebnis</th></tr></thead>
      <tbody>
        {#each y.checks as c (c.id)}
          <tr>
            <td>{c.description}</td>
            <td>{integer(c.comparisons)}</td>
            <td>{c.failures.length === 0 ? 'stimmt' : `${c.failures.length} Abweichungen, erklärt`}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#each byKnown(y) as k (k.id)}
      <details>
        <summary>{k.title}</summary>
        <p>{k.explanation}</p>
        <ul>
          {#each k.failures as f (f.check + f.text)}<li><small>{f.text}</small></li>{/each}
        </ul>
      </details>
    {/each}
  {/each}

  <h2>Jahresabschlüsse</h2>
  <table>
    <thead><tr><th>Prüfung</th><th>Vergleiche</th><th>Ergebnis</th></tr></thead>
    <tbody>
      {#each p.accounts as c (c.id)}
        <tr><td>{c.description}</td><td>{integer(c.comparisons)}</td><td>{c.failures.length === 0 ? 'stimmt' : `${c.failures.length} Abweichungen`}</td></tr>
      {/each}
    </tbody>
  </table>

  <h3>Wie weit lagen die vorläufigen Zahlen daneben?</h3>
  <p>Haushalte nennen für das vorletzte Jahr ein vorläufiges Ergebnis. So weit wich es vom späteren Jahresabschluss ab:</p>
  <table>
    <thead><tr><th>Jahr</th><th>Zeile</th><th>vorläufig</th><th>Jahresabschluss</th></tr></thead>
    <tbody>
      {#each revisions as r (r.year + r.row)}
        <tr><td>{r.year} (Haushalt {r.budget})</td><td>{r.label}</td><td>{euroExact(r.provisional)}</td><td>{euroExact(r.audited)}</td></tr>
      {/each}
    </tbody>
  </table>

  <h2>Unklare Stellen</h2>
  <p>Diese Stellen findet keine Rechenprüfung. Wir haben sie beim Lesen gefunden; sie sind an den betroffenen Zahlen markiert.</p>
  {#each p.caveats as c (c.id)}
    <details>
      <summary>{c.title}</summary>
      <p>{c.explanation}</p>
      {#each site.flags[c.id]?.sources ?? [] as s}
        {#if 'url' in s}<p><a href={s.url} target="_blank" rel="noopener">{s.url}</a></p>{:else}<p><a href={sourceUrl(s)} target="_blank" rel="noopener">{sourceTitle(s.doc)}, S. {s.page}</a></p>{/if}
      {/each}
    </details>
  {/each}
  <hr />
  <SiteFooter />
</main>

<style>
  details {
    margin: 0.6rem 0;
  }
  summary {
    cursor: pointer;
    min-height: 44px;
    padding: 0.4rem 0;
  }
</style>
