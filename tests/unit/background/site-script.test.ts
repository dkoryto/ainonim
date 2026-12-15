import { describe, expect, it, vi } from 'vitest';
import {
  SITE_SCRIPT_ID,
  createSiteScriptSync,
  siteScriptMatches,
} from '~/lib/background/site-script';
import { injectSiteScript } from '~/lib/sites/host-access';
import { CHAT_MATCH_PATTERNS, SITE_SCRIPT_FILE } from '~/lib/sites/match-patterns';

interface Registered {
  id: string;
  matches?: string[];
  excludeMatches?: string[];
}

/** permissions + scripting with granted origins and one registration slot. */
function fakeApi(origins: string[]) {
  let registered: Registered[] = [];
  const api = {
    permissions: { getAll: vi.fn(() => Promise.resolve({ origins: [...origins] })) },
    scripting: {
      getRegisteredContentScripts: vi.fn(({ ids }: { ids: string[] }) =>
        Promise.resolve(registered.filter((script) => ids.includes(script.id))),
      ),
      registerContentScripts: vi.fn((scripts: Registered[]) => {
        registered = [...registered, ...scripts];
        return Promise.resolve();
      }),
      updateContentScripts: vi.fn((scripts: Registered[]) => {
        registered = registered.map((old) => scripts.find((s) => s.id === old.id) ?? old);
        return Promise.resolve();
      }),
      unregisterContentScripts: vi.fn(({ ids }: { ids: string[] }) => {
        registered = registered.filter((script) => !ids.includes(script.id));
        return Promise.resolve();
      }),
      executeScript: vi.fn(() => Promise.resolve([])),
    },
  };
  return {
    api,
    registered: () => registered,
    grant: (next: string[]) => {
      origins = next;
    },
  };
}

type Api = Parameters<typeof createSiteScriptSync>[0];

describe('siteScriptMatches', () => {
  it("leaves out the chat sites' own patterns and duplicates", () => {
    const chat = CHAT_MATCH_PATTERNS[0] ?? '';
    expect(siteScriptMatches([chat, '<all_urls>', '*://example.com/*', '<all_urls>'])).toEqual([
      '<all_urls>',
      '*://example.com/*',
    ]);
  });
});

describe('createSiteScriptSync', () => {
  it('registers nothing while only the chat sites are granted', async () => {
    const fake = fakeApi([...CHAT_MATCH_PATTERNS]);
    await createSiteScriptSync(fake.api as unknown as Api)();
    expect(fake.registered()).toEqual([]);
    expect(fake.api.scripting.registerContentScripts).not.toHaveBeenCalled();
  });

  it('registers for granted sites, updates on a change and unregisters when revoked', async () => {
    const fake = fakeApi(['*://example.com/*']);
    const sync = createSiteScriptSync(fake.api as unknown as Api);

    await sync();
    expect(fake.registered()).toEqual([
      expect.objectContaining({
        id: SITE_SCRIPT_ID,
        js: [SITE_SCRIPT_FILE],
        matches: ['*://example.com/*'],
        excludeMatches: [...CHAT_MATCH_PATTERNS],
        allFrames: true,
        runAt: 'document_start',
        persistAcrossSessions: true,
      }),
    ]);

    fake.grant(['<all_urls>']);
    await sync();
    expect(fake.api.scripting.updateContentScripts).toHaveBeenCalledOnce();
    expect(fake.registered()[0]?.matches).toEqual(['<all_urls>']);

    fake.grant([]);
    await sync();
    expect(fake.registered()).toEqual([]);
  });

  it('runs overlapping calls one after another and keeps going after a failure', async () => {
    const fake = fakeApi(['<all_urls>']);
    fake.api.permissions.getAll.mockRejectedValueOnce(new Error('busy'));
    const sync = createSiteScriptSync(fake.api as unknown as Api);
    const first = sync();
    const second = sync();
    await expect(first).rejects.toThrow('busy');
    await second;
    expect(fake.api.scripting.registerContentScripts).toHaveBeenCalledOnce();
    expect(fake.registered()).toHaveLength(1);
  });
});

describe('injectSiteScript', () => {
  it('runs the script in every frame of the tab', async () => {
    const fake = fakeApi([]);
    await injectSiteScript(7, fake.api.scripting);
    expect(fake.api.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 7, allFrames: true },
      files: [SITE_SCRIPT_FILE],
    });
  });
});
