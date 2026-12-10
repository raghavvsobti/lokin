import * as router from 'expo-router';
import CarCheck from '@/app/CarCheck';
import CarPart from '@/app/CarPart';
import CarLogAdd from '@/app/CarLogAdd';
import { empty, useCar } from '@/features/car/store';
import { empty as homeEmpty, useHome } from '@/features/home/store';
import { dayKey, type Day } from '@/lib/time';
import { setLocale } from '../mocks';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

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
});

describe('CarCheck', () => {
  it('STASH-CarCheck-01 a fresh install shows Add your car, no parts and no Swift', async () => {
    await renderScreen(<CarCheck />);
    expect(screen.getByText('Add your car')).toBeTruthy();
    expect(screen.getByText('Tell lokin the car and km. It works out what is due.')).toBeTruthy();
    expect(screen.queryByText('Swift')).toBeNull();
    expect(screen.queryByText('Engine oil')).toBeNull();
  });

  it('STASH-CarCheck-06 a vehicle with no logs says Nothing logged yet, never All caught up', async () => {
    car();
    await renderScreen(<CarCheck />);
    expect(screen.getAllByText('Nothing logged yet').length).toBeGreaterThan(0);
    expect(screen.queryByText('All caught up')).toBeNull();
  });

  it('STASH-CarCheck-12 STASH-CarCheck-14 a part never logged says Not logged yet with no bar, and history says Nothing logged yet', async () => {
    car();
    await renderScreen(<CarCheck />);
    expect(screen.getAllByText('Not logged yet').length).toBe(7);
    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
    expect(screen.getAllByText('Nothing logged yet').length).toBeGreaterThan(0);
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

  it('STASH-CarLogAdd-16 saving with no job says Pick at least one job and stays', async () => {
    car();
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Pick at least one job')).toBeTruthy();
    expect(useCar.getState().visits).toEqual([]);
  });

  it('STASH-CarLogAdd-02 STASH-CarLogAdd-20 edit mode has the Edit car work title and a Delete that removes the visit', async () => {
    const id = car();
    const vid = useCar.getState().addVisit({ vehicleId: id, date: day(-5), odometer: 42_000, jobs: [{ job: 'Wipers' }], garage: 'Local' });
    params({ visitId: vid });
    await renderScreen(<CarLogAdd />);
    expect(screen.getByText('Edit car work')).toBeTruthy();
    await fireEvent.press(screen.getByText('Delete this visit'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    expect(useCar.getState().visits[0].deletedAt).not.toBeNull();
  });

  it('STASH-CarLogAdd-06 STASH-CarLogAdd-12 only the month saves approx, and an empty garage is left out', async () => {
    car(42_000);
    params({ part: 'Wipers' });
    await renderScreen(<CarLogAdd />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Only the month' }));
    await fireEvent.press(screen.getByText('Save'));
    const v = useCar.getState().visits[0];
    expect(v.approx).toBe(true);
    expect(v.garage).toBeUndefined();
  });
});
