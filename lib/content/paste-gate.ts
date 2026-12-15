// The frame's first paste listener. Listeners on one target in one phase run in the order they
// were added, so a page that adds its own capture listener on `window` before the masking starts
// would see the clipboard first. The content script therefore adds this one at document_start,
// before any page script runs (session.ts: startContentScript), and the masking of pastes
// (paste-mask.ts) attaches to it later instead of adding a listener of its own.
//
// With nothing attached (the site is off, the session has not started yet, or the extension was
// reloaded) the listener does nothing and the paste reaches the page as usual.
//
// A page can erase the listener with document.open(); `attach` adds it back, but then after the
// page's own. Such a page reads its fields as the user types anyway (docs/THREAT_MODEL.md).

export type PasteHandler = (event: ClipboardEvent) => void;

export interface PasteGate {
  /** Make `handler` the one that sees each paste first. Returns a function that detaches it. */
  attach: (handler: PasteHandler) => () => void;
}

const gates = new WeakMap<Window, PasteGate>();

/** The gate of `view`, added there on the first call. */
export function pasteGate(view: Window): PasteGate {
  const existing = gates.get(view);
  if (existing) return existing;
  let current: PasteHandler | null = null;
  const listener = (event: ClipboardEvent): void => {
    current?.(event);
  };
  view.addEventListener('paste', listener, true);
  const gate: PasteGate = {
    attach: (handler) => {
      // A page's document.open() erases every listener on the window. Adding the same listener
      // again does nothing while it is there, and brings it back (last, then) if it was erased.
      view.addEventListener('paste', listener, true);
      current = handler;
      return () => {
        if (current === handler) current = null;
      };
    },
  };
  gates.set(view, gate);
  return gate;
}
