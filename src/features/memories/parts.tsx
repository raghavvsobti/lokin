import { Image } from 'expo-image';
import { View } from 'react-native';

import { uriOf, type MediaRef } from '@/lib/media';
import { useTheme } from '@/theme';
import { Icon } from '@/ui';

const PLAY = '<path d="M8 5.500v13l11-6.500z"/>';

/** A row of small picture tiles. A photo shows itself, anything else is a dark tile with a play mark. */
export function Thumbs({ media, size = 64 }: { media: readonly MediaRef[]; size?: number }) {
  const { c } = useTheme();
  if (!media.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {media.map((m) => (
        <View key={m.id} style={{ width: size, height: size, borderRadius: 14, overflow: 'hidden', backgroundColor: c.fill }}>
          {m.kind === 'photo' ? (
            <Image source={{ uri: uriOf(m) }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="Photo" />
          ) : (
            <View accessibilityLabel="Video" style={{ flex: 1, backgroundColor: '#17140f', alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={PLAY} size={24} color="#fbf8f1" />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
