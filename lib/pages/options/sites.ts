// Tab "Strony": where AInonim works. The scope (every site, AI chats only, or an allow-list), the
// chat sites AInonim supports, the allow-list and the block-list (sites set to "Wyłączone", the
// same setting as the switch in the popup).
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

export async function mountSites(panel: HTMLElement): Promise<void> {
  const doc = panel.ownerDocument;
  const text = t().options.sites;
  const scopeGroup = radioGroup(doc, 'site-scope', text.scopeLegend, scopeOptions());

  const allowed = siteListEditor(doc, {
    className: 'allowed',
    title: text.allowedTitle,
    hint: text.allowedHint,
    empty: text.allowedEmpty,
    placeholder: text.allowedPlaceholder,
    allowWildcard: true,
    max: MAX_ALLOWED_SITES,
    add: addAllowedSite,
    remove: removeAllowedSite,
    saveError,
  });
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
    checkRadio(scopeGroup, scope);
    allowed.section.hidden = scope !== 'list';
  };
  scopeGroup.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isSiteScope(value)) return;
    allowed.section.hidden = value !== 'list';
    void setSiteScope(value).catch(async () => {
      showScope(await getSiteScope());
    });
  });
  onSiteScopeChange(showScope);
  onAllowedSitesChange(allowed.show);
  const reloadBlocked = async (): Promise<void> => {
    blocked.show(await getBlockedSites().catch(() => []));
  };
  onSiteLevelChange(() => {
    void reloadBlocked();
  });

  showScope(await getSiteScope().catch(() => 'all' as const));
  allowed.show(await getAllowedSites().catch(() => []));
  await reloadBlocked();

  panel.replaceChildren(
    ...heading(doc, text.title, text.titleHint),
    scopeGroup,
    allowed.section,
    chatList(doc),
    blocked.section,
  );
}
