<script lang="ts">
  import html from '../../../docs/kleingedrucktes.md';
  import SiteFooter from '../../lib/SiteFooter.svelte';
</script>

<main class="doc">
  <a class="back" href="../">Zur Startseite</a>
  <!-- our own Markdown, rendered at build time -->
  {@html html}
  <hr />
  <SiteFooter />
</main>
