// Unit tests run in Polish unless a test switches the locale itself; the English texts have their
// own tests.
import { beforeEach } from 'vitest';
import { setLocale } from '~/lib/i18n';

beforeEach(() => {
  setLocale('pl');
});
