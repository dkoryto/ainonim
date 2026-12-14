// Keyboard shortcuts (manifest `commands`). Chrome runs them in this worker even when the page
// keeps the keys for itself; the worker tells the active tab's content script what to do.
import { MASK_FIELD_COMMAND, type MaskFieldCommand } from '~/lib/shared/messages';

export { MASK_FIELD_COMMAND };

/** The part of `browser.tabs` the commands need. */
export interface CommandTabs {
  query: (filter: { active: true; currentWindow: true }) => Promise<{ id?: number }[]>;
  sendMessage: (tabId: number, message: MaskFieldCommand) => Promise<unknown>;
}

/** The `commands.onCommand` listener. Resolves once the tab was told (or could not be). */
export function createCommandHandler(
  tabs: CommandTabs,
): (command: string, tab?: { id?: number }) => Promise<void> {
  return async (command, tab) => {
    if (command !== MASK_FIELD_COMMAND) return;
    const tabId =
      tab?.id ?? (await tabs.query({ active: true, currentWindow: true }).catch(() => []))[0]?.id;
    if (tabId === undefined) return;
    // A tab without the content script (a browser page, a site AInonim may not access) rejects.
    await tabs.sendMessage(tabId, { type: 'ainonim/mask-field' }).catch(() => undefined);
  };
}
