// "Kopiuj z oryginałami": a small AInonim button in the top-right corner of a chat answer with
// restored values, shown while the pointer (or focus) is in the answer. The site's own copy
// buttons copy its version of the answer, with tokens; this one copies the answer with the
// originals in place of the tokens.
//
// - A plain answer is copied as the text on screen (`innerText`), with any token still there
//   (the `peek` display, or one not restored yet) replaced by its original.
// - An editable block inside an answer (ChatGPT's writing block) is copied from the markdown its
//   own copy button uses (`data-markdown-copy-text`), or else its text, with the tokens replaced.
// - The button lives in a closed shadow root on a host appended to <html>, never inside the
//   answer, so the site's framework does not see it. Nothing on the page is changed.

import { mapText } from '~/lib/content/fields/text';
import { t } from '~/lib/i18n';
import { type Decline, type Mapping, restoreTokens } from '~/lib/shared/tokens';
import type { SiteAdapter } from '~/lib/sites/types';
import { hide, makeHost, setStyles } from '~/lib/content/ui/badge-dom';
import { LEGEND_ATTRIBUTE } from './legend';
import { resolvedTokens } from './run-plan';
import { RESTORED_ATTRIBUTE } from './titles';

const COPY_TEXT_ATTRIBUTE = 'data-markdown-copy-text';
const BUTTON_SIZE = 24;
const INSET = 4;
/** How long the pointer may be off the answer before the button goes, so it can be reached. */
const HIDE_DELAY_MS = 300;
/** How long the button tells that the copy worked (or did not). */
const RESULT_MS = 1_500;

const STYLE = `
button {
  box-sizing: border-box;
  display: block;
  width: ${String(BUTTON_SIZE)}px;
  height: ${String(BUTTON_SIZE)}px;
  margin: 0;
  padding: 3px;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  background: #ffffff;
  color: #24292f;
  cursor: pointer;
  pointer-events: auto;
  opacity: 0.9;
}
button:hover { opacity: 1; }
button:focus-visible { outline: 2px solid #0969da; outline-offset: 1px; }
button.copied { color: #1a7f37; }
button.failed { color: #cf222e; }
svg { display: block; width: 100%; height: 100%; }
@media (prefers-color-scheme: dark) {
  button { background: #22272e; border-color: #444c56; color: #cdd9e5; }
  button.copied { color: #57ab5a; }
  button.failed { color: #e5534b; }
}
`;

const COPY_ICON =
  '<rect x="7" y="7" width="10" height="11" rx="2"/><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>';
const DONE_ICON = '<path d="M4 10.5l4 4 8-9"/>';

/** What the button copies: where it is shown, and the text with tokens it is made from. */
interface Target {
  element: HTMLElement;
  source: () => string;
}

/** The answer or editable block holding `node`, if AInonim restored anything in it. */
export function copyTarget(
  node: Element,
  adapter: Pick<SiteAdapter, 'answerRoots' | 'editableAnswerBlock'>,
  doc: Document,
  mapping: Mapping,
): Target | undefined {
  const answer = adapter.answerRoots(doc).find((root) => root.contains(node));
  if (!answer) return undefined;
  const editor = node.closest<HTMLElement>('[contenteditable="true"]');
  if (editor && answer.contains(editor)) {
    const block = adapter.editableAnswerBlock?.(editor) ?? editor;
    const source = (): string => block.getAttribute(COPY_TEXT_ATTRIBUTE) ?? mapText(editor).text;
    return resolvedTokens(source(), mapping).length > 0 ? { element: block, source } : undefined;
  }
  const restored =
    answer.hasAttribute(RESTORED_ATTRIBUTE) ||
    answer.querySelector(`[${RESTORED_ATTRIBUTE}], [${LEGEND_ATTRIBUTE}]`) !== null;
  return restored ? { element: answer, source: () => answer.innerText } : undefined;
}

export interface CopyButtonOptions {
  doc: Document;
  adapter: Pick<SiteAdapter, 'answerRoots' | 'editableAnswerBlock'>;
  getMapping: () => Mapping;
  decline?: Decline;
  /** Writes to the clipboard; `navigator.clipboard.writeText` by default. */
  writeClipboard?: (text: string) => Promise<void>;
}

function svg(paths: string): string {
  return (
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" ' +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
  );
}

type ButtonState = 'ready' | 'copied' | 'failed';

// Closed shadow roots are unreachable from outside; tests read them through this map.
const buttonRoots = new WeakMap<Element, ShadowRoot>();

/** The copy button's shadow root. Only for tests: the page cannot get at it. */
export function copyButtonShadowRoot(host: Element): ShadowRoot | undefined {
  return buttonRoots.get(host);
}

/** The button and its host; `report` shows a copy's result for a moment, `reset` drops it. */
function createButton(doc: Document, onClick: () => void) {
  const texts = t().content.restore;
  const labels: Record<ButtonState, string> = {
    ready: texts.copy,
    copied: texts.copied,
    failed: texts.copyFailed,
  };
  const { host, root } = makeHost('ainonim-copy', STYLE);
  buttonRoots.set(host, root);
  const button = doc.createElement('button');
  button.type = 'button';
  button.addEventListener('click', onClick);
  root.append(button);
  doc.documentElement.append(host);
  let resultTimer: ReturnType<typeof setTimeout> | undefined;

  const show = (state: ButtonState): void => {
    button.className = state === 'ready' ? '' : state;
    button.innerHTML = svg(state === 'copied' ? DONE_ICON : COPY_ICON);
    button.setAttribute('aria-label', labels[state]);
    button.title = labels[state];
  };
  const reset = (): void => {
    clearTimeout(resultTimer);
    show('ready');
  };
  show('ready');
  return {
    host,
    reset,
    report(state: ButtonState): void {
      clearTimeout(resultTimer);
      show(state);
      resultTimer = setTimeout(reset, RESULT_MS);
    },
    remove(): void {
      clearTimeout(resultTimer);
      host.remove();
    },
  };
}

/**
 * Put `host` in the top-right corner of `element`. While a tall element is scrolled through, the
 * button stays at the top of the window, but never leaves the element. False when the element is
 * gone or off screen.
 */
function placeAt(host: HTMLElement, element: HTMLElement, viewHeight: number): boolean {
  const rect = element.getBoundingClientRect();
  if (!element.isConnected || rect.width === 0 || rect.bottom <= 0 || rect.top >= viewHeight) {
    return false;
  }
  const top = Math.max(rect.top + INSET, Math.min(INSET, rect.bottom - BUTTON_SIZE - INSET));
  setStyles(host, {
    display: 'block',
    left: `${String(rect.right - BUTTON_SIZE - INSET)}px`,
    top: `${String(top)}px`,
  });
  return true;
}

/** Show the copy button on restored answers. Returns a teardown function. */
export function watchCopyButton(options: CopyButtonOptions): () => void {
  const { doc, adapter, getMapping, decline } = options;
  const view = doc.defaultView;
  if (!view) return () => undefined;
  const writeClipboard =
    options.writeClipboard ?? ((text: string) => view.navigator.clipboard.writeText(text));
  let current: Target | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const button = createButton(doc, () => {
    if (!current) return;
    writeClipboard(restoreTokens(current.source(), getMapping(), decline)).then(
      () => {
        button.report('copied');
      },
      () => {
        button.report('failed');
      },
    );
  });

  const hideNow = (): void => {
    clearTimeout(hideTimer);
    current = undefined;
    hide(button.host);
  };
  const hideSoon = (): void => {
    clearTimeout(hideTimer);
    if (current) hideTimer = setTimeout(hideNow, HIDE_DELAY_MS);
  };
  const place = (): void => {
    if (current && !placeAt(button.host, current.element, view.innerHeight)) hideNow();
  };

  const track = (event: Event): void => {
    const node = event.target;
    clearTimeout(hideTimer);
    if (node === button.host) return;
    const target =
      node instanceof Element ? copyTarget(node, adapter, doc, getMapping()) : undefined;
    if (!target) {
      hideSoon();
      return;
    }
    if (target.element !== current?.element) button.reset();
    current = target;
    place();
  };
  // The pointer left the window: no pointerover follows, so hide from here.
  const onPointerOut = (event: PointerEvent): void => {
    if (event.relatedTarget === null) hideSoon();
  };

  doc.addEventListener('pointerover', track, true);
  doc.addEventListener('focusin', track, true);
  doc.addEventListener('pointerout', onPointerOut, true);
  view.addEventListener('scroll', place, true);
  view.addEventListener('resize', place);
  return () => {
    clearTimeout(hideTimer);
    doc.removeEventListener('pointerover', track, true);
    doc.removeEventListener('focusin', track, true);
    doc.removeEventListener('pointerout', onPointerOut, true);
    view.removeEventListener('scroll', place, true);
    view.removeEventListener('resize', place);
    button.remove();
  };
}
