/** A plain JSON-like object. */
export type Raw = Record<string, unknown>;

/** True for `{}` style objects. Arrays, null and class instances are not plain. */
export function isPlain(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
}

/** Structural equality for JSON-like data. A missing key equals an `undefined` value. */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  if (isPlain(a) && isPlain(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) if (!deepEqual(a[k], b[k])) return false;
    return true;
  }
  return false;
}

/**
 * Fill gaps in `saved` from `defaults`. Plain objects merge key by key. Arrays and
 * primitives come from `saved` when it has the key. A new default key shows up for old users.
 */
export function deepMergeDefaults(saved: unknown, defaults: unknown): unknown {
  if (!isPlain(saved) || !isPlain(defaults)) return saved === undefined ? defaults : saved;
  const out: Raw = { ...defaults };
  for (const k of Object.keys(saved)) out[k] = k in defaults ? deepMergeDefaults(saved[k], defaults[k]) : saved[k];
  return out;
}

/** Copy only the named keys that exist on `obj`. */
export function pick(obj: object, keys: readonly string[]): Raw {
  const src = obj as Raw;
  const out: Raw = {};
  for (const k of keys) if (k in src) out[k] = src[k];
  return out;
}
