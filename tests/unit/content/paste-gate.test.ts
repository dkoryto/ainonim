// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pasteGate } from '~/lib/content/paste-gate';

/** What a listener the page added after the gate saw. */
let pageSaw: string[] = [];
let page = new AbortController();

function addPageListener(): void {
  page = new AbortController();
  pageSaw = [];
  window.addEventListener(
    'paste',
    (event) => {
      pageSaw.push(event.type);
    },
    { capture: true, signal: page.signal },
  );
}

const paste = (): ClipboardEvent => {
  const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  return event;
};

const holdBack = (event: ClipboardEvent): void => {
  event.preventDefault();
  event.stopImmediatePropagation();
};

afterEach(() => {
  page.abort();
  vi.restoreAllMocks();
});

describe('pasteGate', () => {
  it('is added once per window', () => {
    expect(pasteGate(window)).toBe(pasteGate(window));
  });

  it('lets the handler attached later act before a page listener added earlier on window', () => {
    const gate = pasteGate(window);
    addPageListener();
    const detach = gate.attach(holdBack);
    expect(paste().defaultPrevented).toBe(true);
    expect(pageSaw).toEqual([]);
    detach();
  });

  it('passes pastes to the page while nothing is attached, and after detaching', () => {
    const gate = pasteGate(window);
    addPageListener();
    expect(paste().defaultPrevented).toBe(false);
    gate.attach(holdBack)();
    expect(paste().defaultPrevented).toBe(false);
    expect(pageSaw).toEqual(['paste', 'paste']);
  });

  it('keeps the newer handler when an older one detaches', () => {
    const gate = pasteGate(window);
    addPageListener();
    const detachOld = gate.attach(() => undefined);
    const detachNew = gate.attach(holdBack);
    detachOld();
    expect(paste().defaultPrevented).toBe(true);
    expect(pageSaw).toEqual([]);
    detachNew();
  });

  it('adds its listener back on attach, as document.open() may have erased it, without doubling it', () => {
    const gate = pasteGate(window);
    const added = vi.spyOn(window, 'addEventListener');
    const handler = vi.fn();
    const detach = gate.attach(handler);
    expect(added).toHaveBeenCalledWith('paste', expect.any(Function), true);
    gate.attach(handler);
    paste();
    expect(handler).toHaveBeenCalledOnce();
    detach();
  });
});
