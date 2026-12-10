import { View } from 'react-native';

import { formatTimeRange } from '@/lib/format';
import { setSettings, useSettings } from '@/lib/settings';
import { Btn, Sheet, T, TimeField, Toggles } from '@/ui';

/** "10 pm to 6 am", "Off" when the window is off or empty. */
export function quietLine(s: { quietOn: boolean; quietFromMin: number; quietToMin: number }): string {
  return s.quietOn && s.quietFromMin !== s.quietToMin ? formatTimeRange(s.quietFromMin, s.quietToMin) : 'Off';
}

/** The quiet hours editor: two real time pickers and an off switch. Same minute twice means off. */
export function QuietHoursSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const on = useSettings((s) => s.quietOn);
  const from = useSettings((s) => s.quietFromMin);
  const to = useSettings((s) => s.quietToMin);
  return (
    <Sheet open={open} onClose={onClose} title="Quiet hours">
      <Toggles rows={[{ title: 'Quiet hours', sub: 'Held back and counted when they end', on, onChange: (v) => setSettings({ quietOn: v }) }]} />
      <View style={{ gap: 4 }}>
        <TimeField label="From" value={from} onChange={(m) => setSettings({ quietFromMin: m })} minuteStep={5} />
        <TimeField label="To" value={to} onChange={(m) => setSettings({ quietToMin: m })} minuteStep={5} />
      </View>
      <T size={14} lh={19} color="sub">Medicine and wishes still ring. Everything else waits and shows up as one note when quiet hours end.</T>
      <Btn label="Done" onPress={onClose} />
    </Sheet>
  );
}
