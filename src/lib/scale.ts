/**
 * Scales for marks whose size encodes an amount (bars, areas, counts of icons). They start at zero and are
 * linear, so a mark twice as large means twice the money. tests/honesty.test.ts checks them; pages use them
 * instead of ad-hoc arithmetic.
 */

/** length in px (or any unit) for an amount, 0 → 0, max → extent */
export function linear(max: number, extent: number): (v: number) => number {
  if (!(max > 0)) throw new Error('scale needs a positive maximum');
  return (v: number) => (Math.abs(v) / max) * extent;
}

/** side length of a square whose AREA is proportional to the amount */
export function areaSide(max: number, maxSide: number): (v: number) => number {
  if (!(max > 0)) throw new Error('scale needs a positive maximum');
  return (v: number) => Math.sqrt(Math.abs(v) / max) * maxSide;
}

/**
 * Whole units (windows, coins, days …) for parts of a total, by largest remainder: the units add up exactly to
 * `units`, and each part is off by less than one unit. Returns the count per part and the value of one unit.
 */
export function apportion(parts: number[], units: number): { counts: number[]; unitValue: number } {
  const total = parts.reduce((a, b) => a + Math.abs(b), 0);
  if (!(total > 0)) return { counts: parts.map(() => 0), unitValue: 0 };
  const exact = parts.map((p) => (Math.abs(p) / total) * units);
  const counts = exact.map(Math.floor);
  let rest = units - counts.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => [e - Math.floor(e), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (rest <= 0) break;
    counts[i]++;
    rest--;
  }
  return { counts, unitValue: total / units };
}

/** whole units of a fixed value (e.g. one window = 1 Mio. €), rounded to nearest; the rounding is the caller's to disclose */
export const unitsOf = (v: number, unitValue: number) => Math.round(Math.abs(v) / unitValue);
