// The popup: what AInonim does on the active tab, and the settings that apply to every site.
import { browser } from 'wxt/browser';
import { t } from '~/lib/i18n';
import { type ManageClient, manageClient } from './manage-client';
import { copyToClipboard, createSupportLinks } from './support';
import {
  addAllowedSite,
  getChatDisplay,
  getMaskingMode,
  getAllowedSites,
  getSiteLevel,
  getSiteScope,
  isChatDisplay,
  isMaskingMode,
  isSiteLevel,
  onChatDisplayChange,
  onMaskingModeChange,
  onSiteLevelChange,
  setChatDisplay,
  setMaskingMode,
  setSiteLevel,
} from '~/lib/settings';
import { type SiteAccess, watchSiteAccess } from '~/lib/sites/access';
import {
  injectSiteScript,
  missingOrigins,
  originsForPage,
  requestOrigins,
} from '~/lib/sites/host-access';
import { originOfSitePattern } from '~/lib/sites/match-patterns';
import { conversationKeyOfUrl, createStoredMappingsView } from './stored-mappings';
import { accessText, describeTabUrl, unsupportedNote } from './tab-target';

function element<T extends HTMLElement>(doc: Document, id: string, type: new () => T): T {
  const found = doc.getElementById(id);
  if (!(found instanceof type)) throw new Error(`popup: missing #${id}`);
  return found;
}

function check(fieldset: HTMLFieldSetElement, name: string, value: string): void {
  for (const input of fieldset.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) {
    input.checked = input.value === value;
  }
}

function showLevel(fieldset: HTMLFieldSetElement, level: string): void {
  check(fieldset, 'level', level);
}

/** The chat display switch: one setting for every chat site, so it is shown on any tab. */
async function initDisplay(fieldset: HTMLFieldSetElement): Promise<void> {
  check(fieldset, 'display', await getChatDisplay());
  fieldset.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isChatDisplay(value)) return;
    setChatDisplay(value).catch((error: unknown) => {
      console.error('AInonim: saving the chat display failed', error);
      void getChatDisplay().then((display) => {
        check(fieldset, 'display', display);
      });
    });
  });
  onChatDisplayChange((display) => {
    check(fieldset, 'display', display);
  });
}

/** Manual or automatic masking: one setting for every site, like the chat display. */
async function initMaskingMode(fieldset: HTMLFieldSetElement): Promise<void> {
  check(fieldset, 'mask-mode', await getMaskingMode());
  fieldset.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isMaskingMode(value)) return;
    setMaskingMode(value).catch((error: unknown) => {
      console.error('AInonim: saving the masking mode failed', error);
      void getMaskingMode().then((mode) => {
        check(fieldset, 'mask-mode', mode);
      });
    });
  });
  onMaskingModeChange((mode) => {
    check(fieldset, 'mask-mode', mode);
  });
}

/** Run the content script in the tab right away, once Chrome has granted access to its site. */
function injectAfterGrant(tabId: number | undefined, granted: boolean): void {
  if (!granted || tabId === undefined) return;
  injectSiteScript(tabId).catch((error: unknown) => {
    console.error('AInonim: starting on this tab failed', error);
  });
}

/**
 * The effective state for this site; "Dodaj do listy" when only the allow-list keeps it off; and
 * "Zezwól" when the scope covers the site but Chrome has not granted AInonim access to it yet.
 */
function initAccess(doc: Document, url: string, hostname: string, tabId: number | undefined): void {
  const box = element(doc, 'access', HTMLDivElement);
  const text = element(doc, 'access-text', HTMLParagraphElement);
  const allow = element(doc, 'allow-site', HTMLButtonElement);
  const missingLine = element(doc, 'access-missing', HTMLParagraphElement);
  const grant = element(doc, 'grant-access', HTMLButtonElement);
  let current: SiteAccess | undefined;
  /** The origins to ask for, known before a click so the request runs within it. */
  let missing: string[] = [];
  let generation = 0;

  const refreshPermission = async (): Promise<void> => {
    const mine = ++generation;
    let next: string[] = [];
    if (current !== undefined && current.level !== 'off') {
      try {
        const origins = originsForPage(url, await getSiteScope(), await getAllowedSites());
        next = await missingOrigins(origins);
      } catch (error) {
        console.error('AInonim: checking the site access failed', error);
      }
    }
    if (mine !== generation) return;
    missing = next;
    missingLine.hidden = missing.length === 0;
    grant.hidden = missing.length === 0;
    grant.disabled = false;
  };

  const show = (access: SiteAccess): void => {
    current = access;
    text.textContent = accessText(access);
    box.dataset.level = access.level;
    allow.hidden = access.reason !== 'not-listed';
    allow.disabled = false;
    box.hidden = false;
    void refreshPermission();
  };
  allow.addEventListener('click', () => {
    allow.disabled = true;
    // Saved first: Chrome may close the popup for its prompt, and the service worker registers
    // the content script once access is granted. The request starts within the click.
    const saved = addAllowedSite(hostname);
    const asked = requestOrigins([originOfSitePattern(hostname)]).catch(() => false);
    saved.catch((error: unknown) => {
      console.error('AInonim: adding the site to the list failed', error);
      text.textContent = t().popup.allowSiteFailed;
      allow.disabled = false;
    });
    void Promise.all([saved, asked]).then(
      ([, granted]) => {
        injectAfterGrant(tabId, granted);
      },
      () => undefined,
    );
  });
  grant.addEventListener('click', () => {
    grant.disabled = true;
    requestOrigins(missing).then(
      (granted) => {
        injectAfterGrant(tabId, granted);
        void refreshPermission();
      },
      (error: unknown) => {
        console.error('AInonim: asking for access failed', error);
        grant.disabled = false;
      },
    );
  });
  const refresh = (): void => {
    void refreshPermission();
  };
  browser.permissions.onAdded.addListener(refresh);
  browser.permissions.onRemoved.addListener(refresh);
  watchSiteAccess(url, show);
}

/**
 * Fill the popup (entrypoints/popup/index.html) for the active tab: the site's level and
 * effective state, the masking mode, the chat display and the stored mappings. Resolves once the
 * controls for the tab are shown.
 */
export async function initPopup(doc: Document, manage: ManageClient = manageClient): Promise<void> {
  element(doc, 'support', HTMLDivElement).replaceWith(
    createSupportLinks(doc, { extensionId: browser.runtime.id, copy: copyToClipboard }),
  );
  const hostLine = element(doc, 'host', HTMLParagraphElement);
  const fieldset = element(doc, 'level', HTMLFieldSetElement);
  const note = element(doc, 'note', HTMLParagraphElement);
  const stored = element(doc, 'stored', HTMLElement);
  void initMaskingMode(element(doc, 'mask-mode', HTMLFieldSetElement));
  void initDisplay(element(doc, 'display', HTMLFieldSetElement));
  element(doc, 'settings', HTMLAnchorElement).addEventListener('click', (event) => {
    event.preventDefault();
    void browser.runtime.openOptionsPage();
  });

  // The popup is opened by the user's click, so activeTab exposes this tab's URL without `tabs`.
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const target = describeTabUrl(tab?.url);

  void createStoredMappingsView(stored, manage, conversationKeyOfUrl(tab?.url)).reload();

  if (target.kind === 'unsupported') {
    note.textContent = unsupportedNote(target);
    note.hidden = false;
    return;
  }

  const { hostname } = target;
  hostLine.textContent = hostname;
  initAccess(doc, tab?.url ?? '', hostname, tab?.id);
  showLevel(fieldset, await getSiteLevel(hostname));
  fieldset.hidden = false;

  fieldset.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isSiteLevel(value)) return;
    setSiteLevel(hostname, value).catch((error: unknown) => {
      console.error('AInonim: saving the site level failed', error);
      void getSiteLevel(hostname).then((level) => {
        showLevel(fieldset, level);
      });
    });
  });

  onSiteLevelChange((change) => {
    if (change.hostname === hostname) showLevel(fieldset, change.level);
  });
}
