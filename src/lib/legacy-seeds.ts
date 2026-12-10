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
/** Lists whose position carries meaning (one slot per weekday). Kept whole when any slot changed. */
const POSITIONAL: Record<string, readonly string[]> = { gym: ['days'] };
/** True when a store's list keeps its slots by position, so a user edit keeps the whole list. */
export const isPositional = (name: string, key: string) => (POSITIONAL[name] ?? []).includes(key);
const isDateValue = (v: unknown) => (typeof v === 'string' && DATE.test(v)) || (typeof v === 'number' && v >= TS_MIN);
const isIdKey = (k: string) => k === 'id' || /Ids?$/.test(k);

function normalize(v: unknown): unknown {
  if (typeof v === 'string') return DATE.test(v) ? '<date>' : v;
  if (typeof v === 'number') return v >= TS_MIN ? '<ts>' : v;
  if (Array.isArray(v)) return v.map(normalize);
  if (v && typeof v === 'object') {
    const out: Raw = {};
    // A map keyed by day (a tick log) keeps every entry in day order, so two logs that only share their last day differ.
    const byDay: unknown[] = [];
    for (const k of Object.keys(v).sort()) {
      if (isIdKey(k)) continue;
      if (DATE.test(k)) byDay.push(normalize((v as Raw)[k]));
      else out[k] = normalize((v as Raw)[k]);
    }
    if (byDay.length) out['<date>'] = byDay;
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
  const positional = new Set(POSITIONAL[name] ?? []);
  const dates: string[] = [];
  let changedValue = false;
  for (const k of Object.keys(data)) {
    if (!(k in fixture)) continue;
    const mine = data[k];
    const theirs = fixture[k];
    const same = fingerprint(mine) === fingerprint(theirs);
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      // A positional list (one slot per weekday) is all or nothing: any change keeps every slot.
      if (positional.has(k)) {
        if (same) delete out[k];
        continue;
      }
      // A list of plain values (a list of days) cannot be told apart by fingerprint: every day
      // looks the same. The store's own migration decides which of those are samples.
      if (theirs.length > 0 && theirs.every((x) => x === null || typeof x !== 'object')) continue;
      const sample = new Set(theirs.map(fingerprint));
      out[k] = mine.filter((row) => !sample.has(fingerprint(row)));
    } else if (isDateValue(theirs)) {
      // A date dates the values beside it. Decide once the other values are known.
      dates.push(k);
    } else if (same) {
      delete out[k];
    } else {
      changedValue = true;
    }
  }
  // Drop a sample date only when everything it could date was untouched sample data.
  if (!changedValue) for (const k of dates) if (fingerprint(data[k]) === fingerprint(fixture[k])) delete out[k];
  return out;
}
