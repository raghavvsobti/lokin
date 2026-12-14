import Fast from '@/app/Fast';
import '@/features';
import { EKADASHI, seed, useCalendar } from '@/features/calendar/store';
import { blankMed, useMedicine } from '@/features/medicine/store';
import { registry } from '@/lib/registry';
import * as router from 'expo-router';
import { ToastHost, toast } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { setLocale } from '../mocks';

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const rule = () => useCalendar.getState().fasts.find((f) => f.name === 'Ekadashi')!;
const dates = () => useCalendar.getState().fastDates;
const open = () => renderScreen(<><Fast /><ToastHost /></>);

beforeEach(async () => {
  toast('x', { ms: 1 });
  await new Promise((r) => setTimeout(r, 5));
  registry.resetAll();
  useTestClock('2026-12-10T12:00:00', 'Asia/Kolkata');
  setLocale({ languageTag: 'en-IN', regionCode: 'IN' });
  params({});
  useCalendar.getState().addFast({ name: 'Ekadashi', basis: EKADASHI });
});

const leftBack = () => (router.router.back as jest.Mock).mock.calls.length + (router.router.replace as jest.Mock).mock.calls.length;

describe('Fast', () => {
  it('SQUAD-Fast-01 no id opens the list of fasts, not an error', async () => {
    await open();
    expect(screen.queryByText("This fast isn't here.")).toBeNull();
    expect(screen.getByText('Add a fast')).toBeTruthy();
  });

  it('SQUAD-Fast-02 an unknown id says the same', async () => {
    params({ id: 'nope' });
    await open();
    expect(screen.getByText("This fast isn't here.")).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
  });

  it('SQUAD-Fast-03 Confirm stamps the date and returns to Calendar', async () => {
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    expect(screen.getByText('Dates differ by city and tradition. Is this one right for you?')).toBeTruthy();
    const before = leftBack();
    await fireEvent.press(screen.getByRole('button', { name: /^Confirm$/ }));
    expect(dates()).toHaveLength(1);
    expect(dates()[0]).toMatchObject({ ruleId: rule().id, computed: '2026-12-20', date: '2026-12-20' });
    expect(dates()[0]!.confirmedAt).not.toBeNull();
    expect(leftBack()).toBeGreaterThan(before);
  });

  it('SQUAD-Fast-04 Change to +1 day saves the new date as confirmed', async () => {
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    await fireEvent.press(screen.getByText('Change'));
    await fireEvent.press(screen.getByText('Mon, 21 Dec'));
    expect(dates()[0]).toMatchObject({ computed: '2026-12-20', date: '2026-12-21' });
    expect(dates()[0]!.confirmedAt).not.toBeNull();
    expect(screen.getByText('This date is set. Reminders follow it.')).toBeTruthy();
  });

  it('SQUAD-Fast-05 a date in the past shows Done and Change is disabled', async () => {
    params({ id: rule().id, raw: '2026-12-01' });
    await open();
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Change' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /^Confirm$/ })).toBeNull();
  });

  it('SQUAD-Fast-06 moving onto a day already confirmed warns and does not move', async () => {
    const id = rule().id;
    useCalendar.getState().confirmFast(id, '2026-12-21');
    params({ id, raw: '2026-12-20' });
    await open();
    await fireEvent.press(screen.getByText('Change'));
    await fireEvent.press(screen.getByText('Mon, 21 Dec'));
    expect(screen.getByText('You already confirmed that day.')).toBeTruthy();
    expect(dates()).toHaveLength(1);
  });

  it('SQUAD-Fast-10 the card says which city and sunrise it is worked out for', async () => {
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    expect(screen.getByText(/^Worked out for Mumbai, sunrise about \d{1,2}:\d{2} am\. Check it against your panchang\.$/)).toBeTruthy();
  });

  it('SQUAD-Fast-11 turning Remind me off saves it off', async () => {
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    expect(screen.getByText('The evening before at 8:00 pm')).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch'));
    expect(rule().remind).toBe(false);
  });

  it('SQUAD-Fast-15 no medicines means no medicine cards', async () => {
    useMedicine.setState({ meds: [] });
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    expect(screen.queryByText(/^You take /)).toBeNull();
    expect(screen.queryByText('Ask your doctor before you move or skip a dose.')).toBeNull();
  });

  it('SQUAD-Fast-16 a With food medicine gets a card with the doctor line', async () => {
    useMedicine.setState({ meds: [] });
    useMedicine.getState().save({ ...blankMed(), name: 'Vitamin D', food: 'With food', when: 'After dinner', remindTimes: [1290] });
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    expect(screen.getByText('You take Vitamin D after dinner.')).toBeTruthy();
    expect(screen.getByText('Ask your doctor before you move or skip a dose.')).toBeTruthy();
  });

  it('SQUAD-Fast-17 no Meal or Water reminder rows until something reads them', async () => {
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    expect(screen.queryByText('Meal reminders')).toBeNull();
    expect(screen.queryByText('Water reminders')).toBeNull();
  });

  it('SQUAD-Fast-18 Delete asks, removes the rule and offers Undo', async () => {
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Delete Ekadashi?')).toBeTruthy();
    expect(screen.getByText('Its dates and reminders go.')).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Delete' }).at(-1)!);
    expect(rule()).toMatchObject({ deletedAt: expect.any(Number) });
    await fireEvent.press(screen.getByText('Undo'));
    expect(rule().deletedAt).toBeNull();
  });

  it('SQUAD-Fast-19 Rename saves the new name', async () => {
    const id = rule().id;
    params({ id, raw: '2026-12-20' });
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Rename' }));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Ekadashi vrat');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(useCalendar.getState().fasts.find((f) => f.id === id)!.name).toBe('Ekadashi vrat');
    expect(screen.getAllByText('Ekadashi vrat').length).toBeGreaterThan(0);
  });

  it('SQUAD-Fast-20 a one off date rule has no Coming up group', async () => {
    const id = useCalendar.getState().addFast({ name: 'Anniversary fast', basis: { type: 'date', date: '2026-12-20' } });
    params({ id });
    await open();
    expect(screen.queryByText('Coming up')).toBeNull();
    expect(screen.getByText('This date is set. Reminders follow it.')).toBeTruthy();
  });

  it('a tithi rule lists its next three dates under Coming up', async () => {
    params({ id: rule().id });
    await open();
    expect(screen.getByText('Coming up')).toBeTruthy();
    expect(screen.getAllByText('Confirm').length).toBeGreaterThan(0);
  });

  it('SQUAD-Fast-22 no text is cut to a number of lines and every button is 44 high', async () => {
    params({ id: rule().id, raw: '2026-12-20' });
    await open();
    const bad: string[] = [];
    const walk = (n: any) => {
      if (!n || typeof n === 'string') return;
      if (n.type === 'Text' && n.props?.numberOfLines !== undefined) bad.push('numberOfLines');
      if (n.props?.accessibilityRole === 'button') {
        const flat = Object.assign({}, ...[n.props.style].flat(5).filter(Boolean));
        const h = flat.minHeight ?? flat.height;
        if (h !== undefined && h < 44) bad.push(`${n.props.accessibilityLabel} ${h}`);
      }
      (n.children ?? []).forEach(walk);
    };
    const tree = screen.toJSON();
    [tree].flat().forEach(walk);
    expect(bad).toEqual([]);
  });
});

describe('Fasting, a way in', () => {
  const Glow = require('@/app/glow').default as () => React.JSX.Element;
  const Main = require('@/app/index').default as () => React.JSX.Element;

  it('GLOW-Fast-40 with no fast picked the screen lists nothing, explains, and Add a fast opens a new event set to Fast', async () => {
    useCalendar.setState({ events: [], fasts: [], fastDates: [] });
    params({});
    await renderScreen(<Fast />);
    expect(screen.getByText('No fasts yet.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add a fast'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/EventAdd', params: { kind: 'Fast' } }));
  });

  it('GLOW-Fast-41 with fasts saved it lists each with its next day, and a row opens that fast', async () => {
    useCalendar.setState(seed(Date.now()));
    params({});
    await renderScreen(<Fast />);
    expect(screen.getByText('Ekadashi')).toBeTruthy();
    expect(screen.getByText('Purnima')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ekadashi'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Fast', params: expect.objectContaining({ id: expect.any(String) }) }));
  });

  it('GLOW-Fast-42 Glow has a Fasting row and Today always has a Calendar row', async () => {
    useCalendar.setState({ events: [], fasts: [], fastDates: [] });
    await renderScreen(<Glow />);
    await fireEvent.press(screen.getByText('Fasting'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Fast' }));
    await renderScreen(<Main />);
    expect(screen.getByText('Events, flights and fasts')).toBeTruthy();
  });

  it('GLOW-Fast-43 the list says how far each fast is once, never the same date twice', async () => {
    useCalendar.setState(seed(Date.now()));
    params({});
    await renderScreen(<Fast />);
    const subs = screen.getAllByText(/^(Today|Tomorrow|in \d+ days), /);
    expect(subs.length).toBe(2);
    for (const n of subs) expect(String(n.props.children)).toMatch(/^[^,]+, [A-Za-z]+,? /);
  });
});
