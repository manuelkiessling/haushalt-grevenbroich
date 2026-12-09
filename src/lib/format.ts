/** German number formatting. All inputs are cents. */

const nf = (min: number, max: number) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: min, maximumFractionDigits: max });
const n0 = nf(0, 0);
const n1 = nf(1, 1);
const n2 = nf(2, 2);

/**
 * 263,3 Mio. € – the default for budget-sized amounts. Below one million it switches to a finer unit (243 Tsd. €,
 * 4.800 €): "0,0 Mio. €" for a small but real amount is not wrong, but it tells the reader nothing.
 */
export function mio(cents: number, digits: 0 | 1 | 2 = 1): string {
  // up to 999.499 €: from there on, whole thousands would read "1.000 Tsd. €"
  if (cents !== 0 && Math.abs(cents) < 999_500 * 100) return small(cents);
  const v = cents / 100 / 1e6;
  return `${(digits === 0 ? n0 : digits === 1 ? n1 : n2).format(v)} Mio. €`;
}

/** always in millions, also below one – for a figure that runs up to a total in millions and should keep its unit */
export const inMio = (cents: number, digits: 0 | 1 | 2 = 1) =>
  `${(digits === 0 ? n0 : digits === 1 ? n1 : n2).format(cents / 100 / 1e6)} Mio. €`;

/** under a million: whole thousands from 10.000 € up, whole euros below */
function small(cents: number): string {
  const a = Math.abs(cents);
  if (a >= 1e4 * 100) return `${n0.format(Math.round(cents / 100 / 1e3))} Tsd. €`;
  return `${n0.format(Math.round(cents / 100))} €`;
}

/** 1.234 € – rounded to the euro */
export const euro = (cents: number) => `${n0.format(Math.round(cents / 100))} €`;

/** 1.234,56 € – exact, as printed in the source */
export const euroExact = (cents: number) => `${n2.format(cents / 100)} €`;

/** a readable amount whatever its size */
export function amount(cents: number): string {
  const a = Math.abs(cents);
  if (a >= 1e9 * 100) return `${n1.format(cents / 100 / 1e9)} Mrd. €`;
  return mio(cents);
}

export const percent = (share: number, digits = 1) => `${nf(digits, digits).format(share * 100)} %`;

/** +3,2 Mio. € / −1,0 Mio. € (true minus sign) */
export function signed(cents: number, fmt: (c: number) => string = mio): string {
  if (cents === 0) return fmt(0);
  return `${cents > 0 ? '+' : '−'}${fmt(Math.abs(cents))}`;
}

export const integer = (n: number) => n0.format(n);

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** 11. Dezember */
export const dayMonth = (d: Date) => `${d.getDate()}. ${MONTHS[d.getMonth()]}`;
