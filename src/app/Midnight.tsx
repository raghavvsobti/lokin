import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { firstName, heroPeople, openWhatsApp, wishOf } from '@/features/squad/logic';
import { NotFound } from '@/features/squad/parts';
import { usePerson, useSquad } from '@/features/squad/store';
import { formatDay, formatTime } from '@/lib/format';
import { atMin, dayKey, minOf, now as clockNow } from '@/lib/time';
import { go } from '@/lib/routes';
import { T } from '@/ui';

/**
 * Artboard: design/screens/Midnight.dc.html. The 12:00 am wish alert, drawn as a
 * lock screen. Opens from the birthday notification. Always dark, in both themes.
 */

const LOCK = { bg: '#0c0d12', card: '#26272d', meta: '#b9b9c0', btn2: '#43444c' } as const;

function Action({ label, onPress, bg, color, grow }: { label: string; onPress: () => void; bg: string; color: string; grow?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => ({ flex: grow ? 1 : undefined, minHeight: 48, paddingHorizontal: grow ? 16 : 20, paddingVertical: 8, borderRadius: 24, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <T w={600} color={color} center>{label}</T>
    </Pressable>
  );
}

/** One extra wish ping at 8 am: today when it is earlier than 8, else tomorrow. The standing 8 am ping covers the birthday itself. */
function remindAt8(id: string) {
  const today = dayKey();
  const at = atMin(today, 8 * 60);
  useSquad.getState().updatePerson(id, { nudgeAt: at > clockNow() ? at : atMin(dayKey(clockNow() + 864e5), 8 * 60) });
}

export default function Midnight() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const people = useSquad((s) => s.people);
  const byId = usePerson(id);
  const p = id ? byId : heroPeople(people, dayKey())?.people[0];
  const [now, setNow] = useState(() => clockNow());

  useEffect(() => {
    const t = setInterval(() => setNow(clockNow()), 15e3);
    return () => clearInterval(t);
  }, []);

  if (id && !p) return <NotFound body="This person isn't here." back={{ label: 'Squad', to: 'People' }} />;
  const text = p ? wishOf(p) : '';
  return (
    <View style={{ flex: 1, backgroundColor: LOCK.bg, paddingTop: insets.top + 72, paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
      <View accessibilityRole="header">
        <T size={20} lh={26} color="#ffffff" center>{formatDay(dayKey(now), 'long')}</T>
        <T size={96} lh={104} w={600} title em={-0.04} color="#ffffff" center>{formatTime(minOf(now)).replace(/ ?[ap]m$/, '')}</T>
      </View>
      <View style={{ flex: 1 }} />
      {p ? (
        <View style={{ backgroundColor: LOCK.card, borderRadius: 28, padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={15} lh={20} color={LOCK.meta}>lokin</T>
            <T size={15} lh={20} color={LOCK.meta}>now</T>
          </View>
          <T size={20} lh={25} w={600} color="#ffffff" style={{ marginTop: 6, marginBottom: 2 }}>{`It’s ${firstName(p.name)}’s birthday`}</T>
          <T lh={23} color="#ffffff" style={{ marginBottom: 16 }}>{text}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Action grow label="Open WhatsApp" bg="#ffffff" color="#1d1d1f" onPress={async () => { await openWhatsApp(text, p.phone); useSquad.getState().markWished(p.id, Number(dayKey().slice(0, 4))); go('People'); }} />
            <Action label="At 8 am" bg={LOCK.btn2} color="#ffffff" onPress={async () => { remindAt8(p.id); go('Main'); }} />
          </View>
        </View>
      ) : (
        <View style={{ backgroundColor: LOCK.card, borderRadius: 28, padding: 18, gap: 16 }}>
          <T color="#ffffff">No birthdays coming up.</T>
          <Action label="Open Squad" bg="#ffffff" color="#1d1d1f" onPress={() => go('People')} />
        </View>
      )}
    </View>
  );
}
