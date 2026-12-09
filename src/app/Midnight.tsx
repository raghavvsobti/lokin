import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { firstName, MONTHS, nextBirthday, openWhatsApp, remindAt8, WEEKDAYS, wishOf } from '@/features/squad/logic';
import { usePerson, useSquad } from '@/features/squad/store';
import { go } from '@/lib/routes';
import { T } from '@/ui';

/**
 * Artboard: design/screens/Midnight.dc.html. The 12:00 am wish alert, drawn as a
 * lock screen. Opens from the birthday notification. Always dark, in both themes.
 */

const LOCK = { bg: '#0c0d12', card: '#26272d', meta: '#b9b9c0', btn2: '#43444c' } as const;

function clock(d: Date) {
  const h = d.getHours() % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function Action({ label, onPress, bg, color, grow }: { label: string; onPress: () => void; bg: string; color: string; grow?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => ({ flex: grow ? 1 : undefined, minHeight: 48, paddingHorizontal: grow ? 16 : 20, paddingVertical: 8, borderRadius: 24, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <T w={600} color={color} center>{label}</T>
    </Pressable>
  );
}

export default function Midnight() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const people = useSquad((s) => s.people);
  const byId = usePerson(id);
  const p = byId ?? nextBirthday(people);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15e3);
    return () => clearInterval(t);
  }, []);

  const text = p ? wishOf(p) : '';
  return (
    <View style={{ flex: 1, backgroundColor: LOCK.bg, paddingTop: insets.top + 72, paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
      <View accessibilityRole="header">
        <T size={20} lh={26} color="#ffffff" center>{`${WEEKDAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`}</T>
        <T size={96} lh={104} w={600} title em={-0.04} color="#ffffff" center>{clock(now)}</T>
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
            <Action grow label="Open WhatsApp" bg="#ffffff" color="#1d1d1f" onPress={async () => { await openWhatsApp(text, p.phone); go('People'); }} />
            <Action label="At 8 am" bg={LOCK.btn2} color="#ffffff" onPress={async () => { await remindAt8(p); go('Main'); }} />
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
