// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditableField } from '~/lib/content/fields/text';
import type { MaskingOptions } from '~/lib/content/masking';
import { type FieldState, type MaskingContext, stateOf } from '~/lib/content/masking-field';
import { maskPasted } from '~/lib/content/masking-paste';
import type { AnalyzeResponse, AnalyzeResult } from '~/lib/shared/messages';

const PASTED = 'Jan Kowalski, 1988-03-12';
const RESULT: AnalyzeResult = {
  anonymized: '<OSOBA_1>, <DATA_1>',
  spans: [
    { start: 0, end: 12, entity_type: 'PERSON', score: 1, token: '<OSOBA_1>' },
    { start: 14, end: 24, entity_type: 'DATE', score: 1, token: '<DATA_1>' },
  ],
  mapping: { '<OSOBA_1>': 'Jan Kowalski', '<DATA_1>': '1988-03-12' },
};
const ok = (result: AnalyzeResult): AnalyzeResponse => ({
  id: 'x',
  ok: true,
  result,
  analyzeMs: 1,
  loadMs: 0,
});

let analyze: ReturnType<typeof vi.fn<MaskingOptions['analyze']>>;
let onMasked: ReturnType<typeof vi.fn<NonNullable<MaskingOptions['onMasked']>>>;
let render: ReturnType<typeof vi.fn<MaskingContext['render']>>;
let stopped: boolean;
let ctx: MaskingContext;
let field: HTMLTextAreaElement;

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  analyze = vi.fn(() => Promise.resolve(ok(RESULT)));
  onMasked = vi.fn();
  render = vi.fn();
  stopped = false;
  ctx = {
    options: { analyze, reusePreview: false, onMasked },
    fields: new Map<EditableField, FieldState>(),
    typing: null,
    isStopped: () => stopped,
    render,
  };
  field = document.createElement('textarea');
  field.value = 'Klient: . Koniec';
  document.body.append(field);
  field.setSelectionRange(8, 8);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('maskPasted', () => {
  it('puts the masked paste at the caret, storing its tokens, and reports it', async () => {
    await expect(maskPasted(ctx, field, PASTED, 1000)).resolves.toEqual({
      kind: 'masked',
      count: 2,
    });
    expect(field.value).toBe('Klient: <OSOBA_1>, <DATA_1>. Koniec');
    expect(analyze).toHaveBeenCalledWith(PASTED, true);
    expect(onMasked).toHaveBeenCalledWith({
      source: 'auto',
      masked: 2,
      generalised: 0,
      categories: { PERSON: 1, DATE: 1 },
    });
    expect(stateOf(ctx.fields, field).notice).toEqual({
      value: { kind: 'auto-masked', count: 2 },
      forText: field.value,
    });
    expect(render).toHaveBeenCalledWith(field, stateOf(ctx.fields, field));
  });

  it('follows the category defaults: a generalised value keeps only its year', async () => {
    ctx.options.defaultMode = (type) => (type === 'DATE' ? 'general' : 'token');
    await maskPasted(ctx, field, PASTED, 1000);
    expect(field.value).toBe('Klient: <OSOBA_1>, 1988 r.. Koniec');
    expect(onMasked).toHaveBeenCalledWith(expect.objectContaining({ masked: 1, generalised: 1 }));
  });

  it('puts a paste without personal data there as it is, reporting nothing', async () => {
    analyze.mockResolvedValue(ok({ anonymized: 'abc', spans: [], mapping: {} }));
    await expect(maskPasted(ctx, field, 'abc', 1000)).resolves.toEqual({ kind: 'clean' });
    expect(field.value).toBe('Klient: abc. Koniec');
    expect(onMasked).not.toHaveBeenCalled();
  });

  it('puts nothing there when the analysis fails', async () => {
    analyze.mockResolvedValue({ id: 'x', ok: false, code: 'engine', error: 'boom' });
    await expect(maskPasted(ctx, field, PASTED, 1000)).resolves.toEqual({
      kind: 'failed',
      reason: 'analysis',
    });
    expect(field.value).toBe('Klient: . Koniec');
  });

  it('puts nothing there when the analysis takes too long', async () => {
    vi.useFakeTimers();
    analyze.mockReturnValue(new Promise(() => undefined));
    const outcome = maskPasted(ctx, field, PASTED, 1000);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(outcome).resolves.toEqual({ kind: 'failed', reason: 'timeout' });
    expect(field.value).toBe('Klient: . Koniec');
  });

  it('passes on errors other than a timeout', async () => {
    analyze.mockRejectedValue(new Error('broken'));
    await expect(maskPasted(ctx, field, PASTED, 1000)).rejects.toThrow('broken');
  });

  it('writes nothing once stopped, or when the field left the page meanwhile', async () => {
    stopped = true;
    await expect(maskPasted(ctx, field, PASTED, 1000)).resolves.toEqual({
      kind: 'failed',
      reason: 'write',
    });
    expect(analyze).not.toHaveBeenCalled();

    stopped = false;
    analyze.mockImplementation(() => {
      field.remove();
      return Promise.resolve(ok(RESULT));
    });
    await expect(maskPasted(ctx, field, PASTED, 1000)).resolves.toEqual({
      kind: 'failed',
      reason: 'write',
    });
  });

  it('reports a write the page refused', async () => {
    const input = document.createElement('input');
    input.type = 'number';
    document.body.append(input);
    await expect(maskPasted(ctx, input, PASTED, 1000)).resolves.toEqual({
      kind: 'failed',
      reason: 'write',
    });
  });
});
