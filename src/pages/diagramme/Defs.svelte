<!-- Hatch patterns for the "Entwurf" marks, one per data colour. Rendered once per page. -->
<script lang="ts">
  import { COLOR } from './data.ts';
  const hues = Object.entries(COLOR);
</script>

<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false">
  <defs>
    {#each hues as [name, c] (name)}
      <pattern id="dz-hatch-{name}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="7" height="7" fill="#ffffff" />
        <rect width="7" height="7" fill={c} fill-opacity="0.12" />
        <rect width="2.2" height="7" fill={c} />
      </pattern>
    {/each}
  </defs>
</svg>

<style>
  .defs {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
  }
</style>
