import { syncedSetting } from './storage';

/**
 * storage.sync key: `true` masks pasted text before the page gets it (lib/content/paste-mask.ts);
 * absent means off. Off by default: a masked paste waits for the analysis and is written as
 * plain text, so pasted formatting is lost.
 */
export const PASTE_MASK_KEY = 'pasteMask';

export const DEFAULT_PASTE_MASK = false;

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

const pasteMask = syncedSetting(PASTE_MASK_KEY, isBoolean, DEFAULT_PASTE_MASK);

/** Whether pasted text is masked before it reaches the field. */
export const getPasteMask = pasteMask.get;
export const setPasteMask = pasteMask.set;
export const onPasteMaskChange = pasteMask.onChange;
