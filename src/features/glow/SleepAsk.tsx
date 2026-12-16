import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Btn, Pills, Sheet, T, TextBtn, toast } from '@/ui';

import { sleepThanks } from './sleepAsk';
import { useGlow, type SleepFeel } from './store';

const FEELS: readonly SleepFeel[] = ['Rough', 'Okay', 'Great'];
const hm = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

/** Asked right after the wake-up habit is ticked: how long, and how it felt. Saves to Recharge. */
export function SleepAsk({ open, day, guess, onClose }: { open: boolean; day: string; /** First guess in minutes. */ guess: number; onClose: () => void }) {
  const [min, setMin] = useState(guess);
  const [feel, setFeel] = useState<SleepFeel | ''>('');
  useEffect(() => { if (open) { setMin(guess); setFeel(''); } }, [open, guess]);
  const save = () => {
    useGlow.getState().logSleep(day, min, feel || null);
    toast(sleepThanks(min), { action: { label: 'Undo', onPress: () => useGlow.getState().logSleep(day, null, null) } });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="How did you sleep?">
      <T size={15} lh={21} color="sub">Last night goes into Recharge. Change the time if my guess is off.</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Btn kind="s" label="− 15m" onPress={() => setMin((m) => Math.max(0, m - 15))} style={{ minWidth: 76 }} />
        <T size={40} lh={46} w={800} title accessibilityLiveRegion="polite" style={{ flexShrink: 1, textAlign: 'center' }}>{hm(min)}</T>
        <Btn kind="s" label="+ 15m" onPress={() => setMin((m) => Math.min(16 * 60, m + 15))} style={{ minWidth: 76 }} />
      </View>
      <Pills options={['5h', '6h', '7h', '8h', '9h']} value={min % 60 === 0 && min >= 300 && min <= 540 ? `${min / 60}h` : ''} onChange={(v) => setMin(parseInt(v, 10) * 60)} />
      <T w={600}>How do you feel?</T>
      <Pills options={FEELS} value={feel as SleepFeel} onChange={(v) => setFeel(v)} />
      <Btn label="Save sleep" onPress={save} />
      <TextBtn label="Not now" onPress={onClose} />
    </Sheet>
  );
}
