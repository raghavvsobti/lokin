import { View } from 'react-native';

import type { MediaRef } from '@/lib/media';
import { MediaView } from '@/ui';

/** A row of small tiles. A photo shows itself, a video is a dark tile with its length. A tap opens the full-screen viewer. */
export function Thumbs({ media, size = 72 }: { media: readonly MediaRef[]; size?: number }) {
  if (!media.length) return null;
  const visual = media.filter((m) => m.kind !== 'audio');
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {visual.map((m) => <MediaView key={m.id} media={m} list={visual} size={size} />)}
    </View>
  );
}
