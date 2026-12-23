/**
 * Checks an export file before anything may replace data. There is no import screen yet; the day
 * there is one it must call this first and apply only `data` it returns. A check, not a restore.
 */
export const IMPORT_MAX_BYTES = 50 * 1024 * 1024;

export type ImportCheck =
  | { ok: true; data: Record<string, unknown>; exportedAt: number }
  | { ok: false; reason: 'too-big' | 'not-json' | 'shape' | 'newer' | 'unsafe-key' };

const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);

function hasUnsafeKey(v: unknown, depth = 0): boolean {
  if (depth > 64) return true;
  if (Array.isArray(v)) return v.some((x) => hasUnsafeKey(x, depth + 1));
  if (typeof v !== 'object' || v === null) return false;
  for (const k of Object.keys(v)) if (UNSAFE.has(k) || hasUnsafeKey((v as Record<string, unknown>)[k], depth + 1)) return true;
  return false;
}

const plain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * `known` maps each store name this build has to its current version. Stores this build does not
 * know are dropped. An export whose store version is higher than ours is refused.
 */
export function checkImport(text: string, known: Readonly<Record<string, number>>): ImportCheck {
  if (text.length > IMPORT_MAX_BYTES) return { ok: false, reason: 'too-big' };
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  // A file exported before the app was renamed says `lokin`. It still imports.
  if (!plain(root) || !plain(root.manifest) || !plain(root.data) || (root.manifest.app !== 'betterish' && root.manifest.app !== 'lokin') || !plain(root.manifest.schema)) return { ok: false, reason: 'shape' };
  if (hasUnsafeKey(root)) return { ok: false, reason: 'unsafe-key' };
  const schema = root.manifest.schema as Record<string, unknown>;
  const data: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const name of Object.keys(known)) {
    if (!(name in root.data)) continue;
    const v = schema[name];
    if (typeof v !== 'number' || !Number.isFinite(v)) return { ok: false, reason: 'shape' };
    if (v > known[name]) return { ok: false, reason: 'newer' };
    data[name] = root.data[name];
  }
  const at = root.manifest.exportedAt;
  return { ok: true, data: { ...data }, exportedAt: typeof at === 'number' ? at : 0 };
}
