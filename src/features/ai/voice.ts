import { Platform } from 'react-native';
import { create } from 'zustand';

import { BetterishVoice } from '../../../modules/betterish-voice/src';

import type { Lang } from './store';

export const PACES = ['Slow', 'Normal', 'Fast'] as const;
export type Pace = (typeof PACES)[number];
export const TONES = ['Deep', 'Normal', 'Bright'] as const;
export type Tone = (typeof TONES)[number];
const RATE: Record<Pace, number> = { Slow: 0.85, Normal: 1, Fast: 1.2 };
const PITCH: Record<Tone, number> = { Deep: 0.82, Normal: 1, Bright: 1.18 };

export type VoiceInfo = { id: string; lang: string; net: boolean; name: string };
export type VoicePrefs = { lang: Lang; voice: string | null; pace: Pace; tone: Tone };

/** Whether something is being read out now, and which message. */
export const useVoice = create<{ speaking: boolean; msgId: string | null }>(() => ({ speaking: false, msgId: null }));
const quiet = () => useVoice.setState({ speaking: false, msgId: null });

const synth = (): SpeechSynthesis | null => (Platform.OS === 'web' && typeof speechSynthesis !== 'undefined' ? speechSynthesis : null);

try { BetterishVoice?.addListener?.('speaking', (e) => { if (e.on) useVoice.setState({ speaking: true }); else quiet(); }); } catch { /* an older build: no stop signal */ }

/** The voice that fits: Indian English reads Hinglish in Latin letters best, Hindi script needs the Hindi voice. */
const tagOf = (lang: Lang, text = ''): string => (/[\u0900-\u097f]/.test(text) ? 'hi-IN' : lang === 'English' ? 'en-US' : 'en-IN');

/** Text as it should be said: no ticks, bullets, symbols or links. */
export function spoken(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, 'a link')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/[✓*_#`~|<>]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const canListen = (): boolean => { try { return BetterishVoice?.canListen() ?? false; } catch { return false; } };
export const canSpeak = (): boolean => BetterishVoice != null || synth() != null;

export async function listen(lang: Lang): Promise<string | null> {
  try { return (await BetterishVoice?.listen(tagOf(lang), 'Talk to Flick')) ?? null; } catch { return null; }
}

/** Read aloud. Cuts off whatever was being read. `msgId` says which message, so its button can show Stop. */
export function speak(text: string, p: VoicePrefs, msgId: string | null = null): void {
  const say = spoken(text);
  if (!say) return;
  const tag = tagOf(p.lang, say);
  try {
    const web = synth();
    if (BetterishVoice) {
      BetterishVoice.speak(say, tag, p.voice ?? '', RATE[p.pace], PITCH[p.tone]);
    } else if (web) {
      web.cancel();
      const u = new SpeechSynthesisUtterance(say);
      const v = web.getVoices().find((x) => x.voiceURI === p.voice);
      if (v) u.voice = v; else u.lang = tag;
      u.rate = RATE[p.pace];
      u.pitch = PITCH[p.tone];
      u.onend = quiet;
      u.onerror = quiet;
      web.speak(u);
    } else return;
    useVoice.setState({ speaking: true, msgId });
  } catch {
    quiet();
  }
}

/** Stop reading, now. */
export function hush(): void {
  try { BetterishVoice?.hush(); synth()?.cancel(); } catch { /* nothing was speaking */ }
  quiet();
}

const GROUPS: readonly [string, string][] = [['en-IN', 'Indian English'], ['hi-IN', 'Hindi'], ['en-US', 'American'], ['en-GB', 'British'], ['en-AU', 'Australian']];
const PER_GROUP = 6;

/** Phone voice ids are codes. Give each a name a person can pick: `Indian English 2`. Offline ones first. */
export function nameVoices(list: readonly { id: string; lang: string; net: boolean }[]): VoiceInfo[] {
  const out: VoiceInfo[] = [];
  for (const [tag, label] of GROUPS) {
    const mine = list.filter((v) => v.lang === tag).sort((a, b) => Number(a.net) - Number(b.net) || a.id.localeCompare(b.id)).slice(0, PER_GROUP);
    mine.forEach((v, i) => out.push({ ...v, name: mine.length === 1 ? label : `${label} ${i + 1}` }));
  }
  return out;
}

/** The voices this device can read with. Empty when it cannot say, or has only its usual one. */
export async function voices(): Promise<VoiceInfo[]> {
  try {
    if (BetterishVoice?.voices) return nameVoices(await BetterishVoice.voices());
    const web = synth();
    if (web) return web.getVoices().filter((v) => /^(en|hi)\b/i.test(v.lang)).slice(0, 24).map((v) => ({ id: v.voiceURI, lang: v.lang, net: !v.localService, name: v.name }));
  } catch { /* none to offer */ }
  return [];
}

/* ---------- quick ways in ---------- */

/** True in a build that carries the second icon and the assistant hook. */
export const canFast = (): boolean => typeof BetterishVoice?.setIcon === 'function';
export const iconOn = (): boolean => { try { return BetterishVoice?.iconOn?.() ?? false; } catch { return false; } };
export function setIcon(on: boolean): void { try { BetterishVoice?.setIcon?.(on); } catch { /* the phone said no */ } }
export const isAssistant = (): boolean => { try { return BetterishVoice?.isAssistant?.() ?? false; } catch { return false; } };
export async function openAssistSettings(): Promise<void> { try { await BetterishVoice?.openAssistSettings?.(); } catch { /* no such page */ } }
