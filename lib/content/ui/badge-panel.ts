// The panel's fixed parts (header, notes, buttons) and how a badge state shows in them and in the
// icon. The list of values in it is lib/content/ui/badge-list.ts.

import { t } from '~/lib/i18n';
import type { BadgeNotice, BadgeState, BadgeStatus } from './badge-types';
import { element, makeButton } from './badge-dom';
import type { FieldIcon, IconState } from './icon';

export interface PanelView {
  panel: HTMLDivElement;
  count: HTMLSpanElement;
  note: HTMLParagraphElement;
  noticeLine: HTMLParagraphElement;
  list: HTMLUListElement;
  maskButton: HTMLButtonElement;
  revertButton: HTMLButtonElement;
  closeButton: HTMLButtonElement;
}

/** What the state shows besides itself: the rows listed, how many are checked, the panel open. */
export interface PanelCounts {
  rows: number;
  checked: number;
  open: boolean;
}

function noteFor(status: BadgeStatus): string {
  const panel = t().content.panel;
  if (status === 'idle') return '';
  if (status === 'analysing') return panel.analysing;
  return status === 'done' ? panel.clear : panel.failed;
}

/** The line shown at the top of the panel and in the icon's title. */
export function noticeText(notice: BadgeNotice): string {
  const panel = t().content.panel;
  if (notice.kind === 'auto-masked') return panel.autoMasked(notice.count);
  if (notice.kind === 'attachment-warning') return panel.attachmentWarning;
  if (notice.kind === 'paste-blocked') {
    return notice.retryMs > 0
      ? panel.pasteBlocked(Math.round(notice.retryMs / 1000))
      : panel.pasteRefused;
  }
  return panel.sendBlocked(Math.round(notice.retryMs / 1000));
}

/** A notice that warns, rather than tells what was done: it opens the panel and marks the icon. */
export function isWarningNotice(notice: BadgeNotice | undefined): boolean {
  return notice !== undefined && notice.kind !== 'auto-masked';
}

function iconStateOf(status: BadgeStatus, rows: number, notice?: BadgeNotice): IconState {
  if (status === 'done' && rows > 0) return { kind: 'found', count: rows };
  // The masked text is analysed again after the write; meanwhile the icon tells what happened.
  if (notice?.kind === 'auto-masked') return { kind: 'masked', count: notice.count };
  if (isWarningNotice(notice)) return { kind: 'failed' };
  if (status === 'done') return { kind: 'clear' };
  return { kind: status === 'failed' ? 'failed' : 'analysing' };
}

export function buildPanel(): PanelView {
  const texts = t().content.panel;
  const panel = element('div', 'panel');
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', texts.label);

  const head = element('div', 'head');
  const count = element('span', 'count');
  count.setAttribute('role', 'status');
  count.setAttribute('aria-live', 'polite');
  head.append(element('span', 'title', 'AInonim'), count);

  const note = element('p', 'note');
  const noticeLine = element('p', 'notice');
  noticeLine.setAttribute('role', 'status');
  noticeLine.hidden = true;
  const list = element('ul', 'list');

  const actions = element('div', 'actions');
  const maskButton = makeButton('mask', '', texts.maskHint);
  const revertButton = makeButton('revert', texts.revert, texts.revertHint);
  const closeButton = makeButton('close', '×', texts.closeHint);
  actions.append(maskButton, revertButton, closeButton);

  panel.append(head, noticeLine, note, list, actions);
  return { panel, count, note, noticeLine, list, maskButton, revertButton, closeButton };
}

/** Show `state` in the panel's fixed parts and in the icon. */
export function renderState(
  view: PanelView,
  icon: FieldIcon,
  state: BadgeState,
  { rows, checked, open }: PanelCounts,
): void {
  const texts = t().content.panel;
  view.maskButton.disabled = checked === 0 || state.status !== 'done';
  view.maskButton.textContent = texts.mask(checked);
  view.revertButton.hidden = state.revert === 'none';
  view.revertButton.disabled = state.revert !== 'ready';
  view.revertButton.title = state.revert === 'stale' ? texts.revertStale : texts.revertReady;
  view.count.textContent = String(rows);
  view.list.hidden = rows === 0;
  const noteText = noteFor(state.status);
  view.note.hidden = rows > 0 || noteText === '';
  view.note.textContent = noteText;
  const notice = state.notice ? noticeText(state.notice) : '';
  const warning = isWarningNotice(state.notice);
  view.noticeLine.hidden = notice === '';
  view.noticeLine.textContent = notice;
  view.noticeLine.classList.toggle('blocked', warning);
  // The masked icon already names the automatic masking; warnings need the whole note.
  icon.set(iconStateOf(state.status, rows, state.notice), warning ? notice : undefined);
  icon.button.setAttribute('aria-expanded', String(open));
}
