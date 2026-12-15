import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { PASTE_MASK_KEY, getPasteMask, onPasteMaskChange, setPasteMask } from '~/lib/settings';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('paste masking switch', () => {
  it('is off by default and stores only true', async () => {
    const seen: boolean[] = [];
    const stop = onPasteMaskChange((enabled) => seen.push(enabled));
    expect(await getPasteMask()).toBe(false);

    await setPasteMask(true);
    expect((await fakeBrowser.storage.sync.get(PASTE_MASK_KEY))[PASTE_MASK_KEY]).toBe(true);
    expect(await getPasteMask()).toBe(true);
    await setPasteMask(false);

    expect(await fakeBrowser.storage.sync.get(PASTE_MASK_KEY)).toEqual({});
    expect(seen).toEqual([true, false]);
    stop();
  });

  it('reads a stored value of another type as off', async () => {
    await fakeBrowser.storage.sync.set({ [PASTE_MASK_KEY]: 'yes' });
    expect(await getPasteMask()).toBe(false);
  });
});
