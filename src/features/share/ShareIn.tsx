import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AppState, ScrollView, View } from 'react-native';

import { isOn } from '@/features/discover/catalog';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { Group, Icon, Sheet, T, type IconName } from '@/ui';

import { BetterishShare } from '../../../modules/betterish-share/src';

/** Where a shared photo can go. Each screen reads `shared` and adds the photos to its form. */
export const SHARE_TARGETS: { route: string; title: string; sub: string; icon: IconName; feature?: string }[] = [
  { route: 'MemoryEdit', title: 'Memory', sub: 'Save the moment with a line', icon: 'heart' },
  { route: 'StoryEdit', title: 'Story', sub: 'Tell the longer version', icon: 'learn', feature: 'Stories' },
  { route: 'GadgetAdd', title: 'Tech flex', sub: 'A gadget you own', icon: 'laptop', feature: 'Gadgets' },
  { route: 'ClothAdd', title: 'The drip', sub: 'Something to wear', icon: 'shirt', feature: 'Wardrobe' },
];

/** The "Add to Betterish" sheet that opens when photos are shared from another app. Android only. */
export function ShareIn() {
  const [uris, setUris] = useState<string[]>([]);
  const off = useStat('discover.off') as string[] | undefined;
  useEffect(() => {
    const S = BetterishShare;
    if (!S) return;
    const take = () => { const got = S.take(); if (got.length) setUris(got); };
    take();
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') take(); });
    const b = S.addListener('share', (e) => { if (e.uris.length) setUris(e.uris); });
    return () => { a.remove(); b.remove(); };
  }, []);
  const n = uris.length;
  const targets = SHARE_TARGETS.filter((t) => !t.feature || isOn(off ?? [], t.feature));
  return (
    <Sheet open={n > 0} onClose={() => setUris([])} title={n === 1 ? 'Add this photo to' : `Add ${n} photos to`}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {uris.map((u) => <Image key={u} source={{ uri: u }} style={{ width: n === 1 ? 160 : 96, height: n === 1 ? 160 : 96, borderRadius: 14 }} contentFit="cover" accessibilityLabel="Shared photo" />)}
      </ScrollView>
      <Group rows={targets.map((t) => ({ key: t.route, lead: <Icon name={t.icon} size={22} />, title: t.title, sub: t.sub, onPress: () => { const shared = uris.join('\n'); setUris([]); go(t.route, { shared }); } }))} />
      <View style={{ minHeight: 8 }} />
      <T size={14} lh={20} color="sub" center>The photo is copied into Betterish. The original stays where it is.</T>
    </Sheet>
  );
}
