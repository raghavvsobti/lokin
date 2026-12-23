import * as router from 'expo-router';
import CarCheck from '@/app/CarCheck';
import CarPart from '@/app/CarPart';
import CarLogAdd from '@/app/CarLogAdd';
import { empty, useCar } from '@/features/car/store';
import { empty as homeEmpty, useHome } from '@/features/home/store';
import { dayKey, type Day } from '@/lib/time';
import { files, queueDocuments, queuePicked, setLocale, wallDate } from '../mocks';
import { File, Paths } from 'expo-file-system';
import { StyleSheet } from 'react-native';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { ToastHost } from '@/ui';

const NOW = '2026-12-10T12:00:00Z';
const day = (n: number): Day => dayKey(Date.parse(NOW) + n * 86_400_000);
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const car = (odometer = 42_180, unit: 'km' | 'mi' = 'km') => useCar.getState().addVehicle({ name: 'Swift', unit, odometer });

beforeEach(() => {
  useTestClock(NOW);
  setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' });
  useCar.setState(empty());
  useHome.setState(homeEmpty());
  params({});
  (router.router.push as jest.Mock).mockClear();
});

describe('CarCheck', () => {
  it('STASH-CarCheck-01 a fresh install shows Add your car, no parts and no Swift', async () => {
    await renderScreen(<CarCheck />);
    expect(screen.getByText('Add your car')).toBeTruthy();
    expect(screen.getByText('Tell Betterish the car and km. It works out what is due.')).toBeTruthy();
    expect(screen.queryByText('Swift')).toBeNull();
    expect(screen.queryByText('Engine oil')).toBeNull();
  });

  it('STASH-CarCheck-21 Save in Add your car with nothing filled buzzes once, saves nothing and shows red lines that clear when fixed', async () => {
    await renderScreen(<CarCheck />);
    await fireEvent.press(screen.getByText('Add car'));
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useCar.getState().vehicles).toEqual([]);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Name your car.').props.style).color).toBe('#b3261e');
    expect(flat(screen.getByText('Add the odometer.').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('Name or model'), 'Swift');
    expect(screen.queryByText('Name your car.')).toBeNull();
    expect(screen.getByText('Add the odometer.')).toBeTruthy();
  });

  it('STASH-CarCheck-06 a vehicle with no logs says Nothing logged yet, never All caught up', async () => {
    car();
    await renderScreen(<CarCheck />);
    expect(screen.getAllByText('Nothing logged yet').length).toBeGreaterThan(0);
    expect(screen.queryByText('All caught up')).toBeNull();
  });

  it('STASH-CarCheck-12 a part never logged says Not logged yet with no bar', async () => {
    car();
    await renderScreen(<CarCheck />);
    expect(screen.getAllByText('Not logged yet').length).toBe(7);
    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
  });

  it('STASH-CarCheck-14 with no visits the service history row says Nothing logged yet and has no total', async () => {
    car();
    await renderScreen(<CarCheck />);
    expect(screen.getByText('Service history')).toBeTruthy();
    expect(screen.queryByText(/^Last:/)).toBeNull();
    expect(screen.getAllByText('Nothing logged yet').length).toBeGreaterThanOrEqual(2);
  });

  it('STASH-CarCheck-07 logged parts with none due allow All caught up', async () => {
    const id = car(42_180);
    useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Engine oil' }] });
    await renderScreen(<CarCheck />);
    expect(screen.getByText('All caught up')).toBeTruthy();
  });

  it('STASH-CarCheck-13 with no full service the history row names the newest job and its total', async () => {
    const id = car(42_180);
    useCar.getState().addVisit({ vehicleId: id, date: '2026-02-03', odometer: 40_000, jobs: [{ job: 'Wipers', price: { minor: 90_000, currency: 'INR' } }], total: { minor: 90_000, currency: 'INR' } });
    await renderScreen(<CarCheck />);
    expect(screen.getByText('Last: wipers, Feb 3')).toBeTruthy();
    expect(screen.getAllByText(/₹900/).length).toBeGreaterThan(0);
  });

  it('STASH-CarCheck-15 a PUC chore renamed to Pollution check still fills the PUC row by its kind', async () => {
    car();
    useHome.getState().add({ name: 'Pollution check', for: 'Car', kind: 'puc', everyMonths: 12, lastDone: '2026-06-01', remindDays: 14, remindMin: 540 });
    await renderScreen(<CarCheck />);
    expect(screen.getByText('PUC Jun 1, 2027')).toBeTruthy();
    expect(screen.queryByText('Add PUC and insurance dates')).toBeNull();
  });

  it('STASH-CarCheck-02 deleting the car from its details offers an Undo that brings it back', async () => {
    car();
    await renderScreen(<><CarCheck /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText(/^Swift, .*Open car details$/));
    await fireEvent.press(await screen.findByText('Delete this car'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    expect(await screen.findByText('Add your car')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useCar.getState().vehicles[0].deletedAt).toBeNull();
    expect(await screen.findByText(/^Swift\. /)).toBeTruthy();
  });

  it('STASH-CarCheck-16 there is no In your vault text', async () => {
    car();
    await renderScreen(<CarCheck />);
    expect(screen.queryByText(/In your vault/)).toBeNull();
  });

  it('STASH-CarCheck-08 a lower odometer asks to fix it', async () => {
    car(42_180);
    await renderScreen(<CarCheck />);
    await fireEvent.press(screen.getByText('Update km'));
    await fireEvent.changeText(screen.getAllByLabelText('Update km').find((n) => n.props.onChangeText) as never, '41000');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText(/That is lower than 42,180 km\. Fix it\?/)).toBeTruthy();
    expect(screen.getByText('Replace latest')).toBeTruthy();
  });

  it('STASH-CarCheck-09 a jump of more than 5,000 km asks Sure', async () => {
    car(42_180);
    await renderScreen(<CarCheck />);
    await fireEvent.press(screen.getByText('Update km'));
    await fireEvent.changeText(screen.getAllByLabelText('Update km').find((n) => n.props.onChangeText) as never, '50000');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('That is a big jump. Sure?')).toBeTruthy();
  });

  it('STASH-CarCheck-18 a part row reads as one label with a bar value and a link role', async () => {
    const id = car(42_180);
    useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Engine oil' }] });
    await renderScreen(<CarCheck />);
    expect(screen.getByLabelText(/^Engine oil, /).props.accessibilityRole).toBe('link');
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThan(0);
  });
});

describe('CarPart', () => {
  it('STASH-CarPart-30 no id shows no error while the layout sends you to the list', async () => {
    car();
    params({});
    await renderScreen(<CarPart />);
    expect(screen.queryByText('This part is gone.')).toBeNull();
  });

  it('STASH-CarPart-01 an unknown part says it is gone', async () => {
    car();
    params({ id: 'Foo' });
    await renderScreen(<CarPart />);
    expect(screen.getByText('This part is gone.')).toBeTruthy();
  });

  it('STASH-CarPart-02 Full service opens the service history mode', async () => {
    const id = car();
    useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Full service' }] });
    params({ id: 'Full service' });
    await renderScreen(<CarPart />);
    expect(screen.getByText('Service history')).toBeTruthy();
    expect(screen.getByText('1 visit')).toBeTruthy();
  });

  it('STASH-CarPart-07 the intervals editor saves 10,000 km and 12 months and the status follows', async () => {
    const id = car(42_180);
    useCar.getState().addVisit({ vehicleId: id, date: day(-30), odometer: 37_000, jobs: [{ job: 'Engine oil' }] });
    params({ id: 'Engine oil' });
    await renderScreen(<CarPart />);
    expect(screen.getByText('820 km')).toBeTruthy();
    await fireEvent.press(screen.getByText('Intervals'));
    expect(await screen.findByText('Engine oil intervals')).toBeTruthy();
    expect(screen.queryByText('Change distance')).toBeNull();
    await fireEvent.press(screen.getByText('Distance'));
    await fireEvent.changeText(screen.getAllByLabelText('Change distance').find((n) => n.props.onChangeText) as never, '10000');
    await fireEvent.press(screen.getAllByText('Save').slice(-1)[0]);
    await fireEvent.press(screen.getByText('Intervals'));
    await fireEvent.press(await screen.findByText('Months'));
    await fireEvent.changeText(screen.getAllByLabelText('Change months').find((n) => n.props.onChangeText) as never, '12');
    await fireEvent.press(screen.getAllByText('Save').slice(-1)[0]);
    expect(useCar.getState().vehicles[0].intervals['Engine oil']).toEqual({ distance: 10_000, months: 12 });
    expect(await screen.findByText('4,820 km')).toBeTruthy();
  });

  it('STASH-CarPart-08 the Spec note is edited on this screen and saved on the vehicle', async () => {
    car();
    params({ id: 'Engine oil' });
    await renderScreen(<CarPart />);
    await fireEvent.press(screen.getByText('Spec'));
    await fireEvent.changeText(await screen.findByLabelText('Spec for Engine oil'), '5W-30');
    await fireEvent.press(screen.getAllByText('Save').slice(-1)[0]);
    expect(useCar.getState().vehicles[0].notes['Engine oil']).toBe('5W-30');
    expect(router.router.push).not.toHaveBeenCalled();
  });

  it('STASH-CarPart-15 deleting the latest visit recomputes the status and Undo restores it', async () => {
    const id = car(42_180);
    useCar.getState().addVisit({ vehicleId: id, date: day(-30), odometer: 37_000, jobs: [{ job: 'Engine oil' }] });
    useCar.getState().addVisit({ vehicleId: id, date: day(-2), odometer: 42_000, jobs: [{ job: 'Engine oil' }] });
    params({ id: 'Engine oil' });
    await renderScreen(<><CarPart /><ToastHost /></>);
    expect(screen.getByText('5,820 km')).toBeTruthy();
    await fireEvent.press(screen.getByText('Delete the latest visit'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    expect(await screen.findByText('820 km')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Undo'));
    expect(await screen.findByText('5,820 km')).toBeTruthy();
  });

  it('STASH-CarPart-08 a new vehicle shows no oil grade', async () => {
    car();
    params({ id: 'Engine oil' });
    await renderScreen(<CarPart />);
    expect(screen.queryByText(/5W-30/)).toBeNull();
    expect(screen.getByText('Not logged')).toBeTruthy();
  });

  it('STASH-CarPart-09 a visit with only a total shows Visit total, not a per-job price', async () => {
    const id = car();
    useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Engine oil' }, { job: 'Oil filter' }], total: { minor: 245_000, currency: 'INR' } });
    params({ id: 'Engine oil' });
    await renderScreen(<CarPart />);
    expect(screen.getByText(/Visit total/)).toBeTruthy();
  });

  it('STASH-CarPart-14 a bill shows its real file name, never Scanned', async () => {
    const id = car();
    useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Engine oil' }], bill: { id: 'b', path: 'media/car/b.pdf', kind: 'file', mime: 'application/pdf', bytes: 1, name: 'Maruti bill.pdf', createdAt: 0 } as never });
    params({ id: 'Engine oil' });
    await renderScreen(<CarPart />);
    expect(screen.getByText('Maruti bill.pdf')).toBeTruthy();
    expect(screen.queryByText(/Scanned/)).toBeNull();
  });

  it('STASH-CarPart-16 the hero shows km left and the History lists the visit', async () => {
    const id = car(42_180);
    useCar.getState().addVisit({ vehicleId: id, date: day(-60), odometer: 37_000, jobs: [{ job: 'Engine oil' }] });
    params({ id: 'Engine oil' });
    await renderScreen(<CarPart />);
    expect(screen.getByText('820 km')).toBeTruthy();
    expect(screen.getByText('History')).toBeTruthy();
  });
});

describe('CarLogAdd', () => {
  it('STASH-CarLogAdd-01 opened with Wipers only Wipers is picked', async () => {
    car();
    params({ part: 'Wipers' });
    await renderScreen(<CarLogAdd />);
    expect(screen.getByText(/1 picked/)).toBeTruthy();
  });

  it('STASH-CarLogAdd-03 Engine oil alone offers the Add oil filter too chip', async () => {
    car();
    params({ part: 'Engine oil' });
    await renderScreen(<CarLogAdd />);
    expect(screen.getByText(/1 picked/)).toBeTruthy();
    expect(screen.getByText('Add oil filter too')).toBeTruthy();
  });

  it('STASH-CarLogAdd-04 Full service picks oil and filter too by default, and unticking leaves them out', async () => {
    car(42_000);
    params({ part: 'Full service' });
    await renderScreen(<CarLogAdd />);
    expect(screen.getByText(/3 picked/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(useCar.getState().visits[0].jobs.map((j) => j.job).sort()).toEqual(['Engine oil', 'Full service', 'Oil filter']);
  });

  it('STASH-CarLogAdd-04 unticking oil and filter after Full service logs the service alone', async () => {
    car(42_000);
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Full service' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Engine oil' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Oil filter' }));
    await fireEvent.press(screen.getByText('Save'));
    expect(useCar.getState().visits[0].jobs.map((j) => j.job)).toEqual(['Full service']);
  });

  it('STASH-CarLogAdd-05 a date in the future is rejected and nothing is saved', async () => {
    car(42_000);
    params({ part: 'Wipers' });
    await renderScreen(<CarLogAdd />);
    queuePicked(wallDate(2026, 12, 11));
    await fireEvent.press(screen.getByLabelText(/^Date, /));
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('That date has not happened yet')).toBeTruthy();
    expect(useCar.getState().visits).toEqual([]);
  });

  it('STASH-CarLogAdd-07 a km below the last visit warns and saves only after confirm', async () => {
    const id = car(37_000);
    useCar.getState().addVisit({ vehicleId: id, date: day(-30), odometer: 37_000, jobs: [{ job: 'Wipers' }] });
    params({ part: 'Tyres' });
    await renderScreen(<CarLogAdd />);
    await fireEvent.changeText(screen.getByLabelText('Odometer'), '36000');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Lower than your last visit (37,000 km). Save it anyway?')).toBeTruthy();
    expect(useCar.getState().visits).toHaveLength(1);
    await fireEvent.press(screen.getByText('Save anyway'));
    expect(useCar.getState().visits).toHaveLength(2);
  });

  it('STASH-CarLogAdd-08 a km far above the latest reading asks Sure? first', async () => {
    car(42_180);
    params({ part: 'Tyres' });
    await renderScreen(<CarLogAdd />);
    await fireEvent.changeText(screen.getByLabelText('Odometer'), '60000');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('That is a big jump from 42,180 km. Sure?')).toBeTruthy();
    expect(useCar.getState().visits).toHaveLength(0);
    await fireEvent.press(screen.getByText('Save anyway'));
    expect(useCar.getState().visits).toHaveLength(1);
  });

  it('STASH-CarLogAdd-21 job chips announce their selected state and are at least 44 high', async () => {
    car();
    params({ part: 'Wipers' });
    await renderScreen(<CarLogAdd />);
    const chip = screen.getByRole('checkbox', { name: 'Wipers' });
    expect(chip.props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('checkbox', { name: 'Tyres' }).props.accessibilityState).toMatchObject({ checked: false });
    expect(StyleSheet.flatten(chip.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('STASH-CarLogAdd-02 editing a JPY total keeps whole yen', async () => {
    const id = car();
    const vid = useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Wipers' }], total: { minor: 1500, currency: 'JPY' } });
    params({ visitId: vid });
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(useCar.getState().visits[0].total).toEqual({ minor: 1500, currency: 'JPY' });
  });

  it('STASH-CarLogAdd-13 a bill picked from the cache is copied into app storage on save', async () => {
    const f = new File(Paths.cache, 'garage.pdf');
    f.create({ intermediates: true });
    f.write(new Uint8Array(70));
    queueDocuments({ canceled: false, assets: [{ uri: f.uri, name: 'garage.pdf', size: 70, mimeType: 'application/pdf' }] });
    car(42_000);
    params({ part: 'Wipers' });
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByText('Add bill'));
    expect(await screen.findByText('garage.pdf')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useCar.getState().visits).toHaveLength(1));
    const bill = useCar.getState().visits[0].bill;
    expect(bill?.path).toMatch(/^media\/car\//);
    expect(Object.keys(files()).some((k) => k.endsWith(bill?.path ?? '#'))).toBe(true);
  });

  it('STASH-CarLogAdd-16 saving with no job says Pick at least one job and stays', async () => {
    car();
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Pick at least one job')).toBeTruthy();
    expect(useCar.getState().visits).toEqual([]);
  });

  it('STASH-CarLogAdd-25 Save with no job and no odometer buzzes once, saves nothing and shows red lines', async () => {
    car(0);
    await renderScreen(<CarLogAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useCar.getState().visits).toEqual([]);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Pick at least one job').props.style).color).toBe('#b3261e');
    expect(flat(screen.getByText('Add the odometer').props.style).color).toBe('#b3261e');
  });

  it('STASH-CarLogAdd-02 edit mode has the Edit car work title, filled fields and a Delete', async () => {
    const id = car();
    const vid = useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Wipers' }], garage: 'Local' });
    params({ visitId: vid });
    await renderScreen(<CarLogAdd />);
    expect(screen.getByText('Edit car work')).toBeTruthy();
    expect(screen.getByDisplayValue('Local')).toBeTruthy();
    expect(screen.getByDisplayValue(/42,?000/)).toBeTruthy();
    expect(screen.getByText('Delete this visit')).toBeTruthy();
  });

  it('STASH-CarLogAdd-20 Delete in edit mode, confirmed, removes the visit and shows undo', async () => {
    const id = car();
    const vid = useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Wipers' }], garage: 'Local' });
    params({ visitId: vid });
    await renderScreen(<><CarLogAdd /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete this visit'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    expect(useCar.getState().visits[0].deletedAt).not.toBeNull();
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useCar.getState().visits[0].deletedAt).toBeNull();
  });

  it('STASH-CarLogAdd-06 Only the month saves approx', async () => {
    car(42_000);
    params({ part: 'Wipers' });
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Only the month' }));
    await fireEvent.press(screen.getByText('Save'));
    expect(useCar.getState().visits[0].approx).toBe(true);
  });

  it('STASH-CarLogAdd-12 an empty garage is left out, never saved as Garage', async () => {
    car(42_000);
    params({ part: 'Wipers' });
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByText('Save'));
    const v = useCar.getState().visits[0];
    expect(v.garage).toBeUndefined();
    expect(v.approx).toBeFalsy();
  });
});
