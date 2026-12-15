// Masking a paste before the page gets it (lib/content/paste-mask.ts holds the paste back): the
// pasted text alone is analysed, each value found is replaced as the category defaults say (the
// panel's choices are for the field's text, not this one), and the result is put at the caret.
// There is no "Cofnij" for it: the analysis covers the pasted text, not the field's.
//
// Privacy rule for this file: nothing of the text is logged (see ./masking-warn.ts).

import type { EditableField } from '~/lib/content/fields/text';
import { readText } from '~/lib/content/fields/text';
import { insertAtCaret } from '~/lib/content/fields/write';
import { reportOf } from '~/lib/shared/log-entries';
import type { AnalyzeResponse } from '~/lib/shared/messages';
import { TimeoutError, withTimeout } from '~/lib/shared/timeout';
import type { SendOutcome } from './masking';
import { applyChoices, choicesFor, itemsOf } from './masking-choices';
import { type MaskingContext, stateOf } from './masking-field';
import { warn } from './masking-warn';

async function analysePasted(
  ctx: MaskingContext,
  text: string,
  timeoutMs: number,
): Promise<AnalyzeResponse> {
  try {
    // On chat sites the tokens are stored, so the answers that quote them can be restored.
    return await withTimeout(ctx.options.analyze(text, true), timeoutMs, 'analysis took too long');
  } catch (error) {
    if (!(error instanceof TimeoutError)) throw error;
    return { id: '', ok: false, code: 'timeout', error: error.message };
  }
}

/**
 * See `MaskingSession.maskPaste`: put `text` at the caret of `field`, its values masked. `clean`
 * when it held none (it is put there as it is), `failed` when nothing was put there.
 */
export async function maskPasted(
  ctx: MaskingContext,
  field: EditableField,
  text: string,
  timeoutMs: number,
): Promise<SendOutcome> {
  if (ctx.isStopped()) return { kind: 'failed', reason: 'write' };
  const response = await analysePasted(ctx, text, timeoutMs);
  if (ctx.isStopped() || !field.isConnected) return { kind: 'failed', reason: 'write' };
  if (!response.ok) {
    warn('analysis of a paste failed', response.code);
    return { kind: 'failed', reason: response.code === 'timeout' ? 'timeout' : 'analysis' };
  }
  const choices = choicesFor(null, itemsOf(text, response.result, ctx.options.defaultMode));
  const masked = applyChoices(text, choices);
  if (!(await insertAtCaret(field, masked))) {
    warn('the page did not accept the pasted text');
    return { kind: 'failed', reason: 'write' };
  }
  if (choices.length === 0) return { kind: 'clean' };
  ctx.options.onMasked?.(
    reportOf(
      'auto',
      choices.map(({ span, mode }) => ({
        entityType: span.entity_type,
        general: mode === 'general',
      })),
    ),
  );
  const state = stateOf(ctx.fields, field);
  state.notice = {
    value: { kind: 'auto-masked', count: choices.length },
    forText: readText(field),
  };
  ctx.render(field, state);
  return { kind: 'masked', count: choices.length };
}
