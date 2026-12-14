// @vitest-environment happy-dom
import { type MockInstance, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { EditableField } from '~/lib/content/fields/text';
import type { SendOutcome } from '~/lib/content/masking';
import { focusedField, watchMaskCommand } from '~/lib/content/mask-command';

type MaskForSend = (field: EditableField, timeoutMs: number) => Promise<SendOutcome>;

const COMMAND = { type: 'ainonim/mask-field' };
let maskForSend: ReturnType<typeof vi.fn<MaskForSend>>;
let stop: () => void;
let hasFocus: MockInstance<() => boolean>;

function send(message: unknown, id = fakeBrowser.runtime.id): Promise<unknown> {
  return fakeBrowser.runtime.onMessage.trigger(message, { id }, () => undefined);
}

beforeEach(() => {
  fakeBrowser.reset();
  maskForSend = vi.fn(() => Promise.resolve({ kind: 'masked', count: 1 } as SendOutcome));
  hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  stop();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function start(exclude?: (field: EditableField) => boolean): void {
  stop = watchMaskCommand({ doc: document, masking: { maskForSend }, exclude, timeoutMs: 1000 });
}

function focused<T extends HTMLElement>(element: T): T {
  document.body.append(element);
  element.focus();
  return element;
}

describe('watchMaskCommand', () => {
  it('masks the focused field on the command from this extension', async () => {
    const field = focused(document.createElement('textarea'));
    start();
    await send(COMMAND);
    expect(maskForSend).toHaveBeenCalledWith(field, 1000);
  });

  it('ignores other messages and other senders', async () => {
    focused(document.createElement('textarea'));
    start();
    await send({ type: 'ainonim/mappings-changed' });
    await send(COMMAND, 'someone-else');
    expect(maskForSend).not.toHaveBeenCalled();
  });

  it('does nothing without a focused field, in a password field or an excluded one', async () => {
    const password = document.createElement('input');
    password.type = 'password';
    const excluded = document.createElement('textarea');
    start((field) => field === excluded);

    await send(COMMAND);
    focused(password);
    await send(COMMAND);
    focused(excluded);
    await send(COMMAND);
    expect(maskForSend).not.toHaveBeenCalled();
  });

  it('stops listening when stopped', async () => {
    focused(document.createElement('textarea'));
    start();
    stop();
    await send(COMMAND).catch(() => undefined);
    expect(maskForSend).not.toHaveBeenCalled();
  });
});

describe('focusedField', () => {
  it('finds a field inside an open shadow root', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const field = document.createElement('textarea');
    shadow.append(field);
    field.focus();
    expect(focusedField(document)).toBe(field);
  });

  it('finds the editor root from an element inside a contenteditable', () => {
    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    const paragraph = document.createElement('p');
    paragraph.tabIndex = -1;
    editor.append(paragraph);
    document.body.append(editor);
    paragraph.focus();
    expect(focusedField(document)).toBe(editor);
  });

  it('finds nothing while the document does not have the focus', () => {
    focused(document.createElement('textarea'));
    hasFocus.mockReturnValue(false);
    expect(focusedField(document)).toBeNull();
  });
});
