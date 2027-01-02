import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useGlow } from '@/features/glow/store';
import { CycleRow, EditRow, GLOW_ICONS, RowsCard, useBackGuard } from '@/features/glow/parts';
import { sameName } from '@/features/medicine/cabinet';
import { allergyHit, courseError, expiryText, parseLabelNumber } from '@/features/medicine/logic';
import { blankMed, FOODS, monthEnd, UNITS, useMedicine, type MedDraft } from '@/features/medicine/store';
import { newId } from '@/lib/id';
import { commitDraft, discardDraft, pickPhotos, removeMedia, uriOf, type MediaRef } from '@/lib/media';
import { openNotifySettings, requestNotifyPermission, useNotifyStatus } from '@/lib/notify/permissions';
import { usePings } from '@/lib/notify';
import { back } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, Chips, ConfirmSheet, DateField, EmptyState, Header, Icon, Labeled, MonthField, NameCard, NavBtn, Note, Screen, T, TextBtn, TimeField, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/MedAdd.dc.html. Doubles as the edit screen (`id`). HS-1: no field is ever prefilled with a dose. */

const X_PATH = '<path d="M6 6l12 12M18 6L6 18"/>';
const SYMPTOMS = ['Fever', 'Acidity'] as const;

/** "Save and add another" starts a clean form, so a full shelf goes in without leaving the screen. */
export default function MedAdd() {
  const { id, name } = useLocalSearchParams<{ id?: string; name?: string }>();
  const [n, setN] = useState(0);
  return <MedForm key={n} id={id} startName={n === 0 && !id ? name ?? '' : ''} onAnother={() => setN((x) => x + 1)} />;
}

/** `startName` is what the user typed in the Med kit search. Nothing else is ever prefilled. */
function MedForm({ id, startName, onAnother }: { id?: string; startName: string; onAnother: () => void }) {
  const { c } = useTheme();
  const meds = useMedicine((s) => s.meds);
  const existing = useMedicine((s) => (id ? s.meds.find((m) => m.id === id && m.deletedAt === null) : undefined));
  const gone = !!id && !existing;
  const allergies = useGlow((s) => s.card.allergies);
  const pingOn = usePings((s) => s.on.medicine !== false);
  const perm = useNotifyStatus().permission;

  const start = useMemo<MedDraft>(() => (existing ? { ...existing } : { ...blankMed(), name: startName }), [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [m, setM] = useState<MedDraft>(start);
  const [ingredients, setIngredients] = useState(start.ingredients.join(', '));
  const [gap, setGap] = useState(start.gapHours !== null ? String(start.gapHours) : '');
  const [max, setMax] = useState(start.maxDoses !== null ? String(start.maxDoses) : '');
  const [left, setLeft] = useState(start.stock !== null ? String(start.stock) : '');
  const [useDay, setUseDay] = useState(start.expiryPrecision === 'day');
  // The red line sits under the block at fault: `at` says which, `error` says what.
  const [error, setError] = useState('');
  const [at, setAt] = useState<'name' | 'rows' | 'course'>('name');
  const nameBox = useRef<NudgeRef>(null);
  const rowsBox = useRef<NudgeRef>(null);
  const courseBox = useRef<NudgeRef>(null);
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [del, setDel] = useState(false);
  const [draftId] = useState(() => newId());
  const [photoErr, setPhotoErr] = useState('');
  const [deniedNote, setDeniedNote] = useState(false);

  const up = (p: Partial<MedDraft>) => { setM((x) => ({ ...x, ...p })); setDirty(true); setError(''); };
  const ask = () => (dirty ? setDiscard(true) : back('Medicine'));
  useBackGuard(dirty, () => setDiscard(true));

  const hit = allergyHit(allergies, { name: m.name, ingredients: ingredients.split(',').map((s) => s.trim()).filter(Boolean) });

  const twin = sameName(meds, m.name, existing?.id);

  const onSave = async (another = false) => {
    const name = m.name.trim();
    const g = parseLabelNumber(gap);
    const mx = parseLabelNumber(max);
    const ce = m.prescribed ? courseError(m.course) : null;
    // Save with something wrong: buzz, shake the block at fault and say what is wrong under it.
    const refuseWith = (where: typeof at, text: string, box: typeof nameBox) => { setAt(where); setError(text); refuse(box); };
    if (!name) return refuseWith('name', 'Add the name on the label first.', nameBox);
    if (!g.ok) return refuseWith('rows', g.error, rowsBox);
    if (!mx.ok) return refuseWith('rows', mx.error, rowsBox);
    if (ce) return refuseWith('course', ce, courseBox);
    const stockN = left.trim() ? Math.max(0, parseInt(left, 10) || 0) : null;
    const times = [...new Set(m.remindTimes)].sort((a, b) => a - b);
    const draft: MedDraft = {
      ...m, name, purpose: m.purpose.trim(), ingredients: ingredients.split(',').map((s) => s.trim()).filter(Boolean),
      gapHours: g.value, maxDoses: mx.value, stock: stockN, remindTimes: times, course: m.prescribed ? m.course : null,
    };
    // The photo moves out of the draft folder first, so the record keeps its final path.
    const moved = await commitDraft(draftId).catch(() => ({} as Record<string, MediaRef>));
    if (draft.labelPhoto) draft.labelPhoto = moved[draft.labelPhoto.id] ?? draft.labelPhoto;
    useMedicine.getState().save(existing ? { ...draft, id: existing.id } : draft);
    if (times.length && pingOn && perm !== 'granted') {
      const r = await requestNotifyPermission().catch(() => 'denied' as const);
      if (r !== 'granted') { setDeniedNote(true); toast('Saved. Notifications are off, so this will not ring.'); setDirty(false); return another ? onAnother() : back('Medicine'); }
    }
    setDirty(false);
    if (another) { toast(`Saved ${name}`); return onAnother(); }
    back('Medicine');
  };

  const addPhoto = async () => {
    const r = await pickPhotos({ feature: 'medicine', draftId, max: 1 });
    if (!r.ok) { if (r.reason !== 'cancelled') setPhotoErr('Could not add the photo.'); return; }
    setPhotoErr('');
    up({ labelPhoto: r.value[0] ?? null });
  };

  if (gone) return <Screen gap={16} header={<Header title="Medicine" back={{ label: 'Medicine', to: 'Medicine' }} />}><EmptyState title="This isn't here anymore." body="This medicine is gone." action={{ label: 'Back', onPress: () => back('Medicine') }} /></Screen>;

  const expiryMonth = m.expiry ? { y: +m.expiry.slice(0, 4), m: +m.expiry.slice(5, 7) } : null;
  const reminderNote = !m.remindTimes.length ? null : !pingOn ? 'The medicine ping is off in Pings.' : deniedNote || perm === 'denied' || perm === 'blocked' ? 'Notifications are off, so this will not ring.' : null;

  const err = (k: typeof at) => (error && at === k ? <T size={15} lh={20} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{error}</T> : null);

  return (
    <Screen gap={16}
      header={<Header title={existing ? m.name || 'Medicine' : 'New medicine'} sub="Copy every number from the label" back={{ label: 'Cancel', to: 'Medicine' }} onBack={ask} right={<NavBtn label="Save" onPress={() => { void onSave(); }} />} />}>
      <Card padH={16} padV={12}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {m.labelPhoto ? <Image source={{ uri: uriOf(m.labelPhoto) }} style={{ width: 64, height: 64 }} contentFit="cover" accessibilityLabel="Label photo" /> : <Icon d={GLOW_ICONS.pill} size={30} />}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w={600}>Photo of the label</T>
            <T size={14} lh={19} color="sub">Keeps the real dose on hand</T>
          </View>
          <Btn label={m.labelPhoto ? 'Change' : 'Add'} kind="s" onPress={addPhoto} />
        </View>
        {photoErr ? <T size={14} lh={19} color="danger" style={{ marginTop: 8 }}>{photoErr}</T> : null}
        {m.labelPhoto ? <TextBtn label="Remove photo" onPress={() => { void removeMedia(m.labelPhoto!); up({ labelPhoto: null }); }} /> : null}
      </Card>
      <Nudge ref={nameBox} testID="name-box"><NameCard label="Name on the label" value={m.name} onChangeText={(name) => up({ name })} placeholder="As printed on the box" size={22} /></Nudge>
      {err('name')}
      {twin ? <T size={15} lh={20} color="sub" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{`${twin.name} is already in your cabinet (${twin.expiry ? `expiry ${expiryText(twin)}` : 'no date'}). Saving keeps both.`}</T> : null}
      {hit ? <T size={15} lh={20} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{`This matches an allergy on your card: ${hit}. Ask your pharmacist.`}</T> : null}
      <Nudge ref={rowsBox} testID="rows-box"><RowsCard>
        <EditRow first title="Used for" value={m.purpose} onChangeText={(purpose) => up({ purpose })} placeholder="What it is for" />
        <EditRow title="Active ingredient" sub="From the label" value={ingredients} onChangeText={(s) => { setIngredients(s); setDirty(true); }} placeholder="Optional" />
        <EditRow title="Dose each time" value={m.dose} onChangeText={(dose) => up({ dose })} placeholder="From label" />
        <EditRow title="Gap between doses" sub="Hours" value={gap} onChangeText={(s) => { setGap(s); setDirty(true); setError(''); }} placeholder="From label" keyboardType="number-pad" />
        <EditRow title="Most in a day" sub="Doses" value={max} onChangeText={(s) => { setMax(s); setDirty(true); setError(''); }} placeholder="From label" keyboardType="number-pad" />
        <CycleRow title="With food" value={m.food} onPress={() => up({ food: FOODS[(FOODS.indexOf(m.food) + 1) % FOODS.length] })} />
        <EditRow title="Warnings" value={m.warnings} onChangeText={(warnings) => up({ warnings })} placeholder="From label" />
      </RowsCard></Nudge>
      {err('rows')}
      <Labeled label="Used when you feel">
        <Chips options={SYMPTOMS} values={m.symptoms as never} onToggle={(v) => up({ symptoms: m.symptoms.includes(v) ? m.symptoms.filter((x) => x !== v) : [...m.symptoms, v] })} />
      </Labeled>
      <Card>
        {useDay
          ? <DateField label="Expires" value={m.expiry} onChange={(d) => up({ expiry: d, expiryPrecision: 'day' })} onClear={() => up({ expiry: null })} />
          : <MonthField label="Expires" value={expiryMonth} onChange={(v) => up({ expiry: monthEnd(v.y, v.m), expiryPrecision: 'month' })} />}
        <Pressable onPress={() => { setUseDay((v) => !v); up({ expiryPrecision: useDay ? 'month' : 'day' }); }} accessibilityRole="switch" accessibilityState={{ checked: useDay }} accessibilityLabel="Use the day"
          style={{ minHeight: 48, justifyContent: 'center' }}>
          <T size={15} lh={20} color="sub">{`Use the day: ${useDay ? 'on' : 'off'}`}</T>
        </Pressable>
      </Card>
      <RowsCard>
        <EditRow first title="Left" value={left} onChangeText={(s) => { setLeft(s.replace(/[^0-9]/g, '')); setDirty(true); }} placeholder="How many" keyboardType="number-pad" suffix={` ${m.unit}`} />
        <CycleRow title="Unit" value={m.unit} onPress={() => up({ unit: UNITS[(UNITS.indexOf(m.unit as never) + 1) % UNITS.length] })} />
        <EditRow title="Take it" value={m.when} onChangeText={(when) => up({ when })} placeholder="When you take it" />
        <Pressable onPress={() => up({ prescribed: !m.prescribed, course: !m.prescribed ? m.course ?? { startsOn: dayKey(), endsOn: dayKey() } : m.course })}
          accessibilityRole="switch" accessibilityState={{ checked: m.prescribed }} accessibilityLabel="Prescribed"
          style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: c.line }}>
          <T lh={22} style={{ flex: 1 }}>Prescribed</T><T size={15} color="sub">{m.prescribed ? 'On' : 'Off'}</T>
        </Pressable>
      </RowsCard>
      {m.prescribed ? (
        <Nudge ref={courseBox} testID="course-box"><Card>
          <DateField label="Course starts" value={m.course?.startsOn ?? null} onChange={(d) => up({ course: { startsOn: d, endsOn: m.course?.endsOn ?? d } })} />
          <DateField label="Course ends" value={m.course?.endsOn ?? null} onChange={(d) => up({ course: { startsOn: m.course?.startsOn ?? d, endsOn: d } })} />
        </Card></Nudge>
      ) : null}
      {err('course')}
      <Card style={{ gap: 8, alignItems: 'stretch' }}>
        <T w={600}>Remind me at</T>
        {m.remindTimes.length === 0 ? <T size={14} lh={19} color="sub">Add a time for each dose. Twice a day? Add two.</T> : null}
        {m.remindTimes.map((t, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><TimeField label={`Reminder ${i + 1}`} value={t} onChange={(v) => up({ remindTimes: m.remindTimes.map((x, j) => (j === i ? v : x)) })} /></View>
            <Pressable onPress={() => up({ remindTimes: m.remindTimes.filter((_, j) => j !== i) })} accessibilityRole="button" accessibilityLabel={`Remove reminder ${i + 1}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={X_PATH} size={20} color="sub" />
            </Pressable>
          </View>
        ))}
        {m.remindTimes.length < 4 ? <Btn label={m.remindTimes.length ? 'Add another time' : 'Add a time'} kind="s" onPress={() => up({ remindTimes: [...m.remindTimes, [540, 1260, 780, 1020].find((t) => !m.remindTimes.includes(t)) ?? 540] })} /> : null}
        {reminderNote ? (
          <View>
            <T size={14} lh={19} color="sub">{reminderNote}</T>
            {reminderNote.startsWith('Notifications') ? <TextBtn label="Open settings" onPress={() => { void openNotifySettings(); }} /> : null}
          </View>
        ) : null}
      </Card>
      <Btn label={existing ? 'Save changes' : 'Save medicine'} onPress={() => { void onSave(); }} />
      {existing ? null : <Btn label="Save and add another" kind="s" onPress={() => { void onSave(true); }} />}
      {existing ? <TextBtn label="Delete medicine" onPress={() => setDel(true)} /> : null}
      <Note>Betterish never fills in a dose. Unsure? Ask your pharmacist.</Note>

      <ConfirmSheet open={discard} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" danger
        onCancel={() => setDiscard(false)} onConfirm={() => { setDiscard(false); void discardDraft(draftId); setDirty(false); back('Medicine'); }} />
      <ConfirmSheet open={del} title={`Delete ${m.name}?`} body="Its dose history stays in your log." confirmLabel="Delete" cancelLabel="Keep it" danger
        onCancel={() => setDel(false)}
        onConfirm={() => { if (existing) { const mid = existing.id; useMedicine.getState().remove(mid); toast(`Deleted ${m.name}`, { action: { label: 'Undo', onPress: () => useMedicine.getState().restore(mid) } }); } setDel(false); setDirty(false); back('Medicine'); }} />
    </Screen>
  );
}
