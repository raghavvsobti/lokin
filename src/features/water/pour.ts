import type { AudioPlayer } from 'expo-audio';

// The same file the Water notification channel plays, so the preview matches the ping.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const POUR = require('../../../assets/sounds/pour.wav') as number;

let player: AudioPlayer | null = null;

/** Plays the water pouring sound once. Quietly does nothing where audio is not available. */
export function playPour(): void {
  try {
    // Loaded on first tap, so screens that never play it never load the audio module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    player ??= createAudioPlayer(POUR);
    void player.seekTo(0);
    player.play();
  } catch {
    player = null;
  }
}
