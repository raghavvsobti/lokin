import * as router from 'expo-router';
import { Linking } from 'react-native';

import Map from '@/app/Map';
import Midnight from '@/app/Midnight';
import Person from '@/app/Person';
import PersonAdd from '@/app/PersonAdd';
import People, { WISH_DEBOUNCE_MS } from '@/app/squad';
import { planSquad } from '@/features/squad/planners';
import { empty, seed, useSquad, type Person as P } from '@/features/squad/store';
import { useKids } from '@/features/kids/store';
import '@/features/kids/selectors';
import * as media from '@/lib/media';
import { usePings } from '@/lib/notify';
import { useSettings } from '@/lib/settings';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen } from '../render';
import { within } from '@testing-library/react-native';
import { asAndroid } from '../mocks';

// The date dialogs here are the Android ones. Jest runs as iOS.
beforeEach(asAndroid);

const picker = jest.requireMock('@react-native-community/datetimepicker') as { __queue: (...d: (Date | null)[]) => void; __reset: () => void };
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const r = router.router as unknown as Record<string, jest.Mock>;
const NOW = '2026-12-10T12:00:00Z';
const state = () => useSquad.getState();
const one = (o: Partial<P> = {}) => state().addPerson({ name: 'Asha', rel: 'Friend', ...o } as never);
const live = () => state().people.filter((p) => p.deletedAt === null);
const withToasts = (ui: React.ReactElement) => renderScreen(<>{ui}<ToastHost /></>);

beforeEach(() => {
  useTestClock(NOW);
  useSquad.setState(empty());
  params({});
  picker.__reset();
  usePings.getState().setRow('wish', true);
  Object.values(r).forEach((f) => f.mockClear?.());
  r.canGoBack.mockReturnValue(true);
});

describe('People', () => {
  it('SQUAD-People-01 empty store shows the empty state and nothing else', async () => {
    await renderScreen(<People />);
    expect(screen.getByText('Your squad is empty.')).toBeTruthy();
    expect(screen.getByText('Add someone')).toBeTruthy();
    expect(screen.queryByText('Message')).toBeNull();
    expect(screen.queryByText('Don’t ghost them')).toBeNull();
    expect(screen.queryByText('Everyone')).toBeNull();
    await fireEvent.press(screen.getByText('Add someone'));
    expect(r.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/PersonAdd' }));
  });

  it('SQUAD-People-09 hero edits write once after 400 ms', async () => {
    const id = one({ birthday: { d: 11, m: 11 } });
    await renderScreen(<People />);
    const writes = jest.fn();
    const unsub = useSquad.subscribe(writes);
    const field = screen.getByLabelText('Message');
    for (const t of ['H', 'Hi', 'Hi A', 'Hi As', 'Hi Asha']) { await fireEvent.changeText(field, t); await act(async () => { jest.advanceTimersByTime(60); }); }
    expect(writes).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(WISH_DEBOUNCE_MS); });
    expect(writes).toHaveBeenCalledTimes(1);
    expect(state().people.find((p) => p.id === id)?.wish).toBe('Hi Asha');
    unsub();
  });

  it('SQUAD-People-18 an overdue row speaks its name, gap and due day', async () => {
    const id = one({ everyDays: 14 });
    state().logCall(id, Date.parse(NOW) - 11 * 864e5);
    await renderScreen(<People />);
    expect(screen.getByLabelText('Asha, every 14 days, call in 3 days')).toBeTruthy();
  });

  it('SQUAD-People-21 Everyone lists two people with the same name, each with their relationship', async () => {
    one({ rel: 'Friend' });
    one({ rel: 'Work' });
    await renderScreen(<People />);
    expect(screen.getByText('Everyone')).toBeTruthy();
    expect(screen.getByLabelText('Asha, Friend')).toBeTruthy();
    expect(screen.getByLabelText('Asha, Work')).toBeTruthy();
  });

  it('squad: a kid birthday this week shows on Squad and opens Kids', async () => {
    useKids.setState({ kids: [] });
    useKids.getState().addKid({ name: 'Mira', birthday: { d: 12, m: 11 } });
    await renderScreen(<People />);
    expect(screen.getByText('Mira’s birthday')).toBeTruthy();
    expect(screen.getByText('In 2 days')).toBeTruthy();
    await fireEvent.press(screen.getByText('Mira’s birthday'));
    expect(r.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Kids' }));
    useKids.setState({ kids: [] });
  });

  it('SQUAD-People-04 a birthday 8 days away shows a calendar leaf under Next birthday, not the hero', async () => {
    one({ birthday: { d: 18, m: 11 } });
    await renderScreen(<People />);
    expect(screen.queryByLabelText('Message')).toBeNull();
    expect(screen.getByText('Next birthday')).toBeTruthy();
    const leaf = screen.getByLabelText(/, 18 December, in 8 days$/);
    expect(within(leaf).getByText('DEC')).toBeTruthy();
    expect(within(leaf).getByText('18')).toBeTruthy();
    expect(within(leaf).getByText('8 days')).toBeTruthy();
  });

  it('SQUAD-People-40 upcoming birthdays sit side by side in date order, each opening its person', async () => {
    one({ name: 'Asha', birthday: { d: 18, m: 11 } });
    one({ name: 'Kabir', birthday: { d: 2, m: 0 } });
    one({ name: 'Zoya', birthday: { d: 20, m: 11 } });
    await renderScreen(<People />);
    expect(screen.getByText('Next birthday')).toBeTruthy();
    const rail = screen.getByTestId('birthday-rail');
    const leaves = within(rail).getAllByRole('link').map((l) => l.props.accessibilityLabel);
    expect(leaves).toEqual(['Asha, 18 December, in 8 days', 'Zoya, 20 December, in 10 days', 'Kabir, 2 January, in 23 days']);
    await fireEvent.press(within(rail).getByLabelText('Zoya, 20 December, in 10 days'));
    expect(r.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Person', params: { id: useSquad.getState().people.find((p) => p.name === 'Zoya')!.id } }));
  });

  it('SQUAD-People-16 demo off wipes people and their pings', async () => {
    useSquad.setState(seed(Date.now()));
    expect(planSquad(state(), Date.now()).length).toBeGreaterThan(0);
    const { registry } = jest.requireActual('@/lib/registry') as typeof import('@/lib/registry');
    registry.get('squad')?.reset();
    expect(planSquad(state(), Date.now())).toEqual([]);
    await renderScreen(<People />);
    expect(screen.getByText('Your squad is empty.')).toBeTruthy();
  });
});

describe('Person', () => {
  it('SQUAD-Person-01 no id shows not found, never another person', async () => {
    one();
    await renderScreen(<Person />);
    expect(screen.getByText("This person isn't here.")).toBeTruthy();
    expect(screen.queryByText('Asha')).toBeNull();
  });

  it('SQUAD-Person-02 a deleted person shows not found', async () => {
    const id = one();
    state().deletePerson(id);
    params({ id });
    await renderScreen(<Person />);
    expect(screen.getByText("This person isn't here.")).toBeTruthy();
  });

  it('SQUAD-Person-04 Call with no phone asks for a number and does not navigate', async () => {
    params({ id: one() });
    await renderScreen(<Person />);
    await fireEvent.press(screen.getByText('Call'));
    expect(screen.getByText('Add a number to call Asha.')).toBeTruthy();
    expect(r.push).not.toHaveBeenCalled();
  });

  it('SQUAD-Person-05 Call with a phone dials digits only', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    params({ id: one({ phone: '+91 98765-43210' }) });
    await renderScreen(<Person />);
    await fireEvent.press(screen.getByText('Call'));
    await fireEvent.press(screen.getByText('Phone call'));
    expect(open).toHaveBeenCalledWith('tel:+919876543210');
  });

  it('SQUAD-Person-06 SQUAD-Person-07 We spoke logs a call with Undo, and Undo puts it back', async () => {
    const id = one({ everyDays: 14 });
    state().logCall(id, Date.parse(NOW) - 21 * 864e5);
    params({ id });
    await withToasts(<Person />);
    expect(screen.getByText('Last spoke 21 days ago')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('We spoke'));
    expect(screen.getByText('Last spoke today')).toBeTruthy();
    expect(state().calls.filter((c) => c.deletedAt === null)).toHaveLength(2);
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(screen.getByText('Last spoke 21 days ago')).toBeTruthy();
    expect(screen.getByText('You set every 14 days (7 days late)')).toBeTruthy();
  });

  it('SQUAD-Person-08 long press, Yesterday logs yesterday', async () => {
    params({ id: one() });
    await renderScreen(<Person />);
    await fireEvent(screen.getByLabelText('We spoke'), 'longPress');
    await fireEvent.press(screen.getByText('Yesterday'));
    expect(screen.getByText('Last spoke yesterday')).toBeTruthy();
  });

  it('SQUAD-Person-09 the date picker cannot pick a future day', async () => {
    params({ id: one() });
    await renderScreen(<Person />);
    await fireEvent(screen.getByLabelText('We spoke'), 'longPress');
    const { DateTimePickerAndroid } = jest.requireMock('@react-native-community/datetimepicker') as { DateTimePickerAndroid: { open: jest.Mock } };
    await fireEvent.press(screen.getByLabelText(/Pick a date/));
    const max = DateTimePickerAndroid.open.mock.calls[0][0].maximumDate as Date;
    expect(max.getFullYear() * 1e4 + (max.getMonth() + 1) * 100 + max.getDate()).toBe(20261210);
  });

  it('SQUAD-Person-10 seven logs show five and See all', async () => {
    const id = one();
    for (let i = 1; i <= 7; i++) state().logCall(id, Date.parse(NOW) - i * 864e5);
    params({ id });
    await renderScreen(<Person />);
    expect(screen.getAllByText('Remove')).toHaveLength(5);
    await fireEvent.press(screen.getByText('See all'));
    expect(screen.getAllByText('Remove')).toHaveLength(7);
  });

  it('SQUAD-Person-12 the birthday line shows turns n', async () => {
    params({ id: one({ birthday: { d: 3, m: 2, y: 2000 } }) });
    await renderScreen(<Person />);
    expect(screen.getByText(/turns 27/)).toBeTruthy();
  });

  it('SQUAD-Person-14 an 80 character name is never cut', async () => {
    const name = 'A'.repeat(40) + ' ' + 'B'.repeat(39);
    params({ id: one({ name }) });
    await renderScreen(<Person />);
    const t = screen.getByText(name);
    expect(t.props.numberOfLines).toBeUndefined();
  });

  it('SQUAD-Person-18 the hero is one announcement', async () => {
    const id = one({ everyDays: 14 });
    state().logCall(id, Date.parse(NOW) - 21 * 864e5);
    params({ id });
    await renderScreen(<Person />);
    expect(screen.getByLabelText('Asha. Last spoke 21 days ago. You set every 14 days (7 days late).')).toBeTruthy();
  });
});

describe('PersonAdd', () => {
  const save = () => fireEvent.press(screen.getByText('Save'));
  const typeName = (s: string) => fireEvent.changeText(screen.getByLabelText('Name'), s);

  it('SQUAD-PersonAdd-01 opening the Birthday row sets nothing', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Mo');
    await fireEvent.press(screen.getByLabelText('Birthday, none. Double tap to add.'));
    await fireEvent.press(screen.getByLabelText('Birthday, none. Double tap to add.'));
    await save();
    expect(live()[0].birthday).toBeUndefined();
  });

  it('SQUAD-PersonAdd-02 Skip year saves day and month only', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Mo');
    await fireEvent.press(screen.getByLabelText('Birthday, none. Double tap to add.'));
    await fireEvent.press(screen.getByText('Skip year'));
    picker.__queue(new Date(1990, 2, 3));
    await fireEvent.press(screen.getAllByLabelText(/^Birthday/).find((n) => /Opens a date picker|Pick a date/.test(String(n.props.accessibilityHint ?? n.props.accessibilityLabel)))!);
    await save();
    expect(live()[0].birthday).toEqual({ d: 3, m: 2 });
  });

  it('SQUAD-PersonAdd-03 29 February asks which day and stores the choice', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Mo');
    await fireEvent.press(screen.getByLabelText('Birthday, none. Double tap to add.'));
    picker.__queue(new Date(1996, 1, 29));
    await fireEvent.press(screen.getAllByLabelText(/^Birthday/).find((n) => /Opens a date picker|Pick a date/.test(String(n.props.accessibilityHint ?? n.props.accessibilityLabel)))!);
    await fireEvent.press(screen.getByText('1 March'));
    await save();
    expect(live()[0].birthday).toEqual({ d: 29, m: 1, y: 1996, feb29: 'mar1' });
  });

  it('SQUAD-PersonAdd-04 an existing null gap stays null', async () => {
    const id = one({ everyDays: null });
    params({ id });
    await renderScreen(<PersonAdd />);
    await save();
    expect(state().people.find((p) => p.id === id)?.everyDays).toBeNull();
  });

  it('SQUAD-PersonAdd-05 a new person has no gap and no call', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Mo');
    await save();
    expect(live()[0].everyDays).toBeNull();
    expect(state().calls).toEqual([]);
    expect(r.replace).toHaveBeenCalledWith({ pathname: '/Person', params: { id: live()[0].id } });
  });

  it('SQUAD-PersonAdd-06 Spoke to them recently logs one call now', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Bo');
    await fireEvent.press(screen.getByText('Spoke to them recently'));
    await save();
    expect(state().calls).toEqual([expect.objectContaining({ at: Date.now(), source: 'manual' })]);
  });

  it('SQUAD-PersonAdd-07 empty name says so and writes nothing', async () => {
    await renderScreen(<PersonAdd />);
    await save();
    expect(screen.getByText('Add a name first.')).toBeTruthy();
    expect(state().people).toEqual([]);
  });

  it('SQUAD-PersonAdd-08 SQUAD-PersonAdd-09 Cancel asks only after edits', async () => {
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(r.back).toHaveBeenCalledTimes(1);
    await typeName('Mo');
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(screen.getByText('Discard changes?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(r.back).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Name').props.value).toBe('Mo');
  });

  it('SQUAD-PersonAdd-10 a found zone stores tz and city', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Mo');
    await fireEvent.press(screen.getByLabelText('Their city, Add'));
    await fireEvent.changeText(screen.getByLabelText('City'), 'Dub');
    await fireEvent.press(screen.getByLabelText('Dubai, United Arab Emirates'));
    await save();
    expect(live()[0]).toEqual(expect.objectContaining({ tz: 'Asia/Dubai', city: 'Dubai' }));
  });

  it('SQUAD-PersonAdd-30 any city typed in full is taken as it is, with its own time zone', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Raghav');
    await fireEvent.press(screen.getByLabelText('Their city, Add'));
    await fireEvent.changeText(screen.getByLabelText('City'), 'chand');
    expect(screen.getByLabelText('Chandigarh, India')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('City'), 'Chandigarh');
    expect(screen.getByText('Chandigarh, India. Time zone Asia/Kolkata')).toBeTruthy();
    expect(screen.queryByText('We can’t find that zone. The wish will fire at your midnight.')).toBeNull();
    await save();
    expect(live().find((p) => p.name === 'Raghav')).toEqual(expect.objectContaining({ tz: 'Asia/Kolkata', city: 'Chandigarh' }));
  });

  it('SQUAD-PersonAdd-31 picking a smaller namesake keeps its country, so the map finds the same place', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Ali');
    await fireEvent.press(screen.getByLabelText('Their city, Add'));
    await fireEvent.changeText(screen.getByLabelText('City'), 'hyderab');
    await fireEvent.press(screen.getByLabelText('Hyderabad, Pakistan'));
    await save();
    expect(live().find((p) => p.name === 'Ali')).toEqual(expect.objectContaining({ tz: 'Asia/Karachi', city: 'Hyderabad, Pakistan' }));
  });

  it('SQUAD-PersonAdd-11 free text with no zone stores the city only and says so', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Bo');
    await fireEvent.press(screen.getByLabelText('Their city, Add'));
    await fireEvent.changeText(screen.getByLabelText('City'), 'Smallville');
    expect(screen.getByText('We can’t find that zone. The wish will fire at your midnight.')).toBeTruthy();
    await save();
    const bo = live().find((p) => p.name === 'Bo')!;
    expect(bo.city).toBe('Smallville');
    expect(bo.tz).toBeUndefined();
  });

  it('SQUAD-PersonAdd-13 SQUAD-PersonAdd-14 delete with confirm, then Undo restores the person and pings', async () => {
    const id = one({ birthday: { d: 3, m: 2 } });
    params({ id });
    await withToasts(<PersonAdd />);
    await fireEvent.press(screen.getByText('Delete person'));
    expect(screen.getByText('Their call history goes too.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Delete'));
    expect(state().people[0].deletedAt).not.toBeNull();
    expect(planSquad(state(), Date.now())).toEqual([]);
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(state().people[0].deletedAt).toBeNull();
    expect(planSquad(state(), Date.now()).map((x) => x.key.split(':').pop()).sort()).toEqual(['am', 'eve', 'mid']);
  });

  it('SQUAD-PersonAdd-15 a second Asha asks first', async () => {
    one();
    await renderScreen(<PersonAdd />);
    await typeName('asha');
    await save();
    expect(screen.getByText('You already have an asha. Add anyway?')).toBeTruthy();
    expect(live()).toHaveLength(1);
    await fireEvent.press(screen.getByText('Add anyway'));
    expect(live()).toHaveLength(2);
  });

  it('SQUAD-PersonAdd-16 SQUAD-PersonAdd-21 no sample names, no +91 outside India, no From contacts', async () => {
    useSettings.setState({ region: 'DE' } as never);
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByLabelText('Phone, Add'));
    const json = JSON.stringify(screen.toJSON());
    for (const bad of ['Rohan', 'Dubai', '+91', 'Pottery', 'Blue scarf', 'From contacts']) expect(json).not.toContain(bad);
    useSettings.setState({ region: null } as never);
  });

  it('SQUAD-PersonAdd-17 photo permission denied says how to fix it', async () => {
    jest.spyOn(media, 'pickPhotos').mockResolvedValue({ ok: false, reason: 'denied' } as never);
    await withToasts(<PersonAdd />);
    await fireEvent.press(screen.getAllByLabelText('Add photo')[0]);
    expect(screen.getByText('Allow photos in settings to add one.')).toBeTruthy();
  });

  it('SQUAD-PersonAdd-18 saving an edit goes back to where the user came from', async () => {
    params({ id: one() });
    await renderScreen(<PersonAdd />);
    await typeName('Asha Rao');
    await save();
    expect(r.back).toHaveBeenCalledTimes(1);
    expect(live()[0].name).toBe('Asha Rao');
  });

  it('SQUAD-PersonAdd-22 a custom gap of 400 is rejected', async () => {
    await renderScreen(<PersonAdd />);
    await typeName('Mo');
    await fireEvent.press(screen.getByLabelText('Call every, Never'));
    await fireEvent.press(screen.getByText('Custom'));
    await fireEvent.changeText(screen.getByLabelText('Days, 1 to 365'), '400');
    expect(screen.getByText('Pick a number from 1 to 365.')).toBeTruthy();
    await save();
    expect(state().people).toEqual([]);
    await fireEvent.changeText(screen.getByLabelText('Days, 1 to 365'), '21');
    await save();
    expect(live()[0].everyDays).toBe(21);
  });

  it('SQUAD-PersonAdd-23 the Birthday row speaks its value and Who is a radio group', async () => {
    params({ id: one({ birthday: { d: 3, m: 2 } }) });
    await renderScreen(<PersonAdd />);
    expect(screen.getByLabelText('Birthday, 3 March. Double tap to change.')).toBeTruthy();
    expect(screen.getAllByRole('radio').length).toBeGreaterThanOrEqual(4);
  });
});

describe('Midnight', () => {
  it('SQUAD-Midnight-01 no id shows the fallback card even with a birthday tomorrow', async () => {
    one({ birthday: { d: 11, m: 11 } });
    await renderScreen(<Midnight />);
    expect(screen.getByText('No birthdays coming up.')).toBeTruthy();
  });

  it('SQUAD-Midnight-02 SQUAD-Midnight-09 each id opens its own person with the live wish', async () => {
    const a = one({ name: 'Rohan Mehta', birthday: { d: 10, m: 11 }, wish: 'Have a great one' });
    one({ name: 'Kit', birthday: { d: 10, m: 11 } });
    params({ id: a });
    await renderScreen(<Midnight />);
    expect(screen.getByText('It’s Rohan’s birthday')).toBeTruthy();
    expect(screen.getByText('Have a great one')).toBeTruthy();
    expect(screen.queryByText('It’s Kit’s birthday')).toBeNull();
  });

  it('SQUAD-Midnight-05 Open WhatsApp marks wished, drops the 8 am ping this year and goes to Squad', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
    const id = one({ birthday: { d: 10, m: 11 } });
    params({ id });
    await renderScreen(<Midnight />);
    await fireEvent.press(screen.getByText('Open WhatsApp'));
    expect(state().people[0].wishedYear).toBe(2026);
    expect(planSquad(state(), Date.now()).find((x) => x.key.endsWith(':am'))?.skip).toEqual(['2026-12-10']);
    expect(r.navigate).toHaveBeenCalledWith('/squad');
  });

  it('SQUAD-Midnight-07 with wish pings off, the nudge schedules nothing and says so', async () => {
    usePings.getState().setRow('wish', false);
    const id = one({ birthday: { d: 10, m: 11 } });
    params({ id });
    await withToasts(<Midnight />);
    await fireEvent.press(screen.getByText('Later today'));
    expect(screen.getByText('Wish pings are off. Turn them on in Pings.')).toBeTruthy();
    expect(state().people[0].nudgeAt).toBeUndefined();
  });

  it('SQUAD-Midnight-10 a person deleted after the ping shows the fallback', async () => {
    const id = one({ birthday: { d: 10, m: 11 } });
    state().deletePerson(id);
    params({ id });
    await renderScreen(<Midnight />);
    expect(screen.getByText('No birthdays coming up.')).toBeTruthy();
  });
});

describe('Map', () => {
  it('SQUAD-Map-01 SQUAD-Map-02 SQUAD-Map-03 ghost by default, sharing disabled, no location prompt', async () => {
    const loc = jest.requireMock('expo-location') as { requestForegroundPermissionsAsync?: jest.Mock };
    await renderScreen(<Map />);
    expect(screen.getByText('Ghost mode. Nobody sees you.')).toBeTruthy();
    expect(screen.getByText('Sharing arrives with squad accounts.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start sharing' }).props.accessibilityState?.disabled).toBe(true);
    if (loc.requestForegroundPermissionsAsync) expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('People, friend-group layer', () => {
  it('SQUAD-People-30 Who to ping picks the most overdue friend and offers WhatsApp, Call and Botim', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
    const fresh = one({ name: 'Kit', everyDays: 14, phone: '+971501110000' });
    state().logCall(fresh, Date.parse(NOW) - 2 * 864e5);
    const id = one({ name: 'Asha', everyDays: 14, phone: '+971501234567' });
    state().logCall(id, Date.parse(NOW) - 30 * 864e5);
    await renderScreen(<People />);
    expect(screen.getByText('Who to ping')).toBeTruthy();
    expect(screen.getByLabelText(/^Who to ping: Asha\./)).toBeTruthy();
    expect(screen.queryByLabelText(/^Who to ping: Kit/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Call Asha'));
    expect(open).toHaveBeenCalledWith('tel:+971501234567');
    expect(screen.getByLabelText('Botim Asha')).toBeTruthy();
    expect(screen.getByLabelText('WhatsApp Asha')).toBeTruthy();
  });

  it('SQUAD-People-31 Who to ping can log the chat, with Undo', async () => {
    const id = one({ name: 'Asha', everyDays: 7 });
    state().logCall(id, Date.parse(NOW) - 20 * 864e5);
    await withToasts(<People />);
    await fireEvent.press(screen.getByLabelText('We spoke, Asha'));
    expect(state().calls.filter((c) => c.deletedAt === null)).toHaveLength(2);
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(state().calls.filter((c) => c.deletedAt === null)).toHaveLength(1);
  });

  it('SQUAD-People-32 nobody is due, so no Who to ping', async () => {
    const id = one({ everyDays: 14 });
    state().logCall(id, Date.parse(NOW) - 2 * 864e5);
    await renderScreen(<People />);
    expect(screen.queryByText('Who to ping')).toBeNull();
  });

  it('SQUAD-People-34 a person with no number gets Add their number', async () => {
    one({ name: 'Bo', everyDays: 7 });
    await renderScreen(<People />);
    await fireEvent.press(screen.getByText('Add their number'));
    expect(r.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/PersonAdd' }));
  });

  it('SQUAD-People-33 a birthday inside a month shows a countdown chip on the row', async () => {
    one({ name: 'Asha', birthday: { d: 20, m: 11 } });
    await renderScreen(<People />);
    // On the face wall the countdown is a gift on the face, with the words for a screen reader.
    expect(screen.getByLabelText('Birthday in 10 days')).toBeTruthy();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('PersonAdd blocked Save', () => {
  it('SQUAD-PersonAdd-40 no name: Save buzzes, saves nothing and the line turns red', async () => {
    await renderScreen(<PersonAdd />);
    expect(screen.queryByText('Add a name first.')).toBeNull();
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(state().people).toEqual([]);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Add a name first.')).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Mo');
    expect(screen.queryByText('Add a name first.')).toBeNull();
  });
});

describe('Squad filter tabs', () => {
  it('SQUAD-People-40 tabs show each kind with counts; Family filters both lists and retitles Everyone', async () => {
    one({ name: 'Asha', rel: 'Friend', everyDays: 14 });
    one({ name: 'Kabir', rel: 'Friend' });
    one({ name: 'Nani', rel: 'Family', everyDays: 3 });
    await renderScreen(<People />);
    expect(screen.getByRole('tab', { name: 'All, 3' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('tab', { name: 'Friends, 2' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /Relatives/ })).toBeNull();
    await act(async () => { fireEvent.press(screen.getByRole('tab', { name: 'Family, 1' })); });
    expect(screen.getByRole('tab', { name: 'Family, 1' }).props.accessibilityState).toMatchObject({ selected: true });
    // Asha stays in the Who to ping card above the tabs; the lists below drop her.
    expect(screen.getAllByText('Asha')).toHaveLength(1);
    expect(screen.queryByText('Kabir')).toBeNull();
    expect(screen.getAllByText('Nani').length).toBeGreaterThan(0);
    expect(screen.queryByText('Everyone')).toBeNull();
  });

  it('SQUAD-People-41 everyone of one kind: no tabs', async () => {
    one({ name: 'Asha', rel: 'Friend' });
    one({ name: 'Kabir', rel: 'Friend' });
    await renderScreen(<People />);
    expect(screen.queryAllByRole('tab', { name: /, \d+$/ })).toEqual([]);
    expect(screen.getByText('Everyone')).toBeTruthy();
  });
});

describe('Squad, faster to use', () => {
  afterEach(() => useSettings.setState({ squadTop: 'orbit' }));

  it('SQUAD-People-50 the face strip puts the late caller first with a badge, and the header counts calls owed', async () => {
    useSettings.setState({ squadTop: 'faces' });
    one({ name: 'Zoya', rel: 'Friend' });
    const late = one({ name: 'Asha', everyDays: 7 });
    state().logCall(late, Date.parse(NOW) - 20 * 864e5);
    await renderScreen(<People />);
    const strip = within(screen.getByTestId('face-strip'));
    const faces = strip.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(faces).toEqual(['Add someone', 'Asha, call due', 'Zoya']);
    expect(screen.getByTestId(`strip-late-${late}`)).toBeTruthy();
    expect(screen.getByText('2 people. 1 to call.')).toBeTruthy();
  });

  it('SQUAD-Orbit-10 the orbit opens on the most late friend, a tap brings up someone else, and Next steps on', async () => {
    const fresh = one({ name: 'Kit', everyDays: 14 });
    state().logCall(fresh, Date.parse(NOW) - 2 * 864e5);
    const late = one({ name: 'Asha', everyDays: 7 });
    state().logCall(late, Date.parse(NOW) - 20 * 864e5);
    await renderScreen(<People />);
    expect(screen.queryByTestId('face-strip')).toBeNull();
    const orbit = within(screen.getByTestId('orbit'));
    expect(screen.getByTestId(`orbit-late-${late}`).props.accessibilityState).toMatchObject({ selected: true });
    await act(async () => { fireEvent.press(orbit.getByLabelText('Kit')); });
    expect(screen.queryByText('Who to ping')).toBeNull();
    expect(screen.getByText('You two are good')).toBeTruthy();
    expect(screen.getByText('Last spoke 2 days ago.')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Next person')); });
    expect(screen.getByText('Who to ping')).toBeTruthy();
    expect(screen.getByLabelText(/^Who to ping: Asha\./)).toBeTruthy();
  });

  it('SQUAD-Orbit-11 logging the chat moves them to the inner ring, and holding a face opens quick actions', async () => {
    const id = one({ name: 'Asha', everyDays: 7 });
    state().logCall(id, Date.parse(NOW) - 20 * 864e5);
    await renderScreen(<People />);
    expect(screen.getByTestId(`orbit-late-${id}`)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('We spoke, Asha')); });
    expect(screen.getByTestId(`orbit-fresh-${id}`)).toBeTruthy();
    // Light opens where they land, after the glide.
    expect(screen.queryByTestId('landing')).toBeNull();
    await act(async () => { jest.advanceTimersByTime(800); });
    expect(screen.getByTestId('landing')).toBeTruthy();
    await act(async () => { fireEvent(screen.getByTestId(`orbit-fresh-${id}`), 'longPress'); });
    expect(screen.getByText('Open profile')).toBeTruthy();
  });

  it('SQUAD-People-55 two birthdays tonight: one wish is open, a tap on the other swaps them', async () => {
    one({ name: 'Asha', birthday: { d: 11, m: 11 } });
    one({ name: 'Bela', birthday: { d: 11, m: 11 } });
    await renderScreen(<People />);
    expect(screen.getAllByLabelText('Message')).toHaveLength(1);
    expect(screen.getByLabelText('Message').props.value).toContain('Asha');
    await act(async () => { fireEvent.press(screen.getByLabelText(/^Bela’s birthday/)); });
    expect(screen.getAllByLabelText('Message')).toHaveLength(1);
    expect(screen.getByLabelText('Message').props.value).toContain('Bela');
  });

  it('SQUAD-People-51 holding a face opens quick actions; We spoke logs a call and closes', async () => {
    const id = one({ name: 'Asha', phone: '+971501234567' });
    await withToasts(<People />);
    await act(async () => { fireEvent(within(screen.getByTestId('face-strip')).getByLabelText('Asha'), 'longPress'); });
    expect(screen.getByText('No call logged yet')).toBeTruthy();
    for (const b of ['WhatsApp', 'Call', 'Botim', 'Open profile']) expect(screen.getByText(b)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('We spoke')); });
    expect(state().calls.filter((c) => c.deletedAt === null && c.personId === id)).toHaveLength(1);
    expect(screen.queryByText('Open profile')).toBeNull();
  });

  it('SQUAD-People-52 quick actions for someone with no number offer Add their number, not dead buttons', async () => {
    one({ name: 'Asha' });
    await renderScreen(<People />);
    await act(async () => { fireEvent(within(screen.getByTestId('face-strip')).getByLabelText('Asha'), 'longPress'); });
    expect(screen.getByText('Add their number')).toBeTruthy();
    expect(screen.queryByText('Botim')).toBeNull();
  });

  it('SQUAD-People-53 a row in Don’t ghost them logs a chat in one tap', async () => {
    const id = one({ name: 'Asha', everyDays: 14 });
    state().logCall(id, Date.parse(NOW) - 11 * 864e5);
    await withToasts(<People />);
    await act(async () => { fireEvent.press(screen.getByLabelText('Log a chat with Asha')); });
    expect(state().calls.filter((c) => c.deletedAt === null)).toHaveLength(2);
    expect(router.router.push).not.toHaveBeenCalled();
  });

  it('SQUAD-People-54 the map row says how many friends have a city', async () => {
    one({ name: 'Asha', city: 'Dubai' });
    one({ name: 'Zoya' });
    await renderScreen(<People />);
    // The map is an icon with a count on it. The sentence is what a screen reader says.
    const door = screen.getByLabelText('Where y’all at, 1 friend on the map');
    expect(within(door).getByText('Map')).toBeTruthy();
    expect(within(door).getByText('1')).toBeTruthy();
  });
});
