import People from '@/app/squad';
import Person from '@/app/Person';
import { seed, useSquad } from '@/features/squad/store';
import * as router from 'expo-router';
import { useTestClock } from '../clock';
import { renderScreen, screen, fireEvent } from '../render';

describe('People', () => {
  beforeEach(() => {
    useTestClock('2026-12-10T12:00:00Z');
    useSquad.setState(seed(Date.now()));
  });

  it('SQUAD-People-01 shows the birthday hero and who is overdue, from the store', async () => {
    await renderScreen(<People />);
    expect(screen.getByText('Rohan’s birthday')).toBeTruthy();
    expect(screen.getByText('Tonight at 12:00 am')).toBeTruthy();
    expect(screen.getByText('7 days late')).toBeTruthy();
  });

  it('SQUAD-People-02 shows a real empty state with no people', async () => {
    useSquad.setState({ people: [], calls: [] });
    await renderScreen(<People />);
    expect(screen.getByText('Nobody in your squad yet.')).toBeTruthy();
    expect(screen.queryByText('Don’t ghost them')).toBeNull();
  });

  it('SQUAD-Person-01 We spoke logs a call and the label updates', async () => {
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'seed:squad:asha' });
    await renderScreen(<Person />);
    expect(screen.getByText('Last spoke 21 days ago')).toBeTruthy();
    await fireEvent.press(screen.getByText('We spoke'));
    expect(screen.getByText('Last spoke today')).toBeTruthy();
  });

  it('SQUAD-Person-02 a missing person says so', async () => {
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'nope' });
    await renderScreen(<Person />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });
});
