import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { isOlderVersion, migrateSiteScope } from '~/lib/background/scope-migration';
import { SITE_SCOPE_KEY, getSiteScope } from '~/lib/settings';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('isOlderVersion', () => {
  it('compares dotted versions numerically', () => {
    expect(isOlderVersion('0.6.0', '0.7.0')).toBe(true);
    expect(isOlderVersion('0.6.10', '0.7.0')).toBe(true);
    expect(isOlderVersion('0.10.0', '0.7.0')).toBe(false);
    expect(isOlderVersion('0.7', '0.7.0')).toBe(false);
    expect(isOlderVersion('0.7.0', '0.7.0')).toBe(false);
    expect(isOlderVersion('1.0.0', '0.7.0')).toBe(false);
  });
});

describe('migrateSiteScope', () => {
  const sync = () => fakeBrowser.storage.sync;

  it('keeps "all" for a user updating from before optional access with the old default', async () => {
    expect(await getSiteScope()).toBe('chats');
    expect(await migrateSiteScope({ reason: 'update', previousVersion: '0.6.0' }, sync())).toBe(
      true,
    );
    expect(await getSiteScope()).toBe('all');
  });

  it('leaves a scope the user chose, new installs and later updates alone', async () => {
    await fakeBrowser.storage.sync.set({ [SITE_SCOPE_KEY]: 'list' });
    expect(await migrateSiteScope({ reason: 'update', previousVersion: '0.5.3' }, sync())).toBe(
      false,
    );
    expect(await getSiteScope()).toBe('list');

    fakeBrowser.reset();
    expect(await migrateSiteScope({ reason: 'install' }, sync())).toBe(false);
    expect(await migrateSiteScope({ reason: 'update', previousVersion: '0.7.0' }, sync())).toBe(
      false,
    );
    expect(await migrateSiteScope({ reason: 'update' }, sync())).toBe(false);
    expect(await getSiteScope()).toBe('chats');
  });
});
