import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { GLOW_ICONS } from '@/features/glow/parts';
import { PillTray } from '@/features/glow/PillTray';
import { Rise } from '@/features/glow/fx';
import { logDose } from '@/features/medicine/actions';
import { dosesOn, live, purposeAfterFor, sectionOf, takenText, trailOf } from '@/features/medicine/logic';
import { useMedicine, type Med } from '@/features/medicine/store';
import { formatDay } from '@/lib/format';
import { usePings } from '@/lib/notify';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, EmptyState, Group, Sheet, Header, Icon, IconBtn, Note, Screen, Section, T } from '@/ui';
import { rowMain, rowTrail, rowWrap } from '@/features/fx/rowfit';

/** Artboard: design/screens/Medicine.dc.html. Safety rules HS-1 to HS-9 bind this screen. */

const pill = <Icon d={GLOW_ICONS.pill} size={22} />;

type Item = { k: 'head'; title: string } | { k: 'row'; med: Med; detail: string; trail: string; first: boolean; last: boolean };

/** One medicine in a section. The rows of a section share a card: the first rounds the top, the last the bottom. */
function MedRow({ item }: { item: Extract<Item, { k: 'row' }> }) {
  const { c } = useTheme();
  const { med: m, detail, trail } = item;
  return (
    <Pressable onPress={() => go('MedAdd', { id: m.id })} accessibilityRole="button" accessibilityLabel={`${m.name}. ${detail}. ${trail}`}
      style={({ pressed }) => [{
        ...rowWrap, minHeight: 50, paddingVertical: 8, paddingHorizontal: 16, backgroundColor: c.card,
        borderTopWidth: item.first ? 0 : 1, borderTopColor: c.line,
        borderTopLeftRadius: item.first ? 22 : 0, borderTopRightRadius: item.first ? 22 : 0,
        borderBottomLeftRadius: item.last ? 22 : 0, borderBottomRightRadius: item.last ? 22 : 0,
      }, pressed && { opacity: 0.6 }]}>
      {pill}
      <View style={rowMain}>
        <T lh={22}>{m.name}</T>
        {detail ? <T size={14} lh={19} color="sub">{detail}</T> : null}
      </View>
      <View style={rowTrail}>
        <T size={15} lh={20} color="sub" style={{ flexShrink: 1, textAlign: 'right' }}>{trail}</T>
        <Icon name="go" size={18} color="sub" />
      </View>
    </Pressable>
  );
}

export default function Medicine() {
  const day = useDayKey();
  const meds = live(useMedicine((s) => s.meds));
  const doses = useMedicine((s) => s.doses);
  const pingsOn = usePings((s) => s.on.medicine !== false);

  const sub = (m: Med): string => {
    const parts: string[] = [];
    if (m.prescribed && m.course && m.course.endsOn < day) parts.push(`Course ended ${formatDay(m.course.endsOn, 'short')}`);
    else if (m.prescribed) parts.push(`Prescribed${m.when ? `. ${m.when}` : ''}`);
    else if (m.purpose.trim()) parts.push(`For ${purposeAfterFor(m.purpose.trim())}`);
    if (m.stock !== null && sectionOf(m, day) === 'replace') parts.push(`${m.stock} left`);
    const taken = dosesOn(doses, m.id, day);
    if (taken.length) parts.push(`Taken ${takenText(taken[taken.length - 1].at).replace(/^Taken /, '')}`);
    if (!pingsOn && m.remindTimes.length) parts.push('Reminders are off');
    return parts.join('. ');
  };
  const tray = meds.filter((m) => m.remindTimes.length || dosesOn(doses, m.id, day).length).slice(0, 8).map((m) => ({ id: m.id, name: m.name, taken: dosesOn(doses, m.id, day).length > 0 }));
  // Stored medicine, for the day you need it: one sheet away, never a daily list.
  const others = meds.filter((m) => !tray.some((t) => t.id === m.id) && sectionOf(m, day) !== 'replace');
  const [pick, setPick] = useState(false);
  const by = (s: 'replace' | 'low' | 'fine') => meds.filter((m) => sectionOf(m, day) === s);
  // One flat list of headings and rows, so a FlatList can mount a window of a long cabinet (GLOW-Medicine-13).
  const items: Item[] = [];
  for (const [title, list] of [['Use or replace', by('replace')], ['Running low', by('low')], ['In date', by('fine')]] as const) {
    if (!list.length) continue;
    items.push({ k: 'head', title });
    list.forEach((m, i) => items.push({ k: 'row', med: m, detail: sub(m), trail: trailOf(m, day), first: i === 0, last: i === list.length - 1 }));
  }
  return (
    <Screen tab="health" scroll={false} gap={0}
      header={<Header title="Med kit" sub={`${meds.length} in your cabinet`} back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Add medicine" to="MedAdd" />} />}>
      <FlatList
        data={items}
        keyExtractor={(it) => (it.k === 'head' ? `h:${it.title}` : it.med.id)}
        renderItem={({ item }) => (item.k === 'head' ? <View style={{ paddingTop: 16, paddingBottom: 8 }}><Section title={item.title} /></View> : <MedRow item={item} />)}
        ListHeaderComponent={tray.length || others.length ? (
          <Rise>
            {tray.length ? <View style={{ paddingTop: 4, paddingBottom: 8 }}><View style={{ paddingBottom: 8 }}><Section title="Today" /></View>{tray.some((p) => !p.taken) ? <T size={14} lh={19} color="sub" style={{ paddingBottom: 8 }}>Tap a pill when you take it.</T> : null}<PillTray pills={tray} onTake={(id) => { logDose(id); }} /></View> : null}
            {others.length ? (
              <View style={{ paddingTop: 8, paddingBottom: 8 }}>
                <Btn kind="s" label={tray.length ? 'Took something else from the kit' : 'Log a dose from the kit'} onPress={() => setPick(true)} />
              </View>
            ) : null}
          </Rise>
        ) : undefined}
        ListEmptyComponent={<EmptyState icon="health" title="Cabinet is bare." body="Add what you keep at home. Copy the dose off the label." action={{ label: 'Add medicine', to: 'MedAdd' }} />}
        ListFooterComponent={(
          <View style={{ paddingTop: 16, gap: 16 }}>
            <Section title="Each medicine stores" />
            <Card>
              <T lh={24}>Purpose, label dose, gap between doses, daily maximum, food rule, warnings, stock and expiry.</T>
            </Card>
            <Note>You copy the dose from the label or prescription. Betterish never does the maths for you.</Note>
          </View>
        )}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
      />
      <Sheet open={pick} onClose={() => setPick(false)} title="What did you take?">
        <T size={14} lh={19} color="sub">One tap logs a dose now. Undo is on the message that follows.</T>
        <Group rows={others.map((m) => ({ key: m.id, lead: pill, title: m.name, sub: m.dose.trim() || (m.purpose.trim() ? `For ${purposeAfterFor(m.purpose.trim())}` : undefined), onPress: () => { setPick(false); logDose(m.id); } }))} />
      </Sheet>
    </Screen>
  );
}
