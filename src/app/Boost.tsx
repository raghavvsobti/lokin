import '@/features';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { another, boostsOn, LINES, PER_DAY, planBoosts } from '@/features/boost/logic';
import { useBoost } from '@/features/boost/store';
import { formatTime } from '@/lib/format';
import { usePings } from '@/lib/notify';
import { requestNotifyPermission, useNotifyStatus } from '@/lib/notify/permissions';
import { dayKey, minOf, useDayKey, useNow } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Card, Header, Hero, Note, Pills, Screen, Section, T, TimeField, Toggles } from '@/ui';

/** Artboard: design/screens/Boost.dc.html */

const COUNT = PER_DAY.map((n) => `${n} a day`);

export default function Boost() {
  const p = useLocalSearchParams<{ line?: string }>();
  const day = useDayKey();
  const nowMs = useNow();
  const s = useBoost();
  const fromPing = Number(p.line);
  const first = Number.isInteger(fromPing) && fromPing >= 0 && fromPing < LINES.length ? fromPing : (boostsOn({ ...s, on: true }, day)[0]?.line ?? 0);
  const [line, setLine] = useState(first);
  const pingOn = usePings((x) => x.on.boost !== false);
  const perm = useNotifyStatus().permission;
  const [denied, setDenied] = useState(false);

  const nextBoost = planBoosts(s, nowMs)[0];

  const toggle = async (on: boolean) => {
    s.setCfg({ on });
    if (on && perm !== 'granted') setDenied((await requestNotifyPermission().catch(() => 'denied' as const)) !== 'granted');
    else setDenied(false);
  };

  return (
    <Screen header={<Header title="Daily boost" sub="A line to keep you going" back={{ label: 'Today', to: 'Main' }} />} gap={16}>
      <Hero bg={HERO.butter} pad={24}>
        <T size={28} lh={34} w={800} title>{LINES[line]}</T>
      </Hero>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Btn label="Another one" onPress={() => setLine((l) => another(l))} style={{ flexGrow: 1, minWidth: 140 }} />
        <Btn label="Share" kind="s" onPress={() => { void Share.share({ message: LINES[line]! }).catch(() => undefined); }} style={{ flexGrow: 1, minWidth: 140 }} />
      </View>

      <Section title="Pings" />
      <Toggles rows={[{ title: 'Send me a boost', sub: s.on ? `${s.perDay} a day at random times, ${formatTime(s.start)} to ${formatTime(s.end)}` : 'Off', on: s.on, onChange: (v) => { void toggle(v); } }]} />
      {s.on ? (
        <Card padH={16} padV={12}>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>How many</T>
          <Pills options={COUNT} value={`${s.perDay} a day`} onChange={(v) => s.setCfg({ perDay: parseInt(v, 10) })} wrap />
          <TimeField label="From" value={s.start} onChange={(m) => s.setCfg({ start: m })} minuteStep={15} />
          <TimeField label="Until" value={s.end} onChange={(m) => s.setCfg({ end: m })} minuteStep={15} />
          {s.end <= s.start ? <T size={14} lh={19} color="danger" style={{ marginTop: 8 }}>Until must be later than From, or nothing will ring.</T> : null}
          {!pingOn ? <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>Daily boost is off in Pings.</T> : null}
          {denied || perm === 'denied' || perm === 'blocked' ? <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>Notifications are off, so boosts will not arrive.</T> : null}
        </Card>
      ) : null}
      {s.on && nextBoost ? <Note>{`Next boost: ${nextBoost.day === dayKey(nowMs) ? 'today' : 'tomorrow'} around ${formatTime(minOf(nextBoost.at))}.`}</Note> : null}
    </Screen>
  );
}
