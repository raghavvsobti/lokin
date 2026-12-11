import '@/features';
import { router } from 'expo-router';

import Salon from '@/app/Salon';
import SalonAdd from '@/app/SalonAdd';
import SalonVisit from '@/app/SalonVisit';
import { blankVisit, useSalon } from '@/features/salon/store';
import { registry } from '@/lib/registry';
import { fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

const params = (jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock }).useLocalSearchParams;

beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
  params.mockReturnValue({});
});

describe('Salon', () => {
  it('GLOW-Salon-01 empty: Not yet, the empty line and a Log a visit button', async () => {
    await renderScreen(<Salon />);
    expect(screen.getByText('Not yet')).toBeTruthy();
    expect(screen.getByText('No visits yet.')).toBeTruthy();
    expect(screen.getAllByText('Log a visit').length).toBeGreaterThan(0);
  });

  it('GLOW-SalonVisit-01 an unknown id shows the gone state, never another visit', async () => {
    useSalon.getState().save({ ...blankVisit('2026-12-01'), services: ['Fade'], place: 'Somewhere' });
    params.mockReturnValue({ id: 'zzz' });
    await renderScreen(<SalonVisit />);
    expect(screen.getByText('This visit is gone.')).toBeTruthy();
    expect(screen.queryByText(/Somewhere/)).toBeNull();
  });

  it('GLOW-SalonAdd-04 with no history the form starts with no services', async () => {
    await renderScreen(<SalonAdd />);
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
  });

  it('GLOW-SalonAdd-03 Save with no service says so and writes nothing', async () => {
    await renderScreen(<SalonAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Pick at least one service.')).toBeTruthy();
    expect(useSalon.getState().visits).toHaveLength(0);
  });

  it('GLOW-SalonAdd-14 Save with no service buzzes once and shows a red line that clears when a service is picked', async () => {
    await renderScreen(<SalonAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useSalon.getState().visits).toHaveLength(0);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Pick at least one service.').props.style).color).toBe('#b3261e');
    await fireEvent.press(screen.getByText('Haircut'));
    expect(screen.queryByText('Pick at least one service.')).toBeNull();
  });

  it('GLOW-SalonAdd-11 a new visit saves and replaces the form with the visit', async () => {
    await renderScreen(<SalonAdd />);
    await fireEvent.press(screen.getByText('Fade'));
    await fireEvent.press(screen.getByText('Save'));
    const v = useSalon.getState().visits[0];
    expect(v.services).toEqual(['Fade']);
    expect(router.replace).toHaveBeenCalledWith(expect.objectContaining({ params: { id: v.id } }));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('editing a visit saves and goes back to it, leaving no stale form behind', async () => {
    const v = useSalon.getState().save({ ...blankVisit('2026-12-01'), services: ['Fade'] });
    params.mockReturnValue({ id: v.id });
    await renderScreen(<SalonAdd />);
    await fireEvent.press(screen.getByText('Beard trim'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useSalon.getState().visits[0].services).toEqual(['Fade', 'Beard trim']);
    expect(router.back).toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});
