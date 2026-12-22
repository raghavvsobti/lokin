import { LokinVoice } from '../../../modules/lokin-voice/src';

import type { Lang } from './store';

/** The voice that fits: Indian English reads Hinglish in Latin letters best, Hindi script needs the Hindi voice. */
const tagOf = (lang: Lang, text = ''): string => (/[\u0900-\u097f]/.test(text) ? 'hi-IN' : lang === 'English' ? 'en-US' : 'en-IN');

export const canListen = (): boolean => { try { return LokinVoice?.canListen() ?? false; } catch { return false; } };
export const canSpeak = (): boolean => LokinVoice != null;

export async function listen(lang: Lang): Promise<string | null> {
  try { return (await LokinVoice?.listen(tagOf(lang), 'Talk to lokinAi')) ?? null; } catch { return null; }
}
export function speak(text: string, lang: Lang): void {
  try { LokinVoice?.speak(text, tagOf(lang, text)); } catch { /* stays silent */ }
}
export function hush(): void {
  try { LokinVoice?.hush(); } catch { /* nothing was speaking */ }
}
