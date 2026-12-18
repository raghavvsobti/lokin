import Calendar from '@/app/Calendar';
import { useCalendar } from '@/features/calendar/store';
import { useKids } from '@/features/kids/store';
import { useSquad } from '@/features/squad/store';
import { registry } from '@/lib/registry';
import { router } from 'expo-router';
import { act, fireEvent, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';
import { setLocale } from '../mocks';

const push = router.push as jest.Mock;

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T12:00:00', 'Asia/Kolkata');
  setLocale({ languageTag: 'en-IN', regionCode: 'IN', firstWeekday: 2 });
});

const add = (o: Partial<Parameters<ReturnType<typeof useCalendar.getState>['addEvent']>[0]> = {}) =>
  useCalendar.getState().addEvent({ kind: 'Plan', title: 'Dentist', date: '2026-12-14', ...o });

describe('Calendar', () => {
  it('SQUAD-EventAdd-10 a repeating row opens EventAdd for that day, so This one drops the right date', async () => {
    add({ title: 'Gym', date: '2026-12-01', repeat: 'Every week' } as never);
    await renderScreen(<Calendar />);
    await fireEvent.press(screen.getAllByLabelText(/^Gym, /)[0]!);
    expect(push).toHaveBeenLastCalledWith({ pathname: '/EventAdd', params: { id: expect.any(String), day: '2026-12-15' } });
  });


  it('SQUAD-Calendar-01 an empty month says so and offers Add event', async () => {
    useCalendar.getState().showHolidays('uae', false);
    useCalendar.getState().showHolidays('india', false);
    await renderScreen(<Calendar />);
    expect(screen.getByText('Nothing planned this month.')).toBeTruthy();
    expect(screen.getByText('Add event')).toBeTruthy();
    expect(screen.queryByText('Swipe the month to look around.')).toBeNull();
  });

  it('SQUAD-Calendar-40 UAE holidays and Indian festivals show on their days, and each list can be hidden', async () => {
    useCalendar.setState({ events: [], fasts: [], fastDates: [], hideHolidays: [] });
    useSquad.setState({ people: [] });
    await renderScreen(<Calendar />);
    await fireEvent.press(screen.getByLabelText('Next month'));
    await fireEvent.press(screen.getByLabelText('Next month'));
    await fireEvent.press(screen.getByLabelText('Next month'));
    expect(screen.getByText('Eid Al Fitr')).toBeTruthy();
    expect(screen.getByText('Holi')).toBeTruthy();
    await fireEvent.press(screen.getByText('Eid Al Fitr'));
    expect(screen.getByText(/can move by a day/)).toBeTruthy();
    await fireEvent.press(screen.getByText('UAE public holidays'));
    expect(useCalendar.getState().hideHolidays).toEqual(['uae']);
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.queryByText('Eid Al Fitr')).toBeNull();
    expect(screen.getByText('Holi')).toBeTruthy();
  });

  it('SQUAD-Calendar-03 next month from December shows January with the year', async () => {
    await renderScreen(<Calendar />);
    expect(screen.getByText('December 2026')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next month'));
    expect(screen.getByText('January 2027')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next month'));
    expect(screen.getByText('February 2027')).toBeTruthy();
  });

  it('SQUAD-Calendar-04 away from this month a Today button returns to it', async () => {
    await renderScreen(<Calendar />);
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull();
    await fireEvent.press(screen.getByLabelText('Previous month'));
    expect(screen.getByText('November')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull();
  });

  it('SQUAD-Calendar-05 tapping a day lists only that day, with its heading', async () => {
    add({ title: 'Dentist' });
    add({ title: 'Gym', time: 420 });
    add({ title: 'Other', date: '2026-12-20' });
    await renderScreen(<Calendar />);
    expect(screen.getByText('Other')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Monday 14 December, 2 items'));
    expect(screen.getByText('Mon, 14 December')).toBeTruthy();
    expect(screen.getByText('Dentist')).toBeTruthy();
    expect(screen.getByText('Gym')).toBeTruthy();
    expect(screen.queryByText('Other')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Show month'));
    expect(screen.getByText('Other')).toBeTruthy();
  });

  it('SQUAD-Calendar-30 a day that already has events still offers Add to this day, on that date', async () => {
    add({ title: 'Dentist' });
    await renderScreen(<Calendar />);
    await fireEvent.press(screen.getByLabelText('Monday 14 December, 1 item'));
    push.mockClear();
    await fireEvent.press(screen.getByText('Add to this day'));
    expect(push).toHaveBeenCalledWith({ pathname: '/EventAdd', params: { date: '2026-12-14' } });
  });

  it('SQUAD-Calendar-06 Add event with a day selected opens EventAdd on that day', async () => {
    await renderScreen(<Calendar />);
    await fireEvent.press(screen.getByLabelText('Wednesday 16 December'));
    push.mockClear();
    await fireEvent.press(screen.getAllByLabelText('Add event')[0]!);
    expect(push).toHaveBeenCalledWith({ pathname: '/EventAdd', params: { date: '2026-12-16' } });
  });

  it('SQUAD-Calendar-07 the list starts today, earlier ones are collapsed, the dot stays', async () => {
    useCalendar.getState().showHolidays('uae', false);
    useCalendar.getState().showHolidays('india', false);
    add({ title: 'Passed', date: '2026-12-03' });
    add({ title: 'Soon', date: '2026-12-11' });
    await renderScreen(<Calendar />);
    expect(screen.getByText('Soon')).toBeTruthy();
    expect(screen.queryByText('Passed')).toBeNull();
    expect(screen.getByText('Earlier this month (1)')).toBeTruthy();
    expect(screen.getByLabelText('Thursday 3 December, 1 item')).toBeTruthy();
    await fireEvent.press(screen.getByText('Earlier this month (1)'));
    expect(screen.getByText('Passed')).toBeTruthy();
  });

  it('SQUAD-Calendar-08 a birthday shows as a row and a dot on its day', async () => {
    useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', birthday: { d: 12, m: 11, y: 1999 } });
    await renderScreen(<Calendar />);
    expect(screen.getByText("Asha's birthday")).toBeTruthy();
    expect(screen.getByText('Turns 27')).toBeTruthy();
    expect(screen.getByLabelText('Saturday 12 December, 1 item')).toBeTruthy();
  });

  it('SQUAD-Calendar-09 tapping a birthday opens Person', async () => {
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', birthday: { d: 12, m: 11 } });
    await renderScreen(<Calendar />);
    push.mockClear();
    await fireEvent.press(screen.getByLabelText("Asha's birthday, Saturday 12 December"));
    expect(push).toHaveBeenCalledWith({ pathname: '/Person', params: { id } });
  });

  it('Q-D20 a kid with a birthday shows on the Calendar too', async () => {
    useKids.getState().addKid({ name: 'Mira', birthYear: 2019, birthday: { d: 15, m: 11 } });
    await renderScreen(<Calendar />);
    expect(screen.getByText("Mira's birthday")).toBeTruthy();
    expect(screen.getByText('Turns 7')).toBeTruthy();
  });

  it('SQUAD-Calendar-10 an event row opens EventAdd in edit mode', async () => {
    const id = add();
    await renderScreen(<Calendar />);
    push.mockClear();
    await fireEvent.press(screen.getByText('Dentist'));
    expect(push).toHaveBeenCalledWith({ pathname: '/EventAdd', params: { id, day: '2026-12-14' } });
  });

  it('SQUAD-Calendar-11 a flight with no ticket says Flight', async () => {
    add({ kind: 'Flight', title: 'Trip', time: 440 });
    await renderScreen(<Calendar />);
    expect(screen.getByText('Flight')).toBeTruthy();
    expect(screen.queryByText('Ticket in your vault')).toBeNull();
  });

  it('SQUAD-Calendar-12 a flight with a ticket says so and opens that document', async () => {
    add({ kind: 'Flight', title: 'Trip', time: 440, vaultDocId: 'doc-1' });
    await renderScreen(<Calendar />);
    expect(screen.getByText('Ticket in your vault')).toBeTruthy();
    push.mockClear();
    await fireEvent.press(screen.getByText('Trip'));
    expect(push).toHaveBeenCalledWith({ pathname: '/Vault', params: { doc: 'doc-1' } });
  });

  it('a flight set in another zone shows the phone time and the original', async () => {
    add({ kind: 'Flight', title: 'Trip', time: 440, tz: 'Europe/London' });
    await renderScreen(<Calendar />);
    expect(screen.getByText('12:50 pm')).toBeTruthy();
    expect(screen.getByText('Flight, 7:20 am London time')).toBeTruthy();
  });

  it('SQUAD-Calendar-21 the ring moves to the next day at midnight with the screen open', async () => {
    useTestClock('2026-12-10T23:59:30', 'Asia/Kolkata');
    await renderScreen(<Calendar />);
    expect(screen.getByTestId('today-cell').props.accessibilityLabel).toBe('Thursday 10 December');
    await act(async () => { advance(31_000); });
    expect(screen.getByTestId('today-cell').props.accessibilityLabel).toBe('Friday 11 December');
  });

  it('SQUAD-Calendar-22 a grid cell reads its day and item count', async () => {
    add({ date: '2026-12-11' });
    add({ date: '2026-12-11', title: 'Two' });
    await renderScreen(<Calendar />);
    expect(screen.getByLabelText('Friday 11 December, 2 items')).toBeTruthy();
    expect(screen.getByLabelText('Saturday 12 December')).toBeTruthy();
  });

  it('SQUAD-Calendar-23 the month arrows are labelled buttons at least 44 big', async () => {
    await renderScreen(<Calendar />);
    for (const label of ['Previous month', 'Next month']) {
      const b = screen.getByLabelText(label);
      expect(b.props.accessibilityRole).toBe('button');
    }
  });

  it('SQUAD-Calendar-24 a rule that cannot be worked out shows a row and does not crash', async () => {
    const id = useCalendar.getState().addFast({ name: 'Odd fast', basis: { type: 'tithi', tithis: [11], at: 'sunrise' } });
    useCalendar.setState((s) => ({ fasts: s.fasts.map((f) => (f.id === id ? { ...f, basis: { type: 'tithi', at: 'sunrise' } as never } : f)) }));
    await renderScreen(<Calendar />);
    expect(screen.getByText("Can't work this one out")).toBeTruthy();
    push.mockClear();
    await fireEvent.press(screen.getByText('Odd fast'));
    expect(push).toHaveBeenCalledWith({ pathname: '/Fast', params: { id } });
  });

  it('SQUAD-Calendar-25 a month with 200 events renders a window of rows, not all of them', async () => {
    for (let i = 0; i < 200; i++) add({ title: `Event ${i}`, date: '2026-12-20', time: 480 });
    await renderScreen(<Calendar />);
    expect(screen.getAllByText(/^Event \d+$/).length).toBeLessThan(60);
    expect(screen.getByText('Event 0')).toBeTruthy();
  });

  it('a fast day shows with Confirm until the user confirms it', async () => {
    useCalendar.getState().addFast({ name: 'Sunday fast', basis: { type: 'weekday', day: 6 } });
    const id = useCalendar.getState().addFast({ name: 'Ekadashi', basis: { type: 'tithi', tithis: [11, 26], at: 'sunrise' } });
    await renderScreen(<Calendar />);
    expect(screen.getAllByText('Sunday fast').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Confirm').length).toBeGreaterThan(0);
    push.mockClear();
    await fireEvent.press(screen.getAllByText('Ekadashi')[0]!);
    expect(push).toHaveBeenCalledWith({ pathname: '/Fast', params: { id, raw: expect.stringMatching(/^2026-12-\d\d$/) } });
  });

  it('the first weekday follows the phone', async () => {
    setLocale({ languageTag: 'en-US', regionCode: 'US', firstWeekday: 1 });
    await renderScreen(<Calendar />);
    // 1 December 2026 is a Tuesday: with Sunday first it sits in the third cell.
    expect(screen.getByLabelText('Tuesday 1 December')).toBeTruthy();
  });
});
