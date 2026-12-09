/**
 * Lets an amount count up from zero once, as the first screen appears. The real figure stays in the page the whole
 * time (transparent, so it keeps its width and screen readers read it); the running number is drawn over it,
 * aria-hidden, and removed at the end. Without JavaScript, without requestAnimationFrame or with reduced motion
 * nothing moves and the figure simply stands there.
 */
export function countUp(node: HTMLElement, opts: { format: (cents: number) => string; delay?: number; duration?: number }) {
  const el = node.querySelector<HTMLElement>('[data-cents]');
  const cents = Number(el?.dataset.cents);
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
  if (!el || !Number.isFinite(cents) || reduce || typeof requestAnimationFrame !== 'function') return;

  const run = document.createElement('span');
  run.className = 'count-run';
  run.setAttribute('aria-hidden', 'true');
  run.textContent = opts.format(0);
  el.classList.add('counting');
  el.append(run);

  const duration = opts.duration ?? 2000;
  const start = performance.now() + (opts.delay ?? 0);
  let raf = 0;
  const done = () => {
    run.remove();
    el.classList.remove('counting');
  };
  const frame = (now: number) => {
    const t = Math.min(Math.max((now - start) / duration, 0), 1);
    // slow in, slow out, like the bars beside it
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    run.textContent = opts.format(Math.round(cents * eased));
    if (t < 1) raf = requestAnimationFrame(frame);
    else done();
  };
  raf = requestAnimationFrame(frame);
  return {
    destroy() {
      cancelAnimationFrame(raf);
      done();
    },
  };
}
