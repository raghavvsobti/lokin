import { Platform } from 'react-native';

import { BetterishRing, type Ring } from '../../../modules/betterish-ring/src';
import { path } from '../routes';
import type { Ms } from '../time';
import { expand } from './expand';
import type { PingRequest } from './types';

/**
 * Alarms that should ring like a call go to Betterish's own ringer (modules/betterish-ring) on Android:
 * a full-screen ring with slide to answer, set as an alarm clock so Doze cannot hold it back.
 * Everything else stays a notification. Web, iOS and older builds keep the notification for alarms too.
 */
export const nativeRing = Platform.OS === 'android' && BetterishRing !== null;

export const isRingRequest = (r: Pick<PingRequest, 'channel'>): boolean => r.channel === 'alarm' || r.channel === 'alarm_novib';

/** How far ahead rings are handed over. The plan is redone each time Betterish opens. */
const HORIZON_DAYS = 30;

/**
 * The link the ring screen opens after you answer. It carries the route path, not the artboard name:
 * tab roots have short paths (`Main` is `/`), and `betterish://Main` opened a screen that does not exist.
 */
export const urlOf = (to: string, params?: Record<string, string>): string => {
  const q = params ? new URLSearchParams(params).toString() : '';
  return `betterish://${path(to).replace(/^\//, '')}${q ? `?${q}` : ''}`;
};

/** Every ring of these requests for the next 30 days (2 for every-few-minutes alarms), soonest first. */
export function toRings(reqs: readonly PingRequest[], at: Ms, tz?: string): Ring[] {
  const out: Ring[] = [];
  for (const r of reqs) {
    const days = r.when.type === 'interval' ? 2 : HORIZON_DAYS;
    for (const o of expand({ ...r, followUps: undefined }, at, days, { tz, max: 60 })) {
      out.push({
        id: o.key, at: o.at, title: r.title, body: r.body, url: urlOf(r.to, r.params), vibrate: r.channel !== 'alarm_novib',
        snoozeMin: r.followUps?.gapMin ?? 5, snoozeLeft: r.followUps?.times ?? 0,
        ...(r.topic ? { topic: r.topic } : {}), ...(r.line ? { line: r.line } : {}), ...(r.sound ? { sound: r.sound, soundName: r.soundName ?? '' } : {}),
      });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 400);
}

export function pushRings(rings: readonly Ring[]): void {
  try { BetterishRing?.setRings(JSON.stringify(rings)); } catch { console.warn('RING_SET_FAIL'); }
}

/** Hand the ringer its flame, lines and roasts. Older builds keep their plain screen. */
export function pushRingStyle(json: string): void {
  try { BetterishRing?.setStyle?.(json); } catch { console.warn('RING_STYLE_FAIL'); }
}

export const ringStatus = () => BetterishRing?.status() ?? { fullScreen: true, exact: true };
export const openFullScreenSettings = () => BetterishRing?.openFullScreenSettings();
export const testRing = (title: string) => BetterishRing?.test(title);
