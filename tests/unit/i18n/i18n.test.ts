// @vitest-environment happy-dom
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { CATALOGS, LOCALES } from '~/lib/i18n/catalog';
import {
  browserLocale,
  loadLocale,
  locale,
  localizeDocument,
  messageAt,
  resolveLocale,
  setLocale,
  t,
  watchLocale,
} from '~/lib/i18n';
import { enPlural, plPlural } from '~/lib/i18n/plural';
import { LANGUAGE_KEY, getLanguage, setLanguage } from '~/lib/settings';
import { startLocalizedPage } from '~/lib/pages/page-locale';

beforeEach(() => {
  fakeBrowser.reset();
});

/** Every leaf of a catalog as `path: kind`, with the parameter count of a function. */
function shape(node: unknown, path = ''): string[] {
  if (typeof node === 'string') return [`${path}: string`];
  if (typeof node === 'function') return [`${path}: function/${String(node.length)}`];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
    shape(value, path === '' ? key : `${path}.${key}`),
  );
}

function functions(node: unknown): ((...args: never[]) => unknown)[] {
  if (typeof node === 'function') return [node as (...args: never[]) => unknown];
  if (typeof node !== 'object' || node === null) return [];
  return Object.values(node).flatMap(functions);
}

function strings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (typeof node !== 'object' || node === null) return [];
  return Object.values(node).flatMap(strings);
}

describe('catalogs', () => {
  it('have the same messages in every locale', () => {
    const polish = shape(CATALOGS.pl).sort();
    for (const locale of LOCALES) expect(shape(CATALOGS[locale]).sort()).toEqual(polish);
  });

  it('have no empty message', () => {
    for (const locale of LOCALES) {
      for (const text of strings(CATALOGS[locale])) expect(text.trim()).not.toBe('');
    }
  });

  it('build a non-empty text from every message function, in every locale', () => {
    for (const locale of LOCALES) {
      for (const fn of functions(CATALOGS[locale])) {
        // Counts, names and texts alike: a number that reads as text works for any parameter.
        for (const count of [0, 1, 2, 5, 22]) {
          const args = Array.from({ length: fn.length }, () => count);
          expect(String((fn as (...a: unknown[]) => unknown)(...args)).trim()).not.toBe('');
        }
      }
    }
  });
});

describe('static pages', () => {
  it('name only messages that exist, in every locale', () => {
    const root = 'entrypoints';
    const keys = readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => {
        let html: string;
        try {
          html = readFileSync(join(root, entry.name, 'index.html'), 'utf8');
        } catch {
          return [];
        }
        return [...html.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)].map((match) => match[1]);
      });
    expect(keys.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      for (const key of keys)
        expect([locale, key, messageAt(key ?? '', CATALOGS[locale])]).not.toContain(undefined);
    }
  });
});

describe('the language setting', () => {
  it("defaults to 'auto', stores only a chosen language and ignores unknown values", async () => {
    expect(await getLanguage()).toBe('auto');
    await setLanguage('en');
    expect((await fakeBrowser.storage.sync.get(LANGUAGE_KEY))[LANGUAGE_KEY]).toBe('en');
    await setLanguage('auto');
    expect(await fakeBrowser.storage.sync.get(LANGUAGE_KEY)).toEqual({});
    await fakeBrowser.storage.sync.set({ [LANGUAGE_KEY]: 'de' });
    expect(await getLanguage()).toBe('auto');
  });
});

describe('locale', () => {
  it('follows the browser on auto: Polish for any Polish tag, English for the rest', () => {
    const ui = vi.spyOn(fakeBrowser.i18n, 'getUILanguage');
    for (const [tag, expected] of [
      ['pl', 'pl'],
      ['pl-PL', 'pl'],
      ['PL', 'pl'],
      ['en-US', 'en'],
      ['de', 'en'],
      ['', 'en'],
    ] as const) {
      ui.mockReturnValue(tag);
      expect(browserLocale()).toBe(expected);
    }
    ui.mockRestore();
  });

  it("falls back to the page's language without the extension i18n API", () => {
    vi.spyOn(fakeBrowser.i18n, 'getUILanguage').mockImplementation(() => {
      throw new Error('not implemented');
    });
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('pl-PL');
    expect(browserLocale()).toBe('pl');
    vi.restoreAllMocks();
  });

  it('uses a chosen language whatever the browser says', () => {
    expect(resolveLocale('en', () => 'pl')).toBe('en');
    expect(resolveLocale('pl', () => 'en')).toBe('pl');
    expect(resolveLocale('auto', () => 'pl')).toBe('pl');
  });

  it('loads the setting and follows its changes', async () => {
    await setLanguage('en');
    expect(await loadLocale()).toBe('en');
    expect(t()).toBe(CATALOGS.en);

    const seen: string[] = [];
    const stop = watchLocale((next) => seen.push(next));
    await setLanguage('pl');
    await setLanguage('pl');
    stop();
    await setLanguage('en');
    expect(seen).toEqual(['pl']);
    expect(locale()).toBe('pl');
  });
});

describe('messageAt', () => {
  it('reads a dotted path and only strings', () => {
    expect(messageAt('common.language.pl')).toBe('Polski');
    expect(messageAt('common.language')).toBeUndefined();
    expect(messageAt('common.nope')).toBeUndefined();
    expect(messageAt('common.language.pl.length')).toBeUndefined();
    expect(messageAt('common.language.auto', CATALOGS.en)).toBe('Automatic (browser language)');
  });
});

describe('localizeDocument', () => {
  function page(): Document {
    const doc = document.implementation.createHTMLDocument('x');
    doc.body.innerHTML =
      '<label><input type="radio" /> <span data-i18n="common.language.auto">old</span></label>' +
      '<button data-i18n-title="common.language.en" data-i18n-aria-label="common.language.pl">' +
      '</button><input data-i18n-placeholder="common.language.legend" />';
    return doc;
  }

  it('fills texts and attributes in the current locale and sets <html lang>', () => {
    setLocale('en');
    const doc = page();
    localizeDocument(doc);
    expect(doc.documentElement.lang).toBe('en');
    expect(doc.querySelector('span')?.textContent).toBe('Automatic (browser language)');
    expect(doc.querySelector('input[type=radio]')).not.toBeNull();
    const button = doc.querySelector('button');
    expect(button?.title).toBe('English');
    expect(button?.getAttribute('aria-label')).toBe('Polski');
    expect(doc.querySelector('input:not([type])')?.getAttribute('placeholder')).toBe(
      'Język / Language',
    );
  });

  it('fails loudly on an unknown key', () => {
    const doc = page();
    doc.body.innerHTML = '<p data-i18n="common.missing"></p>';
    expect(() => {
      localizeDocument(doc);
    }).toThrow('i18n: no message common.missing');
    doc.body.innerHTML = '<p data-i18n-title="common.missing"></p>';
    expect(() => {
      localizeDocument(doc);
    }).toThrow('i18n: no message common.missing');
  });
});

describe('startLocalizedPage', () => {
  it('localizes the page and reloads it when the language changes', async () => {
    await setLanguage('en');
    const doc = document.implementation.createHTMLDocument('x');
    doc.body.innerHTML = '<p data-i18n="common.language.auto"></p>';
    const reload = vi.fn();
    await startLocalizedPage(doc, reload);
    expect(doc.querySelector('p')?.textContent).toBe('Automatic (browser language)');
    await setLanguage('pl');
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe('startLocalizedPage without a reload callback', () => {
  it("reloads the page's own window", async () => {
    const doc = document.implementation.createHTMLDocument('x');
    const reload = vi.fn();
    Object.defineProperty(doc, 'defaultView', { value: { location: { reload } } });
    await setLanguage('en');
    await startLocalizedPage(doc);
    await setLanguage('pl');
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe('plural', () => {
  it('picks the Polish form', () => {
    const form = (n: number) => plPlural(n, 'znacznik', 'znaczniki', 'znaczników');
    expect([0, 1, 2, 4, 5, 12, 21, 22, 25, 102].map(form)).toEqual([
      'znaczników',
      'znacznik',
      'znaczniki',
      'znaczniki',
      'znaczników',
      'znaczników',
      'znaczników',
      'znaczniki',
      'znaczników',
      'znaczniki',
    ]);
  });

  it('picks the English form', () => {
    expect([0, 1, 2].map((n) => enPlural(n, 'token', 'tokens'))).toEqual([
      'tokens',
      'token',
      'tokens',
    ]);
  });
});
