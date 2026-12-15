// Masking on paste (setting `pasteMask`, lib/settings/paste-mask.ts): a paste of plain text into a
// field is held back in the capture phase, before the page or its editor sees it, and the masking
// session puts the text there with its values masked. The page never sees the pasted original.
//
// If the analysis fails or takes too long, nothing is pasted and the field says so; a paste into
// the same field within RETRY_WINDOW_MS then goes through unmasked, so the user decides. A field
// that refuses the masked text offers no such way: the page could refuse on purpose.
// A paste with text and files (a copy from Word or Excel carries a picture of the text) goes in
// as its masked text alone, as the picture shows the same data; a paste of files only is left to
// the page (attachment-warn.ts warns about it), and so are the untrusted paste events this
// extension dispatches itself when it writes into an editor.
//
// The paste is held back through paste-gate.ts, whose listener is the first in the frame.
//
// Privacy rule for this file: nothing of the pasted text is logged.

import type { EditableField } from '~/lib/content/fields/text';
import { findField, isExcluded } from '~/lib/content/fields/editable';
import type { MaskingSession } from './masking';
import { pasteGate } from './paste-gate';
import { RETRY_WINDOW_MS, SEND_TIMEOUT_MS } from './auto-mask';

export interface PasteMaskOptions {
  doc: Document;
  masking: Pick<MaskingSession, 'maskPaste' | 'showPasteBlocked'>;
  /** Whether pastes are masked now (the setting). */
  isActive: () => boolean;
  /** Fields to leave alone besides passwords and the like (e.g. editors inside chat answers). */
  exclude?: (field: EditableField) => boolean;
  timeoutMs?: number;
  retryMs?: number;
  now?: () => number;
}

/** The plain text a paste carries, or null when it is not one this module masks. */
function pastedText(event: ClipboardEvent): string | null {
  const data = event.clipboardData;
  if (!data) return null;
  const text = data.getData('text/plain');
  return text.trim() === '' ? null : text;
}

/** Start masking pastes. Returns a function that stops it. */
export function interceptPastes(options: PasteMaskOptions): () => void {
  const { doc, masking, isActive, exclude } = options;
  const timeoutMs = options.timeoutMs ?? SEND_TIMEOUT_MS;
  const retryMs = options.retryMs ?? RETRY_WINDOW_MS;
  const now = options.now ?? Date.now;
  const view = doc.defaultView;
  if (!view) return () => undefined;

  /** A field where, until the time given, a paste passes unmasked after one was held back. */
  let pass: { field: EditableField; until: number } | null = null;
  /** Per field, the last paste being masked: the next one there waits for it, keeping order. */
  const queue = new Map<EditableField, Promise<void>>();

  const mask = async (field: EditableField, text: string): Promise<void> => {
    const outcome = await masking.maskPaste(field, text, timeoutMs).catch(() => null);
    if (outcome?.kind === 'failed' && outcome.reason === 'write') {
      masking.showPasteBlocked(field, 0);
    } else if (outcome === null || outcome.kind === 'failed') {
      pass = { field, until: now() + retryMs };
      masking.showPasteBlocked(field, retryMs);
    }
  };

  const enqueue = (field: EditableField, text: string): void => {
    const next = (queue.get(field) ?? Promise.resolve()).then(() => mask(field, text));
    queue.set(field, next);
    void next.finally(() => {
      if (queue.get(field) === next) queue.delete(field);
    });
  };

  const onPaste = (event: ClipboardEvent): void => {
    if (!event.isTrusted || !isActive()) return;
    const field = findField(event);
    if (!field || isExcluded(field) || (exclude?.(field) ?? false)) return;
    const text = pastedText(event);
    if (text === null) return;
    if (pass?.field === field && now() < pass.until) {
      pass = null;
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    enqueue(field, text);
  };

  // The frame's first paste listener, added at document_start, so no page listener comes before.
  return pasteGate(view).attach(onPaste);
}
