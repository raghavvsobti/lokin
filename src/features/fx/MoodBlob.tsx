import { View } from 'react-native';

/** Same three moods as the journal store; kept here so fx does not import another feature store. */
type Mood = 'Good' | 'Okay' | 'Low';
import { moodLook } from './blob-shape';

/** Web and tests: a flat blob that takes the mood's colour. Native morphs a Skia shape (MoodBlob.native.tsx). */
export function MoodBlob({ mood, size = 168 }: { mood: Mood | null; size?: number }) {
  const look = moodLook(mood);
  const squash = mood === 'Okay' ? 0.34 : mood === 'Low' ? 0.42 : 0.5;
  return (
    <View testID="mood-blob" accessible={false} importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, backgroundColor: look.color, borderRadius: size * squash, borderBottomLeftRadius: size * (mood === 'Low' ? 0.5 : squash) }} />
  );
}
