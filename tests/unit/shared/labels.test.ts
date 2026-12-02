import { describe, expect, it } from 'vitest';
import { setLocale } from '~/lib/i18n';
import { ENGINE_ENTITY_TYPES, hasLabel, labelFor } from '~/lib/shared/labels';

describe('labelFor', () => {
  it('names entity types in Polish', () => {
    expect(labelFor('PERSON')).toBe('osoba');
    expect(labelFor('CREDIT_CARD')).toBe('karta płatnicza');
    expect(labelFor('PESEL')).toBe('PESEL');
  });

  it('falls back to the raw name for an unknown type', () => {
    expect(labelFor('NEW_TYPE')).toBe('NEW_TYPE');
    expect(labelFor('toString')).toBe('toString');
  });
});

describe('labelFor in English', () => {
  it('names entity types in the interface language, unknown ones by their raw name', () => {
    setLocale('en');
    expect(labelFor('PERSON')).toBe('person');
    expect(labelFor('DRIVING_LICENCE')).toBe('driving licence');
    expect(labelFor('PLATE')).toBe('licence plate');
    expect(labelFor('CUSTOM')).toBe('own word');
    expect(labelFor('NEW_TYPE')).toBe('NEW_TYPE');
    expect(ENGINE_ENTITY_TYPES.every(hasLabel)).toBe(true);
  });
});
