import { Image } from 'expo-image';
import { View } from 'react-native';

import { Art } from '@/ui';
import { ART } from './art';
import type { Picture } from './store';

/** A vision board picture: the user's photo, or the seeded drawing on its tile color. */
export function PictureFill({ p, art }: { p: Picture; art: number }) {
  if (p.uri) {
    return <Image source={{ uri: p.uri }} contentFit="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} accessibilityLabel={p.title} />;
  }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      {p.art ? <Art xml={ART[p.art]} size={art} /> : null}
    </View>
  );
}
