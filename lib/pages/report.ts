// The printable report of the masking log, opened from the "Dziennik" tab. It draws the summary,
// the breakdown by kind of data and by site and the recent maskings, then opens the print dialog,
// where the user can save it as PDF. No PDF library: the browser's own printing does it.
import { t } from '~/lib/i18n';
import { formatDateTime } from '~/lib/log/csv';
import { summarize } from '~/lib/shared/log-entries';
import { readLog } from '~/lib/log/store';
import { categoryName, entriesTable, rankList, summaryStats } from './log-view';
import { make } from './options/dom';

/** Entries listed under "Ostatnie maskowania"; the figures above cover the whole log. */
const RECENT = 50;

/** Draw the report of the whole masking log into `root`, dated `now`. */
export async function renderReport(root: HTMLElement, now: number = Date.now()): Promise<void> {
  const doc = root.ownerDocument;
  const log = await readLog();
  const summary = summarize(log);
  const texts = t().pages.report;
  const header = make(doc, 'header', 'report-header');
  header.append(
    make(doc, 'h1', undefined, texts.title),
    make(doc, 'p', 'muted', texts.generated(formatDateTime(now))),
    make(doc, 'p', 'muted', texts.metadataOnly),
  );
  root.replaceChildren(header);
  if (log.length === 0) {
    root.append(make(doc, 'p', undefined, texts.empty));
    return;
  }
  const breakdown = make(doc, 'div', 'breakdown');
  breakdown.append(
    rankList(doc, texts.categories, summary.categories, categoryName),
    rankList(doc, texts.sites, summary.sites, (host) => host),
  );
  const recent = make(doc, 'section', 'recent');
  const shown = log.slice(-RECENT).reverse();
  recent.append(
    make(doc, 'h2', undefined, log.length > RECENT ? texts.recent(RECENT, log.length) : texts.all),
    entriesTable(doc, shown),
  );
  root.append(
    make(doc, 'h2', undefined, texts.summary),
    summaryStats(doc, summary),
    breakdown,
    recent,
  );
}

/**
 * Draw the report, or say that the log could not be read, then open the print dialog (`print`)
 * once the browser has laid it out.
 */
export async function showReport(root: HTMLElement, print: () => void): Promise<void> {
  try {
    await renderReport(root);
  } catch {
    root.textContent = t().pages.report.readFailed;
  } finally {
    root.removeAttribute('aria-busy');
    // After layout, so the print preview has the whole report.
    requestAnimationFrame(() => {
      print();
    });
  }
}
