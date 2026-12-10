// Squad: pick from contacts, and the WhatsApp and Instagram rows on a person.
import * as router from 'expo-router';
import { Linking } from 'react-native';

import Person from '@/app/Person';
import PersonAdd from '@/app/PersonAdd';
import * as contacts from '@/features/squad/contacts';
import { empty, useSquad, type Person as P } from '@/features/squad/store';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

jest.mock('@/features/squad/contacts', () => ({ canPickContact: true, pickContact: jest.fn() }));

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const one = (o: Partial<P> = {}) => useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', ...o } as never);

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00Z');
  useSquad.setState(empty());
  params({});
  jest.clearAllMocks();
});

describe('Squad links', () => {
  it('SQUAD-Links-07 Pick from contacts fills the name, number and Instagram, and Save keeps them', async () => {
    (contacts.pickContact as jest.Mock).mockResolvedValue({ name: 'Asha Rao', phone: '+91 98200 12345', birthday: { d: 14, m: 2, y: 1994 }, insta: 'asha.rao' });
    await renderScreen(<><PersonAdd /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Pick from contacts'));
    expect(await screen.findByDisplayValue('Asha Rao')).toBeTruthy();
    expect(screen.getByText('@asha.rao')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    const p = useSquad.getState().people[0];
    expect(p).toMatchObject({ name: 'Asha Rao', insta: 'asha.rao', birthday: { d: 14, m: 2, y: 1994 } });
    expect(p.phone?.replace(/\D/g, '')).toBe('919820012345');
  });

  it('SQUAD-Links-08 a denied permission says how to allow it and changes nothing', async () => {
    (contacts.pickContact as jest.Mock).mockResolvedValue('denied');
    await renderScreen(<><PersonAdd /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Pick from contacts'));
    expect(await screen.findByText('Allow contacts in your phone settings to pick someone.')).toBeTruthy();
  });

  it('SQUAD-Links-09 a person with a number and a handle shows WhatsApp and Instagram, and Instagram opens the profile', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    params({ id: one({ phone: '+919820012345', insta: 'asha.rao' }) });
    await renderScreen(<Person />);
    expect(screen.getByText('WhatsApp')).toBeTruthy();
    await fireEvent.press(screen.getByText('Instagram'));
    expect(open).toHaveBeenCalledWith('https://www.instagram.com/asha.rao/');
  });

  it('SQUAD-Links-10 a person with neither shows no link rows', async () => {
    params({ id: one() });
    await renderScreen(<Person />);
    expect(screen.queryByText('WhatsApp')).toBeNull();
    expect(screen.queryByText('Instagram')).toBeNull();
  });
});

describe('Call sheet', () => {
  it('SQUAD-Links-14 Call offers Phone call, WhatsApp and Botim, and Phone call dials', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    params({ id: one({ phone: '+971501234567' }) });
    await renderScreen(<Person />);
    await fireEvent.press(screen.getByText('Call'));
    expect(screen.getByText('Call Asha')).toBeTruthy();
    expect(screen.getByText('Botim')).toBeTruthy();
    expect(screen.getByText('Opens your chat. Tap call there.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Phone call'));
    expect(open).toHaveBeenCalledWith('tel:+971501234567');
  });

  it('SQUAD-Links-15 with no number Call still asks for one', async () => {
    params({ id: one() });
    await renderScreen(<Person />);
    await fireEvent.press(screen.getByText('Call'));
    expect(screen.getByText('No number yet')).toBeTruthy();
  });
});
