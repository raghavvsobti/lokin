import { getCalendars, getLocales } from 'expo-localization';
import { useMemo } from 'react';

import type { Raw } from './deep';
import { persisted } from './store';
import { now, parseClock, type Min, type Ms, type Weekday } from './time';

/** How lokin looks: follow the phone or force a theme. */
export type Appearance = 'system' | 'light' | 'dark';
export type OnboardingStep = 'name' | 'wake' | 'habits' | 'water' | 'birthdays' | 'lock' | 'perms';

/** Where first-run onboarding stands and what it has collected so far. */
export type OnboardingState = {
  step: OnboardingStep | null;
  answers: { wakeMin: Min | null; habitKeys: string[]; customHabits: string[]; waterGoalMl: number | null; wantsLock: boolean | null };
  startedAt: Ms;
  finishedAt: Ms | null;
};

/** Everything lokin remembers about the person and the phone, in one record (D24). */
export type SettingsData = {
  /** '' by default, 1 to 40 characters when set. */
  name: string;
  mode: 'none' | 'local' | 'google';
  onboarded: boolean;
  onboarding: OnboardingState | null;
  /** First "Start on this phone". */
  createdAt: Ms | null;
  demo: boolean;
  demoLoadedAt: Ms | null;
  appLock: boolean;
  lockAfterSec: 0 | 60 | 300;
  hidePreviews: boolean;
  appearance: Appearance;
  timeFormat: 'system' | '12h' | '24h';
  weekStart: 'system' | 'mon' | 'sun';
  /** ISO 3166 alpha-2 override. Null means the device region. */
  region: string | null;
  /** ISO 4217 override. Null means the region's currency. */
  currency: string | null;
  distanceUnit: 'system' | 'km' | 'mi';
  quietOn: boolean;
  quietFromMin: Min;
  quietToMin: Min;
  wakeMin: Min | null;
  /** IANA zone, set when onboarding finishes. */
  homeTz: string | null;
  /** Reminders follow the phone zone (D35). */
  travelTime: boolean;
  haptics: boolean;
  emergencyOnLock: boolean;
  crashReports: boolean;
  lastExportAt: Ms | null;
};

/** What screens written before the new shape still read and write. Not persisted. */
type Legacy = { email: string; signedIn: boolean; quietFrom: string; quietTo: string };
type SettingsActions = Legacy & {
  /** @deprecated Use `setSettings`. Also accepts the old `signedIn`, `email`, `quietFrom` and `quietTo`. */
  set: (p: Partial<SettingsData & Legacy>) => void;
};

declare module './store' {
  interface StoreDataMap {
    settings: SettingsData;
  }
}

/** The settings a fresh install starts with. */
export const empty = (): SettingsData => ({
  name: '',
  mode: 'none',
  onboarded: false,
  onboarding: null,
  createdAt: null,
  demo: false,
  demoLoadedAt: null,
  appLock: false,
  lockAfterSec: 0,
  hidePreviews: false,
  appearance: 'system',
  timeFormat: 'system',
  weekStart: 'system',
  region: null,
  currency: null,
  distanceUnit: 'system',
  quietOn: true,
  quietFromMin: 1320,
  quietToMin: 360,
  wakeMin: null,
  homeTz: null,
  travelTime: true,
  haptics: true,
  emergencyOnLock: false,
  crashReports: true,
  lastExportAt: null,
});

/** Signed in is derived from `mode`, never stored (D25). */
export function isSignedIn(s: Pick<SettingsData, 'mode'>): boolean {
  return s.mode !== 'none';
}

const clock12 = (m: Min): string => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`;

const legacyOf = (s: SettingsData, email: string): Legacy => ({
  email,
  signedIn: isSignedIn(s),
  quietFrom: clock12(s.quietFromMin),
  quietTo: clock12(s.quietToMin),
});

/** v1 (`persisted('settings', ...)` of the first build) to v2. */
function fromV1(old: Raw, now: Ms): Raw {
  const signedIn = old.signedIn === true;
  const email = typeof old.email === 'string' ? old.email : '';
  const name = typeof old.name === 'string' ? old.name : '';
  const base = empty();
  return {
    ...base,
    name: name === 'Raghhav' && email === '' ? '' : name,
    mode: signedIn ? 'local' : 'none',
    onboarded: signedIn,
    createdAt: signedIn ? now : null,
    appLock: typeof old.appLock === 'boolean' ? old.appLock : base.appLock,
    appearance: old.appearance === 'light' || old.appearance === 'dark' ? old.appearance : 'system',
    quietFromMin: (typeof old.quietFrom === 'string' ? parseClock(old.quietFrom) : null) ?? base.quietFromMin,
    quietToMin: (typeof old.quietTo === 'string' ? parseClock(old.quietTo) : null) ?? base.quietToMin,
  };
}

/** The settings store. Read it with `useSettings((s) => s.name)`. */
export const useSettings = persisted('settings', {
  version: 2,
  empty,
  local: ['demo', 'demoLoadedAt', 'appLock', 'lockAfterSec', 'hidePreviews', 'onboarding', 'lastExportAt'],
  sync: 'doc',
  migrations: { 2: (old, ctx) => fromV1(old, ctx.now) },
  actions: (): SettingsActions => ({
    ...legacyOf(empty(), ''),
    set: (p) => setSettings(p),
  }),
});

// --- validation ------------------------------------------------------------------------------

const BAD = Symbol('bad');
type Check<T> = (v: unknown) => T | typeof BAD;
const oneOf = <T extends string | number>(...allowed: T[]): Check<T> => (v) => (allowed.includes(v as T) ? (v as T) : BAD);
const bool: Check<boolean> = (v) => (typeof v === 'boolean' ? v : BAD);
const minutes: Check<Min> = (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1439 ? v : BAD);
const orNull = <T>(c: Check<T>): Check<T | null> => (v) => (v === null ? null : c(v));
const instant: Check<Ms> = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : BAD);
const code = (re: RegExp): Check<string> => (v) => (typeof v === 'string' && re.test(v) ? v : BAD);
const text: Check<string> = (v) => (typeof v === 'string' ? v : BAD);
const object = <T extends object>(): Check<T> => (v) => (typeof v === 'object' && v !== null ? (v as T) : BAD);

const name: Check<string> = (v) => {
  if (typeof v !== 'string') return BAD;
  // eslint-disable-next-line no-control-regex
  const clean = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
  const len = Array.from(clean).length;
  return len >= 1 && len <= 40 ? clean : BAD;
};

const CHECKS: { [K in keyof SettingsData]: Check<SettingsData[K]> } = {
  name,
  mode: oneOf('none', 'local', 'google'),
  onboarded: bool,
  onboarding: orNull(object<OnboardingState>()),
  createdAt: orNull(instant),
  demo: bool,
  demoLoadedAt: orNull(instant),
  appLock: bool,
  lockAfterSec: oneOf<0 | 60 | 300>(0, 60, 300),
  hidePreviews: bool,
  appearance: oneOf('system', 'light', 'dark'),
  timeFormat: oneOf('system', '12h', '24h'),
  weekStart: oneOf('system', 'mon', 'sun'),
  region: orNull(code(/^[A-Z]{2}$/)),
  currency: orNull(code(/^[A-Z]{3}$/)),
  distanceUnit: oneOf('system', 'km', 'mi'),
  quietOn: bool,
  quietFromMin: minutes,
  quietToMin: minutes,
  wakeMin: orNull(minutes),
  homeTz: orNull(text),
  travelTime: bool,
  haptics: bool,
  emergencyOnLock: bool,
  crashReports: bool,
  lastExportAt: orNull(instant),
};

/** Check and clean a patch. Returns null when any field is invalid. */
function validate(p: Partial<SettingsData>): Partial<SettingsData> | null {
  const out: Raw = {};
  for (const k of Object.keys(p) as (keyof SettingsData)[]) {
    const check = CHECKS[k] as Check<unknown> | undefined;
    const v = check ? check(p[k]) : BAD;
    if (v === BAD) {
      if (__DEV__) throw new Error(`SETTINGS_INVALID ${k}`);
      console.warn(`SETTINGS_INVALID ${k}`);
      return null;
    }
    out[k] = v;
  }
  return out as Partial<SettingsData>;
}

/** Turn the old `signedIn`, `quietFrom` and `quietTo` keys into the new ones. */
function fromLegacy(p: Partial<SettingsData & Legacy>, s: SettingsData, at: Ms): { data: Partial<SettingsData>; email?: string } {
  const { email, signedIn, quietFrom, quietTo, ...data } = p;
  const out: Partial<SettingsData> = data;
  if (signedIn === true && s.mode === 'none') Object.assign(out, { mode: 'local', onboarded: true, createdAt: s.createdAt ?? at });
  if (signedIn === false) out.mode = 'none';
  const from = quietFrom === undefined ? null : parseClock(quietFrom);
  const to = quietTo === undefined ? null : parseClock(quietTo);
  if (from !== null) out.quietFromMin = from;
  if (to !== null) out.quietToMin = to;
  return { data: out, email };
}

/** Change settings. Invalid input throws in dev and is ignored in release. */
export function setSettings(p: Partial<SettingsData & Legacy>): void {
  const s = useSettings.getState();
  const { data, email } = fromLegacy(p, s, now());
  const clean = validate(data);
  if (!clean) return;
  useSettings.setState(email === undefined ? clean : { ...clean, email });
}

/** Keep the old derived fields in step with the real ones. */
useSettings.subscribe((s) => {
  const next = legacyOf(s, s.mode === 'none' ? '' : s.email);
  if (next.email !== s.email || next.signedIn !== s.signedIn || next.quietFrom !== s.quietFrom || next.quietTo !== s.quietTo) useSettings.setState(next);
});

// --- locale ----------------------------------------------------------------------------------

/** The device locale with the user's overrides applied. */
export type LocalePrefs = {
  locale: string;
  region: string;
  currency: string;
  hour12: boolean;
  weekStart: Weekday;
  distanceUnit: 'km' | 'mi';
  decimal: string;
};

const REGION_CURRENCY: Record<string, string> = {
  IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', AE: 'AED', SG: 'SGD', JP: 'JPY', CN: 'CNY',
  DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', BR: 'BRL', MX: 'MXN', ZA: 'ZAR', CH: 'CHF',
};

/** Resolve `'system'` and null settings from the phone (expo-localization). */
export function localePrefs(s: SettingsData = useSettings.getState()): LocalePrefs {
  const loc = getLocales()[0];
  const cal = getCalendars()[0];
  const deviceRegion = loc?.regionCode ?? 'US';
  const region = s.region ?? deviceRegion;
  const regionCurrency = s.region && s.region !== deviceRegion ? REGION_CURRENCY[s.region] : undefined;
  const firstWeekday = cal?.firstWeekday ?? 1;
  const deviceWeek = ((firstWeekday + 5) % 7) as Weekday;
  return {
    locale: loc?.languageTag ?? 'en-US',
    region,
    currency: s.currency ?? regionCurrency ?? loc?.currencyCode ?? 'USD',
    hour12: s.timeFormat === 'system' ? !(cal?.uses24hourClock ?? false) : s.timeFormat === '12h',
    weekStart: s.weekStart === 'mon' ? 0 : s.weekStart === 'sun' ? 6 : deviceWeek,
    distanceUnit: s.distanceUnit === 'system' ? (loc?.measurementSystem === 'metric' ? 'km' : 'mi') : s.distanceUnit,
    decimal: loc?.decimalSeparator ?? '.',
  };
}

/** `localePrefs` that re-renders when the settings it reads change. */
export function useLocalePrefs(): LocalePrefs {
  const { region, currency, timeFormat, weekStart, distanceUnit } = useSettings();
  return useMemo(
    () => localePrefs({ ...empty(), region, currency, timeFormat, weekStart, distanceUnit }),
    [region, currency, timeFormat, weekStart, distanceUnit],
  );
}
