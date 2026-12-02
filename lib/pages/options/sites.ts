// Tab "Strony": where AInonim works. The scope (every site, AI chats only, or an allow-list), the
// chat sites AInonim supports, the allow-list and the block-list (sites set to "Wyłączone", the
// same setting as the switch in the popup). "Na wszystkich stronach" and the allow-list need
// Chrome's permission for the sites they cover (lib/sites/host-access.ts): choosing them asks for
// it, and a notice with "Zezwól" stays while some of it is missing.
import { browser } from 'wxt/browser';
import {
  MAX_ALLOWED_SITES,
  SYNC_ITEM_QUOTA_BYTES,
  type SiteScope,
  SiteListTooLargeError,
  addAllowedSite,
  getAllowedSites,
  getBlockedSites,
  getSiteScope,
  isSiteScope,
  onAllowedSitesChange,
  onSiteLevelChange,
  onSiteScopeChange,
  removeAllowedSite,
  setSiteLevel,
  setSiteScope,
  parseSitePattern,
} from '~/lib/settings';
import { type SiteAdapter, adapters } from '~/lib/sites';
import { missingOrigins, requestOrigins, requiredOrigins } from '~/lib/sites/host-access';
import { originOfSitePattern } from '~/lib/sites/match-patterns';
import { button } from '~/lib/pages/controls';
import { t } from '~/lib/i18n';
import { heading, make } from './dom';
import { checkRadio, radioGroup } from './general';

/** Display names of the chat adapters; an adapter missing here is shown by its id. */
export const CHAT_NAMES: Readonly<Record<string, string>> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  grok: 'Grok',
  perplexity: 'Perplexity',
  kimi: 'Kimi',
  deepseek: 'DeepSeek',
  mistral: 'Mistral Le Chat',
  copilot: 'Microsoft Copilot',
  qwen: 'Qwen',
};

export function chatName(adapter: Pick<SiteAdapter, 'id'>): string {
  return (Object.hasOwn(CHAT_NAMES, adapter.id) && CHAT_NAMES[adapter.id]) || adapter.id;
}

/** Sites set to "Wyłączone": capped like the allow-list, so siteLevels stays well within quota. */
export const MAX_BLOCKED_SITES = MAX_ALLOWED_SITES;

/** The scopes with their labels and hints, in the current language. */
export function scopeOptions(): { value: SiteScope; label: string; hint: string }[] {
  const text = t().options.sites;
  return [
    { value: 'all', label: text.scopeAll, hint: text.scopeAllHint },
    { value: 'chats', label: text.scopeChats, hint: text.scopeChatsHint },
    { value: 'list', label: text.scopeList, hint: text.scopeListHint },
  ];
}

interface SiteListEditor {
  section: HTMLElement;
  show: (sites: readonly string[]) => void;
}

interface SiteListOptions {
  className: string;
  title: string;
  hint: string;
  empty: string;
  placeholder: string;
  allowWildcard: boolean;
  max: number;
  add: (pattern: string) => Promise<void>;
  remove: (pattern: string) => Promise<void>;
  saveError: (error: unknown) => string;
}

/** The form that adds a site: a text input and "Dodaj". */
function siteForm(
  doc: Document,
  options: SiteListOptions,
): { form: HTMLFormElement; input: HTMLInputElement } {
  const form = make(doc, 'form', 'site-add');
  const input = make(doc, 'input', 'site-input');
  input.type = 'text';
  input.placeholder = options.placeholder;
  input.setAttribute('aria-label', options.title);
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 300;
  const addButton = button(doc, t().options.sites.add);
  addButton.type = 'submit';
  form.append(input, addButton);
  return { form, input };
}

function siteRow(doc: Document, site: string, onRemove: () => void): HTMLLIElement {
  const row = make(doc, 'li', 'site-row');
  const remove = button(doc, t().options.sites.remove, 'site-remove');
  remove.setAttribute('aria-label', t().options.sites.removeSite(site));
  remove.addEventListener('click', onRemove);
  row.append(make(doc, 'span', 'site-name', site), remove);
  return row;
}

/**
 * A list of hostnames with a remove button each, and an input to add one. `add` and `remove`
 * write the setting; the list is redrawn from the change notification.
 */
function siteListEditor(doc: Document, options: SiteListOptions): SiteListEditor {
  const section = make(doc, 'section', `site-list ${options.className}`);
  const list = make(doc, 'ul', 'sites');
  const empty = make(doc, 'p', 'sites-empty', options.empty);
  const { form, input } = siteForm(doc, options);
  const status = make(doc, 'p', 'status');
  status.setAttribute('role', 'status');
  const showError = (error: unknown): void => {
    status.textContent = options.saveError(error);
  };
  let count = 0;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const parsed = parseSitePattern(input.value, options.allowWildcard);
    if (!parsed.ok) {
      status.textContent = t().options.sites.problems[parsed.problem];
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    if (count >= options.max) {
      status.textContent = t().options.sites.tooMany(options.max);
      return;
    }
    input.removeAttribute('aria-invalid');
    status.textContent = '';
    options.add(parsed.pattern).then(() => {
      input.value = '';
    }, showError);
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    status.textContent = '';
  });

  const show = (sites: readonly string[]): void => {
    count = sites.length;
    list.replaceChildren(
      ...sites.map((site) =>
        siteRow(doc, site, () => {
          options.remove(site).catch(showError);
        }),
      ),
    );
    empty.hidden = sites.length > 0;
  };

  section.append(
    make(doc, 'h3', 'section-title', options.title),
    make(doc, 'p', 'hint', options.hint),
  );
  section.append(list, empty, form, status);
  return { section, show };
}

function saveError(error: unknown): string {
  if (error instanceof SiteListTooLargeError) {
    const kb = String(SYNC_ITEM_QUOTA_BYTES / 1024);
    return t().options.sites.tooLarge(kb);
  }
  return t().options.sites.saveFailed;
}

function chatList(doc: Document): HTMLElement {
  const section = make(doc, 'section', 'site-list chats');
  const list = make(doc, 'ul', 'chat-names');
  for (const adapter of adapters) list.append(make(doc, 'li', undefined, chatName(adapter)));
  section.append(
    make(doc, 'h3', 'section-title', t().options.sites.chatsTitle),
    make(doc, 'p', 'hint', t().options.sites.chatsHint),
    list,
  );
  return section;
}

/** Ask for `origins` without letting a failed or refused request break the caller. */
function ask(origins: readonly string[]): void {
  requestOrigins(origins).catch((error: unknown) => {
    console.error('AInonim: asking for access failed', error);
  });
}

interface AccessNotice {
  element: HTMLElement;
  refresh: (scope: SiteScope, sites: readonly string[]) => Promise<void>;
}

/** "AInonim nie ma jeszcze uprawnień…" with "Zezwól", shown while the scope lacks access. */
function accessNotice(doc: Document): AccessNotice {
  const text = t().options.sites;
  const element = make(doc, 'div', 'access-notice');
  element.setAttribute('role', 'status');
  const message = make(doc, 'p', 'access-notice-text');
  const grant = button(doc, text.grantAccess, 'access-grant');
  element.append(message, grant);
  element.hidden = true;
  /** Known before a click, so the request runs within it. */
  let missing: string[] = [];
  let generation = 0;
  grant.addEventListener('click', () => {
    ask(missing);
  });
  const refresh = async (scope: SiteScope, sites: readonly string[]): Promise<void> => {
    const mine = ++generation;
    const next = await missingOrigins(requiredOrigins(scope, sites)).catch((error: unknown) => {
      console.error('AInonim: checking the site access failed', error);
      return [];
    });
    if (mine !== generation) return;
    missing = next;
    element.hidden = missing.length === 0;
    message.textContent =
      scope === 'all' ? text.accessAllMissing : text.accessListMissing(missing.length);
  };
  return { element, refresh };
}

/**
 * Save the scope the user picks. `chosen` runs within the click, right after the save starts (so
 * a permission request keeps the user's gesture); a failed save puts the stored scope back.
 */
function onScopeChosen(
  group: HTMLFieldSetElement,
  chosen: (scope: SiteScope) => void,
  showScope: (scope: SiteScope) => void,
): void {
  group.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isSiteScope(value)) return;
    const saved = setSiteScope(value);
    chosen(value);
    void saved.catch(async () => {
      showScope(await getSiteScope());
    });
  });
}

/**
 * The allow-list editor. Adding a site saves it, then asks Chrome for that site within the user's
 * click (in the "list" scope); removing it gives its access back.
 */
function allowedSitesEditor(doc: Document, scope: () => SiteScope): SiteListEditor {
  const text = t().options.sites;
  return siteListEditor(doc, {
    className: 'allowed',
    title: text.allowedTitle,
    hint: text.allowedHint,
    empty: text.allowedEmpty,
    placeholder: text.allowedPlaceholder,
    allowWildcard: true,
    max: MAX_ALLOWED_SITES,
    add: (pattern) => {
      const saved = addAllowedSite(pattern);
      if (scope() === 'list') ask([originOfSitePattern(pattern)]);
      return saved;
    },
    remove: (pattern) => {
      const removed = removeAllowedSite(pattern);
      void browser.permissions
        .remove({ origins: [originOfSitePattern(pattern)] })
        .catch(() => undefined);
      return removed;
    },
    saveError,
  });
}

export async function mountSites(panel: HTMLElement): Promise<void> {
  const doc = panel.ownerDocument;
  const text = t().options.sites;
  const scopeGroup = radioGroup(doc, 'site-scope', text.scopeLegend, scopeOptions());
  const notice = accessNotice(doc);
  let currentScope: SiteScope = 'chats';
  let currentSites: readonly string[] = [];
  const refreshNotice = (): void => {
    void notice.refresh(currentScope, currentSites);
  };

  const allowed = allowedSitesEditor(doc, () => currentScope);
  const blocked = siteListEditor(doc, {
    className: 'blocked',
    title: text.blockedTitle,
    hint: text.blockedHint,
    empty: text.blockedEmpty,
    placeholder: text.blockedPlaceholder,
    allowWildcard: false,
    max: MAX_BLOCKED_SITES,
    add: (host) => setSiteLevel(host, 'off'),
    remove: (host) => setSiteLevel(host, 'warn'),
    saveError,
  });

  const showScope = (scope: SiteScope): void => {
    currentScope = scope;
    checkRadio(scopeGroup, scope);
    allowed.section.hidden = scope !== 'list';
    refreshNotice();
  };
  const showAllowed = (sites: readonly string[]): void => {
    currentSites = sites;
    allowed.show(sites);
    refreshNotice();
  };
  onScopeChosen(
    scopeGroup,
    (value) => {
      allowed.section.hidden = value !== 'list';
      ask(requiredOrigins(value, currentSites));
    },
    showScope,
  );
  onSiteScopeChange(showScope);
  onAllowedSitesChange(showAllowed);
  browser.permissions.onAdded.addListener(refreshNotice);
  browser.permissions.onRemoved.addListener(refreshNotice);
  const reloadBlocked = async (): Promise<void> => {
    blocked.show(await getBlockedSites().catch(() => []));
  };
  onSiteLevelChange(() => {
    void reloadBlocked();
  });

  showAllowed(await getAllowedSites().catch(() => []));
  showScope(await getSiteScope().catch(() => 'chats' as const));
  await reloadBlocked();

  panel.replaceChildren(
    ...heading(doc, text.title, text.titleHint),
    scopeGroup,
    notice.element,
    allowed.section,
    chatList(doc),
    blocked.section,
  );
}
