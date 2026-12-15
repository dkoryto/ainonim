// The keyboard shortcut "Zamaskuj pole" (lib/background/commands.ts): the service worker tells
// the tab, and the frame whose field has the focus masks it as automatic masking before a send
// does: what the panel has checked, else everything as the category defaults say.
import { browser } from 'wxt/browser';
import type { EditableField } from '~/lib/content/fields/text';
import { fieldOf, isExcluded } from '~/lib/content/fields/editable';
import { isMaskFieldCommand } from '~/lib/shared/messages';
import { SEND_TIMEOUT_MS } from './auto-mask';
import type { MaskingSession } from './masking';

export interface MaskCommandOptions {
  doc: Document;
  masking: Pick<MaskingSession, 'maskForSend'>;
  /** Fields to leave alone besides passwords and the like (e.g. editors inside chat answers). */
  exclude?: (field: EditableField) => boolean;
  timeoutMs?: number;
}

/** The field that has the focus in `doc`, looking into open shadow roots. */
export function focusedField(doc: Document): EditableField | null {
  if (!doc.hasFocus()) return null;
  let active = doc.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return fieldOf(active);
}

/** Mask the focused field on the shortcut. Returns a function that stops it. */
export function watchMaskCommand(options: MaskCommandOptions): () => void {
  const { doc, masking, exclude } = options;
  const timeoutMs = options.timeoutMs ?? SEND_TIMEOUT_MS;
  const onMessage = (message: unknown, sender: { id?: string }): undefined => {
    if (sender.id !== browser.runtime.id || !isMaskFieldCommand(message)) return;
    const field = focusedField(doc);
    if (!field || isExcluded(field) || (exclude?.(field) ?? false)) return;
    void masking.maskForSend(field, timeoutMs);
  };
  browser.runtime.onMessage.addListener(onMessage);
  return () => {
    browser.runtime.onMessage.removeListener(onMessage);
  };
}
