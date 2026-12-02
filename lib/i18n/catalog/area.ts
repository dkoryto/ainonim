/**
 * One area's messages in both languages. Polish is the source the English must match key for
 * key (and function for function, with the same parameters), so a missing or extra English
 * message is a type error.
 */
export function area<T>(pl: T, en: NoInfer<T>): { readonly pl: T; readonly en: T } {
  return { pl, en };
}
