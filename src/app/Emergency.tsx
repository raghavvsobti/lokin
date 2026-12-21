import { useLocalSearchParams } from 'expo-router';
import { useSecureScreen } from '@/features/security/secureScreen';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { cleanPhone, dialNumber, dialString, followsCountry, hasNumber, regionName, validNumber } from '@/features/glow/emergency';
import { RowsCard } from '@/features/glow/parts';
import { useGlow, type Contact, type ContactKey } from '@/features/glow/store';
import { currentLine, currentMeds } from '@/features/medicine/logic';
import { useMedicine } from '@/features/medicine/store';
import { localePrefs } from '@/lib/format';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, ConfirmSheet, Field, Header, Icon, Note, Screen, Section, Sheet, T, Nudge, refuse, type NudgeRef } from '@/ui';
import { rowMain, rowWrap } from '@/features/fx/rowfit';
import { openUrl } from '@/lib/open-url';

/** Artboard: design/screens/Emergency.dc.html. `?ro=1` is the read only card shown on the lock screen. */

const BLOODS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Not sure'];
const PEOPLE: [ContactKey, string][] = [['first', 'First contact'], ['second', 'Second contact'], ['doctor', 'Doctor']];

type Edit =
  | { kind: 'blood' }
  | { kind: 'list'; key: 'allergies' | 'conditions'; title: string; text: string }
  | { kind: 'other'; text: string }
  | { kind: 'number'; text: string }
  | { kind: 'contact'; key: ContactKey; title: string; name: string; phone: string };

const lines = (t: string): string[] => t.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);

function Row({ title, value, onPress, first, label, hint }: { title: string; value?: string; onPress?: () => void; first?: boolean; label?: string; hint?: string }) {
  const { c } = useTheme();
  const body = (
    <>
      <T lh={22} style={rowMain}>{title}</T>
      {value ? <T size={15} lh={20} color="sub" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
        : onPress ? <T size={15} lh={20} w={600} color="sub">Add</T> : null}
    </>
  );
  const st = { ...rowWrap, minHeight: 50, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: c.line };
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label ?? (value ? `${title}, ${value}` : `${title}, add`)} accessibilityHint={hint}
      style={({ pressed }) => [st, pressed && { opacity: 0.6 }]}>{body}</Pressable>
  ) : <View style={st} accessible accessibilityLabel={label ?? (value ? `${title}, ${value}` : title)}>{body}</View>;
}

export default function Emergency() {
  const { c } = useTheme();
  // Blood group, allergies and contacts stay out of screenshots and recents.
  useSecureScreen('emergency');
  const { ro } = useLocalSearchParams<{ ro?: string }>();
  const readOnly = ro === '1';
  const at = useNow();
  const card = useGlow((s) => s.card);
  const meds = useMedicine((s) => s.meds);
  const doses = useMedicine((s) => s.doses);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [dirty, setDirty] = useState(false);
  const [keep, setKeep] = useState(false);
  const numberBox = useRef<NudgeRef>(null);

  const current = currentMeds(meds, doses, at).map(currentLine);
  const number = dialNumber(card);
  const region = card.region ?? localePrefs().region;

  // The lock screen's mirror of this card is kept by features/glow/boot.ts (GLOW Emergency R7).

  const save = useGlow.getState().saveCard;
  const open = (e: Edit) => { setEdit(e); setDirty(false); };
  const close = () => { setEdit(null); setDirty(false); setKeep(false); };
  const ask = () => (dirty ? setKeep(true) : close());
  const patch = (p: Partial<Edit>) => { setEdit((e) => (e ? ({ ...e, ...p } as Edit) : e)); setDirty(true); };
  const numberBad = edit?.kind === 'number' && edit.text.trim() !== '' && !validNumber(edit.text);
  const done = () => {
    if (!edit) return;
    // A bad number is never saved: buzz and shake the field. The red line under it says why.
    if (numberBad) return refuse(numberBox);
    if (edit.kind === 'list') save({ [edit.key]: lines(edit.text) });
    else if (edit.kind === 'other') save({ otherMeds: edit.text.trim() });
    else if (edit.kind === 'number') save({ numberOverride: edit.text.trim() === '' ? null : edit.text.trim() });
    else if (edit.kind === 'contact') save({ contacts: { ...card.contacts, [edit.key]: { name: edit.name.trim(), phone: edit.phone.trim() } } });
    close();
  };
  const dial = (n: string) => { openUrl(`tel:${n}`).catch(() => {}); };

  const rowFor = (k: ContactKey, title: string, i: number) => {
    const p: Contact = card.contacts[k];
    const callable = hasNumber(p);
    const editIt = () => open({ kind: 'contact', key: k, title, name: p.name, phone: p.phone });
    const value = p.name || p.phone ? (p.name || p.phone) : '';
    return (
      <View key={k} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
        <Pressable onPress={callable ? () => dial(dialString(p.phone)) : readOnly ? undefined : editIt} onLongPress={readOnly ? undefined : editIt}
          accessibilityRole="button" accessibilityLabel={p.name || p.phone ? `${title}, ${value}${callable ? '' : ', No number'}` : `${title}, add`}
          accessibilityHint={callable ? 'Calls. Long press to edit' : 'Edit'}
          style={({ pressed }) => ({ ...rowWrap, flex: 1, minHeight: 50, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
          <T lh={22} style={rowMain}>{title}</T>
          {value ? (
            <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>
              <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{value}</T>
              {!callable ? <T size={13} lh={18} color="sub">No number</T> : null}
            </View>
          ) : readOnly ? null : <T size={15} lh={20} w={600} color="sub">Add</T>}
        </Pressable>
        {!readOnly && value ? (
          <Pressable onPress={editIt} accessibilityRole="button" accessibilityLabel={`Edit ${title}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="pen" size={20} color="sub" />
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <Screen tab="health" gap={16} header={<Header title="Emergency card" sub="Opens without unlocking, if you allow it" back={readOnly ? undefined : { label: 'Glow', to: 'Health' }} />}>
      <Pressable onPress={() => dial(number)} accessibilityRole="button" accessibilityLabel={`Call emergency services, ${number}`}
        style={({ pressed }) => ({ minHeight: 64, borderRadius: 32, backgroundColor: c.danger, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
        <T size={20} w={700} color={c.ondanger}>Call emergency services</T>
      </Pressable>
      {!readOnly && !card.blood && !card.allergies.length && !card.conditions.length ? <Note>Fill in blood group and allergies once. A stranger holding your phone can read them in a hurry.</Note> : null}
      <RowsCard>
        <Row first title="Emergency number" value={`${number} (${regionName(region)})`} onPress={readOnly ? undefined : () => open({ kind: 'number', text: card.numberOverride ?? '' })} />
        <Row title="Blood group" value={card.blood} onPress={readOnly ? undefined : () => open({ kind: 'blood' })} />
        <Row title="Allergies" value={card.allergies.join(', ')} onPress={readOnly ? undefined : () => open({ kind: 'list', key: 'allergies', title: 'Allergies', text: card.allergies.join('\n') })} />
        <Row title="Conditions" value={card.conditions.join(', ')} onPress={readOnly ? undefined : () => open({ kind: 'list', key: 'conditions', title: 'Conditions', text: card.conditions.join('\n') })} />
        <Row title="Current medicine" value={current.length ? current.join('\n') : 'None'} />
        <Row title="Other medicine" value={card.otherMeds} onPress={readOnly ? undefined : () => open({ kind: 'other', text: card.otherMeds })} />
      </RowsCard>
      <Section title="Call my people" />
      <RowsCard>{PEOPLE.map(([k, t], i) => rowFor(k, t, i))}</RowsCard>
      <Note>{followsCountry(card) ? 'Uses the emergency number of the country you are in.' : 'Using the number you set.'}</Note>

      <Sheet open={edit !== null} onClose={ask} title={edit?.kind === 'blood' ? 'Blood group' : edit?.kind === 'list' ? edit.title : edit?.kind === 'contact' ? edit.title : edit?.kind === 'number' ? 'Emergency number' : 'Other medicine'}>
        {edit?.kind === 'blood' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {BLOODS.map((b) => (
              <Pressable key={b} onPress={() => { save({ blood: b === 'Not sure' ? 'Not sure' : b }); close(); }} accessibilityRole="button" accessibilityState={{ selected: card.blood === b }}
                style={{ minHeight: 44, minWidth: 64, paddingHorizontal: 14, borderRadius: 22, backgroundColor: card.blood === b ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                <T w={600} color={card.blood === b ? c.onink : undefined}>{b}</T>
              </Pressable>
            ))}
          </View>
        ) : null}
        {edit?.kind === 'list' || edit?.kind === 'other' ? (
          <Field value={edit.text} onChangeText={(t) => patch({ text: t })} multiline placeholder="Add" accessibilityLabel={edit.kind === 'list' ? edit.title : 'Other medicine'} style={{ minHeight: 80 }} />
        ) : null}
        {edit?.kind === 'number' ? (
          <>
            <Nudge ref={numberBox} testID="number-box"><Field value={edit.text} onChangeText={(t) => patch({ text: t.replace(/\D/g, '') })} keyboardType="number-pad" placeholder={emergencyHint(region)} accessibilityLabel="Emergency number" /></Nudge>
            {numberBad ? <T size={14} lh={19} color={c.danger} accessibilityLiveRegion="polite">Use 2 to 5 digits.</T> : <T size={14} lh={19} color="sub">Leave it empty to use the number of the country you are in.</T>}
          </>
        ) : null}
        {edit?.kind === 'contact' ? (
          <>
            <Field value={edit.name} onChangeText={(t) => patch({ name: t })} placeholder="Name and number" accessibilityLabel="Name" />
            <Field value={edit.phone} onChangeText={(t) => patch({ phone: cleanPhone(t) })} keyboardType="phone-pad" placeholder="Add" accessibilityLabel="Phone" />
          </>
        ) : null}
        {edit && edit.kind !== 'blood' ? <Btn label="Done" onPress={done} /> : null}
      </Sheet>
      <ConfirmSheet open={keep} title="Keep your changes?" confirmLabel="Keep" cancelLabel="Discard"
        onConfirm={() => { setKeep(false); done(); }} onCancel={close} />
    </Screen>
  );
}

const emergencyHint = (region: string): string => dialNumber({ numberOverride: null, region });
