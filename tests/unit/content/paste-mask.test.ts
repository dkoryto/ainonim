// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditableField } from '~/lib/content/fields/text';
import type { SendOutcome } from '~/lib/content/masking';
import { interceptPastes } from '~/lib/content/paste-mask';
import { pasteGate } from '~/lib/content/paste-gate';

// As the content script does at document_start, before any page listener.
pasteGate(window);

type MaskPaste = (field: EditableField, text: string, timeoutMs: number) => Promise<SendOutcome>;

let maskPaste: ReturnType<typeof vi.fn<MaskPaste>>;
let showPasteBlocked: ReturnType<typeof vi.fn<(field: EditableField, retryMs: number) => void>>;
let active: boolean;
let clock: number;
let stop: () => void;
let field: HTMLTextAreaElement;
/** What reached listeners after the extension's: the page's own paste handling. */
let pageSaw: string[];
let page: AbortController;

function start(exclude?: (field: EditableField) => boolean): void {
  stop = interceptPastes({
    doc: document,
    masking: { maskPaste, showPasteBlocked },
    isActive: () => active,
    exclude,
    timeoutMs: 1000,
    retryMs: 5000,
    now: () => clock,
  });
}

/** A paste as the browser fires it (trusted), carrying `text` and maybe a file. */
function paste(
  target: EventTarget,
  text: string,
  options: { file?: boolean; trusted?: boolean } = {},
): ClipboardEvent {
  const data = new DataTransfer();
  data.setData('text/plain', text);
  if (options.file) data.items.add(new File(['x'], 'a.png', { type: 'image/png' }));
  const event = new ClipboardEvent('paste', {
    bubbles: true,
    cancelable: true,
    composed: true,
    clipboardData: data,
  });
  Object.defineProperty(event, 'isTrusted', { value: options.trusted ?? true });
  target.dispatchEvent(event);
  return event;
}

const flush = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  maskPaste = vi.fn(() => Promise.resolve({ kind: 'masked', count: 1 } as SendOutcome));
  showPasteBlocked = vi.fn();
  active = true;
  clock = 0;
  pageSaw = [];
  field = document.createElement('textarea');
  document.body.append(field);
  page = new AbortController();
  document.addEventListener(
    'paste',
    (event) => {
      pageSaw.push(event.clipboardData?.getData('text/plain') ?? '');
    },
    { signal: page.signal },
  );
});

afterEach(() => {
  page.abort();
  stop();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('interceptPastes', () => {
  it('holds a paste back from the page and has it masked into the field', async () => {
    start();
    const event = paste(field, 'Jan Kowalski');
    expect(event.defaultPrevented).toBe(true);
    expect(pageSaw).toEqual([]);
    await flush();
    expect(maskPaste).toHaveBeenCalledWith(field, 'Jan Kowalski', 1000);
    expect(showPasteBlocked).not.toHaveBeenCalled();
  });

  it('leaves pastes alone while the setting is off', () => {
    active = false;
    start();
    expect(paste(field, 'Jan Kowalski').defaultPrevented).toBe(false);
    expect(pageSaw).toEqual(['Jan Kowalski']);
    expect(maskPaste).not.toHaveBeenCalled();
  });

  it.each([
    ['a paste of a file alone', { file: true }, ''],
    ['a paste of blank text', {}, '  \n'],
    ['the untrusted paste the extension dispatches when it writes', { trusted: false }, 'Jan'],
  ])('lets %s through', (_name, options, text) => {
    start();
    expect(paste(field, text, options).defaultPrevented).toBe(false);
    expect(maskPaste).not.toHaveBeenCalled();
  });

  it('lets pastes into other elements, password fields and excluded fields through', () => {
    const password = document.createElement('input');
    password.type = 'password';
    const div = document.createElement('div');
    const excluded = document.createElement('textarea');
    document.body.append(password, div, excluded);
    start((candidate) => candidate === excluded);
    for (const target of [password, div, excluded]) {
      expect(paste(target, 'Jan').defaultPrevented).toBe(false);
    }
    expect(maskPaste).not.toHaveBeenCalled();
  });

  it('after a failed masking says so, and lets the next paste into that field through once', async () => {
    maskPaste.mockResolvedValue({ kind: 'failed', reason: 'timeout' });
    start();
    paste(field, 'Jan');
    await flush();
    expect(showPasteBlocked).toHaveBeenCalledWith(field, 5000);

    const other = document.createElement('textarea');
    document.body.append(other);
    expect(paste(other, 'Jan').defaultPrevented).toBe(true);

    clock = 4999;
    expect(paste(field, 'Jan').defaultPrevented).toBe(false);
    expect(pageSaw).toEqual(['Jan']);
    expect(paste(field, 'Jan').defaultPrevented).toBe(true);
  });

  it('masks the text of a paste that also carries a file, as a copy from Word or Excel does', async () => {
    start();
    expect(paste(field, 'Jan Kowalski', { file: true }).defaultPrevented).toBe(true);
    await flush();
    expect(maskPaste).toHaveBeenCalledWith(field, 'Jan Kowalski', 1000);
  });

  it('offers no unmasked paste when the field refused the masked text', async () => {
    maskPaste.mockResolvedValue({ kind: 'failed', reason: 'write' });
    start();
    paste(field, 'Jan');
    await flush();
    expect(showPasteBlocked).toHaveBeenCalledWith(field, 0);
    expect(paste(field, 'Jan').defaultPrevented).toBe(true);
    expect(pageSaw).toEqual([]);
  });

  it('does not let a paste through once the retry window has passed', async () => {
    maskPaste.mockResolvedValue({ kind: 'failed', reason: 'analysis' });
    start();
    paste(field, 'Jan');
    await flush();
    clock = 5000;
    expect(paste(field, 'Jan').defaultPrevented).toBe(true);
  });

  it('treats an error of the masking as a failure', async () => {
    maskPaste.mockRejectedValue(new Error('boom'));
    start();
    paste(field, 'Jan');
    await flush();
    expect(showPasteBlocked).toHaveBeenCalledWith(field, 5000);
  });

  it('masks pastes into one field one after another, in order', async () => {
    let release = (): void => undefined;
    maskPaste.mockImplementationOnce(
      () =>
        new Promise((done) => {
          release = () => {
            done({ kind: 'clean' });
          };
        }),
    );
    start();
    paste(field, 'first');
    paste(field, 'second');
    await flush();
    expect(maskPaste.mock.calls.map(([, text]) => text)).toEqual(['first']);
    release();
    await flush();
    expect(maskPaste.mock.calls.map(([, text]) => text)).toEqual(['first', 'second']);
  });

  it('comes before a capture listener the page added on window before the masking started', () => {
    const early = new AbortController();
    const earlySaw: string[] = [];
    window.addEventListener(
      'paste',
      (event) => {
        earlySaw.push(event.clipboardData?.getData('text/plain') ?? '');
      },
      { capture: true, signal: early.signal },
    );
    start();
    expect(paste(field, 'Jan Kowalski').defaultPrevented).toBe(true);
    expect(earlySaw).toEqual([]);
    early.abort();
  });

  it('stops listening when stopped', () => {
    start();
    stop();
    expect(paste(field, 'Jan').defaultPrevented).toBe(false);
  });

  it('does nothing without a window', () => {
    const doc = document.implementation.createHTMLDocument();
    Object.defineProperty(doc, 'defaultView', { value: null });
    const stopNothing = interceptPastes({
      doc,
      masking: { maskPaste, showPasteBlocked },
      isActive: () => true,
    });
    stopNothing();
    start();
  });
});
