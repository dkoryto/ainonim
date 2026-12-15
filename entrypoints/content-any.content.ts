// The content script on sites other than the AI chats, where the user granted AInonim access
// ("Na wszystkich stronach", or a site on the list). It is not in the manifest: the service worker
// registers it for the granted sites (lib/background/site-script.ts) and the popup injects it into
// the open tab right after the user allows it. It does the same as the chat sites' script.
import { defineContentScript } from 'wxt/utils/define-content-script';
import { startContentScript } from '~/lib/content/session';

/** Set once per frame, so a second injection (popup + registration) does nothing. */
const STARTED = Symbol.for('ainonim/content-started');

export default defineContentScript({
  registration: 'runtime',
  main(ctx) {
    const flags = globalThis as unknown as Record<symbol, boolean | undefined>;
    if (flags[STARTED]) return;
    flags[STARTED] = true;
    startContentScript(
      location.href,
      (teardown) => {
        ctx.onInvalidated(teardown);
      },
      ctx.signal,
    );
  },
});
