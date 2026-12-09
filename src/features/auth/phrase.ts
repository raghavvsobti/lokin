import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { useAuth } from './store';

/** 256 short, easy words: one random byte picks one word, so 8 words carry 64 random bits. */
const WORDS = [
  'mango', 'river', 'lamp', 'seven', 'cotton', 'kite', 'silver', 'monsoon', 'apple', 'arrow', 'autumn', 'bamboo', 'banana', 'basket', 'beach', 'bell',
  'berry', 'blanket', 'bloom', 'bottle', 'breeze', 'brick', 'bridge', 'bubble', 'butter', 'cabin', 'cactus', 'camel', 'candle', 'canvas', 'carpet', 'castle',
  'cedar', 'chalk', 'cherry', 'chess', 'cinema', 'circle', 'cloud', 'clover', 'coconut', 'comet', 'copper', 'coral', 'cricket', 'crystal', 'cumin', 'curtain',
  'daisy', 'desert', 'diamond', 'dolphin', 'dragon', 'drum', 'eagle', 'earth', 'echo', 'eleven', 'ember', 'falcon', 'feather', 'fennel', 'fig', 'flame',
  'flute', 'forest', 'fossil', 'fountain', 'garden', 'garlic', 'ginger', 'glacier', 'globe', 'golden', 'grape', 'guava', 'hammer', 'harbor', 'harvest', 'hazel',
  'helmet', 'honey', 'horizon', 'island', 'ivory', 'jacket', 'jasmine', 'jelly', 'jungle', 'kettle', 'kiwi', 'ladder', 'lagoon', 'lantern', 'lemon', 'lily',
  'lion', 'lotus', 'magnet', 'maple', 'marble', 'meadow', 'melon', 'mint', 'mirror', 'moon', 'mountain', 'muffin', 'nectar', 'needle', 'nest', 'nickel',
  'ocean', 'olive', 'onion', 'orange', 'orbit', 'otter', 'paddle', 'palm', 'panda', 'paper', 'parrot', 'peach', 'pearl', 'pebble', 'pepper', 'piano',
  'pillow', 'pine', 'planet', 'plum', 'pocket', 'pond', 'poppy', 'puzzle', 'quartz', 'quiet', 'rabbit', 'radio', 'rain', 'rainbow', 'raven', 'ribbon',
  'rice', 'rocket', 'rose', 'saffron', 'sail', 'salt', 'sand', 'sapphire', 'scarf', 'shadow', 'shell', 'signal', 'snow', 'spark', 'spice', 'spoon',
  'spring', 'star', 'stone', 'storm', 'sugar', 'summer', 'sunset', 'swan', 'table', 'tea', 'temple', 'thunder', 'tiger', 'timber', 'tomato', 'topaz',
  'tower', 'train', 'tulip', 'turtle', 'twelve', 'umbrella', 'valley', 'velvet', 'violet', 'violin', 'walnut', 'wave', 'whale', 'wheat', 'willow', 'window',
  'winter', 'wolf', 'wool', 'yellow', 'zebra', 'zinc', 'acorn', 'amber', 'anchor', 'aqua', 'atlas', 'badge', 'balloon', 'beacon', 'biscuit', 'blossom',
  'canyon', 'cardamom', 'carrot', 'cashew', 'chili', 'cobalt', 'compass', 'cookie', 'cosmos', 'crane', 'crown', 'dawn', 'delta', 'dune', 'emerald', 'fable',
  'ferry', 'firefly', 'frost', 'galaxy', 'gecko', 'glow', 'granite', 'gull', 'hill', 'iris', 'jade', 'kayak', 'koala', 'lava', 'lychee', 'maze',
  'mocha', 'noodle', 'oasis', 'opal', 'papaya', 'petal', 'prism', 'quill', 'reef', 'ruby', 'sage', 'sitar', 'tamarind', 'thistle', 'tide', 'vanilla',
] as const;

const KEY = 'lokin.recovery-phrase';

export function generatePhrase(): string[] {
  return Array.from(Crypto.getRandomBytes(8), (b) => WORDS[b % WORDS.length]);
}

/** The saved phrase, or a new one saved now. Native: expo-secure-store. Web: the auth store (no secure storage in a browser). */
export async function loadPhrase(): Promise<string[]> {
  if (Platform.OS === 'web') {
    const saved = useAuth.getState().webPhrase;
    if (saved) return saved.split(' ');
    const fresh = generatePhrase();
    useAuth.getState().set({ webPhrase: fresh.join(' ') });
    return fresh;
  }
  const saved = await SecureStore.getItemAsync(KEY);
  if (saved) return saved.split(' ');
  const fresh = generatePhrase();
  await SecureStore.setItemAsync(KEY, fresh.join(' '));
  return fresh;
}
