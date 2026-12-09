import * as ImagePicker from 'expo-image-picker';

/** Pick one photo from the library. Returns its uri, or null when cancelled. Must run from a tap (web rule). */
export async function pickPhoto(aspect?: [number, number]): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: !!aspect, aspect, quality: 0.8 });
  if (res.canceled || !res.assets?.length) return null;
  return res.assets[0].uri;
}
