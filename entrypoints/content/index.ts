// The content script on the AI chat sites AInonim has an adapter for, declared in the manifest so
// it runs there from installation. Other sites get the same script only once the user grants
// access (entrypoints/content-any.content.ts). What it does is in lib/content/session.ts.
import { defineContentScript } from 'wxt/utils/define-content-script';
import { runContentScript } from '~/lib/content/session';
import { CHAT_MATCH_PATTERNS } from '~/lib/sites/match-patterns';

export default defineContentScript({
  matches: [...CHAT_MATCH_PATTERNS],
  allFrames: true,
  runAt: 'document_idle',
  main(ctx) {
    runContentScript(location.href, (teardown) => {
      ctx.onInvalidated(teardown);
    });
  },
});
