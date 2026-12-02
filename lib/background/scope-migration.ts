// Up to 0.6, AInonim ran on every site and the scope "Na wszystkich stronach" was the default.
// From 0.7 access beyond the AI chats is an optional permission and the default scope is "Tylko w
// czatach AI". A user updating from an older version keeps working the way they chose: an unset
// scope (which meant "all") is stored as "all", and the popup and options then offer to grant the
// permission it needs.
import { SITE_SCOPE_KEY } from '~/lib/settings';

/** The first version with optional access to all sites. */
export const OPTIONAL_ACCESS_VERSION = '0.7.0';

/** Whether version `a` is older than `b` (dotted numbers, missing parts count as 0). */
export function isOlderVersion(a: string, b: string): boolean {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff < 0;
  }
  return false;
}

interface SyncArea {
  get: (key: string) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
}

/** On an update from before OPTIONAL_ACCESS_VERSION, keep an unset scope at its old meaning. */
export async function migrateSiteScope(
  details: { reason: string; previousVersion?: string },
  sync: SyncArea,
): Promise<boolean> {
  if (details.reason !== 'update' || details.previousVersion === undefined) return false;
  if (!isOlderVersion(details.previousVersion, OPTIONAL_ACCESS_VERSION)) return false;
  const stored = await sync.get(SITE_SCOPE_KEY);
  if (stored[SITE_SCOPE_KEY] !== undefined) return false;
  await sync.set({ [SITE_SCOPE_KEY]: 'all' });
  return true;
}
