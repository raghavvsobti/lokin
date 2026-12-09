import { useAccount } from '@/features/account/store';
import type { PingKind } from '@/lib/inbox';
import { usePings } from '@/lib/notify';
import { useSettings } from '@/lib/settings';
import { Group, Header, Icon, Note, Screen, Toggles } from '@/ui';

/** Artboard: design/screens/Pings.dc.html */

const ROWS: { kind: PingKind; title: string; sub: string }[] = [
  { kind: 'manifest', title: 'Manifest sessions', sub: 'At each time you set' },
  { kind: 'wish', title: 'Midnight wishes', sub: 'Birthdays at 12:00 am' },
  { kind: 'medicine', title: 'Medicine', sub: 'On time, every time' },
  { kind: 'water', title: 'Water', sub: 'Every 2 hours, 9 am to 9 pm' },
  { kind: 'streak', title: 'Habits and streak at risk', sub: '9 pm if something is left' },
  { kind: 'refill', title: 'Refill radar', sub: 'When something runs low' },
  { kind: 'sip', title: 'Sip check', sub: 'Before your last-cup time' },
  { kind: 'recap', title: 'The recap', sub: 'Sunday 8 pm and on the 1st' },
  { kind: 'squad', title: 'Squad check-ins', sub: 'When it is time to call' },
  { kind: 'cards', title: 'Flash cards', sub: 'Word drop at 8 am' },
];

/** '10:00 pm' -> '10 pm', '6:30 am' stays. */
const short = (t: string) => t.replace(':00', '');

export default function Pings() {
  const on = usePings((s) => s.on);
  const toggle = usePings((s) => s.toggle);
  const quietFrom = useSettings((s) => s.quietFrom);
  const quietTo = useSettings((s) => s.quietTo);
  const brief = useAccount((s) => s.briefTime);
  return (
    <Screen gap={12} header={<Header title="Pings" sub="You pick what buzzes" back={{ label: 'Settings', to: 'Settings' }} />}>
      <Toggles rows={ROWS.map((r) => ({ title: r.title, sub: r.sub, on: on[r.kind], onChange: () => toggle(r.kind) }))} />
      <Group rows={[
        { lead: <Icon name="moon" size={22} />, title: 'Quiet hours', sub: 'Medicine and wishes still ring', trail: `${short(quietFrom)} to ${short(quietTo)}`, to: 'AlarmEdit' },
        { lead: <Icon name="clock" size={22} />, title: 'Daily brief', sub: 'One summary instead of many', trail: brief, to: 'Brief' },
      ]} />
      <Note>Missed one? Everything lands in Notifications too.</Note>
    </Screen>
  );
}
