import type { AudioPlayer } from 'expo-audio';

import { keyOf, SOUNDS, type SoundId } from './looks';

// Short original sounds made by scripts/make-tick-sounds.py, each under 30 KB.
/* eslint-disable @typescript-eslint/no-require-imports */
const FILES: Record<SoundId, number> = {
  pop: require('../../../assets/sounds/tick-pop.wav') as number,
  chime: require('../../../assets/sounds/tick-chime.wav') as number,
  marimba: require('../../../assets/sounds/tick-marimba.wav') as number,
  sparkle: require('../../../assets/sounds/tick-sparkle.wav') as number,
};
/* eslint-enable @typescript-eslint/no-require-imports */

const players = new Map<SoundId, AudioPlayer>();

/** Plays a worn tick sound once. `worn` is the stored id, `sound:pop`. Quietly does nothing where audio is not available. */
export function playTick(worn: string | null | undefined): void {
  const key = keyOf(worn);
  if (!key || !(SOUNDS as readonly string[]).includes(key)) return;
  const id = key as SoundId;
  try {
    // Loaded on first use, so a phone that wears no sound never loads the audio module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    let p = players.get(id);
    if (!p) { p = createAudioPlayer(FILES[id]); players.set(id, p); }
    void p.seekTo(0);
    p.play();
  } catch {
    players.delete(id);
  }
}
