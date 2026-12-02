// Finding the user's own words and patterns ("Własne słowa") in a text. Pure functions: the
// service worker turns the matches into spans (lib/background/refine.ts) and the options page uses
// `checkCustomWord` to mark entries that will be ignored.
//
// The patterns are the user's own, but they run over every text typed on every page, and a
// JavaScript regex cannot be interrupted. Hence the caps: entry length and count
// (lib/settings/detection.ts), matches per text, and no nested unbounded quantifiers, the usual cause
// of catastrophic backtracking.

import { t } from '~/lib/i18n';
import { findTokens } from './tokens';

/**
 * One of the user's own words or phrases to mask ("Własne słowa" tab). With `regex` the value is
 * a regular expression; without, it matches as a whole word, ignoring case. Kept in storage.sync
 * so the list survives a reinstall; it never leaves the browser's own sync.
 */
export interface CustomWord {
  value: string;
  regex: boolean;
}

/** Most matches taken from one text; anything beyond is left to the engine. */
export const MAX_CUSTOM_MATCHES = 500;

export interface TextRange {
  start: number;
  end: number;
}

/** Why an entry is ignored, as the options page says it (in the interface language). */
export type CustomWordProblem = 'invalid' | 'slow' | 'empty';

export const PROBLEM_TEXT: Readonly<Record<CustomWordProblem, string>> = {
  get invalid() {
    return t().detection.problems.invalid;
  },
  get slow() {
    return t().detection.problems.slow;
  },
  get empty() {
    return t().detection.problems.empty;
  },
};

export type CheckedWord = { ok: true; pattern: RegExp } | { ok: false; problem: CustomWordProblem };

// Letters and digits of any script, so "Łódź" is a whole word in "w Łodzi i Łódź," and `ś` does
// not count as a word boundary the way it would for `\b`.
const BEFORE_WORD = '(?<![\\p{L}\\p{N}_])';
const AFTER_WORD = '(?![\\p{L}\\p{N}_])';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** A plain word as a pattern: whole words only, any run of whitespace where it has one. */
function wordSource(value: string): string {
  const body = value.split(/\s+/u).map(escapeRegex).join('\\s+');
  return `${BEFORE_WORD}${body}${AFTER_WORD}`;
}

// What the nesting scan looks at, left to right: a backreference (`\1`, `\k<name>`), any other
// escape or a character class (skipped whole, as neither opens a group nor repeats one; an unclosed
// class runs to the end), a group bracket, alternation `|`, or an unbounded quantifier (`*`, `+`,
// `{n,}`).
const QUANTIFIER_SCAN =
  /\\(?:[1-9]\d*|k<[^>]+>)|\\[\s\S]?|\[(?:\\[\s\S]?|[^\]\\])*\]?|[()|*+]|\{\d*,\}/g;
const ANY_REPEAT = /^[*+{]/;
const UNBOUNDED_REPEAT = /^(?:[*+]|\{\d*,\})/;
const BACKREFERENCE = /^\\(?:[1-9]|k<)/;

/**
 * Whether `source` has a shape that can make a backtracking engine take exponential time:
 * - a repeated group that holds an unbounded repetition, e.g. `(a+)+` or `(\w*x)*`,
 * - an unboundedly repeated group that holds an alternation, e.g. `(a|aa)+`,
 * - a repeated backreference, e.g. `(\w+)\1+`.
 * A rough scan, erring towards refusing.
 */
export function hasNestedQuantifier(source: string): boolean {
  const groups: { unbounded: boolean; alternation: boolean }[] = [];
  const mark = (field: 'unbounded' | 'alternation'): void => {
    const top = groups.at(-1);
    if (top) top[field] = true;
  };
  for (const { 0: part, index } of source.matchAll(QUANTIFIER_SCAN)) {
    if (part === '(') groups.push({ unbounded: false, alternation: false });
    else if (part === ')') {
      const group = groups.pop();
      if (!group) continue;
      const rest = source.slice(index + 1);
      if (group.unbounded && ANY_REPEAT.test(rest)) return true;
      if (group.alternation && UNBOUNDED_REPEAT.test(rest)) return true;
      if (group.unbounded) mark('unbounded');
      if (group.alternation) mark('alternation');
    } else if (part === '|') {
      mark('alternation');
    } else if (BACKREFERENCE.test(part)) {
      if (ANY_REPEAT.test(source.slice(index + part.length))) return true;
    } else if (ANY_REPEAT.test(part)) {
      mark('unbounded');
    }
  }
  return false;
}

/** The entry as a global, case-insensitive Unicode regex, or why it cannot be used. */
export function checkCustomWord(word: CustomWord): CheckedWord {
  if (!word.regex) return { ok: true, pattern: new RegExp(wordSource(word.value), 'giu') };
  if (hasNestedQuantifier(word.value)) return { ok: false, problem: 'slow' };
  let pattern: RegExp;
  try {
    pattern = new RegExp(word.value, 'giu');
  } catch {
    return { ok: false, problem: 'invalid' };
  }
  // A pattern that matches nothing at all would only produce zero-length matches everywhere.
  if (new RegExp(`^(?:${word.value})$`, 'iu').test('')) return { ok: false, problem: 'empty' };
  return { ok: true, pattern };
}

/** The usable patterns of `words`; the others are skipped without a word, as the UI marks them. */
export function compileCustomWords(words: readonly CustomWord[]): RegExp[] {
  return words.flatMap((word) => {
    const checked = checkCustomWord(word);
    return checked.ok ? [checked.pattern] : [];
  });
}

const overlaps = (a: TextRange, b: TextRange): boolean => a.start < b.end && b.start < a.end;

/**
 * Where `patterns` match in `text`: sorted, non-overlapping (an earlier start wins, then the
 * longer match), never empty and never inside a token already in the text, such as `<OSOBA_1>`
 * from an earlier masking. At most MAX_CUSTOM_MATCHES.
 */
export function findCustomMatches(text: string, patterns: readonly RegExp[]): TextRange[] {
  if (patterns.length === 0 || text === '') return [];
  const tokens = findTokens(text);
  const found: TextRange[] = [];
  search: for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      if (match[0] === '') continue;
      const range = { start: match.index, end: match.index + match[0].length };
      if (tokens.some((token) => overlaps(token, range))) continue;
      found.push(range);
      if (found.length >= MAX_CUSTOM_MATCHES) break search;
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: TextRange[] = [];
  for (const range of found) {
    const last = kept.at(-1);
    if (!last || range.start >= last.end) kept.push(range);
  }
  return kept;
}
