// Runs python/ainonim_bridge.py in Pyodide under Node, with the same wheel the extension ships.
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { type PyodideAPI, loadPyodide } from 'pyodide';
import { beforeAll, describe, expect, it } from 'vitest';
import { maskSpans } from '~/lib/content/masking';
import { type AnalyzeResult, type Span, parseAnalyzeResult } from '~/lib/shared/messages';
import { POLANON_WHEEL } from '~/lib/offscreen/runtime-files';

type BridgeFunction = (text: string, mappingJson: string) => string;
type AnalyzeFunction = (text: string, mappingJson: string, disabledJson?: string) => string;

const fixtures = join(import.meta.dirname, '../../fixtures/benchmarks');
const documents = readdirSync(join(fixtures, 'samples'))
  .filter((name) => name.endsWith('.txt'))
  .map((name) => name.slice(0, -'.txt'.length))
  .sort();

let analyzeJson: AnalyzeFunction;
let restore: BridgeFunction;

function analyze(
  text: string,
  mapping: Record<string, string> = {},
  disabled: string[] = [],
): AnalyzeResult {
  return parseAnalyzeResult(analyzeJson(text, JSON.stringify(mapping), JSON.stringify(disabled)));
}

const found = (text: string, result: AnalyzeResult) =>
  result.spans.map((span) => [span.entity_type, text.slice(span.start, span.end)]);

function readFixture(...path: string[]): string {
  return readFileSync(join(fixtures, ...path), 'utf-8');
}

beforeAll(async () => {
  const pyodide = await loadPyodide();
  const wheel = readFileSync(join(import.meta.dirname, '../../../vendor', basename(POLANON_WHEEL)));
  // Pyodide rejects a Node Buffer; it wants a plain typed array.
  pyodide.unpackArchive(new Uint8Array(wheel), 'wheel');
  const namespace = pyodide.toPy({}) as InstanceType<PyodideAPI['ffi']['PyDict']>;
  pyodide.runPython(
    readFileSync(join(import.meta.dirname, '../../../python/ainonim_bridge.py'), 'utf-8'),
    {
      globals: namespace,
    },
  );
  analyzeJson = namespace.get('analyze') as AnalyzeFunction;
  restore = namespace.get('restore') as BridgeFunction;
}, 60_000);

describe('UTF-16 offsets', () => {
  it('counts an emoji before a span as two code units', () => {
    const text = '😀 Jan Kowalski, PESEL 50810112354';
    const { spans } = analyze(text);

    expect(spans.map((span) => text.slice(span.start, span.end))).toEqual([
      'Jan Kowalski',
      '50810112354',
    ]);
    expect(spans.map(({ start, end }) => [start, end])).toEqual([
      [3, 15],
      [23, 34],
    ]);
  });

  it('covers an emoji inside a span', () => {
    const text = 'hasło: Abc😀def123! i PESEL 50810112354';
    const { spans } = analyze(text);

    expect(spans.map((span) => text.slice(span.start, span.end))).toEqual([
      'Abc😀def123!',
      '50810112354',
    ]);
  });
});

describe('tokens per span', () => {
  it('gives each span the token that replaced it, with its case', () => {
    const text = 'Umowę podpisał Jana Kowalskiego, PESEL 50810112354. Jan Kowalski potwierdza.';
    const { anonymized, spans } = analyze(text);

    expect(spans.map((span) => [text.slice(span.start, span.end), span.token])).toEqual([
      ['Jana Kowalskiego', '<OSOBA_1>'],
      ['50810112354', '<PESEL_1>'],
      ['Jan Kowalski', '<OSOBA_1:mianownik>'],
    ]);
    expect(maskSpans(text, spans)).toBe(anonymized);
  });

  it('finds the tokens after an emoji', () => {
    const text = '😀 Jan Kowalski, PESEL 50810112354';
    const { anonymized, spans } = analyze(text);

    expect(spans.map((span) => span.token)).toEqual(['<OSOBA_1>', '<PESEL_1>']);
    expect(maskSpans(text, spans)).toBe(anonymized);
  });
});

describe('mapping and restore', () => {
  it('keeps a token across calls when given the earlier mapping', () => {
    const first = analyze('Umowę podpisał Jan Kowalski, PESEL 50810112354.');
    const second = analyze('Anna Nowak napisała do: Jan Kowalski.', first.mapping);

    expect(second.anonymized).toBe('<OSOBA_2> napisała do: <OSOBA_1>.');
    expect(second.mapping).toEqual({
      '<OSOBA_1>': 'Jan Kowalski',
      '<PESEL_1>': '50810112354',
      '<OSOBA_2>': 'Anna Nowak',
    });
  });

  it('puts the originals back', () => {
    const text = 'Proszę o korektę faktury dla Jana Kowalskiego, PESEL 50810112354.';
    const { anonymized, mapping } = analyze(text);

    expect(anonymized).not.toContain('Kowalskiego');
    expect(restore(anonymized, JSON.stringify(mapping))).toBe(text);
  });

  it('declines a name for a token with a case', () => {
    const { mapping } = analyze('Umowę podpisał Jana Kowalskiego.');

    expect(restore('Szanowny Panie <OSOBA_1:wołacz>', JSON.stringify(mapping))).toBe(
      'Szanowny Panie Janie Kowalski',
    );
  });

  // The content script restores a cased token alone, with only its base token in the mapping.
  it('declines a single cased token with only the base token mapped', () => {
    const mapping = JSON.stringify({ '<OSOBA_1>': 'Jana Kowalskiego' });

    expect(restore('<OSOBA_1:wołacz>', mapping)).toBe('Janie Kowalski');
  });

  // Custom words (lib/background/refine.ts) get `<SLOWO_n>` tokens that polanon never hands out.
  it('restores custom word tokens and finds their values again in the next text', () => {
    const mapping = { '<SLOWO_1>': 'Projekt Feniks' };

    expect(restore('O <SLOWO_1> i <SLOWO_1:wołacz>.', JSON.stringify(mapping))).toBe(
      'O Projekt Feniks i Projekt Feniks.',
    );
    const result = analyze('Jan Kowalski pisze o Projekt Feniks.', mapping);
    expect(result.anonymized).toBe('<OSOBA_1> pisze o <SLOWO_1>.');
    expect(result.spans.at(-1)).toMatchObject({ entity_type: 'SLOWO', token: '<SLOWO_1>' });
    expect(result.mapping).toEqual({ ...mapping, '<OSOBA_1>': 'Jan Kowalski' });
  });

  it('rejects a mapping that is not an object of strings', () => {
    expect(() => analyzeJson('Jan Kowalski', '[]')).toThrow('mapping_json');
    expect(() => restore('<OSOBA_1>', '{"<OSOBA_1>": 1}')).toThrow('mapping_json');
  });
});

describe('switched-off categories', () => {
  // polanon keeps one of two overlapping detections: the password is read as part of an e-mail.
  const url = 'DATABASE_URL=postgres://app:Xk92mPqL7vRt3nWs@db.internal:5432/app';

  it('reads a password in a database URL as part of an e-mail address', () => {
    expect(found(url, analyze(url))).toEqual([['EMAIL', 'Xk92mPqL7vRt3nWs@db.internal']]);
  });

  it('still masks that password with e-mail addresses switched off', () => {
    const result = analyze(url, {}, ['EMAIL']);

    expect(found(url, result)).toEqual([['SECRET', 'Xk92mPqL7vRt3nWs']]);
    expect(result.anonymized).not.toContain('Xk92mPqL7vRt3nWs');
  });

  it('detects nothing of a switched-off category', () => {
    const text = 'Jan Kowalski, PESEL 50810112354, jan.kowalski@example.com';

    expect(found(text, analyze(text, {}, ['PERSON', 'EMAIL']))).toEqual([['PESEL', '50810112354']]);
  });

  it("ignores types polanon does not know, such as the extension's own", () => {
    const text = 'Jan Kowalski, PESEL 50810112354';

    expect(analyze(text, {}, ['CUSTOM', 'NO_SUCH_TYPE'])).toEqual(analyze(text));
  });

  it('defaults to nothing switched off, as the fixtures script calls it', () => {
    const text = 'Jan Kowalski, PESEL 50810112354';

    expect(parseAnalyzeResult(analyzeJson(text, '{}'))).toEqual(analyze(text));
  });

  it('rejects a list that is not an array of strings', () => {
    expect(() => analyzeJson('Jan Kowalski', '{}', '{"EMAIL": true}')).toThrow('disabled_json');
    expect(() => analyzeJson('Jan Kowalski', '{}', '[1]')).toThrow('disabled_json');
  });
});

describe('secret formats polanon does not know', () => {
  // Fictitious values built at run time, so no token-shaped literal sits in the source for a
  // secret scanner to flag.
  const ALNUM = 'aB3dE5fG7hJ9kL2mN4pQ6rS8tU0vW1xY';
  const run = (length: number, alphabet = ALNUM) =>
    Array.from({ length }, (_, i) => alphabet[(i * 7) % alphabet.length]).join('');
  const HEX = '0123456789abcdef';
  const B64 = `${ALNUM}+/`;

  it.each([
    ['an AWS temporary key', 'ASIA' + run(16, 'ABCDEFGHJKLMNPQRSTUVWXYZ234567')],
    ['a Stripe webhook secret', 'whsec_' + run(32)],
    ['an npm token', 'npm_' + run(36)],
    ['a Hugging Face token', 'hf_' + run(34)],
    ['a SendGrid key', `SG.${run(22)}.${run(43)}`],
    ['a Twilio API key', 'SK' + run(32, HEX)],
    ['a Telegram bot token', `${run(10, '0123456789')}:AA${run(33)}`],
    ['a Discord webhook', `https://discord.com/api/webhooks/${run(18, '0123456789')}/${run(68)}`],
    ['a DigitalOcean token', 'dop_v1_' + run(64, HEX)],
    ['a Shopify token', 'shpat_' + run(32, HEX)],
  ])('masks %s whole', (_name, secret) => {
    const text = `Klucz z konfiguracji: ${secret} (nie udostępniaj).`;
    const result = analyze(text);

    expect(found(text, result)).toEqual([['SECRET', secret]]);
    expect(result.anonymized).toBe('Klucz z konfiguracji: <SEKRET_1> (nie udostępniaj).');
  });

  it.each([
    ['an Azure storage account key', 'AccountKey', run(86, B64) + '=='],
    ['an Azure Service Bus key', 'SharedAccessKey', run(43, B64) + '='],
  ])('masks %s in a connection string', (_name, label, secret) => {
    const text = `Endpoint=sb://acme.example/;${label}=${secret};EntityPath=queue`;

    expect(found(text, analyze(text))).toEqual([['SECRET', secret]]);
  });

  it('masks the value of a salt in a settings file', () => {
    const salt = run(24);
    const text = `SESSION_SALT=${salt}`;

    expect(found(text, analyze(text))).toEqual([['SECRET', salt]]);
  });

  it.each([
    'from huggingface_hub import hf_hub_download, hf_hub_url',
    'export npm_config_cache=/tmp/npm-cache',
    'Spotkanie o 12:30, sala 4.',
    'salt = os.urandom(16)',
    'PASSWORD_SALT=${PASSWORD_SALT}',
    'SKU: SK-2026-0042, zamówienie 17.',
    'Numer zamówienia 123456789:AB-2026.',
    'Klucz ASIA jest tymczasowy, ważny godzinę.',
  ])('finds no secret in %j', (text) => {
    expect(analyze(text).spans.filter((span) => span.entity_type === 'SECRET')).toEqual([]);
  });

  it('finds nothing of these with secrets switched off', () => {
    const text = `Token: npm_${run(36)}`;

    expect(found(text, analyze(text, {}, ['SECRET']))).toEqual([]);
  });
});

describe('references to a secret in code and templates', () => {
  const secrets = (text: string) =>
    found(text, analyze(text)).filter(([type]) => type === 'SECRET');

  it.each([
    'password: ${DB_PASSWORD}',
    'DATABASE_URL=postgres://app:${DB_PASS}@db.internal/app',
    'password: "${DB_PASSWORD}"',
    'token: ${{ secrets.DEPLOY_TOKEN }}',
    'DB_PASSWORD=$POSTGRES_PASSWORD',
    'set PASSWORD=%DB_PASSWORD%',
    'password: {{ vault_db_password }}',
    'password = {db_password}',
    'Ustaw token: <twój token> w nagłówku.',
    'API_KEY=<API_KEY>',
    "api_key = os.environ['API_KEY']",
    'api_key = os.environ.get("API_KEY")',
    'token = os.getenv("GITHUB_TOKEN")',
    'const apiKey = process.env.OPENAI_API_KEY;',
    'const token = import.meta.env.VITE_TOKEN;',
    'String password = System.getenv("DB_PASSWORD");',
    "token = ENV['GITHUB_TOKEN']",
    'token = ENV.fetch("GITHUB_TOKEN")',
    'password: null',
    'password = None',
    'secret: undefined',
  ])('finds no secret in %j', (text) => {
    expect(secrets(text)).toEqual([]);
  });

  it.each([
    ['a password that starts with a dollar', 'password: $ecret2026', '$ecret2026'],
    ['a variable name with a value after it', 'password: $DB_pass2026', '$DB_pass2026'],
    ['a password in angle-bracket markup', 'hasło: <b>Zima2026</b>', '<b>Zima2026</b>'],
    ['a password that starts with ENV', 'password: ENV-2026-x', 'ENV-2026-x'],
    ['a password that contains a word like null', 'password: nullified9', 'nullified9'],
    ['the default value of a variable', 'password: ${DB_PASS:-Zima2026!}', '${DB_PASS:-Zima2026!}'],
    ['a password in angle brackets', 'password: <Zima2026!>', '<Zima2026!>'],
    ['a password in braces', 'password: {Zima2026}', '{Zima2026}'],
    [
      'a fallback after an environment lookup',
      'password: process.env.DB_PASS||Zima2026!',
      'process.env.DB_PASS||Zima2026!',
    ],
  ])('still masks %s', (_name, text, secret) => {
    expect(secrets(text)).toEqual([['SECRET', secret]]);
  });
});

interface GoldFile {
  entities: { value: string; type: string }[];
}

/** Count annotated occurrences whose every character lies inside a span, as polanon's run.py does. */
function countMasked(
  text: string,
  gold: GoldFile,
  spans: Span[],
): { masked: number; total: number } {
  const maskedChars = new Set<number>();
  for (const span of spans) for (let i = span.start; i < span.end; i++) maskedChars.add(i);
  let masked = 0;
  let total = 0;
  for (const { value, type } of gold.entities) {
    if (type === 'DATE') continue;
    for (
      let start = text.indexOf(value);
      start !== -1;
      start = text.indexOf(value, start + value.length)
    ) {
      total++;
      let covered = true;
      for (let i = start; i < start + value.length; i++) covered &&= maskedChars.has(i);
      if (covered) masked++;
    }
  }
  return { masked, total };
}

describe('benchmark documents', () => {
  const results = new Map<string, AnalyzeResult>();

  it.each(documents)('%s: Pyodide gives what CPython gave', (name) => {
    const text = readFixture('samples', `${name}.txt`);
    const result = analyze(text);
    results.set(name, result);

    expect(result).toEqual(JSON.parse(readFixture('expected', `${name}.json`)));
    expect(restore(result.anonymized, JSON.stringify(result.mapping))).toBe(text);
    expect(maskSpans(text, result.spans)).toBe(result.anonymized);
  });

  it('masks at least 86% of the annotated values', () => {
    let masked = 0;
    let total = 0;
    for (const name of documents) {
      const result = results.get(name);
      if (!result) throw new Error(`${name} was not analyzed`);
      const gold = JSON.parse(readFixture('gold', `${name}.json`)) as GoldFile;
      const counts = countMasked(readFixture('samples', `${name}.txt`), gold, result.spans);
      masked += counts.masked;
      total += counts.total;
    }

    expect(documents).toHaveLength(13);
    expect(total).toBe(190);
    expect(masked / total).toBeGreaterThanOrEqual(0.86);
  });
});
