import * as router from 'expo-router';

import AlarmEdit from '@/app/AlarmEdit';
import RemindEdit from '@/app/RemindEdit';
import { newAlarm, useAlarms, type Alarm } from '@/features/alarms/store';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen } from '../render';

const mockPreview = jest.fn();
const mockStop = jest.fn();
const mockSounds = jest.fn(async () => [
  { uri: 'content://a/1', name: 'Argon', kind: 'alarm' },
  { uri: 'content://r/2', name: 'Beat Plucker', kind: 'ringtone' },
]);
jest.mock('@/lib/notify', () => ({ ...jest.requireActual('@/lib/notify'), ownSounds: true, canPickSound: true, listSounds: () => mockSounds(), previewSound: (...a: unknown[]) => mockPreview(...a), stopPreview: () => mockStop() }));

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => { useTestClock('2026-12-10T09:00'); registry.resetAll(); jest.clearAllMocks(); });

describe('AlarmSound', () => {
  it('TODAY-AlarmSound-01 a tap plays the sound and saves it on this alarm only', async () => {
    const mk = (id: string) => ({ ...create<Alarm>({ ...newAlarm({ label: id, style: 'Alarm' }) } as never, 0), id });
    useAlarms.setState({ alarms: [mk('one'), mk('two')] });
    params({ id: 'one' });
    await renderScreen(<AlarmEdit />);
    expect(screen.getByText('Phone default')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Sound'));
    await settle();
    await fireEvent.press(await screen.findByText('Argon'));
    expect(mockPreview).toHaveBeenCalledWith('content://a/1', true);
    await settle();
    await fireEvent.press(screen.getByText('Save'));
    await settle();
    const [one, two] = useAlarms.getState().alarms;
    expect(one).toMatchObject({ sound: 'content://a/1', soundName: 'Argon' });
    expect(two!.sound).toBe('default');
  });

  it('TODAY-AlarmSound-02 a reminder has its own too, and a phone that shares nothing says so', async () => {
    mockSounds.mockResolvedValueOnce([]);
    params({});
    await renderScreen(<RemindEdit />);
    await fireEvent.press(await screen.findByText('Sound'));
    await settle();
    expect(screen.getByText('Your phone did not share its sounds. The default one rings.')).toBeTruthy();
  });
});
