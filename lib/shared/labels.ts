// Names of polanon's entity types (polanon/policy.py, ENTITY_TYPES), as the panel shows them, in
// the interface language.
import { t } from '~/lib/i18n';

/** The user's own words and patterns (lib/shared/custom-words.ts); polanon has no such type. */
export const CUSTOM_ENTITY_TYPE = 'CUSTOM';

/** The labels of the current locale, keyed by entity type (lib/i18n/catalog/detection.ts). */
const labels = (): Readonly<Record<string, string>> => t().detection.labels;

/** polanon's entity types, the ones a user can switch off in the "Kategorie" tab. */
export const ENGINE_ENTITY_TYPES: readonly string[] = Object.keys(labels()).filter(
  (entityType) => entityType !== CUSTOM_ENTITY_TYPE,
);

/** Whether `entityType` is one of polanon's types listed here. */
export function hasLabel(entityType: string): boolean {
  return Object.hasOwn(labels(), entityType);
}

/** The label of an entity type; a type this list does not know keeps its raw name. */
export function labelFor(entityType: string): string {
  return (hasLabel(entityType) ? labels()[entityType] : undefined) ?? entityType;
}
