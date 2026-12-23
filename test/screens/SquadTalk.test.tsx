// Squad: calls and texts read from the phone, notes after a call, and "Add to Squad?" for new people.
import * as router from 'expo-router';

import '@/features';
import Person from '@/app/Person';
import People from '@/app/squad';
import { empty, useSquad } from '@/features/squad/store';
import { go } from '@/lib/routes';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('@/features/squad/talk', () => ({ ...jest.requireActual('@/features/squad/talk'), canTrack: true, syncTalk: jest.fn(async () => {}) }));
jest.mock('@/lib/routes', () => ({ ...jest.requireActual('@/lib/routes'), go: jest.fn() }));

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useTestClock('2026-12-18T20:00:00', 'Asia/Dubai');
  useSquad.setState(empty());
  useSettings.setState({ onboarded: true });
  jest.clearAllMocks();
});

describe('call and text log', () => {
  it('SQUAD-TALK-01 a phone call shows its app and length, and the notification opens its note', async () => {
    const at = Date.now() - 3600e3;
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', pronoun: 'her' } as never);
    useSquad.getState().addAuto({ calls: [{ key: 'whatsapp:1', personId: id, at, app: 'whatsapp', durationSec: 840 }], texts: [{ key: 't1', personId: id, at, app: 'whatsapp' }], suggestions: [] });
    params({ id, call: 'whatsapp:1' });
    await renderScreen(<Person />);
    expect(screen.getAllByText('WhatsApp call, 14 min').length).toBeGreaterThan(0);
    expect(screen.getByText('She texted you last today')).toBeTruthy();
    await waitFor(() => expect(screen.getByLabelText('Note for this call')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('Note for this call'), 'Talked about the Dubai weekend');
    await fireEvent.press(screen.getByText('Save note'));
    expect(useSquad.getState().calls[0]!.note).toBe('Talked about the Dubai weekend');
  });

  it('SQUAD-TALK-02 a call logged by hand keeps its Remove row', async () => {
    const id = useSquad.getState().addPerson({ name: 'Kabir', rel: 'Friend' } as never, { spokeRecently: true });
    params({ id });
    await renderScreen(<Person />);
    expect(screen.getByText('Logged by you')).toBeTruthy();
    expect(screen.getByText('Remove')).toBeTruthy();
  });

  it('SQUAD-TALK-03 a new contact you spoke with is offered, and Add to Squad adds them with the call', async () => {
    useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend' } as never);
    useSquad.getState().addAuto({ calls: [], texts: [], suggestions: [{ key: 'p:550001111', name: 'Rohit Sharma', phone: '+971550001111', at: Date.now() - 3600e3, durationSec: 360, app: 'phone' }] });
    params({});
    await renderScreen(<People />);
    expect(screen.getByText('You spoke with Rohit Sharma')).toBeTruthy();
    expect(screen.getByLabelText(/^Call and text log, /)).toBeTruthy();
    await fireEvent.press(screen.getByText('Add to Squad'));
    const rohit = useSquad.getState().people.find((p) => p.name === 'Rohit Sharma');
    expect(rohit?.phone).toBe('+971550001111');
    expect(useSquad.getState().calls.find((c) => c.personId === rohit?.id)).toMatchObject({ app: 'phone', durationSec: 360 });
    expect(go).toHaveBeenCalledWith('Person', { id: rohit?.id });
    expect(screen.queryByText('You spoke with Rohit Sharma')).toBeNull();
  });

  it('SQUAD-TALK-04 Not now hides the card for good', async () => {
    useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend' } as never);
    useSquad.getState().addAuto({ calls: [], texts: [], suggestions: [{ key: 'n:rohit', name: 'Rohit', at: Date.now() - 3600e3, durationSec: 120, app: 'whatsapp' }] });
    params({});
    await renderScreen(<People />);
    await fireEvent.press(screen.getByText('Not now'));
    expect(screen.queryByText('You spoke with Rohit')).toBeNull();
    expect(useSquad.getState().suggestSkips).toEqual(['n:rohit']);
  });
});
