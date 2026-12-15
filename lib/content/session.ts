// What the content script does on a page: watches fields for personal data (masking.ts) and, on
// chat sites, restores tokens in the model's answers (restore/observer.ts). The site's effective
// level (lib/sites/access.ts: the site's own level, the scope and the allow-list) decides whether
// anything runs; at `off` nothing is left on the page.
import { browser } from 'wxt/browser';
import { loadLocale, watchLocale } from '~/lib/i18n';
import {
  analyzeInConversation,
  analyzeText,
  getConversationMapping,
  renameConversation,
  restoreText,
} from './client';
import { type Conversation, trackConversation } from './conversation';
import { watchAttachments } from './attachment-warn';
import { interceptSends } from './auto-mask';
import { interceptPastes } from './paste-mask';
import { pasteGate } from './paste-gate';
import { watchMaskCommand } from './mask-command';
import { type MaskingSession, startMasking } from './masking';
import { logMasking } from './log-client';
import { type AnalyzeResponse, isMappingsChangedNotice } from '~/lib/shared/messages';
import { watchCopyButton } from './restore/copy-button';
import { observeMessages } from './restore/observer';
import { createDeclensionCache, findTokens } from '~/lib/shared/tokens';
import {
  type CategoryMode,
  type ChatDisplay,
  DEFAULT_CHAT_DISPLAY,
  DEFAULT_MASKING_MODE,
  DEFAULT_PASTE_MASK,
  type MaskingMode,
  type SiteLevel,
  categoryModeOf,
  getCategoryModes,
  getChatDisplay,
  getMaskingMode,
  getPasteMask,
  onCategoryModesChange,
  onChatDisplayChange,
  onMaskingModeChange,
  onPasteMaskChange,
} from '~/lib/settings';
import { watchSiteAccess } from '~/lib/sites/access';
import { type SiteAdapter, adapterFor } from '~/lib/sites';

/** polanon's restore of one cased token, e.g. `<OSOBA_1:wołacz>` -> "Janie Kowalski". */
export async function declineToken(token: string, original: string): Promise<string | undefined> {
  const base = findTokens(token)[0]?.base;
  if (base === undefined) return undefined;
  const response = await restoreText(token, { [base]: original });
  return response.ok ? response.text : undefined;
}

/** Analysis within the chat's conversation; a conflict (another tab stored first) is retried once. */
export async function analyzeInChat(
  conversation: Conversation,
  text: string,
  persist: boolean,
): Promise<AnalyzeResponse> {
  for (let attempt = 0; ; attempt++) {
    const key = conversation.key();
    const response = await analyzeInConversation(text, key, persist);
    if (response.ok && persist) conversation.update(key, response.result.mapping);
    if (response.ok || response.code !== 'conflict' || attempt > 0) return response;
  }
}

/** Each masking goes to the log as counts only (lib/log/); the worker may have it turned off. */
const onMasked = (report: Parameters<typeof logMasking>[0]): void => {
  void logMasking(report);
};

/** The settings every masking session follows, kept current from storage.sync. */
interface MaskingSettings {
  mode: () => MaskingMode;
  /** Whether pastes are masked before the page gets them. */
  pasteMask: () => boolean;
  defaultMode: (entityType: string) => CategoryMode;
  /** Called after the category defaults changed. */
  onDefaultsChange: (callback: () => void) => void;
  stop: () => void;
}

function trackMaskingSettings(): MaskingSettings {
  let mode: MaskingMode = DEFAULT_MASKING_MODE;
  let pasteMask = DEFAULT_PASTE_MASK;
  let modes = new Map<string, CategoryMode>();
  let notify = (): void => undefined;
  const showModes = (next: Map<string, CategoryMode>): void => {
    modes = next;
    notify();
  };
  const stopMode = onMaskingModeChange((next) => {
    mode = next;
  });
  const stopModes = onCategoryModesChange(showModes);
  const stopPasteMask = onPasteMaskChange((next) => {
    pasteMask = next;
  });
  void getPasteMask()
    .then((stored) => {
      pasteMask = stored;
    })
    .catch(() => undefined);
  void getMaskingMode()
    .then((stored) => {
      mode = stored;
    })
    .catch(() => undefined);
  void getCategoryModes()
    .then(showModes)
    .catch(() => undefined);
  return {
    mode: () => mode,
    pasteMask: () => pasteMask,
    defaultMode: (entityType) => categoryModeOf(modes, entityType),
    onDefaultsChange: (callback) => {
      notify = callback;
    },
    stop: () => {
      stopMode();
      stopModes();
      stopPasteMask();
    },
  };
}

/** The masking session with the settings applied; `stop` ends both. */
function startMaskingWithSettings(
  options: Omit<Parameters<typeof startMasking>[0], 'defaultMode' | 'typing'>,
): { masking: MaskingSession; settings: MaskingSettings; stop: () => void } {
  const settings = trackMaskingSettings();
  const masking = startMasking({
    ...options,
    defaultMode: settings.defaultMode,
    typing: { isActive: () => settings.mode() === 'typing' },
  });
  settings.onDefaultsChange(() => {
    masking.refreshDefaults();
  });
  const stopPastes = interceptPastes({
    doc: document,
    masking,
    isActive: settings.pasteMask,
    exclude: options.exclude,
  });
  const stopCommand = watchMaskCommand({ doc: document, masking, exclude: options.exclude });
  return {
    masking,
    settings,
    stop: () => {
      stopPastes();
      stopCommand();
      settings.stop();
      masking.stop();
    },
  };
}

/** Everything AInonim does on the page while the site is not `off`. Returns the teardown. */
export function startOnPage(adapter: SiteAdapter | null): () => void {
  if (!adapter) {
    // Outside chat sites every analysis is independent: nothing is stored.
    return startMaskingWithSettings({
      analyze: (text) => analyzeText(text),
      reusePreview: true,
      onMasked,
    }).stop;
  }

  let refresh = (): void => undefined;
  const conversation = trackConversation({
    adapter,
    currentUrl: () => location.href,
    getMapping: getConversationMapping,
    rename: renameConversation,
    onChange: () => {
      refresh();
    },
  });
  let display: ChatDisplay = DEFAULT_CHAT_DISPLAY;
  const declensions = createDeclensionCache(declineToken);
  const stopMessages = observeMessages(adapter, document, () => conversation.mapping(), {
    declensions,
    peek: () => display === 'peek',
  });
  const stopCopyButton = watchCopyButton({
    doc: document,
    adapter,
    getMapping: () => conversation.mapping(),
    decline: declensions.decline,
  });
  refresh = () => {
    stopMessages.refresh();
  };
  const showDisplay = (next: ChatDisplay): void => {
    if (next === display) return;
    display = next;
    refresh();
  };
  const stopDisplay = onChatDisplayChange(showDisplay);
  void getChatDisplay()
    .then(showDisplay)
    .catch(() => undefined);
  const {
    masking,
    settings,
    stop: stopMasking,
  } = startMaskingWithSettings({
    analyze: (text, persist) => analyzeInChat(conversation, text, persist),
    reusePreview: false,
    exclude: (field) => adapter.isAnswerElement(field),
    onMasked,
  });
  // Masking on send: only chat sites have it, as there a send is a known button or Enter in a
  // known composer, while on other pages Enter may mean a new line and a form may be sent many
  // ways. In mode `typing` it catches what a send came too quickly for.
  const stopAutoMask = interceptSends({
    doc: document,
    adapter,
    masking,
    isActive: () => settings.mode() !== 'manual',
  });
  const stopAttachments = watchAttachments({
    doc: document,
    adapter,
    onAttachment: (field) => {
      masking.showAttachmentWarning(field);
    },
  });
  // The popup deleted stored mappings: drop this tab's copy if its conversation was among them.
  const onNotice = (message: unknown, sender: { id?: string }): undefined => {
    if (sender.id === browser.runtime.id && isMappingsChangedNotice(message)) conversation.reload();
  };
  browser.runtime.onMessage.addListener(onNotice);
  return () => {
    browser.runtime.onMessage.removeListener(onNotice);
    stopDisplay();
    stopCopyButton();
    stopAttachments();
    stopAutoMask();
    stopMasking();
    stopMessages();
    conversation.stop();
  };
}

/**
 * The content script's main: runs `startOnPage` while the effective level of `url` is not `off`,
 * following every change of the site levels, the scope and the allow-list. `onInvalidated`
 * registers the teardown for when the extension is reloaded or removed.
 */
export function runContentScript(url: string, onInvalidated: (teardown: () => void) => void): void {
  const adapter = adapterFor(url);
  let stop: (() => void) | null = null;

  const apply = (level: SiteLevel): void => {
    if (level === 'off') {
      stop?.();
      stop = null;
    } else {
      stop ??= startOnPage(adapter);
    }
  };

  // Icons, panels, legends and restored titles keep the texts they were drawn with, so a new
  // language starts the page again: everything is drawn anew in it.
  void loadLocale();
  const stopLocale = watchLocale(() => {
    if (stop === null) return;
    stop();
    stop = startOnPage(adapter);
  });
  // Called with the level now and again whenever the site levels, scope or allow-list change it.
  const unsubscribe = watchSiteAccess(url, (access) => {
    apply(access.level);
  });
  onInvalidated(() => {
    stopLocale();
    unsubscribe();
    apply('off');
  });
}

/** How often the content script checks, while the document is parsed, whether it is done. */
export const PARSE_POLL_MS = 100;

/**
 * The content script's entry, run at document_start: the paste gate (paste-gate.ts) goes in at
 * once, before any page script can add a paste listener, and the rest once the document is
 * parsed. A page's document.open() erases every listener on the document, DOMContentLoaded's too,
 * so a timer checks the parsing as well. `signal` (the content script context's) drops the wait
 * if the extension goes first.
 */
export function startContentScript(
  url: string,
  onInvalidated: (teardown: () => void) => void,
  signal?: AbortSignal,
): void {
  pasteGate(window);
  if (document.readyState !== 'loading') {
    runContentScript(url, onInvalidated);
    return;
  }
  let started = false;
  const run = (): void => {
    clearInterval(poll);
    if (started || signal?.aborted === true) return;
    started = true;
    runContentScript(url, onInvalidated);
  };
  document.addEventListener('DOMContentLoaded', run, { once: true, signal });
  // `run` is only called later, from the event or the timer, so `poll` is set by then.
  const poll = setInterval(() => {
    if (signal?.aborted === true || document.readyState !== 'loading') run();
  }, PARSE_POLL_MS);
}
