import EventAdd from '@/app/EventAdd';
import { pickVaultDoc } from '@/features/calendar/actions';
import { useCalendar } from '@/features/calendar/store';
import { registry } from '@/lib/registry';
import * as router from 'expo-router';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';
import { useTestClock } from '../clock';
import { pickerCalls, queuePicked, setLocale, wallDate } from '../mocks';
import { ToastHost, toast } from '@/ui';

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const events = () => useCalendar.getState().events;
const notifs = () => jest.requireMock('expo-notifications') as Record<string, jest.Mock>;

const open = async () => renderScreen(<><EventAdd /><ToastHost /></>);
const type = (title: string) => fireEvent.changeText(screen.getByLabelText('Title'), title);
const save = () => fireEvent.press(screen.getByLabelText('Save'));

beforeEach(async () => {
  toast('x', { ms: 1 });
  await new Promise((r) => setTimeout(r, 5));
  registry.resetAll();
  useTestClock('2026-12-10T12:00:00', 'Asia/Kolkata');
  setLocale({ languageTag: 'en-IN', regionCode: 'IN' });
  params({});
});

describe('EventAdd', () => {
  it('SQUAD-EventAdd-01 Save always looks pressable, with or without a title', async () => {
    await open();
    expect(screen.getByLabelText('Save').props.accessibilityState?.disabled).toBeFalsy();
    await type('Dentist');
    expect(screen.getByLabelText('Save').props.accessibilityState?.disabled).toBeFalsy();
  });

  it('SQUAD-EventAdd-02 tapping Save with no title says why and saves nothing', async () => {
    await open();
    await save();
    expect(screen.getByText('Add a title first.')).toBeTruthy();
    expect(events()).toEqual([]);
  });

  it('SQUAD-EventAdd-03 the hint is shown but never saved as the title', async () => {
    await open();
    expect(screen.getByPlaceholderText('Dentist')).toBeTruthy();
    await save();
    expect(events()).toEqual([]);
    for (const kind of ['Flight', 'Day off']) {
      await fireEvent.press(screen.getByText(kind));
      expect(screen.getByLabelText('Title').props.value).toBe('');
    }
  });

  it('SQUAD-EventAdd-04 the date and time use the phone pickers: no grid, no steppers', async () => {
    await open();
    expect(screen.getByLabelText(/^Date, /).props.accessibilityHint).toBe('Opens a date picker');
    expect(screen.getByLabelText(/^Time, /).props.accessibilityHint).toBe('Opens a time picker');
    for (const stepper of ['+15 min', '−15 min', '+1 h', '−1 h', 'Day 14']) expect(screen.queryByText(stepper)).toBeNull();
    queuePicked(wallDate(2026, 12, 20));
    await fireEvent.press(screen.getByLabelText(/^Date, /));
    expect(pickerCalls()[0]).toMatchObject({ mode: 'date' });
    await waitFor(() => expect(screen.getByLabelText('Date, 20 Dec')).toBeTruthy());
  });

  it('SQUAD-EventAdd-05 a Plan starts at the next full hour and a picked 19:30 is saved as 1170', async () => {
    await open();
    expect(screen.getByLabelText('Time, 1:00 pm')).toBeTruthy();
    queuePicked(wallDate(2026, 12, 10, 1170));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await type('Movie');
    await save();
    expect(events()[0]).toMatchObject({ title: 'Movie', time: 1170, kind: 'Plan', date: '2026-12-10' });
  });

  it('SQUAD-EventAdd-05 All day saves no time', async () => {
    await open();
    await type('Birthday lunch');
    await fireEvent.press(screen.getByRole('switch'));
    expect(screen.queryByLabelText(/^Time, /)).toBeNull();
    await save();
    expect(events()[0]!.time).toBeNull();
  });

  it('SQUAD-EventAdd-06 a flight needs its time', async () => {
    await open();
    await fireEvent.press(screen.getByText('Flight'));
    await type('Trip');
    await save();
    expect(screen.getByText('Add the flight time.')).toBeTruthy();
    expect(events()).toEqual([]);
  });

  it('SQUAD-EventAdd-07 a flight keeps the zone picked for it', async () => {
    useTestClock('2026-12-10T12:00:00', 'Europe/London');
    await open();
    await fireEvent.press(screen.getByText('Flight'));
    await type('Trip');
    queuePicked(wallDate(2026, 12, 10, 440));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await fireEvent.press(screen.getByLabelText('Time zone, London'));
    await fireEvent.changeText(screen.getByLabelText('Search a city'), 'mumbai');
    await fireEvent.press(screen.getByText('Mumbai'));
    await save();
    expect(events()[0]).toMatchObject({ kind: 'Flight', tz: 'Asia/Kolkata', time: 440 });
  });

  it('a flight left on the phone zone saves that zone', async () => {
    await open();
    await fireEvent.press(screen.getByText('Flight'));
    await type('Trip');
    queuePicked(wallDate(2026, 12, 10, 440));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await save();
    expect(events()[0]!.tz).toBe('Asia/Kolkata');
  });

  it('SQUAD-EventAdd-08 edit mode fills the fields and shows Delete event', async () => {
    const id = useCalendar.getState().addEvent({ kind: 'Plan', title: 'Dentist', date: '2026-12-14', time: 540, remind: 'At the time' });
    params({ id });
    await open();
    expect(screen.getByText('Edit event')).toBeTruthy();
    expect(screen.getByLabelText('Title').props.value).toBe('Dentist');
    expect(screen.getByLabelText('Date, 14 Dec')).toBeTruthy();
    expect(screen.getByLabelText('Time, 9:00 am')).toBeTruthy();
    expect(screen.getByText('Delete event')).toBeTruthy();
    expect(screen.queryByText('Type')).toBeNull();
  });

  it('editing saves over the same event', async () => {
    const id = useCalendar.getState().addEvent({ kind: 'Plan', title: 'Dentist', date: '2026-12-14', time: 540 });
    params({ id });
    await open();
    await type('Dentist again');
    await save();
    expect(events()).toHaveLength(1);
    expect(events()[0]).toMatchObject({ id, title: 'Dentist again' });
  });

  it('a missing event says so with Back', async () => {
    params({ id: 'missing' });
    await open();
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
  });

  it('SQUAD-EventAdd-09 deleting a repeating event asks This one, All of them or Cancel', async () => {
    const id = useCalendar.getState().addEvent({ kind: 'Plan', title: 'Gym', date: '2026-12-07', repeat: 'Every week' });
    params({ id, day: '2026-12-14' });
    await open();
    await fireEvent.press(screen.getByLabelText('Delete event'));
    for (const label of ['This one', 'All of them', 'Cancel']) expect(screen.getByLabelText(label)).toBeTruthy();
  });

  it('SQUAD-EventAdd-10 This one leaves a day out and keeps the series', async () => {
    const id = useCalendar.getState().addEvent({ kind: 'Plan', title: 'Gym', date: '2026-12-07', repeat: 'Every week' });
    params({ id, day: '2026-12-14' });
    await open();
    await fireEvent.press(screen.getByLabelText('Delete event'));
    await fireEvent.press(screen.getByLabelText('This one'));
    expect(events()[0]).toMatchObject({ exdates: ['2026-12-14'], deletedAt: null });
    expect(screen.getByText('Deleted this one.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(events()[0]!.exdates).toEqual([]);
  });

  it('SQUAD-EventAdd-11 deleting all tombstones the event, tells the engine and offers undo', async () => {
    const id = useCalendar.getState().addEvent({ kind: 'Plan', title: 'Gym', date: '2026-12-07', repeat: 'Every week' });
    params({ id });
    await open();
    await fireEvent.press(screen.getByLabelText('Delete event'));
    await fireEvent.press(screen.getByLabelText('All of them'));
    expect(events()[0]!.deletedAt).not.toBeNull();
    expect(screen.getByText('Deleted Gym.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(events()[0]!.deletedAt).toBeNull();
  });

  it('a single event asks before it goes', async () => {
    const id = useCalendar.getState().addEvent({ kind: 'Plan', title: 'Dentist', date: '2026-12-14' });
    params({ id });
    await open();
    await fireEvent.press(screen.getByLabelText('Delete event'));
    expect(screen.getByText('Delete Dentist?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Delete'));
    expect(events()[0]!.deletedAt).not.toBeNull();
  });

  it('SQUAD-EventAdd-17 a denied notification permission still saves and says reminders are off', async () => {
    notifs().requestPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false });
    await open();
    await type('Dentist');
    await save();
    await waitFor(() => expect(screen.getByText('Saved. Reminders are off. Turn them on in settings.')).toBeTruthy());
    expect(events()).toHaveLength(1);
  });

  it('a granted permission shows no warning', async () => {
    await open();
    await type('Dentist');
    await save();
    await waitFor(() => expect(events()).toHaveLength(1));
    expect(screen.queryByText('Saved. Reminders are off. Turn them on in settings.')).toBeNull();
  });

  it('SQUAD-EventAdd-21 the Attach row shows the document the vault picked and saves its id', async () => {
    await open();
    await fireEvent.press(screen.getByText('Flight'));
    expect(screen.getByLabelText('Attach from vault, None')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Attach from vault, None'));
    expect(router.router.push).toHaveBeenCalledWith({ pathname: '/Vault', params: { pick: '1' } });
    await act(async () => { pickVaultDoc('doc-9', 'Flight ticket'); });
    expect(screen.getByLabelText('Attach from vault, Flight ticket')).toBeTruthy();
    await type('Trip');
    queuePicked(wallDate(2026, 12, 10, 440));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await save();
    expect(events()[0]!.vaultDocId).toBe('doc-9');
  });

  it('SQUAD-EventAdd-22 a Plan has no Attach row', async () => {
    await open();
    expect(screen.queryByText('Attach from vault')).toBeNull();
    await fireEvent.press(screen.getByText('Day off'));
    expect(screen.queryByText('Attach from vault')).toBeNull();
  });

  it('SQUAD-EventAdd-23 a flight saved without a ticket reads Flight on the calendar', async () => {
    await open();
    await fireEvent.press(screen.getByText('Flight'));
    await type('Trip');
    queuePicked(wallDate(2026, 12, 10, 440));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    await save();
    expect(events()[0]!.vaultDocId).toBeNull();
  });

  it('SQUAD-EventAdd-24 a Fast with no title and Every Ekadashi becomes the Ekadashi rule and opens it', async () => {
    await open();
    await fireEvent.press(screen.getByText('Fast'));
    expect(screen.getByLabelText('Save').props.accessibilityState?.disabled).toBeFalsy();
    await save();
    const rule = useCalendar.getState().fasts[0]!;
    expect(rule.name).toBe('Ekadashi');
    expect(rule.basis).toMatchObject({ type: 'tithi', tithis: [11, 26] });
    expect(router.router.replace).toHaveBeenCalledWith({ pathname: '/Fast', params: { id: rule.id } });
    expect(screen.getByText(/^Next dates: .* Confirm each one\.$/)).toBeTruthy();
    expect(events()).toEqual([]);
  });

  it('a Fast on a weekday rule uses the weekday of the date', async () => {
    await open();
    await fireEvent.press(screen.getByText('Fast'));
    await fireEvent.press(screen.getByLabelText('Repeat, Every Ekadashi'));
    await fireEvent.press(screen.getByText('Every Thursday'));
    await type('Thursday fast');
    await save();
    expect(useCalendar.getState().fasts[0]).toMatchObject({ name: 'Thursday fast', basis: { type: 'weekday', day: 3 } });
  });

  it('SQUAD-EventAdd-25 the tips only say what is true', async () => {
    await open();
    expect(screen.getByText('Plans show on your Calendar. The next one shows on Today.')).toBeTruthy();
    expect(screen.queryByText(/packing|cab|habit|meal/i)).toBeNull();
    for (const kind of ['Flight', 'Fast', 'Day off']) {
      await fireEvent.press(screen.getByText(kind));
      expect(screen.queryByText(/packing|cab|habit|meal/i)).toBeNull();
    }
  });

  it('SQUAD-EventAdd-26 Cancel after an edit asks before it throws the event away', async () => {
    await open();
    await type('Dentist');
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(screen.getByText('Discard this event?')).toBeTruthy();
    expect(screen.getByText('Keep editing')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(screen.queryByText('Discard this event?')).toBeNull();
  });

  it('Cancel with no edits just leaves', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(screen.queryByText('Discard this event?')).toBeNull();
  });

  it('SQUAD-EventAdd-27 a yearly event on 29 February warns about 28 February', async () => {
    params({ date: '2028-02-29' });
    await open();
    await fireEvent.press(screen.getByLabelText('Repeat, Never'));
    await fireEvent.press(screen.getByText('Every year'));
    expect(screen.getByText('On non leap years this falls on 28 February.')).toBeTruthy();
  });

  it('SQUAD-EventAdd-28 two quick taps on Save make one event', async () => {
    await open();
    await type('Dentist');
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save'));
      fireEvent.press(screen.getByLabelText('Save'));
    });
    await waitFor(() => expect(events()).toHaveLength(1));
    expect(events()).toHaveLength(1);
  });

  it('SQUAD-EventAdd-29 a date that has passed says no reminder will ring', async () => {
    params({ date: '2026-12-01' });
    await open();
    expect(screen.getByText('This date has passed. No reminder will ring.')).toBeTruthy();
  });

  it('a reminder time that has passed today is said once under the row', async () => {
    params({ date: '2026-12-10' });
    await open();
    queuePicked(wallDate(2026, 12, 10, 600));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    // An hour before 10:00 is long gone, so the form has already moved itself to "At the time".
    await waitFor(() => expect(screen.getByLabelText('Remind me, At the time')).toBeTruthy());
    await waitFor(() => expect(screen.getByText('That reminder time has passed.')).toBeTruthy());
  });

  it('SQUAD-EventAdd-31 a fresh plan opens with no warning: the reminder falls back to At the time', async () => {
    await open();
    expect(screen.queryByText('That reminder time has passed.')).toBeNull();
    expect(screen.getByLabelText('Remind me, At the time')).toBeTruthy();
  });

  it('SQUAD-EventAdd-32 after 11 pm a fresh plan opens on tomorrow at 9 am with no warning', async () => {
    useTestClock('2026-12-10T23:30:00', 'Asia/Kolkata');
    await open();
    expect(screen.queryByText('That reminder time has passed.')).toBeNull();
    expect(screen.queryByText('This date has passed. No reminder will ring.')).toBeNull();
    expect(screen.getByLabelText(/^Date, /).props.accessibilityLabel).toMatch(/Dec 11|11 Dec/);
    expect(screen.getByLabelText(/^Time, /).props.accessibilityLabel).toMatch(/9:00/);
  });

  it('SQUAD-EventAdd-30 a 200 character title wraps and Save stays reachable', async () => {
    await open();
    await type('x'.repeat(200));
    const title = screen.getByLabelText('Title');
    expect(title.props.numberOfLines).toBeUndefined();
    expect(title.props.multiline).toBe(true);
    expect(screen.getByLabelText('Save')).toBeTruthy();
  });

  it('?date= pre fills the day', async () => {
    params({ date: '2026-12-16' });
    await open();
    expect(screen.getByLabelText('Date, 16 Dec')).toBeTruthy();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('EventAdd blocked Save', () => {
  it('SQUAD-EventAdd-40 no title: Save buzzes, saves nothing and the line is red', async () => {
    await open();
    refusedHaptics().notificationAsync.mockClear();
    await save();
    expect(events()).toEqual([]);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Add a title first.')).toBe(true);
    await type('Dentist');
    expect(screen.queryByText('Add a title first.')).toBeNull();
  });
});
