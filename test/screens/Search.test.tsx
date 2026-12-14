import Search from '@/app/Search';
import { collect } from '@/features/search/collect';
import { useSearch } from '@/features/search/store';
import { useHabits } from '@/features/habits/store';
import { useNotes } from '@/features/notes/store';
import { useSquad } from '@/features/squad/store';
import { useVaultDocs } from '@/features/vault/docs';
import { useVaultLock } from '@/features/vault/lock';
import { registry } from '@/lib/registry';
import { router } from 'expo-router';
import { act, fireEvent, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';

const push = router.push as jest.Mock;

const text = (t: string) => [{ id: `b-${t}`, type: 'text' as const, text: t, style: 'Body' as const, marks: [] }];
const person = (name: string) =>
  useSquad.getState().addPerson({ name, rel: 'Friend', everyDays: 7 } as never);

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T12:00:00', 'Asia/Kolkata');
  useVaultLock.setState({ open: false, awaitingResume: false });
  useVaultDocs.getState().clear();
});

const type = async (q: string) => {
  await fireEvent.changeText(screen.getByLabelText('Find anything'), q);
  await act(async () => { advance(130); });
};

describe('Search screen', () => {
  it('SEARCH-Screen-01 an empty search shows Recent and the quick chips', async () => {
    useSearch.getState().clear();
    await renderScreen(<Search />);
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getByText('Nothing yet. Open something and it shows up here.')).toBeTruthy();
    expect(screen.getByText('Jump to')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open Pings'));
    expect(push).toHaveBeenLastCalledWith({ pathname: '/Pings', params: undefined });
  });

  it('SEARCH-Screen-02 typing waits 120 ms, then groups results with counts', async () => {
    person('Asha');
    person('Ashok');
    await renderScreen(<Search />);
    await fireEvent.changeText(screen.getByLabelText('Find anything'), 'ash');
    await act(async () => { advance(60); });
    expect(screen.queryByText('People')).toBeNull();
    await act(async () => { advance(70); });
    expect(screen.getByText('People')).toBeTruthy();
    expect(screen.getAllByText('2').length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/^Asha\./)).toBeTruthy();
  });

  it('SEARCH-Screen-03 opening a person goes to Person with the id and is remembered as a recent', async () => {
    const id = person('Asha');
    await renderScreen(<Search />);
    await type('asha');
    await fireEvent.press(screen.getByLabelText(/^Asha\./));
    expect(push).toHaveBeenLastCalledWith({ pathname: '/Person', params: { id } });
    expect(useSearch.getState().recent[0]).toMatchObject({ key: `person:${id}`, title: 'Asha', to: 'Person', params: { id } });
  });

  it('SEARCH-Screen-04 a sixth match hides behind Show all, which expands the group', async () => {
    for (let i = 0; i < 7; i++) person(`Sam ${i}`);
    await renderScreen(<Search />);
    await type('sam');
    expect(screen.getAllByLabelText(/^Sam \d\./)).toHaveLength(5);
    await fireEvent.press(screen.getByText('Show all 7'));
    expect(screen.getAllByLabelText(/^Sam \d\./)).toHaveLength(7);
    expect(screen.queryByText('Show all 7')).toBeNull();
  });

  it('SEARCH-Screen-05 no match says so dryly and Add it instead opens Quick add with the text', async () => {
    await renderScreen(<Search />);
    await type('flurbo');
    expect(screen.getByText('Nothing for “flurbo”. Not even close.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add it instead'));
    expect(push).toHaveBeenLastCalledWith({ pathname: '/QuickAdd', params: { text: 'flurbo' } });
  });

  it('SEARCH-Screen-06 screens are found by what they do: water, theme, pings', async () => {
    await renderScreen(<Search />);
    await type('water');
    expect(screen.getByText('Screens')).toBeTruthy();
    await type('theme');
    expect(screen.getAllByLabelText(/^Settings\./).length).toBeGreaterThan(0);
    await type('pings');
    expect(screen.getAllByLabelText(/^Pings\./).length).toBeGreaterThan(0);
  });
});

describe('Search collect', () => {
  it('SEARCH-Collect-01 locked notes give nothing, open notes give title and text, bin and deleted are skipped', () => {
    const open = useNotes.getState().add({ title: 'Trip ideas', blocks: text('pack the zebra hat') });
    useNotes.getState().add({ title: 'Secret plan', locked: true, blocks: text('zebra vault code') });
    const binned = useNotes.getState().add({ title: 'Old zebra', blocks: text('zebra') });
    useNotes.getState().bin(binned);
    const notes = collect().filter((i) => i.kind === 'note');
    expect(notes.map((i) => i.title)).toEqual(['Trip ideas']);
    expect(notes[0]).toMatchObject({ key: `note:${open}`, to: 'NoteEdit', params: { id: open } });
    expect(JSON.stringify(collect())).not.toMatch(/Secret plan|vault code/);
  });

  it('SEARCH-Collect-02 deleted records are never found', () => {
    const id = person('Gone Girl');
    useSquad.getState().deletePerson(id);
    expect(collect().some((i) => i.title === 'Gone Girl')).toBe(false);
  });

  it('SEARCH-Collect-03 the vault gives names only while it is open', () => {
    useVaultDocs.getState().set([{ id: 'd1', name: 'Passport', type: 'ID', expires: null, dayKnown: true, time: null, remind: '1m', file: null, car: false, route: null, createdAt: 1, updatedAt: 1 }]);
    expect(collect().some((i) => i.kind === 'vault')).toBe(false);
    useVaultLock.setState({ open: true });
    const v = collect().filter((i) => i.kind === 'vault');
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ title: 'Passport', to: 'Vault', params: { doc: 'd1' } });
    useVaultLock.setState({ awaitingResume: true });
    expect(collect().some((i) => i.kind === 'vault')).toBe(false);
  });

  it('SEARCH-Collect-04 habits open Habit with their id', () => {
    const id = useHabits.getState().add({ name: 'Gym', short: 'Gym', time: 18 * 60 + 30, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Dumbbell' });
    expect(collect().find((i) => i.kind === 'habit')).toMatchObject({ title: 'Gym', to: 'Habit', params: { id } });
  });

  it('SEARCH-Store-01 recents keep the last six, newest first', () => {
    const s = useSearch.getState();
    for (let i = 0; i < 8; i++) s.opened({ key: `screen:${i}`, kind: 'screen', title: `S${i}`, sub: '', icon: 'gear', to: 'Settings', at: 0 }, 100 + i);
    expect(useSearch.getState().recent).toHaveLength(6);
    expect(useSearch.getState().recent[0]!.key).toBe('screen:7');
  });
});
