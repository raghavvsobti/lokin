import { useState } from 'react';
import { View } from 'react-native';

import { addWater } from '@/features/water/actions';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { useDayKey } from '@/lib/time';
import { HERO, ON_HERO } from '@/theme';
import { Btn, Hero, T, TextBtn } from '@/ui';

/** The morning-after card on Today. Shows only after a night out or a very short night. Hides for the day when dismissed. */
export function AftercareCard() {
  const a = useStat('aftercare.today');
  const today = useDayKey();
  const [hidden, setHidden] = useState<string | null>(null);
  if (!a || hidden === today) return null;
  const glasses = Math.ceil(a.waterLeftMl / a.glassMl);
  return (
    <Hero bg={HERO.sky} pad={18}>
      <T size={22} lh={28} w={800} title color={ON_HERO}>{a.title}</T>
      <T size={15} lh={21} color={ON_HERO} style={{ marginTop: 4 }}>{a.line}</T>
      <T size={15} lh={21} w={600} color={ON_HERO} style={{ marginTop: 8 }}>{glasses > 0 ? `${glasses} ${glasses === 1 ? 'glass' : 'glasses'} of water to go today.` : 'Water goal done. Nice.'}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
        {glasses > 0 ? <Btn label="I drank a glass" onPress={() => addWater(a.glassMl)} style={{ flexGrow: 1, minWidth: 150 }} /> : null}
        {a.mealOpen ? <Btn label="Log what I ate" kind="s" onPress={() => go('CheckIn')} style={{ flexGrow: 1, minWidth: 150 }} /> : null}
      </View>
      <TextBtn label="I'm fine, hide this" onPress={() => setHidden(today)} />
    </Hero>
  );
}
