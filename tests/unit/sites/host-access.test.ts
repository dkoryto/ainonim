import { describe, expect, it, vi } from 'vitest';
import {
  missingOrigins,
  originsForPage,
  requestOrigins,
  requiredOrigins,
} from '~/lib/sites/host-access';
import { CHAT_MATCH_PATTERNS, originOfSitePattern } from '~/lib/sites/match-patterns';
import { adapters } from '~/lib/sites';

function permissions(granted: string[], answer = true) {
  return {
    contains: vi.fn(({ origins }: { origins?: string[] }) =>
      Promise.resolve((origins ?? []).every((origin) => granted.includes(origin))),
    ),
    request: vi.fn(() => Promise.resolve(answer)),
  };
}

type Permissions = Parameters<typeof missingOrigins>[1];

describe('chat match patterns', () => {
  it("cover exactly the adapters' hosts, each accepted by its adapter", () => {
    expect(CHAT_MATCH_PATTERNS).toHaveLength(adapters.flatMap((a) => a.hosts).length);
    for (const adapter of adapters) {
      for (const host of adapter.hosts) {
        expect(CHAT_MATCH_PATTERNS).toContain(`https://${host}/*`);
        expect(adapter.matches(new URL(`https://${host}/`))).toBe(true);
      }
    }
  });

  it('turn allow-list entries into origins of any scheme and port', () => {
    expect(originOfSitePattern('example.com')).toBe('*://example.com/*');
    expect(originOfSitePattern('*.example.com')).toBe('*://*.example.com/*');
  });
});

describe('requiredOrigins', () => {
  it('needs <all_urls> for all, one origin per listed site, nothing for the chats', () => {
    expect(requiredOrigins('all', ['a.pl'])).toEqual(['<all_urls>']);
    expect(requiredOrigins('list', ['a.pl', '*.b.pl'])).toEqual(['*://a.pl/*', '*://*.b.pl/*']);
    expect(requiredOrigins('chats', ['a.pl'])).toEqual([]);
  });
});

describe('missingOrigins', () => {
  it('lists the origins not granted yet', async () => {
    const api = permissions(['*://a.pl/*']);
    expect(
      await missingOrigins(['*://a.pl/*', '*://b.pl/*'], api as unknown as Permissions),
    ).toEqual(['*://b.pl/*']);
  });
});

describe('originsForPage', () => {
  it('needs nothing on a chat site, on bad URLs or outside the scope', () => {
    expect(originsForPage('https://chatgpt.com/c/1', 'all', [])).toEqual([]);
    expect(originsForPage('not a url', 'all', [])).toEqual([]);
    expect(originsForPage('https://shop.pl/', 'chats', [])).toEqual([]);
  });

  it('needs <all_urls> for all, and the matching entries for list', () => {
    expect(originsForPage('https://shop.pl/cart', 'all', [])).toEqual(['<all_urls>']);
    expect(originsForPage('https://www.shop.pl/', 'list', ['*.shop.pl', 'x.pl'])).toEqual([
      '*://*.shop.pl/*',
    ]);
    expect(originsForPage('https://other.pl/', 'list', ['*.shop.pl'])).toEqual([]);
  });
});

describe('requestOrigins', () => {
  it('asks Chrome for the origins and reports the answer', async () => {
    const yes = permissions([], true);
    expect(await requestOrigins(['<all_urls>'], yes as unknown as Permissions)).toBe(true);
    expect(yes.request).toHaveBeenCalledWith({ origins: ['<all_urls>'] });
    const no = permissions([], false);
    expect(await requestOrigins(['*://a.pl/*'], no as unknown as Permissions)).toBe(false);
  });

  it('asks nothing when nothing is needed', async () => {
    const api = permissions([]);
    expect(await requestOrigins([], api as unknown as Permissions)).toBe(true);
    expect(api.request).not.toHaveBeenCalled();
  });
});
