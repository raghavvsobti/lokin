import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, eachDay, type Day } from '@/lib/time';

import { dayCount, live } from '../medicine/logic';
import type { EmergencyCard, Illness } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'sick.active': { arg: void; value: Illness };
    'sick.days': { arg: void; value: number };
    'glow.sleepLastNight': { arg: void; value: number };
    'glow.sleepAvg': { arg: number; value: number };
    'glow.stepsToday': { arg: void; value: number };
    'glow.eatOutCount': { arg: { from: Day; to: Day }; value: number };
    'glow.emergencyCard': { arg: void; value: EmergencyCard };
  }
}

const activeOf = (list: readonly Illness[]): Illness | null => live(list).find((i) => i.endedAt === null) ?? null;

registerStats([
  defineStat({ id: 'sick.active', needs: ['glow'], daily: false, fn: (s) => activeOf(s.glow.illnesses) }),
  defineStat({ id: 'sick.days', needs: ['glow'], fn: (s, at) => { const a = activeOf(s.glow.illnesses); return a ? dayCount(a.startedAt, at) : null; } }),
  // Health Connect arrives in P3. Until then these report no data, never a made up number (D31).
  defineStat({ id: 'glow.sleepLastNight', needs: ['glow'], fn: (s, at) => s.glow.body.find((b) => b.day === dayKey(at))?.sleepMin ?? null }),
  defineStat({ id: 'glow.sleepAvg', needs: ['glow'], fn: (s, _at, days) => {
    const rows = live(s.glow.body).slice(-days).map((b) => b.sleepMin).filter((n): n is number => n !== null);
    return rows.length ? Math.round(rows.reduce((a, b) => a + b, 0) / rows.length) : null;
  } }),
  defineStat({ id: 'glow.stepsToday', needs: ['glow'], fn: (s, at) => s.glow.body.find((b) => b.day === dayKey(at))?.steps ?? null }),
  defineStat({ id: 'glow.eatOutCount', needs: ['glow'], daily: false, fn: (s, _at, r) => {
    const days = new Set(eachDay(r));
    return live(s.glow.meals).filter((m) => days.has(m.day) && m.place === 'Eating out').length;
  } }),
  defineStat({ id: 'glow.emergencyCard', needs: ['glow'], daily: false, fn: (s) => s.glow.card }),
]);
