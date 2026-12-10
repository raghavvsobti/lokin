import '@/features/kids/selectors';
import { useState } from 'react';
import { View } from 'react-native';

import { KID_FLAG_OWNERS, bornLine, checkBirthYear, routineLine } from '@/features/kids/logic';
import { findKid, liveKids, switcherNames, useKids, type Kid } from '@/features/kids/store';
import { parseDay, dayKey, type Day } from '@/lib/time';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Avatar, Btn, Card, ConfirmSheet, DateField, EmptyState, Field, Group, Header, IconBtn, Labeled, Pills, Screen, Section, Sheet, T, toast } from '@/ui';
import { go } from '@/lib/routes';

/** Artboard: design/screens/Kids.dc.html. Kid profiles live inside the parent's account. */

type SheetMode = null | 'add' | 'rename';

function FlagRow({ title, on, owner, sub }: { title: string; on: boolean; owner: boolean; sub?: string }) {
  const { c } = useTheme();
  const state = on ? 'on' : 'off';
  return (
    <View
      accessible
      accessibilityLabel={`${title}, ${state}`}
      accessibilityState={{ disabled: !owner }}
      style={{ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: c.line }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{title}</T>
        {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
      </View>
      <T size={15} lh={20} color="sub">{on ? 'On' : 'Off'}</T>
    </View>
  );
}

/** Add a kid, or rename one. The kid's name is required. */
function KidSheet({ mode, kid, onClose }: { mode: Exclude<SheetMode, null>; kid?: Kid; onClose: () => void }) {
  const thisYear = Number(dayKey().slice(0, 4));
  const [name, setName] = useState(kid?.name ?? '');
  const [year, setYear] = useState(kid?.birthYear ? String(kid.birthYear) : '');
  const [birthday, setBirthday] = useState<Day | null>(null);
  const [error, setError] = useState('');
  const adding = mode === 'add';

  const pick = (d: Day) => {
    setBirthday(d);
    const y = Number(d.slice(0, 4));
    if (!year && y >= thisYear - 30) setYear(String(y));
  };
  const save = () => {
    if (!name.trim()) return setError('Add a name first.');
    const checked = checkBirthYear(adding ? year : String(kid?.birthYear ?? ''), thisYear);
    if (!checked.ok) return setError(checked.error);
    const dm = birthday ? { d: parseDay(birthday).d, m: parseDay(birthday).m - 1 } : undefined;
    try {
      if (adding) useKids.getState().addKid({ name, birthYear: checked.year, birthday: dm });
      else if (kid) useKids.getState().updateKid(kid.id, { name: name.trim() });
    } catch {
      return toast("Couldn't save. Try again.");
    }
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={adding ? 'Add a kid' : 'Rename'}>
      <Labeled label="Name">
        <Field value={name} onChangeText={(t: string) => { setName(t); setError(''); }} placeholder="Name" accessibilityLabel="Name" autoFocus multiline />
      </Labeled>
      {adding ? (
        <>
          <Labeled label="Birth year">
            <Field value={year} onChangeText={(t: string) => { setYear(t.replace(/\D/g, '').slice(0, 4)); setError(''); }} placeholder="Optional" accessibilityLabel="Birth year" keyboardType="number-pad" />
          </Labeled>
          <DateField label="Birthday" value={birthday} onChange={pick} max={dayKey()} placeholder="Optional" onClear={() => setBirthday(null)} />
        </>
      ) : null}
      {error ? <T size={15} lh={20} w={600} accessibilityLiveRegion="polite">{error}</T> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Cancel" kind="s" onPress={onClose} style={{ flex: 1 }} />
        <Btn label={adding ? 'Add kid' : 'Save'} onPress={save} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

export default function Kids() {
  const all = useKids((s) => s.kids);
  const kids = liveKids({ kids: all });
  const [pickedId, setPickedId] = useState<string | undefined>();
  const [sheet, setSheet] = useState<SheetMode>(null);
  const [confirm, setConfirm] = useState(false);
  const kid = findKid({ kids }, pickedId) ?? kids[0];
  const decks = useStat('kids.decks', kid?.id ?? '') ?? [];

  const header = (
    <Header title="Kids" sub="Lives inside your account" back={{ label: 'Settings', to: 'Settings' }}
      right={kid ? <IconBtn icon="plus" label="Add kid" onPress={() => setSheet('add')} /> : undefined} />
  );

  if (!kid) {
    return (
      <Screen tab="today" header={header}>
        <EmptyState icon="people" title="No kids yet." body="Kid profiles live inside your account. They get flash cards and a routine, nothing else." action={{ label: 'Add a kid', onPress: () => setSheet('add') }} />
        {sheet ? <KidSheet mode={sheet} onClose={() => setSheet(null)} /> : null}
      </Screen>
    );
  }

  const names = switcherNames(kids);
  const del = () => {
    const { deleteKid, restoreKid } = useKids.getState();
    deleteKid(kid.id);
    setConfirm(false);
    setPickedId(undefined);
    toast(`Deleted ${kid.name}.`, { action: { label: 'Undo', onPress: () => restoreKid(kid.id) } });
  };
  const born = bornLine(kid.birthYear);

  return (
    <Screen tab="today" header={header}>
      {kids.length > 1 ? (
        <Pills options={names} value={names[kids.indexOf(kid)]!} onChange={(n) => setPickedId(kids[names.indexOf(n)]?.id)} wrap />
      ) : null}
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Avatar initial={kid.name.trim().slice(0, 1).toUpperCase()} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} lh={25} w={600}>{kid.name}</T>
            <T size={15} lh={20} color="sub">{born ? `${born}. No Google login` : 'No Google login'}</T>
          </View>
        </View>
      </Card>
      <Card padH={16} padV={2}>
        <FlagRow title="Flash cards" on={kid.flashCards} owner={KID_FLAG_OWNERS.flashCards} sub={KID_FLAG_OWNERS.flashCards ? undefined : 'Coming soon'} />
        <FlagRow title="Daily routine" on={kid.routine} owner={KID_FLAG_OWNERS.routine} sub={KID_FLAG_OWNERS.routine ? routineLine(kid.routineSteps) : 'Coming soon'} />
        <FlagRow title="Location sharing" on={false} owner={false} sub="Always off for kids" />
        <FlagRow title="Medicine tips" on={false} owner={false} sub="Always off for kids" />
      </Card>
      {decks.length ? <Section title="Card decks" /> : null}
      {decks.length ? (
        <Group rows={decks.map((d) => ({ key: d.id, title: d.name, sub: `${d.cards} ${d.cards === 1 ? 'card' : 'cards'}`, to: 'Cards' }))} />
      ) : null}
      <Btn label="Make a card" onPress={() => go('CardAdd', { kidId: kid.id })} />
      <Section title="Profile" />
      <Group rows={[
        { title: 'Rename', onPress: () => setSheet('rename') },
        { title: 'Delete kid', onPress: () => setConfirm(true) },
      ]} />
      <ConfirmSheet open={confirm} title={`Delete ${kid.name}?`} body="Their profile goes. Cards you made stay on Brain." confirmLabel="Delete" danger onConfirm={del} onCancel={() => setConfirm(false)} />
      {sheet ? <KidSheet mode={sheet} kid={kid} onClose={() => setSheet(null)} /> : null}
    </Screen>
  );
}
