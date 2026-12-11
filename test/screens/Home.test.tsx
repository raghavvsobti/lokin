import * as router from 'expo-router';
import Home from '@/app/Home';
import HomeAdd from '@/app/HomeAdd';
import { empty as carEmpty, useCar } from '@/features/car/store';
import { empty as gadgetsEmpty, useGadgets, type Gadget } from '@/features/gadgets/store';
import { empty, useHome, type Chore } from '@/features/home/store';
import { create } from '@/lib/record';
import { dayKey, type Day } from '@/lib/time';
import { files, queueDocuments, queuePicked, setLocale, wallDate } from '../mocks';
import { File, Paths } from 'expo-file-system';
import { StyleSheet } from 'react-native';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const NOW = '2026-12-10T12:00:00Z';
const day = (n: number): Day => dayKey(Date.parse(NOW) + n * 86_400_000);
const chore = (name: string, due: number, p: Partial<Chore> = {}): Chore =>
  ({ ...create<Chore>({ name, for: 'Home', kind: 'other', everyMonths: 4, firstDue: day(due), remindDays: 14, remindMin: 540 } as never), ...p });
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);

beforeEach(() => {
  useTestClock(NOW);
  setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' });
  useHome.setState(empty());
  useCar.setState(carEmpty());
  useGadgets.setState(gadgetsEmpty());
  params({});
  (router.router.push as jest.Mock).mockClear();
});

describe('Home', () => {
  it('STASH-Home-01 a fresh install shows the empty line and a Set up car row, no Coming up', async () => {
    await renderScreen(<Home />);
    expect(screen.getByText('Nothing to keep up with yet. Tap + for things like PUC, AC cleaning, a service.')).toBeTruthy();
    expect(screen.getByText('No car added')).toBeTruthy();
    expect(screen.getByText('Set up')).toBeTruthy();
    expect(screen.queryByText('Coming up')).toBeNull();
  });

  it('STASH-Home-03 a car with no visits says Log your first job and Start, never All good', async () => {
    useCar.getState().addVehicle({ name: 'Corolla', unit: 'mi', odometer: 1000 });
    await renderScreen(<Home />);
    expect(screen.getByText('Log your first job')).toBeTruthy();
    expect(screen.getByText('Start')).toBeTruthy();
    expect(screen.queryByText('All good')).toBeNull();
  });

  it('STASH-Home-04 one part due shows 1 due and names the part', async () => {
    const id = useCar.getState().addVehicle({ name: 'Corolla', unit: 'km', odometer: 43_000 });
    useCar.getState().addVisit({ vehicleId: id, date: day(-30), odometer: 37_000, jobs: [{ job: 'Engine oil' }] });
    await renderScreen(<Home />);
    expect(screen.getByText('1 due')).toBeTruthy();
    expect(screen.getByText(/Corolla\. .*Engine oil|Corolla\. Oil/)).toBeTruthy();
  });

  it('STASH-Home-06 chores come in due order and the near ones are tagged', async () => {
    useHome.setState({ chores: [chore('Far', 40), chore('Soon', 5), chore('Late', -2)], logs: [], warranties: [] });
    await renderScreen(<Home />);
    const labels = screen.getAllByRole('button').map((n) => String(n.props.accessibilityLabel ?? '')).filter((l) => /, due /.test(l)).map((l) => l.split(',')[0]);
    expect(labels).toEqual(['Late', 'Soon', 'Far']);
    expect(screen.getByText('2 days overdue')).toBeTruthy();
    expect(screen.getByText('In 5 days')).toBeTruthy();
  });

  it('STASH-Home-07 tapping a chore offers Done today, Done on another day, Edit and Delete', async () => {
    useHome.setState({ chores: [chore('AC cleaning', 5)], logs: [], warranties: [] });
    await renderScreen(<Home />);
    await fireEvent.press(screen.getByLabelText(/^AC cleaning, /));
    for (const t of ['Done today', 'Done on another day', 'Edit', 'Delete']) expect(await screen.findByText(t)).toBeTruthy();
  });

  it('STASH-Home-08 Done today moves the last done day', async () => {
    const c = chore('AC cleaning', 5);
    useHome.setState({ chores: [c], logs: [], warranties: [] });
    await renderScreen(<Home />);
    await fireEvent.press(screen.getByLabelText(/^AC cleaning, /));
    await fireEvent.press(await screen.findByText('Done today'));
    expect(useHome.getState().chores[0].lastDone).toBe(dayKey());
    expect(useHome.getState().logs).toHaveLength(1);
  });

  it('STASH-Home-10 a gadget warranty is listed and opens its gadget', async () => {
    const g = { ...create<Gadget>({ name: 'Laptop', type: 'Laptop', photos: [], boughtOn: '2025-03-12', warrantyUntil: '2027-03-12', warrantyRemind: false, billDismissed: true } as never) };
    useGadgets.setState({ items: [g], services: [] });
    await renderScreen(<Home />);
    expect(screen.getByText('Warranties')).toBeTruthy();
    await fireEvent.press(screen.getByText('Laptop'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ params: { id: g.id } }));
  });

  it('STASH-Home-11 a warranty that ended 100 days ago is hidden', async () => {
    useHome.setState({ chores: [], logs: [], warranties: [{ ...(create({ name: 'Old fridge', until: day(-100) } as never) as object) } as never] });
    await renderScreen(<Home />);
    expect(screen.queryByText('Old fridge')).toBeNull();
  });

  it('STASH-Home-15 a chore row reads as one label with actions', async () => {
    useHome.setState({ chores: [chore('AC cleaning', 5)], logs: [], warranties: [] });
    await renderScreen(<Home />);
    const row = screen.getByLabelText(/^AC cleaning, every 4 months, due /);
    expect((row.props.accessibilityActions as { label: string }[]).map((a) => a.label)).toEqual(['Done today', 'Edit', 'Delete']);
  });

  it('STASH-Home-13 Delete then confirm removes the chore, and Undo brings it back', async () => {
    const c = chore('AC cleaning', 5);
    useHome.setState({ chores: [c], logs: [], warranties: [] });
    await renderScreen(<Home />);
    await fireEvent.press(screen.getByLabelText(/^AC cleaning, /));
    await fireEvent.press(await screen.findByText('Delete'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    expect(useHome.getState().chores[0].deletedAt).not.toBeNull();
    useHome.getState().restore(c.id);
    expect(useHome.getState().chores[0].deletedAt).toBeNull();
  });
});

describe('HomeAdd', () => {
  it('STASH-HomeAdd-16 an unknown id says this chore is gone', async () => {
    params({ id: 'nope' });
    await renderScreen(<HomeAdd />);
    expect(screen.getByText('This chore is gone.')).toBeTruthy();
  });

  it('STASH-HomeAdd-11 an empty name shows Give it a name and saves nothing', async () => {
    await renderScreen(<HomeAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Give it a name')).toBeTruthy();
    expect(useHome.getState().chores).toEqual([]);
  });

  it('STASH-HomeAdd-21 Save with no name buzzes once, saves nothing and shows a red line that clears when fixed', async () => {
    await renderScreen(<HomeAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useHome.getState().chores).toEqual([]);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Give it a name').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('What needs doing'), 'AC cleaning');
    expect(screen.queryByText('Give it a name')).toBeNull();
  });

  it('STASH-HomeAdd-09 For Car shows a Type row with PUC, Insurance, Service and Other', async () => {
    await renderScreen(<HomeAdd />);
    expect(screen.queryByText('Type')).toBeNull();
    await fireEvent.press(screen.getByText('Car'));
    expect(screen.getByText('Type')).toBeTruthy();
    for (const t of ['PUC', 'Insurance', 'Service', 'Other']) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
  });

  it('STASH-HomeAdd-01 picking 2 years sets 24 months and the row reads Every 2 years', async () => {
    await renderScreen(<HomeAdd />);
    await fireEvent.press(screen.getByText('Every 4 months'));
    await fireEvent.press(await screen.findByText('Every 2 years'));
    expect(screen.getAllByText('Every 2 years').length).toBeGreaterThan(0);
    await fireEvent.changeText(screen.getByLabelText('What needs doing'), 'Roof check');
    await fireEvent.press(screen.getByText('Save'));
    expect(useHome.getState().chores[0].everyMonths).toBe(24);
    expect(useHome.getState().chores[0].name).toBe('Roof check');
  });

  it('STASH-HomeAdd-02 a custom 9 months saves everyMonths 9', async () => {
    await renderScreen(<HomeAdd />);
    await fireEvent.press(screen.getByText('Every 4 months'));
    await fireEvent.changeText(await screen.findByLabelText('Or type your own'), '9');
    await fireEvent.press(screen.getByText('Set'));
    expect(screen.getByText('Every 9 months')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('What needs doing'), 'Gutters');
    await fireEvent.press(screen.getByText('Save'));
    expect(useHome.getState().chores[0].everyMonths).toBe(9);
  });

  it('STASH-HomeAdd-05 the next due row shows a full date with the day, not only the month', async () => {
    await renderScreen(<HomeAdd />);
    // Last done today, every 4 months: due 10 Apr 2027.
    expect(screen.getByText('April 10, 2027')).toBeTruthy();
    expect(screen.queryByText('April 2027')).toBeNull();
  });

  it('STASH-HomeAdd-10 For Gadget lists the gadgets and saves the gadget id', async () => {
    const g = { ...create<Gadget>({ name: 'Laptop', type: 'Laptop', photos: [], boughtOn: '2025-03-12', warrantyRemind: false, billDismissed: true } as never) };
    useGadgets.setState({ items: [g], services: [] });
    await renderScreen(<HomeAdd />);
    await fireEvent.press(screen.getByText('Gadget'));
    await fireEvent.changeText(screen.getByLabelText('What needs doing'), 'Clean fan');
    await fireEvent.press(screen.getByText('Pick one'));
    await fireEvent.press((await screen.findAllByText('Laptop')).slice(-1)[0]);
    await fireEvent.press(screen.getByText('Save'));
    expect(useHome.getState().chores[0].gadgetId).toBe(g.id);
  });

  it('STASH-HomeAdd-09 opened from the Car check PUC row, For starts on Car with the Type row', async () => {
    params({ for: 'Car' });
    await renderScreen(<HomeAdd />);
    expect(screen.getByText('Type')).toBeTruthy();
  });

  it('STASH-HomeAdd-04 a Last done day in the future is rejected on save', async () => {
    await renderScreen(<HomeAdd />);
    await fireEvent.changeText(screen.getByLabelText('What needs doing'), 'AC cleaning');
    queuePicked(wallDate(2026, 12, 12));
    await fireEvent.press(screen.getByLabelText(/^Last done, /));
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('That date has not happened yet')).toBeTruthy();
    expect(useHome.getState().chores).toEqual([]);
  });

  it('STASH-HomeAdd-08 a bill picked from the cache is copied into app storage on save', async () => {
    const f = new File(Paths.cache, 'ac.pdf');
    f.create({ intermediates: true });
    f.write(new Uint8Array(50));
    queueDocuments({ canceled: false, assets: [{ uri: f.uri, name: 'ac.pdf', size: 50, mimeType: 'application/pdf' }] });
    await renderScreen(<HomeAdd />);
    await fireEvent.changeText(screen.getByLabelText('What needs doing'), 'AC cleaning');
    await fireEvent.press(screen.getByText('Bill or warranty'));
    await fireEvent.press(await screen.findByText('Pick a file'));
    expect(await screen.findByText('ac.pdf')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useHome.getState().chores).toHaveLength(1));
    const bill = useHome.getState().chores[0].bill;
    expect(bill?.path).toMatch(/^media\/home\//);
    expect(Object.keys(files()).some((k) => k.endsWith(bill?.path ?? '#'))).toBe(true);
  });

  it('STASH-HomeAdd-18 the inputs carry their row titles as labels and are at least 44 high', async () => {
    await renderScreen(<HomeAdd />);
    for (const l of ['What needs doing', 'Note']) {
      const n = screen.getByLabelText(l);
      expect(StyleSheet.flatten(n.props.style).minHeight).toBeGreaterThanOrEqual(44);
    }
    expect(screen.getByLabelText(/^Last done, /)).toBeTruthy();
    expect(screen.getByLabelText(/^Remind at, /)).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Not done yet' })).toBeTruthy();
  });

  it('STASH-HomeAdd-15 a dirty form asks before leaving', async () => {
    await renderScreen(<HomeAdd />);
    await fireEvent.changeText(screen.getByLabelText('What needs doing'), 'Pa');
    await fireEvent.press(screen.getByLabelText(/Cancel|Back/));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
  });

  it('STASH-HomeAdd-07 the bill row opens a sheet, not the Vault', async () => {
    await renderScreen(<HomeAdd />);
    await fireEvent.press(screen.getByText('Bill or warranty'));
    expect(router.router.push).not.toHaveBeenCalled();
  });
});
