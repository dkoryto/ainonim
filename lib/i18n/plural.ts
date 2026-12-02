// Plural forms. Polish has three for whole numbers: 1 znacznik, 2 znaczniki, 5 znaczników
// (and 22 znaczniki, 12 znaczników); English two. The callers put the number in themselves.

const POLISH = new Intl.PluralRules('pl');

/** The Polish form for `count`: `one` (1), `few` (2–4, 22–24…) or `many` (0, 5–21, 25…). */
export function plPlural(count: number, one: string, few: string, many: string): string {
  const category = POLISH.select(count);
  if (category === 'one') return one;
  if (category === 'few') return few;
  return many;
}

/** The English form for `count`: `one` for exactly 1, `other` otherwise. */
export function enPlural(count: number, one: string, other: string): string {
  return count === 1 ? one : other;
}
