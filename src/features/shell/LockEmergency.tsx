import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { dialString, MIRROR_KEY, type CardMirror } from '@/features/glow/emergency';
import { useSecureScreen } from '@/features/security/secureScreen';
import { telUrl } from '@/features/security/safeUrl';
import { useSettings } from '@/lib/settings';
import { HERO, useTheme } from '@/theme';
import { T } from '@/ui';
import { openUrl } from '@/lib/open-url';

/** Read the card the Emergency screen mirrors to the secure store. Null when there is none. */
export async function readMirror(): Promise<CardMirror | null> {
  try {
    const raw = await SecureStore.getItemAsync(MIRROR_KEY);
    return raw ? (JSON.parse(raw) as CardMirror) : null;
  } catch {
    return null;
  }
}

/** Dial through the allow-list: digits and a plus only. */
const dial = (n: string) => {
  const u = telUrl(n);
  if (u) void openUrl(u).catch(() => undefined);
};

const line = (label: string, v: string) => (v.trim() ? <T key={label} lh={22}><T w={600}>{label}: </T>{v}</T> : null);

/**
 * The emergency card on the lock screen (Q-H3), read only. Shown only with Settings >
 * "Emergency card on lock screen" on. Reads the secure store mirror, never the locked stores.
 */
export function LockEmergency() {
  const { c } = useTheme();
  const on = useSettings((s) => s.emergencyOnLock);
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<CardMirror | null>(null);
  // Mounted only while the lock shows: no screenshot or recents thumbnail of the card.
  useSecureScreen('lock-emergency', on);
  useEffect(() => {
    let live = true;
    if (on && open) void readMirror().then((m) => live && setCard(m));
    return () => {
      live = false;
    };
  }, [on, open]);
  if (!on || Platform.OS === 'web') return null;
  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button"
        style={{ minHeight: 54, paddingHorizontal: 28, borderRadius: 27, backgroundColor: c.fill, justifyContent: 'center' }}>
        <T w={600}>Emergency card</T>
      </Pressable>
    );
  }
  if (!card) return <T color="sub" center accessibilityLiveRegion="polite">No emergency card saved yet.</T>;
  const people = Object.values(card.contacts ?? {}).filter((p) => p && dialString(p.phone).replace('+', '').length > 0);
  return (
    <View style={{ alignSelf: 'stretch', gap: 6, padding: 16, borderRadius: 20, backgroundColor: c.card }} accessibilityLabel="Emergency card">
      {line('Blood group', card.blood ?? '')}
      {line('Allergies', (card.allergies ?? []).join(', '))}
      {line('Conditions', (card.conditions ?? []).join(', '))}
      {line('Medicines', [...(card.meds ?? []), card.otherMeds ?? ''].filter((x) => x.trim()).join(', '))}
      {card.number ? (
        <Pressable onPress={() => dial(card.number)} accessibilityRole="button"
          style={{ minHeight: 48, borderRadius: 24, backgroundColor: HERO.pop, justifyContent: 'center', alignItems: 'center', marginTop: 4 }}>
          <T w={600} color="#17140f">Call {card.number}</T>
        </Pressable>
      ) : null}
      {people.map((p) => (
        <Pressable key={`${p.name}${p.phone}`} onPress={() => dial(dialString(p.phone))} accessibilityRole="button"
          style={{ minHeight: 44, justifyContent: 'center' }}>
          <T w={600}>Call {p.name || p.phone}</T>
        </Pressable>
      ))}
    </View>
  );
}
