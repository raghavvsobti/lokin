/*
 * Shared mocks for every unit and component test (docs/specs/P1-FOUNDATIONS.md F12).
 * Each native module that holds state exposes `__` helpers. Tests reach them through
 * the typed wrappers in test/mocks.ts, and test/after-env.ts resets them after every test.
 */

// Types used inside jest.mock factories must be named mock*, or babel-plugin-jest-hoist rejects them.
type MockListener = (x: unknown) => void;
type MockScheduled = { identifier: string; content: Record<string, unknown>; trigger: unknown };

// Both `import AsyncStorage from` and `require(...).default` work.
jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = require('@react-native-async-storage/async-storage/jest/async-storage-mock');
  return { __esModule: true, ...mock, default: mock };
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useRouter: () => router, useLocalSearchParams: jest.fn(() => ({})), Link: ({ children }: { children: unknown }) => children, Redirect: () => null, Stack: { Screen: () => null } };
});

jest.mock('expo-crypto', () => {
  const nodeCrypto = require('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    getRandomBytes: (n: number) => new Uint8Array(nodeCrypto.randomBytes(n)),
    getRandomBytesAsync: async (n: number) => new Uint8Array(nodeCrypto.randomBytes(n)),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256', SHA512: 'SHA-512', MD5: 'MD5' },
    digestStringAsync: async (algorithm: string, data: string) =>
      nodeCrypto.createHash(algorithm.replace('-', '').toLowerCase()).update(data).digest('hex'),
  };
});

jest.mock('expo-secure-store', () => {
  const vault = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK: 0, WHEN_UNLOCKED: 1, WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    isAvailableAsync: async () => true,
    getItemAsync: async (k: string) => vault.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => { vault.set(k, v); },
    deleteItemAsync: async (k: string) => { vault.delete(k); },
    getItem: (k: string) => vault.get(k) ?? null,
    setItem: (k: string, v: string) => { vault.set(k, v); },
    __reset: () => vault.clear(),
    __keys: () => [...vault.keys()],
  };
});

jest.mock('expo-localization', () => {
  const defaults = { languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD', uses24hourClock: false, firstWeekday: 1, timeZone: 'UTC' };
  let state = { ...defaults };
  const locales = () => [{
    languageTag: state.languageTag, languageCode: state.languageTag.split('-')[0], regionCode: state.regionCode,
    currencyCode: state.currencyCode, measurementSystem: state.regionCode === 'US' ? 'us' : state.regionCode === 'GB' ? 'uk' : 'metric',
    textDirection: 'ltr', decimalSeparator: '.', digitGroupingSeparator: ',',
  }];
  const calendars = () => [{ calendar: 'gregorian', timeZone: state.timeZone, uses24hourClock: state.uses24hourClock, firstWeekday: state.firstWeekday }];
  return {
    getLocales: locales, getCalendars: calendars, useLocales: locales, useCalendars: calendars,
    __set: (patch: Partial<typeof defaults>) => { state = { ...state, ...patch }; },
    __reset: () => { state = { ...defaults }; },
  };
});

jest.mock('expo-file-system', () => {
  // An in memory tree. A file holds bytes, a directory holds null.
  const DOC = 'file:///data/user/0/lokin/files/';
  const CACHE = 'file:///data/user/0/lokin/cache/';
  const tree = new Map<string, Uint8Array | null>();
  const disk = { free: 8 * 1024 ** 3, total: 64 * 1024 ** 3 };
  const enc = (s: string) => new TextEncoder().encode(s);
  const norm = (parts: unknown[]): string => {
    const segs = parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri));
    const joined = segs.reduce((acc, s) => (/^[a-z]+:\/\//.test(s) ? s : `${acc.replace(/\/+$/, '')}/${s.replace(/^\/+/, '')}`));
    return joined.replace(/([^:])\/{2,}/g, '$1/').replace(/\/$/, '');
  };
  const parent = (u: string) => u.slice(0, u.lastIndexOf('/'));
  const under = (dir: string) => [...tree.keys()].filter((k) => k.startsWith(`${dir}/`));
  const makeParents = (u: string) => {
    for (let p = parent(u); p.length > 'file://'.length + 1 && !tree.has(p); p = parent(p)) tree.set(p, null);
  };
  const need = (u: string, intermediates: boolean | undefined) => {
    if (!intermediates && !tree.has(parent(u))) throw new Error(`Parent directory does not exist: ${u}`);
    makeParents(u);
  };
  const sizeOf = (u: string): number => (tree.get(u)?.byteLength ?? 0) + under(u).reduce((n, k) => n + (tree.get(k)?.byteLength ?? 0), 0);
  const copyTree = (from: string, to: string) => {
    for (const k of [from, ...under(from)]) tree.set(k === from ? to : to + k.slice(from.length), tree.get(k) ?? null);
  };

  class Entry {
    uri: string;
    constructor(...parts: unknown[]) { this.uri = norm(parts); }
    get exists() { return tree.has(this.uri); }
    get name() { return this.uri.slice(this.uri.lastIndexOf('/') + 1); }
    get size() { return sizeOf(this.uri); }
    get parentDirectory() { return new Directory(parent(this.uri)); }
    info() { return { exists: tree.has(this.uri), uri: this.uri, size: sizeOf(this.uri) }; }
    delete() { for (const k of [this.uri, ...under(this.uri)]) tree.delete(k); }
    move(dest: Entry | string) {
      const to = typeof dest === 'string' ? dest : dest.uri;
      copyTree(this.uri, to);
      this.delete();
      this.uri = to;
    }
    copy(dest: Entry | string) {
      const to = typeof dest === 'string' ? dest : dest.uri;
      makeParents(to);
      copyTree(this.uri, to);
    }
  }
  class File extends Entry {
    get extension() { return /\.[^./]+$/.exec(this.name)?.[0] ?? ''; }
    create(o?: { intermediates?: boolean; overwrite?: boolean }) {
      if (tree.has(this.uri) && !o?.overwrite) throw new Error(`File already exists: ${this.uri}`);
      need(this.uri, o?.intermediates);
      tree.set(this.uri, new Uint8Array());
    }
    write(content: string | Uint8Array) {
      if (!tree.has(this.uri)) { need(this.uri, false); }
      if (disk.free < (typeof content === 'string' ? content.length : content.byteLength)) throw new Error('No space left on device');
      tree.set(this.uri, typeof content === 'string' ? enc(content) : content);
    }
    private read(): Uint8Array {
      const b = tree.get(this.uri);
      if (!b) throw new Error(`File does not exist: ${this.uri}`);
      return b;
    }
    text() { return Promise.resolve(this.textSync()); }
    textSync() { return new TextDecoder().decode(this.read()); }
    bytes() { return Promise.resolve(this.read()); }
    bytesSync() { return this.read(); }
    base64() { return Promise.resolve(this.base64Sync()); }
    base64Sync() { return btoa(String.fromCharCode(...this.read())); }
  }
  class Directory extends Entry {
    create(o?: { intermediates?: boolean; idempotent?: boolean }) {
      if (tree.has(this.uri) && !o?.idempotent && !o?.intermediates) throw new Error(`Directory already exists: ${this.uri}`);
      need(this.uri, o?.intermediates);
      tree.set(this.uri, null);
    }
    list() {
      return under(this.uri).filter((k) => parent(k) === this.uri).map((k) => (tree.get(k) === null ? new Directory(k) : new File(k)));
    }
    createFile(name: string) { const f = new File(this.uri, name); f.create(); return f; }
    createDirectory(name: string) { const d = new Directory(this.uri, name); d.create({ intermediates: true }); return d; }
  }
  const Paths = {
    get document() { return new Directory(DOC); },
    get cache() { return new Directory(CACHE); },
    get availableDiskSpace() { return disk.free; },
    get totalDiskSpace() { return disk.total; },
    join: (...p: unknown[]) => norm(p),
    info: (uri: string) => ({ exists: tree.has(uri), isDirectory: tree.get(uri) === null }),
  };
  const reset = () => { tree.clear(); tree.set(DOC.replace(/\/$/, ''), null); tree.set(CACHE.replace(/\/$/, ''), null); disk.free = 8 * 1024 ** 3; };
  reset();
  return {
    File, Directory, Paths,
    __reset: reset,
    __setFreeSpace: (n: number) => { disk.free = n; },
    __files: () => Object.fromEntries([...tree].filter(([, v]) => v !== null).map(([k, v]) => [k, (v as Uint8Array).byteLength])),
  };
});

jest.mock('expo-image-picker', () => {
  let queue: unknown[] = [];
  const next = async () => (queue.length ? queue.shift() : { canceled: true, assets: null });
  return {
    launchImageLibraryAsync: jest.fn(next), launchCameraAsync: jest.fn(next),
    requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
    requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
    getMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
    MediaTypeOptions: { All: 'All', Images: 'Images', Videos: 'Videos' },
    __queue: (...results: unknown[]) => { queue = [...queue, ...results]; },
    __reset: () => { queue = []; },
  };
});

jest.mock('expo-document-picker', () => {
  let queue: unknown[] = [];
  return {
    getDocumentAsync: jest.fn(async () => (queue.length ? queue.shift() : { canceled: true, assets: null })),
    __queue: (...results: unknown[]) => { queue = [...queue, ...results]; },
    __reset: () => { queue = []; },
  };
});

jest.mock('expo-image-manipulator', () => {
  const saved = (uri: string, w: number, h: number) => ({ uri: uri.replace(/(\.\w+)?$/, '-m.jpg'), width: w, height: h });
  const chain = (uri: string) => {
    const ctx = {
      resize: () => ctx, rotate: () => ctx, flip: () => ctx, crop: () => ctx,
      renderAsync: async () => ({ width: 1024, height: 768, saveAsync: async () => saved(uri, 1024, 768), release: () => undefined }),
      reset: () => ctx, release: () => undefined,
    };
    return ctx;
  };
  return {
    manipulateAsync: jest.fn(async (uri: string) => saved(uri, 1024, 768)),
    ImageManipulator: { manipulate: chain },
    SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
    FlipType: { Horizontal: 'horizontal', Vertical: 'vertical' },
  };
});

jest.mock('@react-native-community/datetimepicker', () => {
  // `open` answers from a queue of Dates. null (or an empty queue) means the user dismissed the dialog.
  let queue: (Date | null)[] = [];
  const calls: Record<string, unknown>[] = [];
  let wheel: Record<string, unknown> | null = null;
  const open = jest.fn((props: { onValueChange?: (e: { nativeEvent: { timestamp: number; utcOffset: number } }, d: Date) => void; onDismiss?: () => void }) => {
    calls.push(props as Record<string, unknown>);
    const answer = queue.length ? queue.shift() : null;
    if (answer) props.onValueChange?.({ nativeEvent: { timestamp: answer.getTime(), utcOffset: 0 } }, answer);
    else props.onDismiss?.();
  });
  return {
    __esModule: true,
    // The iOS wheel. It keeps its latest props so a test can spin it.
    default: (props: Record<string, unknown>) => { wheel = props; return null; },
    __wheel: () => wheel,
    DateTimePickerAndroid: { open, dismiss: jest.fn(async () => true) },
    __queue: (...answers: (Date | null)[]) => { queue = [...queue, ...answers]; },
    __calls: () => calls,
    __reset: () => { queue = []; wheel = null; calls.length = 0; open.mockClear(); },
  };
});

jest.mock('expo-local-authentication', () => {
  let result: { success: boolean; error?: string } = { success: true };
  let hardware = true;
  let enrolled = true;
  /** Set to 1 for a phone with only a PIN. Null follows `enrolled`. */
  let level: number | null = null;
  return {
    hasHardwareAsync: async () => hardware, isEnrolledAsync: async () => enrolled,
    supportedAuthenticationTypesAsync: async () => [1],
    getEnrolledLevelAsync: async () => (level ?? (enrolled ? 2 : 0)),
    authenticateAsync: jest.fn(async () => result),
    cancelAuthenticate: jest.fn(async () => undefined),
    AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
    SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
    __set: (p: { result?: { success: boolean; error?: string }; hardware?: boolean; enrolled?: boolean; level?: number | null }) => {
      result = p.result ?? result; hardware = p.hardware ?? hardware; enrolled = p.enrolled ?? enrolled; if (p.level !== undefined) level = p.level;
    },
    __reset: () => { result = { success: true }; hardware = true; enrolled = true; },
  };
});

jest.mock('expo-notifications', () => {
  let scheduled: MockScheduled[] = [];
  let presented: Record<string, unknown>[] = [];
  let lastResponse: unknown = null;
  let counter = 0;
  const received = new Set<MockListener>();
  const responses = new Set<MockListener>();
  const listener = (set: Set<MockListener>) => jest.fn((fn: MockListener) => { set.add(fn); return { remove: jest.fn(() => { set.delete(fn); }) }; });
  return {
    scheduleNotificationAsync: jest.fn(async (req: { identifier?: string; content: Record<string, unknown>; trigger: unknown }) => {
      const identifier = req.identifier ?? `nid-${++counter}`;
      scheduled = [...scheduled.filter((s) => s.identifier !== identifier), { identifier, content: req.content, trigger: req.trigger }];
      return identifier;
    }),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => { scheduled = scheduled.filter((s) => s.identifier !== id); }),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => { scheduled = []; }),
    getAllScheduledNotificationsAsync: jest.fn(async () => [...scheduled]),
    getPresentedNotificationsAsync: jest.fn(async () => [...presented]),
    dismissAllNotificationsAsync: jest.fn(async () => { presented = []; }),
    getLastNotificationResponseAsync: jest.fn(async () => lastResponse),
    getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
    getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
    requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
    setNotificationChannelAsync: jest.fn(async () => undefined),
    getNotificationChannelsAsync: jest.fn(async () => []),
    deleteNotificationChannelAsync: jest.fn(async () => undefined),
    setNotificationHandler: jest.fn(),
    addNotificationReceivedListener: listener(received),
    addNotificationResponseReceivedListener: listener(responses),
    SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date', WEEKLY: 'weekly', TIME_INTERVAL: 'timeInterval', CALENDAR: 'calendar' },
    AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1 },
    AndroidNotificationVisibility: { UNKNOWN: 0, PUBLIC: 1, PRIVATE: -1, SECRET: -2 },
    AndroidNotificationPriority: { MAX: 'max', HIGH: 'high', DEFAULT: 'default', LOW: 'low' },
    __scheduled: () => [...scheduled],
    __present: (n: Record<string, unknown>) => { presented = [...presented, n]; received.forEach((fn) => fn(n)); },
    __setLastResponse: (r: unknown) => { lastResponse = r; },
    __emitResponse: (r: unknown) => { lastResponse = r; responses.forEach((fn) => fn(r)); },
    __reset: () => { scheduled = []; presented = []; lastResponse = null; counter = 0; received.clear(); responses.clear(); },
  };
});

// The worklets native module is missing in jest, so reanimated cannot load (F12).
// Every screen draws the dock, so stub it here. A test file that mocks reanimated
// itself spreads this stub first (require('../reanimated-stub')).
jest.mock('react-native-reanimated', () => require('./reanimated-stub'));

// Skia draws on a native canvas jest does not have. Its parts render nothing here.
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native');
  const none = () => null;
  return {
    Canvas: View, Fill: none, Turbulence: none, RadialGradient: none, Group: none, RoundedRect: none, BlurMask: none, LinearGradient: none, Rect: none, Circle: none, Path: none, Atlas: none, DashPathEffect: none, Oval: none, Blur: none,
    vec: (x: number, y: number) => ({ x, y }),
    rect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
    useFont: () => null,
    useRSXformBuffer: () => ({ value: [] }),
    BlendMode: { Modulate: 13, SrcIn: 5 },
    Skia: { Path: { Make: () => ({}), MakeFromSVGString: () => ({}) } },
  };
});

// The phone book is native. Tests that pick a contact mock '@/features/squad/contacts' themselves.
jest.mock('expo-contacts/legacy', () => ({
  requestPermissionsAsync: jest.fn(async () => ({ granted: false, status: 'denied' })),
  presentContactPickerAsync: jest.fn(async () => null),
  getContactsAsync: jest.fn(async () => ({ data: [], hasNextPage: false, hasPreviousPage: false })),
  Fields: { Name: 'name', FirstName: 'firstName', LastName: 'lastName', PhoneNumbers: 'phoneNumbers', Birthday: 'birthday', SocialProfiles: 'socialProfiles', UrlAddresses: 'urlAddresses' },
  SortTypes: { FirstName: 'firstName' },
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(async () => true), signIn: jest.fn(async () => ({ type: 'cancelled', data: null })), signOut: jest.fn(async () => undefined) },
  isSuccessResponse: (r: { type: string }) => r.type === 'success',
}));

// Health Connect is Android only. Tests drive it through these mocks.
jest.mock('react-native-health-connect', () => ({
  SdkAvailabilityStatus: { SDK_UNAVAILABLE: 1, SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2, SDK_AVAILABLE: 3 },
  getSdkStatus: jest.fn(async () => 3),
  initialize: jest.fn(async () => true),
  requestPermission: jest.fn(async () => []),
  getGrantedPermissions: jest.fn(async () => []),
  aggregateRecord: jest.fn(async () => ({ COUNT_TOTAL: 0 })),
  readRecords: jest.fn(async () => ({ records: [] })),
  openHealthConnectSettings: jest.fn(),
}));

jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({ resultCode: -1 })) }));

// The map is native. Tests draw a plain box where it goes.
jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const box = (name: string) => ({ children, testID }: { children?: unknown; testID?: string }) => React.createElement(View, { testID: testID ?? name }, children);
  return { Map: box('map'), Camera: () => null, Marker: box('marker'), GeoJSONSource: box('geojson-source'), Layer: () => null };
});

// The light behind the orbit is a shader on the phone. Tests get the version made of plain views.
jest.mock('@/features/squad/Aura', () => jest.requireActual('../src/features/squad/Aura.tsx'));

// The drawn planet is a GPU shader with touch gestures. Tests get an empty stand-in.
jest.mock('@/features/places/Globe', () => ({ Globe: () => null }));

// Its native bar updates through setImmediate, which never settles under the frozen test clock.
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
