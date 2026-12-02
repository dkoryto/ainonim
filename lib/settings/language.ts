import { syncedSetting } from './storage';

/**
 * The interface language: `auto` follows the browser's UI language (Polish for a Polish Chrome,
 * English for any other), `pl` and `en` pick one. One setting for every page and site, synced like
 * the others. A version that does not know a stored value reads it as the default.
 */
export const LANGUAGES = ['auto', 'pl', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'auto';

/** storage.sync key holding the Language; absent means the default. */
export const LANGUAGE_KEY = 'language';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

const language = syncedSetting(LANGUAGE_KEY, isLanguage, DEFAULT_LANGUAGE);

export const getLanguage = language.get;
export const setLanguage = language.set;
/** Calls `callback` with the new language whenever it changes. Returns an unsubscribe. */
export const onLanguageChange = language.onChange;
