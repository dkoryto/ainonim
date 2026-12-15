// The content script on sites beyond the AI chats (entrypoints/content-any.content.ts). Chrome
// runs it only where the user granted AInonim access: `<all_urls>` for "Na wszystkich stronach",
// or single sites from the allow-list. The service worker keeps one registration whose matches are
// exactly the granted origins, and updates it whenever permissions change.
import type { browser } from 'wxt/browser';
import { CHAT_MATCH_PATTERNS, SITE_SCRIPT_FILE } from '~/lib/sites/match-patterns';

export const SITE_SCRIPT_ID = 'ainonim-sites';

type Api = Pick<typeof browser, 'permissions' | 'scripting'>;

/** The granted origins the extra script should run on: everything but the chat sites' own. */
export function siteScriptMatches(origins: readonly string[]): string[] {
  const chats = new Set(CHAT_MATCH_PATTERNS);
  return [...new Set(origins)].filter((origin) => !chats.has(origin));
}

/**
 * Make the registration match the granted origins: register, update or unregister. Calls are
 * queued, so overlapping permission events cannot leave a stale registration.
 */
export function createSiteScriptSync(api: Api): () => Promise<void> {
  let queue: Promise<void> = Promise.resolve();
  const sync = async (): Promise<void> => {
    const { origins = [] } = await api.permissions.getAll();
    const matches = siteScriptMatches(origins);
    const existing = await api.scripting.getRegisteredContentScripts({ ids: [SITE_SCRIPT_ID] });
    if (matches.length === 0) {
      if (existing.length > 0)
        await api.scripting.unregisterContentScripts({ ids: [SITE_SCRIPT_ID] });
      return;
    }
    const script = {
      id: SITE_SCRIPT_ID,
      js: [SITE_SCRIPT_FILE],
      matches,
      // The chat sites have the manifest's script already.
      excludeMatches: [...CHAT_MATCH_PATTERNS],
      allFrames: true,
      // At document_start, so the paste gate comes before any page script (lib/content/paste-gate.ts).
      runAt: 'document_start' as const,
      persistAcrossSessions: true,
    };
    if (existing.length > 0) await api.scripting.updateContentScripts([script]);
    else await api.scripting.registerContentScripts([script]);
  };
  return () => {
    queue = queue.then(sync, sync);
    return queue;
  };
}
