// Every area's messages. An area is one file here, imported below; `t().<area>.<key>` reads it.
import common from './common';
import content from './content';
import detection from './detection';
import options from './options';
import pages from './pages';
import popup from './popup';

const AREAS = { common, popup, pages, options, detection, content } as const;

type Areas = typeof AREAS;
export type Locale = 'pl' | 'en';
export const LOCALES: readonly Locale[] = ['pl', 'en'];
export type Catalog = { readonly [K in keyof Areas]: Areas[K]['pl'] };

function catalogOf(locale: Locale): Catalog {
  return Object.fromEntries(
    Object.entries(AREAS).map(([name, messages]) => [name, messages[locale]]),
  ) as unknown as Catalog;
}

export const CATALOGS: Readonly<Record<Locale, Catalog>> = {
  pl: catalogOf('pl'),
  en: catalogOf('en'),
};
