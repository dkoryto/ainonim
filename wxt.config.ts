import { readFileSync, readdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { defineConfig } from 'wxt';
import {
  POLANON_WHEEL,
  PYODIDE_DIR,
  PYODIDE_FILES,
  PYODIDE_LOCK_FILE,
} from './lib/offscreen/runtime-files';

const pyodidePackage = resolve(import.meta.dirname, 'node_modules/pyodide');

// The lock file keeps only its `info` block (Pyodide checks the ABI against it). With an empty
// package list, Pyodide has nothing it could try to download.
function emptyPyodideLock(): string {
  const lock = JSON.parse(readFileSync(resolve(pyodidePackage, PYODIDE_LOCK_FILE), 'utf8')) as {
    info: unknown;
  };
  return JSON.stringify({ info: lock.info, packages: {} });
}

// pyodide.mjs falls back to `https://cdn.jsdelivr.net/pyodide/v<version>/full/` when no
// packageBaseUrl is given. The offscreen document always passes one inside the package, so the
// fallback is dead code, but a remote code URL in the package still gets flagged in store review.
// It is replaced with an empty string; scripts/check-production-build.js fails if any is left.
const PYODIDE_CDN_URL = /https:\/\/cdn\.jsdelivr\.net\/pyodide\/v\$\{[\w$]+\}\/full\//g;
const PYODIDE_SCRIPTS = new Set<string>(['pyodide.mjs', 'pyodide.asm.mjs']);

function pyodideScriptWithoutCdn(name: string): string {
  const source = readFileSync(resolve(pyodidePackage, name), 'utf8');
  const stripped = source.replace(PYODIDE_CDN_URL, '');
  if (stripped.includes('cdn.jsdelivr.net')) {
    throw new Error(`${name} has a CDN URL in a form wxt.config.ts does not know; update it.`);
  }
  return stripped;
}

/** The build mode the e2e tests use; only it includes the test bridge content script. */
const E2E_MODE = 'e2e';
const TEST_ONLY_ENTRYPOINTS = new Set(['test-bridge']);

export default defineConfig({
  manifest: {
    name: 'AInonim',
    // The description comes from public/_locales/<locale>/messages.json: English by default,
    // Polish for a Polish Chrome (and the store's Polish listing).
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // `scripting` registers the content script for the sites beyond the AI chats once the user
    // grants them (optional_host_permissions); the chats are the content script's own matches.
    permissions: ['offscreen', 'storage', 'activeTab', 'scripting'],
    optional_host_permissions: ['<all_urls>'],
    // "Zamaskuj pole" (lib/background/commands.ts). The user can change or clear the key in
    // chrome://extensions/shortcuts.
    commands: {
      'mask-field': {
        suggested_key: { default: 'Alt+Shift+M', mac: 'MacCtrl+Shift+M' },
        description: '__MSG_commandMaskField__',
      },
    },
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
    },
  },
  hooks: {
    // The e2e build is granted every site, as a user who chose "Na wszystkich stronach" is: the
    // tests run on local pages, through the same registered content script.
    'build:manifestGenerated': (wxt, manifest) => {
      if (wxt.config.mode === E2E_MODE) manifest.host_permissions = ['<all_urls>'];
    },
    // The test bridge lets any localhost page talk to the service worker; it must never ship.
    'entrypoints:resolved': (wxt, entrypoints) => {
      if (wxt.config.mode === E2E_MODE) return;
      for (const entrypoint of entrypoints) {
        if (TEST_ONLY_ENTRYPOINTS.has(entrypoint.name)) entrypoint.skipped = true;
      }
    },
    // Pyodide and the polanon wheel are bundled into the package; nothing is fetched at runtime.
    'build:publicAssets': (_wxt, files) => {
      for (const name of PYODIDE_FILES) {
        files.push(
          PYODIDE_SCRIPTS.has(name)
            ? { contents: pyodideScriptWithoutCdn(name), relativeDest: PYODIDE_DIR + name }
            : { absoluteSrc: resolve(pyodidePackage, name), relativeDest: PYODIDE_DIR + name },
        );
      }
      files.push({ contents: emptyPyodideLock(), relativeDest: PYODIDE_DIR + PYODIDE_LOCK_FILE });
      files.push({
        absoluteSrc: resolve(import.meta.dirname, 'vendor', basename(POLANON_WHEEL)),
        relativeDest: POLANON_WHEEL,
      });
      files.push({
        absoluteSrc: resolve(import.meta.dirname, 'NOTICE'),
        relativeDest: 'NOTICE.txt',
      });
      // Full texts of the bundled licences: MPL-2.0 and the PSF licence require them alongside
      // the files they cover (NOTICE lists which file each one belongs to).
      const licenses = resolve(import.meta.dirname, 'licenses');
      for (const name of readdirSync(licenses)) {
        files.push({ absoluteSrc: resolve(licenses, name), relativeDest: `licenses/${name}` });
      }
    },
  },
});
