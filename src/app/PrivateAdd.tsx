import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ICON_LABEL, ICON_PATH, SUGGESTION_ICON, SUGGESTIONS, TRACKER_ICONS } from '@/features/private/icons';
import { cleanName, LIMIT_DEFAULT, NAME_MAX, usePrivate, type GoalKind } from '@/features/private/store';
import { GoalPicker, LimitStepper, PrivateFrame } from '@/features/private/ui';
import { back } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, EmptyState, Field, Header, Icon, Screen, T, toast } from '@/ui';

/** Artboard: design/screens/PrivateAdd.dc.html. Add a tracker, or edit one when an id is given. */

export default function PrivateAdd() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const found = usePrivate((s) => s.trackers.find((t) => t.id === id && t.deletedAt === null));
  if (id && !found) {
    return (
      <Screen tab="health" header={<Header title="Private log" back={{ label: 'Private log', to: 'PrivateLog' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('PrivateLog') }} />
      </Screen>
    );
  }
  return (
    <PrivateFrame title={found ? 'Edit tracker' : 'Add a tracker'} sub={found ? 'Rename it, change the goal or archive it' : 'Name it, pick an icon and a goal'}
      back={found ? { label: found.name, to: 'PrivateLog' } : { label: 'Private log', to: 'PrivateLog' }}>
      <Form id={found?.id} />
    </PrivateFrame>
  );
}

function Form({ id }: { id?: string }) {
  const { c } = useTheme();
  const t = usePrivate((s) => s.trackers.find((x) => x.id === id));
  const [name, setName] = useState(t?.name ?? '');
  const [icon, setIcon] = useState(t?.icon ?? 'dot');
  const [goal, setGoal] = useState<GoalKind>(t?.goal ?? 'track');
  const [limit, setLimit] = useState(t?.weeklyLimit ?? LIMIT_DEFAULT);
  const [asking, setAsking] = useState(false);
  const clean = cleanName(name);
  const ok = clean.length >= 1;

  const save = () => {
    if (!ok) return;
    const s = usePrivate.getState();
    if (t) {
      s.editTracker(t.id, { name: clean, icon, goal, weeklyLimit: limit });
      back('PrivateLog');
    } else {
      const made = s.addTracker({ name: clean, icon, goal, weeklyLimit: limit });
      toast(`Added ${made.name}`);
      back('PrivateLog');
    }
  };
  const archive = () => {
    if (!t) return;
    usePrivate.getState().archiveTracker(t.id, !t.archived);
    toast(t.archived ? 'Brought back' : 'Archived', { action: { label: 'Undo', onPress: () => usePrivate.getState().archiveTracker(t.id, t.archived) } });
    back('PrivateLog');
  };
  const remove = () => {
    if (!t) return;
    usePrivate.getState().removeTracker(t.id);
    setAsking(false);
    toast('Deleted', { action: { label: 'Undo', onPress: () => usePrivate.getState().restoreTracker(t.id) } });
    back('PrivateLog');
  };

  return (
    <>
      <T size={14} lh={19} color="sub">{`Pick a name only you will understand. Up to ${NAME_MAX} characters.`}</T>
      <Card padH={16} padV={12}>
        <T size={13} lh={18} color="sub">Name</T>
        <Field value={name} onChangeText={setName} maxLength={NAME_MAX} placeholder="Private log" accessibilityLabel="Name" style={{ minHeight: 44 }} />
      </Card>
      {!t ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SUGGESTIONS.map((s) => (
            <Pressable key={s} onPress={() => { setName(s); setIcon(SUGGESTION_ICON[s]); }} accessibilityRole="button" accessibilityLabel={`Use ${s}`}
              style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line, justifyContent: 'center' }}>
              <T size={15} lh={20}>{s}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      <T size={20} lh={25} w={600} title em={-0.01} style={{ marginHorizontal: 4, marginBottom: -4 }}>Icon</T>
      <Card padH={14} padV={14}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
          {TRACKER_ICONS.map((k) => {
            const on = k === icon;
            return (
              <Pressable key={k} onPress={() => setIcon(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={ICON_LABEL[k]}
                style={{ width: 48, height: 48, borderRadius: 16, borderWidth: 1.5, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.fill : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Icon d={ICON_PATH[k]} size={24} />
              </Pressable>
            );
          })}
        </View>
      </Card>
      <T size={20} lh={25} w={600} title em={-0.01} style={{ marginHorizontal: 4, marginBottom: -4 }}>Goal</T>
      <Card padH={16} padV={14} style={{ gap: 10 }}>
        <GoalPicker value={goal} onChange={setGoal} />
        {goal === 'cut' ? <LimitStepper value={limit} onChange={setLimit} /> : null}
      </Card>
      <Btn label={t ? 'Save' : 'Add tracker'} onPress={save} disabled={!ok} />
      {t ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label={t.archived ? 'Bring back' : 'Archive'} kind="s" onPress={archive} style={{ flex: 1 }} />
          <Btn label="Delete" kind="s" onPress={() => setAsking(true)} color={c.danger} style={{ flex: 1 }} />
        </View>
      ) : null}
      <ConfirmSheet open={asking} title={`Delete ${t?.name ?? ''}?`} body="Its log goes with it." confirmLabel="Delete" danger onConfirm={remove} onCancel={() => setAsking(false)} />
    </>
  );
}
