// The content script's texts in English: the field icon, the panel, restored values and the
// generalised texts. The rest of the content tests run in Polish.
// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { setLocale } from '~/lib/i18n';
import { generalise } from '~/lib/content/generalise';
import { createLegends, legendShadowRoot } from '~/lib/content/restore/legend';
import { restoredTitle } from '~/lib/content/restore/marks';
import { noticeText } from '~/lib/content/ui/badge';
import { buildPanel, renderState } from '~/lib/content/ui/badge-panel';
import { createIcon } from '~/lib/content/ui/icon';
import type { Span } from '~/lib/shared/messages';

beforeEach(() => {
  setLocale('en');
});

function span(entity_type: string, start: number, end: number): Span {
  return { entity_type, start, end, token: `<${entity_type}_1>`, score: 1 };
}

describe('content texts in English', () => {
  it('names the icon states', () => {
    const icon = createIcon();
    const label = (): string | null => icon.button.getAttribute('aria-label');
    icon.set({ kind: 'analysing' });
    expect(label()).toBe('AInonim: analysing the field');
    icon.set({ kind: 'found', count: 3 });
    expect(label()).toBe('AInonim: personal data found (3)');
    icon.set({ kind: 'clear' });
    expect(label()).toBe('AInonim: no personal data found');
    icon.set({ kind: 'failed' });
    expect(label()).toBe('AInonim: analysis failed');
    icon.set({ kind: 'masked', count: 2 });
    expect(label()).toBe('AInonim: masked automatically (2)');
  });

  it('labels the panel and its buttons', () => {
    const view = buildPanel();
    const icon = createIcon();
    expect(view.panel.getAttribute('aria-label')).toBe('AInonim: personal data found');
    expect(view.revertButton.textContent).toBe('Undo');
    expect(view.closeButton.getAttribute('aria-label')).toBe('Close the AInonim panel');

    renderState(view, icon, { status: 'done', revert: 'stale' } as never, {
      rows: 0,
      checked: 2,
      open: true,
    });
    expect(view.maskButton.textContent).toBe('Mask selected (2)');
    expect(view.revertButton.title).toBe('The text in the field has changed since the masking');
    expect(view.note.textContent).toBe('No personal data found.');
  });

  it('words the notices about sending', () => {
    expect(noticeText({ kind: 'auto-masked', count: 4 })).toBe(
      'Masked automatically (4). “Undo” brings the text back.',
    );
    expect(noticeText({ kind: 'paste-blocked', retryMs: 3000 })).toBe(
      'Not pasted: the data could not be masked (the analysis failed or took too long). ' +
        'Paste again within 3 s to paste the text unmasked.',
    );
    expect(noticeText({ kind: 'paste-blocked', retryMs: 0 })).toBe(
      'Not pasted: the field did not accept the masked text. Paste it elsewhere or turn off ' +
        '“Mask on paste”.',
    );
    expect(noticeText({ kind: 'send-blocked', retryMs: 9600 })).toBe(
      'Not sent: the data could not be masked (the analysis failed or took too long). ' +
        'Send again within 10 s to send the text unmasked.',
    );
  });

  it('labels restored values and legends', () => {
    const values = [{ token: '<OSOBA_1>', value: 'Jan Kowalski' }];
    expect(restoredTitle('sent', values)).toBe('AInonim\nJan Kowalski – sent as <OSOBA_1>');
    expect(restoredTitle('answer', values)).toBe(
      'AInonim\nJan Kowalski – the model wrote <OSOBA_1>',
    );

    const block = document.createElement('div');
    document.body.append(block);
    createLegends(document).render(block, [['<OSOBA_1>', 'Jan Kowalski']]);
    const host = block.previousElementSibling;
    expect(host && legendShadowRoot(host)?.textContent).toContain(
      'AInonim – original data in the block below:',
    );
  });

  it('writes generic generalised texts in English, keeping the data itself', () => {
    expect(generalise(span('DATE', 0, 10), '12.03.2024')).toBe('2024');
    expect(generalise(span('DATE', 0, 7), 'wczoraj')).toBe('[date]');
    expect(generalise(span('ADDRESS', 0, 8), 'Długa 5,')).toBe('[address]');
    expect(generalise(span('ADDRESS', 0, 7), 'Długa 5, 00-950 Warszawa')).toBe('Warszawa');
    expect(generalise(span('SOMETHING_NEW', 0, 3), 'abc')).toBe('[data]');
  });
});
