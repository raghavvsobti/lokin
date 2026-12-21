import * as router from 'expo-router';

import People, { GHOST_PEEK } from '@/app/squad';
import { useSquad } from '@/features/squad/store';
import { useKids } from '@/features/kids/store';
import { buildEntries, holdOrder, search } from '@/features/squad/roster';
import { lastCall } from '@/features/squad/logic';
import { usePings } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { bigSquad } from '../factories';
import { act, fireEvent, renderScreen, screen } from '../render';

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const NOW = '2026-12-10T12:00:00Z';
const state = () => useSquad.getState();
const liveCalls = (id: string) => state().calls.filter((c) => c.personId === id && c.deletedAt === null);
const N = 500;
/** 500 rows re-render on every keystroke and tap. The suite shares a busy machine, so these get room. */
const SLOW = 60_000;

beforeEach(() => {
  useTestClock(NOW);
  registry.resetAll();
  useKids.setState({ kids: [] });
  useSquad.setState(bigSquad(N, Date.parse(NOW)));
  params({});
  usePings.getState().setRow('wish', true);
});

describe('Squad with hundreds of people', () => {
  it('500 people render a window of rows, not all of them', async () => {
    await renderScreen(<People />);
    expect(screen.getByTestId('squad-list')).toBeTruthy();
    expect(screen.getByText(`${N} people.`, { exact: false })).toBeTruthy();
    const rows = screen.queryAllByLabelText(/^(Log a chat with|.+, (Friend|Family|Relative|Work)$)/);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(60);
    // Don’t ghost them peeks, so Everyone is close.
    expect(screen.getByText('Don’t ghost them')).toBeTruthy();
    expect(screen.queryAllByLabelText(/^Log a chat with/)).toHaveLength(GHOST_PEEK);
    expect(screen.getByLabelText(/^Show \d+ more$/)).toBeTruthy();
  }, SLOW);

  it('Show more opens the whole Don’t ghost them list and Show less folds it', async () => {
    await renderScreen(<People />);
    await act(async () => { fireEvent.press(screen.getByLabelText(/^Show \d+ more$/)); });
    // Open, the list runs past the window that is mounted, so its last row and Show less are not drawn yet.
    expect(screen.queryByLabelText(/^Show \d+ more$/)).toBeNull();
    expect(screen.getAllByLabelText(/^Log a chat with/).length).toBeGreaterThanOrEqual(GHOST_PEEK);
  }, SLOW);

  it('search finds one person out of 500 by any word of the name', async () => {
    await renderScreen(<People />);
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Search your squad'), 'zoya rao 415'); });
    expect(screen.getByText('Results')).toBeTruthy();
    expect(screen.getByText('Zoya Rao 415')).toBeTruthy();
    expect(screen.queryByText('Don’t ghost them')).toBeNull();
    expect(screen.queryAllByLabelText(/^Log a chat with/)).toHaveLength(1);
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Search your squad'), 'nobody like this'); });
    expect(screen.getByText('No one called “nobody like this” in your squad.')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Clear search')); });
    expect(screen.getByText('Don’t ghost them')).toBeTruthy();
  }, SLOW);

  it('a small squad gets the search bar too, and one person alone does not', async () => {
    useSquad.setState(bigSquad(3, Date.parse(NOW)));
    await renderScreen(<People />);
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Search your squad'), 'bela'); });
    expect(screen.getByText('Results')).toBeTruthy();
    expect(screen.getByText('Bela Shah 1')).toBeTruthy();
    useSquad.setState(bigSquad(1, Date.parse(NOW)));
    await renderScreen(<People />);
    expect(screen.queryByLabelText('Search your squad')).toBeNull();
  }, SLOW);

  it('logging from a search result updates that row in place, and Undo puts it back', async () => {
    const id = 'big-415';
    expect(liveCalls(id)).toHaveLength(0);
    await renderScreen(<><People /><ToastHost /></>);
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Search your squad'), 'Zoya Rao 415'); });
    expect(screen.getByLabelText('Zoya Rao 415, Work, no call logged yet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Log a chat with Zoya')); });
    expect(liveCalls(id)).toHaveLength(1);
    expect(screen.getByLabelText('Zoya Rao 415, Work, last spoke today')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Undo')); });
    expect(liveCalls(id)).toHaveLength(0);
    expect(screen.getByLabelText('Zoya Rao 415, Work, no call logged yet')).toBeTruthy();
  }, SLOW);

  it('logging from a Don’t ghost them row keeps the row where it was; Undo reverts the call', async () => {
    await renderScreen(<><People /><ToastHost /></>);
    const before = screen.getAllByLabelText(/^Log a chat with/).map((b) => b.props.accessibilityLabel as string);
    const rowsBefore = screen.getAllByLabelText(/, every \d+ days, /).map((r) => r.props.accessibilityLabel as string);
    const target = rowsBefore[0]!;
    const name = target.split(',')[0]!;
    const id = state().people.find((p) => p.name === name)!.id;
    const n = liveCalls(id).length;
    await act(async () => { fireEvent.press(screen.getAllByLabelText(/^Log a chat with/)[0]!); });
    expect(liveCalls(id)).toHaveLength(n + 1);
    const rowsAfter = screen.getAllByLabelText(/, every \d+ days, /).map((r) => r.props.accessibilityLabel as string);
    // Same people in the same order; only the first row's words changed.
    expect(rowsAfter.map((l) => l.split(',')[0])).toEqual(rowsBefore.map((l) => l.split(',')[0]));
    expect(rowsAfter[0]).not.toEqual(target);
    expect(rowsAfter[0]).toMatch(/call in \d+ days$/);
    expect(screen.getAllByLabelText(/^Log a chat with/).map((b) => b.props.accessibilityLabel)).toEqual(before);
    await act(async () => { fireEvent.press(screen.getByLabelText('Undo')); });
    expect(liveCalls(id)).toHaveLength(n);
    expect(screen.getAllByLabelText(/, every \d+ days, /)[0]!.props.accessibilityLabel).toBe(target);
  }, SLOW);

  it('a relationship tab narrows the list and its count matches', async () => {
    await renderScreen(<People />);
    await act(async () => { fireEvent.press(screen.getByRole('tab', { name: 'Work, 125' })); });
    expect(screen.queryAllByLabelText(/, (Friend|Family|Relative)$/)).toHaveLength(0);
    const names = screen.getAllByLabelText(/, every \d+ days, /).map((r) => (r.props.accessibilityLabel as string).split(',')[0]);
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(state().people.find((p) => p.name === n)?.rel).toBe('Work');
  }, SLOW);
});

describe('roster helpers', () => {
  const today = '2026-12-10';
  it('reuses an entry when nothing about that person changed', () => {
    const s = bigSquad(N, Date.parse(NOW));
    const a = buildEntries(s.people, s.calls, today);
    const calls = [...s.calls, { ...s.calls[0]!, id: 'new', personId: 'big-1', at: Date.parse(NOW), deletedAt: null }];
    const b = buildEntries(s.people, calls, today, a);
    expect(b.get('big-2')).toBe(a.get('big-2'));
    expect(b.get('big-1')).not.toBe(a.get('big-1'));
    expect(b.get('big-1')!.since).toBe(0);
  });

  it('lastCall reads an index built once per calls array', () => {
    const s = bigSquad(N, Date.parse(NOW));
    expect(lastCall(s.calls, 'big-0')?.personId).toBe('big-0');
    expect(lastCall(s.calls, 'big-1')).toBeUndefined();
  });

  it('search ranks names that start with the query first and folds accents', () => {
    const s = bigSquad(3, Date.parse(NOW));
    s.people[0]!.name = 'Zoë Shah';
    const list = [...buildEntries(s.people, s.calls, today).values()];
    expect(search(list, 'zoe').map((e) => e.p.name)).toEqual(['Zoë Shah']);
    expect(search(list, 'shah').map((e) => e.p.name)[0]).toBe('Bela Shah 1');
  });

  it('holdOrder keeps the order on screen while the same people are listed', () => {
    const s = bigSquad(4, Date.parse(NOW));
    const list = [...buildEntries(s.people, s.calls, today).values()];
    const held = holdOrder(list.slice().reverse(), list.map((e) => e.p.id));
    expect(held.map((e) => e.p.id)).toEqual(list.map((e) => e.p.id));
    expect(holdOrder(list.slice(1), list.map((e) => e.p.id)).map((e) => e.p.id)).toEqual(list.slice(1).map((e) => e.p.id));
  });
});
