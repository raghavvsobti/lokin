import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { saveAlarm } from '@/features/alarms/actions';
import { newAlarm, useAlarms } from '@/features/alarms/store';
import { useHabit, useHabits } from '@/features/habits/store';
import { ICONS, type HabitIcon, type Mode } from '@/features/habits/types';
import { daysCount, EVERY_DAY, type Days } from '@/features/today/dates';
import { Lead, TimeCard } from '@/features/today/parts';
import { back, go, path } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Chips, Group, Header, NameCard, NavBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/HabitAdd.dc.html. Add and edit. */

const PAUSE: readonly Exclude<Mode, 'Normal'>[] = ['Sick', 'Travel', 'Fasting', 'Holiday'];

export default function HabitAdd() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const h = useHabit(id);
  const add = useHabits((s) => s.add);
  const update = useHabits((s) => s.update);
  const remove = useHabits((s) => s.remove);
  const alarm = useAlarms((s) => s.alarms.find((a) => a.habitId === id && !!id));

  const [name, setName] = useState(h?.name ?? '');
  const [time, setTime] = useState(h?.time ?? 420);
  const [days, setDays] = useState<Days>(h?.days ?? [...EVERY_DAY]);
  const [pauseIn, setPauseIn] = useState<Mode[]>(h?.pauseIn ?? ['Sick', 'Travel']);
  const [counts, setCounts] = useState(h?.counts ?? true);
  const [icon, setIcon] = useState<HabitIcon>(h?.icon ?? 'Dumbbell');
  const [withAlarm, setWithAlarm] = useState(false);
  const [showPause, setShowPause] = useState(false);

  const ok = name.trim().length > 0 && days.some(Boolean);
  const save = async () => {
    if (!ok) return;
    const p = { name: name.trim(), short: name.trim().split(' ')[0], time, days, pauseIn, counts, icon };
    let hid = id;
    if (h) update(h.id, p);
    else hid = add(p);
    back('Routine');
    if (!h && withAlarm && hid) {
      await saveAlarm(newAlarm({ label: p.name, minutes: (time - 10 + 1440) % 1440, days, style: 'Notification', habitId: hid }));
    }
  };

  return (
    <Screen gap={12} header={<Header title={h ? 'Edit habit' : 'New habit'} sub={h ? h.name : 'Edit uses this screen too'} back={{ label: 'Cancel', to: 'Routine' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <NameCard label="Habit" value={name} onChangeText={setName} placeholder="Gym" bg={HERO.lime} multiline={false} />
      <TimeCard minutes={time} onMinutes={setTime} days={days} onDays={setDays}
        footer={<T size={15} color="sub" center style={{ marginTop: 10 }}>{`${daysCount(days)}. Rest days never break the streak.`}</T>} />
      <Group rows={[
        { lead: <Lead name="bell" />, title: 'Alarm', trail: h ? (alarm ? 'Edit' : 'Add') : withAlarm ? '10 min before' : 'Add', to: 'AlarmEdit',
          onPress: h ? () => go('AlarmEdit', alarm ? { id: alarm.id } : { habit: h.id }) : () => setWithAlarm((v) => !v) },
        { title: 'Pause in', trail: pauseIn.length ? PAUSE.filter((m) => pauseIn.includes(m)).join(', ') : 'Never', to: 'Modes', onPress: () => setShowPause((v) => !v) },
        { title: 'Counts toward day streak', trail: counts ? 'Yes' : 'No', onPress: () => setCounts((v) => !v) },
        { title: 'Icon', trail: icon, onPress: () => setIcon(ICONS[(ICONS.indexOf(icon) + 1) % ICONS.length]) },
      ]} />
      {showPause ? (
        <View style={{ gap: 8 }}>
          <Chips options={PAUSE} values={pauseIn.filter((m): m is Exclude<Mode, 'Normal'> => m !== 'Normal')} onToggle={(m) => setPauseIn((v) => (v.includes(m) ? v.filter((x) => x !== m) : [...v, m]))} />
          <T size={13} lh={18} color="sub" style={{ marginHorizontal: 4 }}>Days in these modes skip this habit. The streak waits for you.</T>
        </View>
      ) : null}
      {h ? <Btn kind="s" label="Delete habit" color="danger" onPress={() => { router.dismissTo(path('Routine') as never); remove(h.id); }} /> : null}
    </Screen>
  );
}
