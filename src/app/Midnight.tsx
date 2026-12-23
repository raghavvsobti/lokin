import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { firstName, nudgeTime, openWhatsApp, wishOf, wishYear } from '@/features/squad/logic';
import { usePerson, useSquad } from '@/features/squad/store';
import { formatDay, formatTime } from '@/lib/format';
import { usePings } from '@/lib/notify';
import { dayKey, minOf, now as clockNow } from '@/lib/time';
import { go } from '@/lib/routes';
import { T, toast } from '@/ui';

/**
 * Artboard: design/screens/Midnight.dc.html. The 12:00 am wish alert, drawn as a
 * lock screen. Opens from the birthday notification with the person's `id`. Always dark, in both themes.
 */

const LOCK = { bg: '#0c0d12', card: '#26272d', meta: '#b9b9c0', btn2: '#43444c' } as const;

function Action({ label, onPress, bg, color, grow }: { label: string; onPress: () => void; bg: string; color: string; grow?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => ({ flexGrow: grow ? 1 : 0, flexShrink: 1, minHeight: 48, paddingHorizontal: grow ? 16 : 20, paddingVertical: 8, borderRadius: 24, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <T w={600} color={color} center>{label}</T>
    </Pressable>
  );
}

export default function Midnight() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Never fall back to another person: a ping always carries the id (two friends can share a day).
  const p = usePerson(id);
  const wishOn = usePings((s) => s.on.wish);
  const [now, setNow] = useState(() => clockNow());

  useEffect(() => {
    const t = setInterval(() => setNow(clockNow()), 15e3);
    return () => clearInterval(t);
  }, []);

  const text = p ? wishOf(p) : '';
  const nudge = p ? nudgeTime(p, now) : null;

  const whatsApp = async () => {
    if (!p) return;
    const how = await openWhatsApp(text, p.phone);
    useSquad.getState().markWished(p.id, p.birthday ? wishYear(p.birthday, dayKey(clockNow(), p.tz)) : Number(dayKey().slice(0, 4)));
    if (how === 'web') toast('Opened in your browser.');
    go('People');
  };
  const later = () => {
    if (!p || !nudge) return;
    if (!wishOn) return toast('Wish pings are off. Turn them on in Pings.', { action: { label: 'Pings', onPress: () => go('Pings') } });
    useSquad.getState().updatePerson(p.id, { nudgeAt: nudge.at });
    go('Main');
  };

  return (
    <View style={{ flex: 1, backgroundColor: LOCK.bg, paddingTop: insets.top + 72, paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
      <View accessibilityRole="header">
        <T size={20} lh={26} color="#ffffff" center>{formatDay(dayKey(now), 'long')}</T>
        <T size={96} lh={104} w={600} title em={-0.04} color="#ffffff" center>{formatTime(minOf(now)).replace(/ ?[ap]m$/i, '')}</T>
      </View>
      <View style={{ flex: 1 }} />
      {p ? (
        <View style={{ backgroundColor: LOCK.card, borderRadius: 28, padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={15} lh={20} color={LOCK.meta}>Betterish</T>
            <T size={15} lh={20} color={LOCK.meta}>now</T>
          </View>
          <T size={20} lh={25} w={600} color="#ffffff" style={{ marginTop: 6, marginBottom: 2 }}>{`It’s ${firstName(p.name)}’s birthday`}</T>
          <T lh={23} color="#ffffff" style={{ marginBottom: 16 }}>{text}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Action grow label="Open WhatsApp" bg="#ffffff" color="#17140f" onPress={whatsApp} />
            {nudge ? <Action label={nudge.label} bg={LOCK.btn2} color="#ffffff" onPress={later} /> : null}
          </View>
        </View>
      ) : (
        <View style={{ backgroundColor: LOCK.card, borderRadius: 28, padding: 18, gap: 16 }}>
          {/* A ping for someone deleted since: the shared "gone" line (F14), then the fallback card. */}
          {id ? <T size={20} lh={25} w={600} color="#ffffff">This isn't here anymore.</T> : null}
          <T color="#ffffff">No birthdays coming up.</T>
          <Action label={id ? 'Back' : 'Open Squad'} bg="#ffffff" color="#17140f" onPress={() => go('People')} />
        </View>
      )}
    </View>
  );
}
