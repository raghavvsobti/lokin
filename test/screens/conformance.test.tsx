import type { ReactTestRendererJSON } from 'react-test-renderer';

import { registry } from '@/lib/registry';
import { now } from '@/lib/time';
import { renderScreen, screen } from '../render';
import { GAPS } from './conformance.gaps';
import { listArtboards, listRoutes, ROOT_FILES, type Route } from './conformance.routes';

// The shared mocks do not cover these native modules yet (F12). They only need to import cleanly.
jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: false })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioRecorder: () => ({ record: jest.fn(), stop: jest.fn(), prepareToRecordAsync: jest.fn(), uri: null }),
  useAudioRecorderState: () => ({ isRecording: false, durationMillis: 0 }),
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), replace: jest.fn(), remove: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, currentTime: 0, duration: 0, isLoaded: false }),
}));

const mockMotion = { reduce: false, started: 0 };
// The worklets native module is missing in jest, so reanimated cannot load (F12). This stand in
// covers what the screens import and counts every animation they start.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const start = <T,>(to: T): T => {
    mockMotion.started += 1;
    return to;
  };
  const Animated = { ScrollView: require('react-native').ScrollView, View, Text: require('react-native').Text, createAnimatedComponent: <C,>(c: C): C => c };
  return {
    ...require('../reanimated-stub'),
    __esModule: true,
    default: Animated,
    Easing: { linear: 0, ease: 0, inOut: () => 0, out: () => 0, in: () => 0, quad: 0, cubic: 0, sin: 0, bezier: () => 0 },
    useReducedMotion: () => mockMotion.reduce,
    useSharedValue: <T,>(value: T) => ({ value }),
    useAnimatedStyle: () => ({}),
    useAnimatedProps: () => ({}),
    cancelAnimation: () => undefined,
    withTiming: start,
    withSpring: start,
    withRepeat: start,
    withSequence: (...a: unknown[]) => start(a[0]),
  };
});

const mockParams = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock; router: Record<string, jest.Mock> };
mockParams.router.setParams = jest.fn();

const routes = listRoutes();
const MIN_TAP = 44;
const PASCAL_WORDS = /[a-z][A-Z]/;

type Node = ReactTestRendererJSON;
const isNode = (n: unknown): n is Node => typeof n === 'object' && n !== null && 'props' in n;

function walk(n: Node | string | null | undefined, fn: (n: Node) => void): void {
  if (!isNode(n)) return;
  fn(n);
  (n.children ?? []).forEach((c) => walk(c as Node | string, fn));
}

function tree(): Node[] {
  const out = screen.toJSON();
  return (Array.isArray(out) ? out : out ? [out] : []) as Node[];
}

const textOf = (n: Node | string): string => (typeof n === 'string' ? n : (n.children ?? []).map((c) => textOf(c as Node | string)).join(''));
const allText = (): string => tree().map(textOf).join(' ').trim();

function nodesWhere(test: (n: Node) => boolean): Node[] {
  const hits: Node[] = [];
  tree().forEach((root) => walk(root, (n) => test(n) && hits.push(n)));
  return hits;
}

const pressable = (n: Node): boolean => typeof n.props.onClick === 'function' || typeof n.props.onResponderRelease === 'function';

function flat(style: unknown): Record<string, unknown> {
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flat));
  return style && typeof style === 'object' ? (style as Record<string, unknown>) : {};
}

/** Smallest size a pressable declares for an axis, counting its hit slop. Undeclared sizes are unknown and pass. */
function declared(n: Node, axis: 'w' | 'h'): number | null {
  const s = flat(n.props.style);
  const keys = axis === 'w' ? ['width', 'minWidth'] : ['height', 'minHeight'];
  const size = keys.map((k) => s[k]).filter((v): v is number => typeof v === 'number');
  if (size.length === 0) return null;
  const slop = n.props.hitSlop as number | Record<string, number> | undefined;
  const extra = typeof slop === 'number' ? slop * 2 : axis === 'w' ? (slop?.left ?? 0) + (slop?.right ?? 0) : (slop?.top ?? 0) + (slop?.bottom ?? 0);
  return Math.max(...size) + extra;
}

/** Run one check for one route. A screen on the gap list must fail it, any other must pass. */
async function conforms(id: string, route: Route, check: () => void | Promise<void>): Promise<void> {
  let failure: unknown = null;
  try {
    await check();
    await screen.unmount();
  } catch (e) {
    failure = e;
  }
  const gapped = GAPS[id]?.includes(route.name) ?? false;
  if (gapped && failure === null) throw new Error(`${route.name} now passes ${id}. Remove it from test/screens/conformance.gaps.ts.`);
  if (!gapped && failure !== null) throw failure;
}

async function open(route: Route, params: Record<string, string>, demo: boolean): Promise<void> {
  registry.resetAll();
  if (demo) registry.seedAll(now());
  mockParams.useLocalSearchParams.mockReturnValue(params);
  const Screen = (require(`@/app/${route.file}`) as { default: () => React.JSX.Element }).default;
  await renderScreen(<Screen />);
}

beforeEach(() => {
  mockMotion.reduce = false;
  mockMotion.started = 0;
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe.each(routes)('$name', (route) => {
  it(`FOUND-Screen-01 ${route.name} opens on empty stores with content or an empty state`, () =>
    conforms('FOUND-Screen-01', route, async () => {
      await open(route, {}, false);
      const text = allText();
      expect(text.length).toBeGreaterThan(0);
      if (PASCAL_WORDS.test(route.name)) expect(text).not.toContain(route.name);
    }));

  if (route.takesId) {
    it(`FOUND-Screen-02 ${route.name} says it is gone for a missing id and offers Back`, () =>
      conforms('FOUND-Screen-02', route, async () => {
        await open(route, { id: 'missing' }, true);
        expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
        expect(screen.getByText('Back')).toBeTruthy();
      }));
  }

  it(`FOUND-Screen-03 ${route.name} pressables have a role, a label and room to tap`, () =>
    conforms('FOUND-Screen-03', route, async () => {
      await open(route, {}, true);
      const bad = nodesWhere(pressable).flatMap((n) => {
        const label = String(n.props.accessibilityLabel ?? textOf(n)).trim();
        const w = declared(n, 'w');
        const h = declared(n, 'h');
        const problems = [
          n.props.accessibilityRole || n.props.role ? '' : 'no role',
          label ? '' : 'no label',
          w !== null && w < MIN_TAP ? `width ${w}` : '',
          h !== null && h < MIN_TAP ? `height ${h}` : '',
        ].filter(Boolean);
        return problems.length ? [`"${label}": ${problems.join(', ')}`] : [];
      });
      expect(bad).toEqual([]);
    }));

  it(`FOUND-Screen-04 ${route.name} limits no text to a number of lines`, () =>
    conforms('FOUND-Screen-04', route, async () => {
      await open(route, {}, true);
      const clipped = nodesWhere((n) => n.type === 'Text' && n.props.numberOfLines !== undefined).map(textOf);
      expect(clipped).toEqual([]);
    }));

  it(`FOUND-Screen-06 ${route.name} starts no animation when reduce motion is on`, () =>
    conforms('FOUND-Screen-06', route, async () => {
      mockMotion.reduce = true;
      await open(route, {}, true);
      expect(mockMotion.started).toBe(0);
    }));
});

describe('conformance', () => {
  it.todo('FOUND-Screen-05 a store action that throws on save shows "Couldn\'t save. Try again." and keeps the input (needs a per screen save control map)');

  it('FOUND-Screen-07 every artboard has a route and every route a file', () => {
    const artboards = listArtboards();
    const names = routes.map((r) => r.name);
    expect(artboards.filter((a) => !names.includes(a))).toEqual([]);
    expect(names.filter((n) => !artboards.includes(n))).toEqual([]);
    expect(Object.keys(ROOT_FILES).every((n) => names.includes(n))).toBe(true);
  });

  it('every gap names a real route', () => {
    const names = routes.map((r) => r.name);
    expect(Object.values(GAPS).flat().filter((n) => !names.includes(n))).toEqual([]);
  });
});
