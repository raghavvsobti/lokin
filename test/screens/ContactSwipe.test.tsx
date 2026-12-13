import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
import * as Contacts from 'expo-contacts/legacy';

import ContactSwipe from '@/app/ContactSwipe';
import { useSquad } from '@/features/squad/store';
import { live } from '@/lib/record';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

const C = Contacts as unknown as { requestPermissionsAsync: jest.Mock; getContactsAsync: jest.Mock };

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-13T20:00:00', 'Asia/Dubai');
  C.getContactsAsync.mockClear();
  C.requestPermissionsAsync.mockResolvedValue({ granted: true, status: 'granted' });
  C.getContactsAsync.mockResolvedValue({ data: [
    { id: 'c1', name: 'Kuber Sharma', phoneNumbers: [{ label: 'mobile', number: '+971 50 123 4567' }], birthday: { day: 14, month: 2 } },
    { id: 'c2', name: 'Asha', phoneNumbers: [{ number: '+971 50 999 0000' }] },
    { id: 'c3', name: 'Zara' },
  ] });
});
afterEach(() => C.requestPermissionsAsync.mockResolvedValue({ granted: false, status: 'denied' }));

// The clock is fake, so the throw animation is stepped forward by hand.
const flush = () => act(async () => { jest.advanceTimersByTime(600); await Promise.resolve(); });

describe('Add from contacts', () => {
  it('SQUAD-Swipe-10 Add to squad saves the person on top with the picked tab, number and birthday', async () => {
    await renderScreen(<><ContactSwipe /><ToastHost /></>);
    await waitFor(() => expect(screen.getByText('Kuber Sharma')).toBeTruthy());
    expect(screen.getByText('3 people to go')).toBeTruthy();
    await fireEvent.press(screen.getByText('Family'));
    await fireEvent.press(screen.getByText('Add to squad'));
    await flush();
    const p = live(useSquad.getState().people).find((x) => x.name === 'Kuber Sharma')!;
    expect(p).toMatchObject({ rel: 'Family', contactId: 'c1', phone: '+971501234567', birthday: { d: 14, m: 2 } });
    expect(await screen.findByText('Kuber joined your squad.')).toBeTruthy();
    expect(screen.getByText('2 people to go')).toBeTruthy();
  });

  it('SQUAD-Swipe-11 Skip keeps them out for good, and Undo brings them back', async () => {
    await renderScreen(<><ContactSwipe /><ToastHost /></>);
    await waitFor(() => expect(screen.getByText('Kuber Sharma')).toBeTruthy());
    await fireEvent.press(screen.getByText('Skip'));
    await flush();
    expect(useSquad.getState().contactSkips).toEqual(['c1']);
    expect(screen.getAllByText('Asha').length).toBeGreaterThan(0);
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useSquad.getState().contactSkips).toEqual([]);
  });

  it('SQUAD-Swipe-12 the swipe gestures map to the same choices for a screen reader', async () => {
    await renderScreen(<ContactSwipe />);
    const deck = await screen.findByLabelText('Kuber Sharma. Swipe right to add, left to skip');
    // The pan handlers on the card make the test library skip the event, so the handler is called as TalkBack would.
    await act(async () => { deck.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }); });
    await flush();
    await waitFor(() => expect(live(useSquad.getState().people).map((p) => p.name)).toEqual(['Kuber Sharma']));
  });

  it('SQUAD-Swipe-13 no permission says why and offers settings; nothing is read', async () => {
    C.requestPermissionsAsync.mockResolvedValue({ granted: false, status: 'denied' });
    await renderScreen(<ContactSwipe />);
    expect(await screen.findByText("lokin can't see your contacts.")).toBeTruthy();
    expect(C.getContactsAsync).not.toHaveBeenCalled();
  });

  it('SQUAD-Swipe-14 when everyone is done it says so', async () => {
    C.getContactsAsync.mockResolvedValue({ data: [{ id: 'c9', name: 'Solo' }] });
    useSquad.getState().skipContact('c9');
    await renderScreen(<ContactSwipe />);
    expect(await screen.findByText("That's everyone.")).toBeTruthy();
  });
});
