// Where the content script may run, as Chrome match patterns.
import { adapters } from './index';

/**
 * The AI chat sites AInonim has an adapter for. The content script is declared for them in the
 * manifest, so it runs there from installation, with no extra permission.
 */
export const CHAT_MATCH_PATTERNS: readonly string[] = adapters.flatMap((adapter) =>
  adapter.hosts.map((host) => `https://${host}/*`),
);

/**
 * The content script for sites beyond the AI chats (entrypoints/content-any.content.ts): the
 * service worker registers it for the granted sites, the popup runs it in the open tab.
 */
export const SITE_SCRIPT_FILE = '/content-scripts/content-any.js';

/** The optional permission behind "Na wszystkich stronach". */
export const ALL_SITES_ORIGIN = '<all_urls>';

/**
 * The match pattern of an allow-list entry (lib/settings/site-patterns.ts): `example.com` or
 * `*.example.com`, any scheme and port. Chrome reads `*.example.com` as the domain and all its
 * subdomains, as the allow-list does.
 */
export function originOfSitePattern(pattern: string): string {
  return `*://${pattern}/*`;
}
