// The interface language. Every text the user sees comes from `t()`, the catalog of the current
// locale (lib/i18n/catalog/). The locale is the language setting (lib/settings/language.ts), or,
// on `auto`, the browser's UI language: Polish for Polish, English for anything else.
//
// Until `loadLocale()` has read the setting, `t()` follows the browser's language.
import { browser } from 'wxt/browser';
import { type Language, getLanguage, onLanguageChange } from '~/lib/settings/language';
import { CATALOGS, type Catalog, type Locale } from './catalog';

export type { Catalog, Locale } from './catalog';
export { LOCALES } from './catalog';

let current: Locale | undefined;

/** The locale of the browser's UI language. */
export function browserLocale(): Locale {
  let tag: string;
  try {
    tag = browser.i18n.getUILanguage();
  } catch {
    // No extension i18n API here (unit tests): the page's language will do.
    tag = navigator.language;
  }
  return tag.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

/** The locale a language setting stands for. */
export function resolveLocale(
  language: Language,
  fromBrowser: () => Locale = browserLocale,
): Locale {
  return language === 'auto' ? fromBrowser() : language;
}

export function locale(): Locale {
  current ??= browserLocale();
  return current;
}

export function setLocale(next: Locale): void {
  current = next;
}

/** The messages of the current locale. */
export function t(): Catalog {
  return CATALOGS[locale()];
}

/** Read the language setting and switch to its locale. */
export async function loadLocale(): Promise<Locale> {
  setLocale(resolveLocale(await getLanguage()));
  return locale();
}

/**
 * Follow changes of the language setting: switch the locale and call `callback` when it really
 * changed. Returns an unsubscribe.
 */
export function watchLocale(callback: (next: Locale) => void): () => void {
  return onLanguageChange((language) => {
    const next = resolveLocale(language);
    if (next === locale()) return;
    setLocale(next);
    callback(next);
  });
}

/** The message at a dotted path such as `popup.level`, or undefined when it is not a string. */
export function messageAt(path: string, catalog: Catalog = t()): string | undefined {
  let node: unknown = catalog;
  for (const part of path.split('.')) {
    if (typeof node !== 'object' || node === null || !Object.hasOwn(node, part)) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

const ATTRIBUTES = [
  ['data-i18n-title', 'title'],
  ['data-i18n-aria-label', 'aria-label'],
  ['data-i18n-placeholder', 'placeholder'],
] as const;

/**
 * Put the current locale's texts into a static page (the HTML of the popup, options and report):
 * `data-i18n="area.key"` sets an element's text, `data-i18n-title`, `data-i18n-aria-label` and
 * `data-i18n-placeholder` its attributes. Also sets `<html lang>`.
 */
export function localizeDocument(doc: Document): void {
  doc.documentElement.lang = locale();
  for (const element of doc.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const text = messageAt(element.dataset.i18n ?? '');
    if (text === undefined) throw new Error(`i18n: no message ${element.dataset.i18n ?? ''}`);
    element.textContent = text;
  }
  for (const [data, attribute] of ATTRIBUTES) {
    for (const element of doc.querySelectorAll<HTMLElement>(`[${data}]`)) {
      const path = element.getAttribute(data) ?? '';
      const text = messageAt(path);
      if (text === undefined) throw new Error(`i18n: no message ${path}`);
      element.setAttribute(attribute, text);
    }
  }
}
