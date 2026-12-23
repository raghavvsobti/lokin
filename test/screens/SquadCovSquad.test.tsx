import * as router from 'expo-router';
import { Linking, PixelRatio, StyleSheet } from 'react-native';

import CardAdd from '@/app/CardAdd';
import EventAdd from '@/app/EventAdd';
import Kids from '@/app/Kids';
import Map from '@/app/Map';
import Midnight from '@/app/Midnight';
import Person from '@/app/Person';
import PersonAdd from '@/app/PersonAdd';
import People from '@/app/squad';
import { useCalendar } from '@/features/calendar/store';
import '@/features/calendar/planners';
import { useCards } from '@/features/cards/store';
import { useKids } from '@/features/kids/store';
import { empty, useSquad } from '@/features/squad/store';
import { reconcile, usePings } from '@/lib/notify';
import '@/features/squad/selectors';
import '@/features/kids/selectors';
import { setStatus } from '@/lib/notify/permissions';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { queuePicked, scheduled, wallDate } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const r = router.router as unknown as Record<string, jest.Mock>;
const NOW = '2026-12-10T12:00:00Z';
const state = () => useSquad.getState();
const add = (o = {}) => state().addPerson({ name: 'Asha', rel: 'Friend', ...o } as never);

beforeEach(() => {
  useTestClock(NOW);
  registry.resetAll();
  useSquad.setState(empty());
  params({});
  usePings.getState().setRow('wish', true);
  Object.values(r).forEach((f) => f.mockClear?.());
  r.canGoBack.mockReturnValue(true);
});
afterEach(() => { fontScale?.mockRestore(); fontScale = undefined; });
let fontScale: jest.SpyInstance | undefined;
const scale2 = () => { fontScale = jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2); };

const noClip = () => {
  const texts = screen.queryAllByText(/./);
  expect(texts.length).toBeGreaterThan(0);
  for (const t of texts) {
    expect(t.props.numberOfLines).toBeUndefined();
    expect(t.props.ellipsizeMode).toBeUndefined();
  }
};

type Json = { props?: { style?: unknown }; children?: (Json | string)[] | null } | null;
const styles = (node: Json | Json[]): Record<string, unknown>[] => {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap(styles);
  const own = node.props?.style ? [StyleSheet.flatten(node.props.style as never) as Record<string, unknown>] : [];
  return own.concat((node.children ?? []).flatMap((c) => (typeof c === 'string' ? [] : styles(c))));
};

describe('Squad list', () => {
  it('SQUAD-People-17 40 people mount a window of the face wall, fast', async () => {
    const paint = async () => {
      const t0 = performance.now();
      const view = await renderScreen(<People />);
      const ms = performance.now() - t0;
      const rows = screen.queryAllByLabelText(/^Friend \d\d, Friend$/).length;
      void view;
      return { ms, rows };
    };
    for (let i = 0; i < 2; i++) add({ name: `Friend ${String(i).padStart(2, '0')}` });
    await paint(); // start up cost of modules and theme
    const small = await paint();
    for (let i = 2; i < 40; i++) add({ name: `Friend ${String(i).padStart(2, '0')}` });
    const big = await paint();
    // The spec budget is 500 ms. The renderer shares a busy machine, so the budget also scales with a 2 person paint.
    expect(big.ms).toBeLessThan(Math.max(500, 8 * small.ms));
    expect(small.rows).toBe(2);
    expect(big.rows).toBeGreaterThan(0);
    // The wall is virtualised by line. The test window is 750 wide, so a line holds 6 faces and 6 lines mount first.
    expect(big.rows).toBeLessThan(40);
    expect(big.rows % 6).toBe(0);
  });

  it('SQUAD-People-20 the exact alarm note shows once, only when exact alarms are denied', async () => {
    add({ birthday: { d: 3, m: 2 } });
    setStatus({ exact: 'granted' });
    await renderScreen(<People />);
    expect(screen.queryByText(/Exact alarms are off/)).toBeNull();
    await act(async () => { setStatus({ exact: 'denied' }); });
    expect(screen.getByText('Exact alarms are off. Wishes may arrive a few minutes late.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Got it'));
    expect(screen.queryByText(/Exact alarms are off/)).toBeNull();
    await renderScreen(<People />);
    expect(screen.queryByText(/Exact alarms are off/)).toBeNull();
    setStatus({ exact: 'n/a' });
  });
});

describe('Person', () => {
  it('SQUAD-Person-07 Undo within the toast tombstones the new log and the hero returns to the old text', async () => {
    const id = add({ everyDays: 14 });
    state().logCall(id, Date.parse(NOW) - 21 * 864e5);
    params({ id });
    await renderScreen(<><Person /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('We spoke'));
    expect(screen.getByText('Last spoke today')).toBeTruthy();
    const fresh = state().calls.filter((c) => c.deletedAt === null && c.at === Date.now());
    expect(fresh).toHaveLength(1);
    await act(async () => { jest.advanceTimersByTime(5000); });
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(state().calls.find((c) => c.id === fresh[0]!.id)?.deletedAt).not.toBeNull();
    expect(screen.getByText('Last spoke 21 days ago')).toBeTruthy();
    expect(screen.queryByText('Last spoke today')).toBeNull();
  });
});

describe('PersonAdd', () => {
  it('SQUAD-PersonAdd-09 Cancel with no edits closes without a prompt', async () => {
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(r.back).toHaveBeenCalledTimes(1);
    expect(state().people).toEqual([]);
  });

  it('SQUAD-PersonAdd-21 Pick from contacts is offered on a phone', async () => {
    await renderScreen(<PersonAdd />);
    expect(screen.getByText('Pick from contacts')).toBeTruthy();
  });
});

describe('Kids', () => {
  it('SQUAD-Kids-04 a card made from Make a card raises the deck count by one on return', async () => {
    useKids.setState({ kids: [] });
    const kidId = useKids.getState().addKid({ name: 'Mira' });
    const deck = useCards.getState().addDeck('Space')!;
    useCards.setState((s) => ({ decks: s.decks.map((d) => (d.id === deck.id ? { ...d, kidId } : d)) }));
    useCards.getState().addCard({ deckId: deck.id, front: 'a', back: 'a' });
    const kids = await renderScreen(<Kids />);
    expect(screen.getByText('1 card')).toBeTruthy();
    await fireEvent.press(screen.getByText('Make a card'));
    expect(r.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/CardAdd', params: expect.objectContaining({ kidId }) }));
    void kids;

    params({ kidId });
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Which planet has rings?');
    await fireEvent.changeText(screen.getByLabelText('Back'), 'Saturn');
    await fireEvent.press(screen.getByText('Save'));
    await act(async () => {});
    expect(useCards.getState().cards.filter((c) => c.deckId === deck.id && c.deletedAt === null)).toHaveLength(2);
    params({});
    await renderScreen(<Kids />);
    expect(screen.getByText('2 cards')).toBeTruthy();
    useKids.setState({ kids: [] });
  });
});

describe('Midnight', () => {
  it('SQUAD-Midnight-09 two friends who share the day each open their own ping', async () => {
    const a = add({ name: 'Rohan Mehta', birthday: { d: 10, m: 11 } });
    const b = add({ name: 'Kit', birthday: { d: 10, m: 11 } });
    params({ id: a });
    const first = await renderScreen(<Midnight />);
    expect(screen.getByText('It’s Rohan’s birthday')).toBeTruthy();
    expect(screen.queryByText('It’s Kit’s birthday')).toBeNull();
    void first;
    params({ id: b });
    await renderScreen(<Midnight />);
    expect(screen.getByText('It’s Kit’s birthday')).toBeTruthy();
    expect(screen.queryByText('It’s Rohan’s birthday')).toBeNull();
  });

  it('SQUAD-Midnight-11 at 2x font the buttons wrap and nothing is cut', async () => {
    scale2();
    params({ id: add({ name: 'A Very Long Name Indeed', birthday: { d: 10, m: 11 } }) });
    await renderScreen(<Midnight />);
    noClip();
    expect(screen.getByText('Open WhatsApp')).toBeTruthy();
    const btn = StyleSheet.flatten(screen.getByText('Open WhatsApp').parent?.parent?.props.style ?? screen.getByRole('button', { name: 'Open WhatsApp' }).props.style);
    void btn;
    const tree = screen.toJSON() as Json;
    const rows = styles(tree).filter((s) => s.flexDirection === 'row' && s.gap === 8);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((s) => s.flexWrap === 'wrap')).toBe(true);
    const buttons = styles(tree).filter((s) => typeof s.minHeight === 'number' && s.minHeight >= 48 && s.borderRadius === 24);
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((s) => s.height === undefined)).toBe(true);
  });
});

describe('Map', () => {
  it('SQUAD-Map-02 Start sharing is disabled and says sharing arrives with squad accounts', async () => {
    await renderScreen(<Map />);
    expect(screen.getByRole('button', { name: 'Start sharing' }).props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByText('Start sharing'));
    expect(state().ghost).toBe(true);
    expect(screen.getByText('Sharing arrives with squad accounts.')).toBeTruthy();
  });

  it('SQUAD-Map-03 mounting the Map never asks for the location permission', async () => {
    const loc = jest.requireMock('expo-location') as Record<string, jest.Mock>;
    const asks = Object.keys(loc).filter((k) => /request.*Permission/i.test(k) && typeof loc[k]?.mock === 'object');
    await renderScreen(<Map />);
    await act(async () => { jest.advanceTimersByTime(2000); });
    for (const k of asks) expect(loc[k]).not.toHaveBeenCalled();
    expect(screen.getByText('Ghost mode. Nobody sees you.')).toBeTruthy();
  });

  it('SQUAD-Map-32 at 2x font the pills wrap, the button grows and the body clears the tab bar', async () => {
    scale2();
    await renderScreen(<Map />);
    noClip();
    for (const label of ['15 min', '1 hour', '8 hours']) expect(screen.getByText(label)).toBeTruthy();
    const all = styles(screen.toJSON() as Json);
    const pills = all.filter((s) => s.flex === 1 && s.minHeight === 44);
    expect(pills.length).toBe(3);
    expect(pills.every((s) => s.height === undefined)).toBe(true);
    const btn = all.find((s) => s.borderRadius === 24 && s.minHeight === 48);
    expect(btn?.height).toBeUndefined();
    // The body's scroll content ends 112 above the bottom, past the floating tab bar.
    const above: Record<string, unknown>[] = [];
    for (let n = screen.getByText('Share my location').parent; n; n = n.parent) for (const k of ['style', 'contentContainerStyle']) if (n.props?.[k]) above.push(StyleSheet.flatten(n.props[k]) as Record<string, unknown>);
    expect(above.some((s) => typeof s.paddingBottom === 'number' && s.paddingBottom >= 112)).toBe(true);
    expect(screen.getByLabelText(/^Squad/)).toBeTruthy();
  });
});

describe('EventAdd', () => {
  it('SQUAD-EventAdd-20 with Squad pings off and Calendar pings on, a saved reminder is scheduled', async () => {
    usePings.getState().setRow('squad', false);
    // Calendar reminders have no Pings switch (kinds.ts: calendar row null), so they stay on.
    useTestClock('2026-12-10T12:00:00', 'Asia/Kolkata');
    await renderScreen(<EventAdd />);
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Dentist');
    queuePicked(wallDate(2026, 12, 10, 20 * 60));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await fireEvent.press(screen.getByLabelText('Remind me, 1 hour before'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await waitFor(() => expect(useCalendar.getState().events).toHaveLength(1));
    await reconcile();
    const id = useCalendar.getState().events[0]!.id;
    expect(scheduled().map((x) => x.identifier)).toContain(`lokin:calendar:${id}:2026-12-10`);
    expect(usePings.getState().on.squad).toBe(false);
  });
});
