/**
 * Scrolls gently so that `el` starts at the top of the screen (a few pixels below it). Used after a choice that
 * reveals something under a chart: the chart and what it explains are then both in view. Without smooth motion if
 * the reader asked for reduced motion.
 */
export function glideTo(el: Element | undefined | null, gap = 8): void {
  if (!el || typeof window.scrollTo !== 'function') return;
  const top = el.getBoundingClientRect().top + window.scrollY - gap;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}
