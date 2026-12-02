// The popup; what it shows and does is in lib/pages/popup.ts.
import { initPopup } from '~/lib/pages/popup';
import { startLocalizedPage } from '~/lib/pages/page-locale';

await startLocalizedPage(document);
void initPopup(document);
