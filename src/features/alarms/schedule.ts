/**
 * Local notifications for alarms and reminders. Every-day alarms go through
 * `scheduleDaily`; weekday sets, one-off dates and styled alarms use
 * expo-notifications directly with a channel per style. Web has no local
 * notifications, so everything is a no-op there.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PingKind } from '@/lib/inbox';
import { askPermission, cancel, scheduleDaily, usePings } from '@/lib/notify';
import { fmtTime } from '@/features/today/dates';
import type { Alarm, AlarmStyle } from './store';

const web = Platform.OS === 'web';
let channels = false;

async function ready() {
  if (web) return false;
  const p = await Notifications.getPermissionsAsync();
  const ok = p.granted || (await askPermission());
  if (ok && Platform.OS === 'android' && !channels) {
    await Notifications.setNotificationChannelAsync('alarms', { name: 'Alarms', importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 500, 300, 500], bypassDnd: true });
    await Notifications.setNotificationChannelAsync('silent', { name: 'Silent', importance: Notifications.AndroidImportance.LOW, sound: null, enableVibrate: false });
    channels = true;
  }
  return ok;
}

/** True when notifications are already allowed, without asking. */
export async function granted() {
  if (web) return false;
  return (await Notifications.getPermissionsAsync()).granted;
}

const channel = (s: AlarmStyle) => (s === 'Alarm' ? 'alarms' : s === 'Silent' ? 'silent' : 'default');

type Ping = { kind: PingKind; title: string; body: string; to: string; style: AlarmStyle; vibrate?: boolean };

function content(p: Ping): Notifications.NotificationContentInput {
  return { title: p.title, body: p.body, data: { to: p.to, kind: p.kind }, sound: p.style !== 'Silent', vibrate: p.vibrate === false ? [] : undefined, priority: p.style === 'Alarm' ? Notifications.AndroidNotificationPriority.MAX : undefined };
}

async function at(p: Ping, trigger: Notifications.NotificationTriggerInput) {
  return Notifications.scheduleNotificationAsync({ content: content(p), trigger });
}

/** Daily at a time. Plain notifications use scheduleDaily from the shared notify lib. */
async function daily(p: Ping, minutes: number) {
  if (p.style === 'Notification' && p.vibrate !== false) return scheduleDaily(p.kind, p.title, p.body, fmtTime(minutes), p.to);
  return at(p, { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: Math.floor(minutes / 60), minute: minutes % 60, channelId: channel(p.style) });
}

/** Weekly on Monday-first weekday i. Expo counts 1 = Sunday. */
async function weekly(p: Ping, i: number, minutes: number) {
  return at(p, { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: ((i + 1) % 7) + 1, hour: Math.floor(minutes / 60), minute: minutes % 60, channelId: channel(p.style) });
}

export async function cancelAll(ids: string[]) {
  await Promise.all(ids.map((id) => cancel(id)));
}

/**
 * Schedules one alarm and returns its notification ids. Cancels the old ones first.
 * `lit` tells the streak saver whether today is already lit.
 */
export async function scheduleAlarm(a: Alarm, lit = false): Promise<string[]> {
  await cancelAll(a.notifIds);
  if (!a.on || !usePings.getState().on[a.ping] || !(await ready())) return [];
  const p: Ping = { kind: a.ping, title: a.label, body: '', to: a.to, style: a.style, vibrate: a.vibrate };
  const ids: (string | null)[] = [];
  if (a.kind === 'time') {
    p.body = `It is ${fmtTime(a.minutes)}. Tap to tick it.`;
    if (a.days.every(Boolean)) ids.push(await daily(p, a.minutes));
    else for (let i = 0; i < 7; i++) if (a.days[i]) ids.push(await weekly(p, i, a.minutes));
  } else if (a.kind === 'interval') {
    p.body = 'Drink a glass now.';
    for (let m = a.minutes; m <= (a.until ?? 1200); m += a.gap ?? 90) ids.push(await daily(p, m));
  } else if (a.kind === 'saver') {
    p.body = 'Your day is not lit yet. Tick one more habit.';
    const when = new Date();
    when.setHours(Math.floor(a.minutes / 60), a.minutes % 60, 0, 0);
    if (lit || when.getTime() <= Date.now()) when.setDate(when.getDate() + 1);
    ids.push(await at(p, { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: channel(a.style) }));
  } else if (a.kind === 'recap') {
    p.title = 'The recap is ready';
    p.body = 'Your week in numbers. Tap to open.';
    ids.push(await weekly(p, 6, a.minutes));
    ids.push(await at(p, { type: Notifications.SchedulableTriggerInputTypes.MONTHLY, day: 1, hour: 9, minute: 0, channelId: channel(a.style) }));
  }
  // Birthday wishes are scheduled per person by the Squad feature; this switch only gates them.
  return ids.filter((x): x is string => !!x);
}

/** A one-off or repeating reminder ping. Returns ids. */
export async function scheduleReminder(r: { title: string; body: string; date: Date; repeat: string; style: AlarmStyle; nudgeMin: number }): Promise<string[]> {
  if (!(await ready())) return [];
  const p: Ping = { kind: 'squad', title: r.title, body: r.body, to: 'Tasks', style: r.style };
  const ids: string[] = [];
  const one = async (when: Date, title: string) => {
    const q = { ...p, title };
    const h = when.getHours();
    const m = when.getMinutes();
    const ch = channel(r.style);
    const T = Notifications.SchedulableTriggerInputTypes;
    if (r.repeat === 'Every day') return at(q, { type: T.DAILY, hour: h, minute: m, channelId: ch });
    if (r.repeat === 'Every week') return at(q, { type: T.WEEKLY, weekday: when.getDay() + 1, hour: h, minute: m, channelId: ch });
    if (r.repeat === 'Every month') return at(q, { type: T.MONTHLY, day: when.getDate(), hour: h, minute: m, channelId: ch });
    if (r.repeat === 'Every year') return at(q, { type: T.YEARLY, month: when.getMonth(), day: when.getDate(), hour: h, minute: m, channelId: ch });
    if (when.getTime() <= Date.now()) return null;
    return at(q, { type: T.DATE, date: when, channelId: ch });
  };
  const main = await one(r.date, r.title);
  if (main) ids.push(main);
  if (r.nudgeMin > 0) {
    const early = await one(new Date(r.date.getTime() - r.nudgeMin * 60000), `Soon: ${r.title}`);
    if (early) ids.push(early);
  }
  return ids;
}
