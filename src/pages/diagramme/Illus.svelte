<!--
  Flat, self-drawn illustrations for the spotlights. Decorative only (aria-hidden): every fact they hint at is said in
  text and figures next to them. Colours are the page's: ink, mist, the orange of Aufwendungen, the green of Erträge.
-->
<script lang="ts">
  let { kind }: { kind: 'kreis' | 'familie' | 'rechenzentrum' | 'schule' } = $props();
  const INK = '#10243e';
  const OUT = '#cc6d00';
  const IN = '#0a8a73';
  const MIST = '#eef3f7';
  const RULE = '#d3dbe4';
</script>

<svg class="illus" viewBox="0 0 240 160" aria-hidden="true" focusable="false">
  {#if kind === 'kreis'}
    <!-- the city (small houses) pays a stream of money to the district (one larger, neutral building) -->
    <rect x="0" y="132" width="240" height="28" fill={MIST} />
    <g fill="#fff" stroke={INK} stroke-width="2" stroke-linejoin="round">
      <path d="M10 132v-26l12-10 12 10v26Z" />
      <path d="M34 132v-34l14-12 14 12v34Z" />
      <path d="M18 132v-14h8v14" fill={RULE} />
      <path d="M44 132v-16h8v16" fill={RULE} />
    </g>
    <path d="M62 112 C100 112 118 84 160 84" fill="none" stroke={OUT} stroke-width="16" stroke-linecap="round" opacity="0.28" />
    <g fill={OUT}>
      <circle cx="84" cy="107" r="5" />
      <circle cx="108" cy="96" r="5" />
      <circle cx="132" cy="87" r="5" />
    </g>
    <path d="M150 84h6" stroke={OUT} stroke-width="3" stroke-linecap="round" />
    <path d="M152 78l7 6-7 6" fill="none" stroke={OUT} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    <g stroke={INK} stroke-width="2" stroke-linejoin="round">
      <path d="M164 62 198 42l34 20Z" fill="#fff" />
      <rect x="166" y="62" width="64" height="70" fill="#fff" />
      <path d="M176 70v54M188 70v54M208 70v54M220 70v54" />
      <path d="M162 132h72" stroke-width="3" />
    </g>
    <text x="36" y="152" text-anchor="middle" class="t">Stadt</text>
    <text x="198" y="152" text-anchor="middle" class="t">Kreis</text>
  {:else if kind === 'familie'}
    <!-- an adult and a child under one roof, a helping hand -->
    <rect x="0" y="136" width="240" height="24" fill={MIST} />
    <path d="M40 80 120 24l80 56" fill="none" stroke={INK} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M58 70v66M182 70v66" stroke={RULE} stroke-width="3" />
    <g fill={OUT} opacity="0.9">
      <circle cx="100" cy="62" r="11" />
      <path d="M84 136v-42a16 16 0 0 1 32 0v42Z" />
    </g>
    <g fill={IN}>
      <circle cx="146" cy="90" r="8.5" />
      <path d="M134 136v-24a12 12 0 0 1 24 0v24Z" />
    </g>
    <path d="M114 100c10 4 16 8 22 14" fill="none" stroke={INK} stroke-width="3" stroke-linecap="round" />
    <path d="M168 54c6-7 16-3 12 5l-12 11-12-11c-4-8 6-12 12-5Z" fill="#fff" stroke={OUT} stroke-width="2.5" stroke-linejoin="round" />
  {:else if kind === 'rechenzentrum'}
    <!-- fields with a planned data centre: dashed, because it is not built and the sale is conditional -->
    <rect x="0" y="96" width="240" height="64" fill={MIST} />
    <g stroke={IN} stroke-width="2" opacity="0.55">
      <path d="M0 112h240M0 126h240M0 140h240M0 154h240" />
    </g>
    <path d="M18 100h204v56H18Z" fill="none" stroke={INK} stroke-width="1.6" stroke-dasharray="6 5" />
    <g fill="#fff" stroke={INK} stroke-width="2" stroke-dasharray="7 5" stroke-linejoin="round">
      <rect x="60" y="40" width="120" height="70" rx="3" />
    </g>
    <g stroke={INK} stroke-width="2" opacity="0.7">
      <path d="M74 56h36M74 66h36M74 76h36M74 86h36M130 56h36M130 66h36M130 76h36M130 86h36" stroke-dasharray="3 3" />
    </g>
    <g fill={OUT}>
      <path d="M196 34h26v34h-26Z" opacity="0.18" />
    </g>
    <path d="M200 44h18M200 52h18M200 60h12" stroke={OUT} stroke-width="2" />
    <text x="209" y="84" text-anchor="middle" class="t">Vertrag</text>
    <path d="M28 98v-14M28 84c-8 0-10-10-2-12 0-8 10-8 10 0 8 2 6 12-2 12" fill="none" stroke={IN} stroke-width="2.5" stroke-linecap="round" />
  {:else}
    <!-- a school with a clock tower, and a crane: it is being extended -->
    <rect x="0" y="136" width="240" height="24" fill={MIST} />
    <g stroke={INK} stroke-width="2" stroke-linejoin="round">
      <rect x="22" y="76" width="66" height="60" fill="#fff" />
      <rect x="88" y="44" width="44" height="92" fill="#fff" />
      <rect x="132" y="76" width="66" height="60" fill="#fff" stroke-dasharray="6 4" />
      <path d="M84 44 110 26l26 18Z" fill="#fff" />
      <circle cx="110" cy="64" r="11" fill="#fff" />
      <path d="M110 57v7l5 3" stroke-linecap="round" />
      <path d="M101 136v-26h18v26" fill={RULE} />
    </g>
    <g fill={OUT} opacity="0.85">
      <rect x="32" y="88" width="12" height="12" />
      <rect x="50" y="88" width="12" height="12" />
      <rect x="68" y="88" width="12" height="12" />
      <rect x="32" y="110" width="12" height="12" />
      <rect x="50" y="110" width="12" height="12" />
      <rect x="68" y="110" width="12" height="12" />
    </g>
    <g fill={OUT} opacity="0.3">
      <rect x="142" y="88" width="12" height="12" />
      <rect x="160" y="88" width="12" height="12" />
    </g>
    <g stroke={IN} stroke-width="2.5" stroke-linecap="round" fill="none">
      <path d="M214 136V22" />
      <path d="M170 26h62" />
      <path d="M214 22l-10 4M214 22l10 4" />
      <path d="M182 26v26" stroke-width="1.6" />
    </g>
    <rect x="176" y="52" width="12" height="9" fill={IN} />
  {/if}
</svg>

<style>
  .illus {
    display: block;
    width: 100%;
    height: auto;
  }
  .t {
    font: 600 12px var(--sans);
    fill: #4b5b70;
  }
</style>
