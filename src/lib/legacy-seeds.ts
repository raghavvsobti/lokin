import legacy from './legacy-seeds.json';

/**
 * The sample data the first APK (apk-141bb7b, store version 1) wrote to every phone on first run.
 * Captured from that code at a fixed clock. On a real phone the ids, foreign ids and dates
 * differ (they came from `uid()` and the install time), so rows match by content, not by id.
 */
type Raw = Record<string, unknown>;
const FIXTURES = legacy as unknown as Record<string, Raw>;

const DATE = /^\d{4}-\d{2}-\d{2}/;
/** A number this large is a timestamp in ms, never something the user typed. */
const TS_MIN = 1e11;
const isIdKey = (k: string) => k === 'id' || /Ids?$/.test(k);

function normalize(v: unknown): unknown {
  if (typeof v === 'string') return DATE.test(v) ? '<date>' : v;
  if (typeof v === 'number') return v >= TS_MIN ? '<ts>' : v;
  if (Array.isArray(v)) return v.map(normalize);
  if (v && typeof v === 'object') {
    const out: Raw = {};
    for (const k of Object.keys(v).sort()) {
      if (isIdKey(k)) continue;
      out[DATE.test(k) ? '<date>' : k] = normalize((v as Raw)[k]);
    }
    return out;
  }
  return v;
}

/** A content fingerprint that ignores ids, foreign ids, dates and timestamps. */
export function fingerprint(v: unknown): string {
  return JSON.stringify(normalize(v));
}

/** Store names that have a first-APK fixture. */
export function legacySeedNames(): string[] {
  return Object.keys(FIXTURES);
}

/**
 * Remove the first APK's sample data from a store saved at version 1, keeping everything the
 * user added or changed. Array rows that match a sample row are dropped. A top-level value
 * still equal to its sample value is removed, so the store's empty default fills it.
 * Runs before the store's own migrations. Returns `data` itself when the store has no fixture.
 */
export function dropLegacySeed(name: string, data: Raw, fixture: Raw | undefined = FIXTURES[name]): Raw {
  if (!fixture) return data;
  const out: Raw = { ...data };
  for (const k of Object.keys(data)) {
    if (!(k in fixture)) continue;
    const mine = data[k];
    const theirs = fixture[k];
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      const sample = new Set(theirs.map(fingerprint));
      out[k] = mine.filter((row) => !sample.has(fingerprint(row)));
    } else if (fingerprint(mine) === fingerprint(theirs)) {
      delete out[k];
    }
  }
  return out;
}
