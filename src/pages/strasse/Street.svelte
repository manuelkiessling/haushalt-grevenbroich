<!--
  The street on a canvas, with real buttons over the houses (keyboard, screen readers, tap). Without a canvas
  (old browsers, jsdom) it says so; every number is in the tables next to it anyway.
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { houses, years, HOUSE_YEARS, UNIT, incomeUnits, incomeGroups, type House } from './model.ts';
  import { unitsOf } from '../../lib/scale.ts';
  import { itemsFor, layout, draw, cameraFor, itemRect, hash, keyHash, incomeBands, incomeFloors, houseRows, COLORS, INCOME_KEY, INCOME_GUTTER, LOOK, type HouseGeom, type Layout, type Scene, type WindowAnim, type Camera } from './street.ts';

  export type Mode = 'all' | 'gap' | 'split';

  let {
    year,
    mode = 'all',
    focus = null,
    scaffolds = false,
    reserveScaffolds = false,
    intro = false,
    fit = 'fill',
    maxHeight = 720,
    padTop = 0,
    tagCounts = false,
    tags = 'all',
    label,
    onopen,
  }: {
    year: number;
    mode?: Mode;
    focus?: string[] | null;
    scaffolds?: boolean;
    /** keep room for scaffolds in the layout, so it does not jump when they appear */
    reserveScaffolds?: boolean;
    /** windows start dark and come on, from the left down the street, when the street is first seen */
    intro?: boolean;
    fit?: 'fill' | 'width';
    maxHeight?: number;
    /** px at the top kept free (for the key figure over the street) */
    padTop?: number;
    /** focused houses show their number of windows in the label */
    tagCounts?: boolean;
    /** which labels to show: all, or only those of focused items (small screens) */
    tags?: 'all' | 'focus';
    label: string;
    onopen?: (key: string) => void;
  } = $props();

  const bays = (h: House) => unitsOf(h.invest, UNIT);
  const geoms = (withBays: boolean): HouseGeom[] =>
    houses.map((h) => ({
      key: h.key,
      wc: h.wc,
      floors: Math.max(...HOUSE_YEARS.map((y) => Math.ceil((years[y].counts?.[h.key] ?? 0) / h.wc))),
      facade: h.facade,
      finance: h.finance,
      bays: withBays ? bays(h) : 0,
    }));

  let box: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D | null = null;
  let failed = $state(false);
  let W = $state(0);
  let H = $state(0);
  let L = $state<Layout | null>(null);
  let cam = $state<Camera>({ s: 1, x: 0, y: 0 });
  let reduced = false;
  let started = $state(untrack(() => !intro));
  const FONT = '"Martian Mono Variable", "Martian Mono", ui-monospace, monospace';

  /** the income column: as few box columns as keep it, in every year, at most as tall as the tallest house with its roof */
  function incomeGeom(hs: HouseGeom[]) {
    const tallest = Math.max(...hs.map((h) => houseRows(Math.max(h.floors, Math.ceil(h.bays / h.wc))) + 2), 1);
    const most = (wc: number) => Math.max(...HOUSE_YEARS.map((y) => incomeFloors(wc, incomeUnits[y])));
    let wc = 4;
    while (wc < 60 && most(wc) > tallest) wc++;
    return { wc, floors: most(wc) };
  }
  const items = untrack(() => {
    const hs = geoms(reserveScaffolds || scaffolds);
    return itemsFor(hs, incomeGeom(hs));
  });
  const incomeWc = items.find((i) => i.key === INCOME_KEY)!.income!.wc;
  const slots = Object.fromEntries(houses.map((h) => [h.key, h.wc * Math.max(...items.filter((i) => i.key === h.key).map((i) => i.house!.floors), 1) + h.wc]));
  const windows: Record<string, WindowAnim> = Object.fromEntries(
    houses.map((h) => {
      const n = Math.max(slots[h.key], h.maxWindows + h.wc);
      return [h.key, { from: new Uint8Array(n), to: new Uint8Array(n), at: new Float64Array(n) }];
    }),
  );

  /** which window gets which look: the gap is spread over the whole street (the budget does not say which windows) */
  function targets(y: number, m: Mode, on: boolean): Record<string, Uint8Array> {
    const st = years[y];
    const counts = st.counts!;
    const all: Array<{ k: string; i: number; r: number }> = [];
    for (const h of houses) for (let i = 0; i < counts[h.key]; i++) all.push({ k: h.key, i, r: hash(keyHash(h.key), i) });
    const out = Object.fromEntries(houses.map((h) => [h.key, new Uint8Array(windows[h.key].to.length).fill(on ? LOOK.LIT : LOOK.DARK)]));
    if (on && m !== 'all') {
      all.sort((a, b) => a.r - b.r);
      all.slice(0, st.gmaWin + st.reserve).forEach((w, j) => (out[w.k][w.i] = m === 'gap' ? LOOK.DARK : j < st.gmaWin ? LOOK.GMA : LOOK.RES));
    }
    return out;
  }

  let animUntil = 0;
  let camFrom: Camera = { s: 1, x: 0, y: 0 };
  let camTo: Camera = { s: 1, x: 0, y: 0 };
  let camStart = 0;
  const CAM_MS = 900;

  function retarget(first: boolean) {
    if (!L) return;
    const now = performance.now();
    const t = targets(year, mode, started);
    const cols = L.cols || 1;
    for (const h of houses) {
      const a = windows[h.key];
      const it = L.items.find((i) => i.key === h.key)!;
      for (let i = 0; i < a.to.length; i++) {
        const cur = now >= a.at[i] ? a.to[i] : a.from[i];
        if (t[h.key][i] === a.to[i]) continue;
        a.from[i] = cur;
        a.to[i] = t[h.key][i];
        // the first switch-on travels down the street from the left; later changes flicker in place
        const d = reduced || first ? 0 : started && wasIntro ? ((it.x + it.y * 0.6) / cols) * 1700 + hash(keyHash(h.key), i + 999) * 900 : hash(keyHash(h.key), i + 999) * 650;
        a.at[i] = now + d;
        animUntil = Math.max(animUntil, now + d);
      }
    }
    wasIntro = false;
    kick();
  }
  let wasIntro = false;

  const scene = (): Scene => ({
    counts: years[year].counts!,
    windows,
    bays: scaffolds ? Object.fromEntries(houses.map((h) => [h.key, bays(h)])) : null,
    focus: focus ? new Set(focus) : null,
    income: incomeUnits[year],
  });

  /** px above focused items kept free for their labels (with a count: two lines) */
  const TAG_ROOM = 52;
  function camFor(): Camera {
    const room = focus?.length ? TAG_ROOM : 0;
    const c = cameraFor(L!, focus ? new Set(focus) : null, W, H - padTop - room, scene());
    return { ...c, y: c.y + padTop + room };
  }
  /** labels must not reach into the strip at the top that belongs to the key figure */
  const underFigure = (top: number) => top < padTop;

  function relayout() {
    if (!W) return;
    const h = fit === 'fill' ? H - padTop : maxHeight;
    if (!h) return;
    // a street to read across: in one row when the cells stay large enough, else wrapped
    const oneRow = items.reduce((t, i) => t + i.w, 0) + 3 * (items.length - 1);
    const cwOne = Math.floor((W / oneRow) * 4) / 4;
    L = fit === 'width' && cwOne >= 5 ? layout(items, W, h * 4, Math.min(12, cwOne)) : layout(items, W, h, W < 600 ? 9 : 12);
    if (fit === 'width') H = Math.ceil(L.rows * L.ch + 2 * L.ch);
    camTo = camFor();
    cam = camFrom = camTo;
    if (fit === 'width') camTo = cam = camFrom = { s: 1, x: L.ox, y: Math.round(L.ch) };
  }

  let raf = 0;
  function kick() {
    if (!raf && ctx) raf = requestAnimationFrame(frame);
  }
  const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  function frame(now: number) {
    raf = 0;
    if (!ctx || !L) return;
    const p = reduced ? 1 : Math.min(1, (now - camStart) / CAM_MS);
    const e = ease(p);
    cam = { s: camFrom.s + (camTo.s - camFrom.s) * e, x: camFrom.x + (camTo.x - camFrom.x) * e, y: camFrom.y + (camTo.y - camFrom.y) * e };
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    draw(ctx, L, scene(), cam, W, H, dpr, now, FONT);
    if (p < 1 || now < animUntil + 20) kick();
  }

  function moveCamera() {
    if (!L) return;
    camFrom = { ...cam };
    camTo = fit === 'width' ? cam : camFor();
    camStart = performance.now();
    kick();
  }

  onMount(() => {
    reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) {
      failed = true;
      return;
    }
    const ro = new ResizeObserver(() => {
      W = box.clientWidth;
      if (fit === 'fill') H = box.clientHeight;
      relayout();
      retarget(true);
    });
    ro.observe(box);
    W = box.clientWidth;
    if (fit === 'fill') H = box.clientHeight;
    relayout();
    retarget(true);
    let io: IntersectionObserver | null = null;
    if (!started) {
      if (reduced || typeof IntersectionObserver === 'undefined') started = true;
      else {
        io = new IntersectionObserver(
          (es) => {
            if (es.some((e) => e.isIntersecting) && !started) {
              started = true;
              wasIntro = true;
              retarget(false);
              io?.disconnect();
            }
          },
          { threshold: 0.35 },
        );
        io.observe(box);
      }
      if (started) retarget(true);
    }
    document.fonts?.ready.then(() => kick());
    return () => {
      ro.disconnect();
      io?.disconnect();
      cancelAnimationFrame(raf);
    };
  });

  // react to the story
  let lastKey = '';
  $effect(() => {
    const key = `${year}|${mode}|${scaffolds}`;
    if (key !== lastKey) {
      const first = !lastKey;
      lastKey = key;
      if (!first) untrack(() => retarget(false));
    }
  });
  let lastFocus = '';
  $effect(() => {
    const f = (focus ?? []).join(',') + '|' + scaffolds + '|' + padTop + '|' + year;
    if (f !== lastFocus) {
      const first = !lastFocus;
      lastFocus = f;
      if (!first) untrack(() => moveCamera());
    }
  });

  const rects = $derived.by(() => {
    if (!L) return [];
    const l = L;
    const sc = scene();
    return l.items.map((it) => {
      const r = itemRect(l, it, sc);
      return { it, x: cam.x + r.x * cam.s, y: cam.y + r.y * cam.s, w: r.w * cam.s, h: r.h * cam.s };
    });
  });
  const houseOf = (k: string) => houses.find((h) => h.key === k);
  const tagFor = (k: string, w: number) => {
    const h = houseOf(k);
    if (!h) return `Erträge ${year}`;
    const longest = Math.max(...h.short.split(' ').map((x) => x.length));
    // at most two lines of label; else the house number
    return w >= longest * 7.4 + 12 && w >= (h.short.length * 7.4) / 2 + 12 ? h.short : h.key === 'ue' ? 'Üb.' : h.key;
  };
  const dimmed = (k: string) => !!focus && focus.length > 0 && !focus.includes(k);

  /** labels of the income bands, right of the column: "Steuern 137"; only where the gutter is wide enough, pushed apart so they never overlap */
  const bandLabels = $derived.by(() => {
    const l = L;
    const it = l?.items.find((i) => i.key === INCOME_KEY);
    // about 6.6 px per character of the narrow mono label, plus the colour square
    const need = Math.max(...incomeGroups.map((g, i) => `${g.short} ${incomeUnits[year][i]}`.length)) * 6.6 + 20;
    if (!l || !it || (INCOME_GUTTER - 1) * l.cw * cam.s < need) return [];
    const x = cam.x + (it.x + incomeWc + 1) * l.cw * cam.s;
    const out = incomeBands(incomeWc, incomeUnits[year])
      .map((b, i) => ({ i, n: b.n, y: cam.y + (it.y - 1 - (b.k0 + (b.rows - 1) / 2) + 0.5) * l.ch * cam.s - 11 }))
      .filter((b) => b.n)
      .sort((a, b) => b.y - a.y);
    // bottom band first; each label at least one label height above the one below
    for (let k = 1; k < out.length; k++) out[k].y = Math.min(out[k].y, out[k - 1].y - 24);
    return out.map((b) => ({ ...b, x, text: `${incomeGroups[b.i].short} ${b.n}` }));
  });
</script>

<div class="street" class:fill={fit === 'fill'} bind:this={box} style:height={fit === 'width' && H ? `${H}px` : null}>
  <div class="pic" role="img" aria-label={label}><canvas bind:this={canvas} aria-hidden="true" style:width="{W}px" style:height="{H}px"></canvas></div>
  {#if failed}
    <p class="nocanvas">Ihr Browser kann die Straße nicht zeichnen. Alle Zahlen stehen in den Tabellen unter „Als Tabelle“.</p>
  {:else}
    {#each rects as r (r.it.key)}
      {#if r.it.kind === 'house'}
        {@const h = houseOf(r.it.key)!}
        {@const n = years[year].counts?.[h.key] ?? 0}
        <button
          type="button"
          class="house"
          class:dim={dimmed(h.key)}
          style:left="{Math.max(0, r.x + r.w / 2 - Math.max(r.w, 44) / 2)}px"
          style:top="{r.y}px"
          style:width="{Math.max(r.w, 44)}px"
          style:height="{Math.max(r.h, 44)}px"
          aria-label="Ins Haus schauen: {h.name}, {n} Fenster im Jahr {year}"
          onclick={() => onopen?.(h.key)}
        >
          <span class="tag" class:hidden={(tags === 'focus' && !focus?.includes(h.key)) || underFigure(r.y - (tagCounts && focus?.includes(h.key) ? 50 : 40))} aria-hidden="true" style:max-width="{Math.max(r.w + 16, 44)}px"
            >{tagFor(h.key, r.w)}{#if tagCounts && focus?.includes(h.key)}<b class="cnt">{n}</b>{/if}</span
          >
        </button>
      {:else}
        {@const withCount = tagCounts && !!focus?.includes(INCOME_KEY)}
        <span
          class="tag inc"
          class:dim={dimmed(INCOME_KEY)}
          class:hidden={underFigure(r.y - (withCount ? 50 : 26))}
          aria-hidden="true"
          style:left="{r.x}px"
          style:top="{r.y - (withCount ? 50 : 26)}px"
          >Erträge {year}{#if withCount}<b class="cnt">{incomeUnits[year].reduce((a, b) => a + b, 0)}</b>{/if}</span
        >
        {#each bandLabels as b (b.i)}
          <span class="tag inc kind" class:dim={dimmed(INCOME_KEY)} class:hidden={underFigure(b.y)} aria-hidden="true" style:left="{b.x}px" style:top="{b.y}px"><i class="sw" style:background={COLORS.inc[b.i]}></i>{b.text}</span>
        {/each}
      {/if}
    {/each}
  {/if}
</div>

<style>
  .street {
    position: relative;
    width: 100%;
    overflow: hidden;
    background: #22304a;
  }
  .street.fill {
    height: 100%;
  }
  canvas {
    display: block;
  }
  .house {
    position: absolute;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding: 0;
    margin: 0;
    background: transparent;
    border: 0;
    cursor: pointer;
    border-radius: 2px;
    color: inherit;
  }
  .house:focus-visible {
    outline: 3px solid #f4b23e;
    outline-offset: 2px;
  }
  .house:hover .tag,
  .house:focus-visible .tag {
    background: #eef1f6;
    color: #17202f;
  }
  .house .tag {
    position: absolute;
    bottom: calc(100% + 4px);
    left: 50%;
    transform: translateX(-50%);
    white-space: normal;
    text-align: center;
    width: max-content;
  }
  .tag {
    display: inline-block;
    font-family: 'Martian Mono Variable', ui-monospace, monospace;
    font-stretch: 75%;
    font-size: 12px;
    line-height: 1;
    padding: 4px 5px;
    color: #eef1f6;
    background: rgba(23, 32, 47, 0.82);
    white-space: nowrap;
  }
  .tag.inc {
    position: absolute;
    pointer-events: none;
  }
  .tag.kind {
    background: transparent;
    padding-left: 0;
  }
  .sw {
    display: inline-block;
    width: 9px;
    height: 9px;
    margin-right: 5px;
  }
  .tag.hidden {
    display: none;
  }
  .cnt {
    display: block;
    font-size: 20px;
    line-height: 1.1;
    color: #f4b23e;
  }
  .dim .tag,
  .tag.dim {
    opacity: 0.45;
  }
  .nocanvas {
    position: absolute;
    inset: 1rem;
    margin: 0;
    color: #eef1f6;
  }
</style>
