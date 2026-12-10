import * as SecureStore from 'expo-secure-store';

import '@/features';
import { registry } from '@/lib/registry';
import { useTestClock } from '../../../../test/clock';
import { blankMed, useMedicine } from '../../medicine/store';
import { MIRROR_KEY } from '../emergency';
import { flushMirror } from '../boot';
import { useGlow } from '../store';

const read = async () => JSON.parse((await SecureStore.getItemAsync(MIRROR_KEY)) ?? 'null') as { allergies: string[]; meds: string[] } | null;

beforeEach(async () => {
  registry.resetAll();
  useTestClock('2026-12-10T10:00:00', 'UTC');
  await flushMirror();
});

describe('lock screen card mirror (GLOW Emergency R7)', () => {
  it('GLOW-Emergency-19 the mirror follows a card save without the Emergency screen open', async () => {
    useGlow.getState().saveCard({ allergies: ['penicillin'], blood: 'O+' });
    await flushMirror();
    expect((await read())?.allergies).toEqual(['penicillin']);
  });

  it('a medicine added in MedAdd reaches the lock screen card', async () => {
    useGlow.getState().saveCard({ blood: 'O+' });
    useMedicine.getState().save({ ...blankMed(), name: 'Metformin', dose: '1 tablet', remindTimes: [480] });
    await flushMirror();
    expect((await read())?.meds).toEqual(['Metformin. 1 tablet']);
  });

  it('erasing the stores removes the mirror, so the lock screen shows no old card', async () => {
    useGlow.getState().saveCard({ allergies: ['penicillin'] });
    await flushMirror();
    registry.resetAll();
    await flushMirror();
    expect(await SecureStore.getItemAsync(MIRROR_KEY)).toBeNull();
  });
});
