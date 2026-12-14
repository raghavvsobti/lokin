// Person: the birthday wish is one tap from the person's page.
import * as router from 'expo-router';
import { Linking } from 'react-native';

import Person from '@/app/Person';
import { empty, useSquad } from '@/features/squad/store';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00Z');
  useSquad.setState(empty());
  jest.clearAllMocks();
});

describe('Person birthday wish', () => {
  it('SQUAD-Wish-64 a person with a birthday offers the wish; tapping opens WhatsApp with it and marks it sent', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const id = useSquad.getState().addPerson({ name: 'Kuber Sharma', rel: 'Family', callAs: 'Kuber bhaiya', phone: '+919820012345', birthday: { d: 12, m: 11 } } as never);
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ id });
    await renderScreen(<Person />);
    expect(screen.getByText('Wish you a very happy birthday Kuber bhaiya. May God bless you always ❤️🥳')).toBeTruthy();
    await fireEvent.press(screen.getByText('Send a birthday wish'));
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(decodeURIComponent(String(open.mock.calls[0]![0]))).toContain('Kuber bhaiya');
    expect(useSquad.getState().people[0]!.wishedYear).toBe(2026);
  });

  it('SQUAD-Wish-65 no birthday, no wish row', async () => {
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend' } as never);
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ id });
    await renderScreen(<Person />);
    expect(screen.queryByText('Send a birthday wish')).toBeNull();
  });
});
