import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { parseExpiry, fromKey, monYear } from '@/features/glow/dates';
import { CycleRow, EditRow, GLOW_ICONS, RowsCard } from '@/features/glow/parts';
import { pickPhoto } from '@/features/glow/photo';
import { FOODS, newMed, useMedicine, type Med } from '@/features/medicine/store';
import { cancel, scheduleDaily } from '@/lib/notify';
import { back } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Card, Header, Icon, NameCard, NavBtn, Note, Screen, T } from '@/ui';

/** Artboard: design/screens/MedAdd.dc.html. Doubles as the edit screen (`id`). */

export default function MedAdd() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useMedicine((s) => s.meds.find((m) => m.id === id));
  const save = useMedicine((s) => s.save);
  const [m, setM] = useState<Med>(() => existing ?? newMed());
  const [expiry, setExpiry] = useState(existing?.expiry ? monYear(fromKey(existing.expiry)) : '');
  const [left, setLeft] = useState(existing?.left != null ? String(existing.left) : '');
  const [error, setError] = useState('');
  const up = (p: Partial<Med>) => setM((x) => ({ ...x, ...p }));

  const onSave = async () => {
    const name = m.name.trim();
    if (!name) { setError('Add the name on the label first.'); return; }
    const exp = expiry.trim() ? parseExpiry(expiry) : '';
    if (exp === null) { setError('Write the expiry like Aug 2027.'); return; }
    const n = left.trim() ? Math.max(0, parseInt(left, 10) || 0) : null;
    let notifId = m.notifId;
    if (m.remind !== existing?.remind || name !== existing?.name) {
      await cancel(notifId).catch(() => {});
      notifId = m.remind.trim()
        ? await scheduleDaily('medicine', `Time for ${name}`, m.when || 'Take it as the label says.', m.remind, 'Medicine').catch(() => null)
        : null;
    }
    save({ ...m, name, purpose: m.purpose.trim(), expiry: exp, left: n, notifId });
    back('Medicine');
  };

  const addLabel = async () => {
    const uri = await pickPhoto();
    if (uri) up({ label: uri });
  };

  return (
    <Screen gap={12}
      header={<Header title={existing ? m.name || 'Medicine' : 'New medicine'} sub="Copy every number from the label" back={{ label: 'Cancel', to: 'Medicine' }} right={<NavBtn label="Save" onPress={onSave} />} />}>
      <Card padH={16} padV={12}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {m.label ? <Image source={{ uri: m.label }} style={{ width: 64, height: 64 }} contentFit="cover" accessibilityLabel="Label photo" /> : <Icon d={GLOW_ICONS.pill} size={30} />}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w={600}>Photo of the label</T>
            <T size={14} lh={19} color="sub">Keeps the real dose on hand</T>
          </View>
          <Btn label={m.label ? 'Change' : 'Add'} kind="s" onPress={addLabel} />
        </View>
      </Card>
      <NameCard label="Name on the label" value={m.name} onChangeText={(name) => { up({ name }); setError(''); }} placeholder="Paracetamol 500 mg" size={22} />
      <RowsCard>
        <EditRow first title="Used for" value={m.purpose} onChangeText={(purpose) => up({ purpose })} placeholder="Fever and pain" />
        <EditRow title="Dose each time" value={m.dose} onChangeText={(dose) => up({ dose })} placeholder="From label" />
        <EditRow title="Gap between doses" value={m.gap} onChangeText={(gap) => up({ gap })} placeholder="From label" />
        <EditRow title="Most in a day" value={m.maxDay} onChangeText={(maxDay) => up({ maxDay })} placeholder="From label" />
        <CycleRow title="With food" value={m.food} onPress={() => up({ food: FOODS[(FOODS.indexOf(m.food) + 1) % FOODS.length] })} />
        <EditRow title="Expires" value={expiry} onChangeText={(s) => { setExpiry(s); setError(''); }} placeholder="Aug 2027" />
        <EditRow title="Left" value={left} onChangeText={(s) => setLeft(s.replace(/[^0-9]/g, ''))} placeholder="10" suffix={` ${m.unit}`} keyboardType="number-pad" />
        <EditRow title="Take it" value={m.when} onChangeText={(when) => up({ when })} placeholder="After dinner" />
        <EditRow title="Remind me at" sub="A daily ping" value={m.remind} onChangeText={(remind) => up({ remind })} placeholder="Off" />
      </RowsCard>
      {error ? <T size={15} lh={20} color="danger" style={{ marginHorizontal: 4 }}>{error}</T> : null}
      <Note>lokin never fills in a dose. Unsure? Ask your pharmacist.</Note>
    </Screen>
  );
}
