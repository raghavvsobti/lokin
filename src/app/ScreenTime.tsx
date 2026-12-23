import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

import { compareLine, dueAlerts, limitStatus, summarize, type AppUse, type Summary } from '@/features/screentime/logic';
import { canRead, hasAccess, onReturn, openAccess, readDay } from '@/features/screentime/phone';
import { hm, useScreenTime } from '@/features/screentime/store';
import { ScrollLockCard } from '@/features/scrolllock/ScrollLockCard';
import { inboxAdd } from '@/lib/inbox';
import { live } from '@/lib/record';
import { addDays, dayKey, now } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Group, Header, Note, Pills, Screen, Section, Seg, Sheet, T, TextBtn, toast, type RowSpec } from '@/ui';

/**
 * Artboard: design/screens/ScreenTime.dc.html
 * Reads Android's usage events through the betterish-usage module once the person turns on Usage access.
 */

const KINDS = ['Video', 'Social', 'Games', 'Music', 'Photos', 'News', 'Work', 'Other'] as const;
const LIMIT_MIN = ['15', '30', '45', '60', '90', '120'] as const;

/**
 * One in-app notice per limit per day, raised when the page refreshes. No OS notification is scheduled:
 * the app cannot read usage in the background yet, so it could not know when a limit is crossed.
 */
function raiseLimitNotices(sum: Summary, today: string) {
  const st = useScreenTime.getState();
  const due = dueAlerts(live(st.limits), sum, today);
  if (!due.length) return;
  const nameOf = (pkg: string) => sum.apps.find((a) => a.pkg === pkg)?.label ?? pkg;
  for (const d of due) {
    const name = nameOf(d.limit.pkg);
    const body = `${name}: ${hm(d.used)} today, limit ${hm(d.limit.minutes)}. Phone down, touch grass.`;
    inboxAdd({ key: `screentime:${d.limit.id}:${today}`, fireAt: now(), kind: 'screentime', title: 'Over a screen time limit', body, to: 'ScreenTime', source: 'app' });
  }
  st.markAlerted(due.map((d) => d.limit.id), today);
  const first = nameOf(due[0].limit.pkg);
  toast(due.length === 1 ? `Over your ${first} limit today.` : `Over ${due.length} limits today.`);
}

export default function ScreenTime() {
  const { c } = useTheme();
  // iPhone has no usage API for apps like this one, so it never reads or asks.
  const ios = Platform.OS === 'ios';
  const limits = live(useScreenTime((s) => s.limits));
  const [state, setState] = useState<'web' | 'needsAccess' | 'loading' | 'ready'>(() => (Platform.OS !== 'android' || !canRead() ? 'web' : hasAccess() ? 'loading' : 'needsAccess'));
  const [today, setToday] = useState<Summary>(() => summarize([]));
  const [yest, setYest] = useState<number | null>(null);
  const [view, setView] = useState<'Apps' | 'Kinds'>('Apps');
  const [editing, setEditing] = useState<{ pkg: string; minutes: string } | null>(null);

  useEffect(() => {
    if (state === 'web') return undefined;
    let alive = true;
    const load = async () => {
      if (!hasAccess()) { useScreenTime.getState().setAccess('needsAccess'); if (alive) setState('needsAccess'); return; }
      const d = dayKey();
      // Time spent in Betterish itself does not count against you.
      const [t, y] = (await Promise.all([readDay(d), readDay(addDays(d, -1))])).map((l) => l.filter((a: AppUse) => !a.self));
      if (!alive) return;
      useScreenTime.getState().putDay(d, t);
      if (y.length) useScreenTime.getState().putDay(addDays(d, -1), y);
      const sum = summarize(t);
      raiseLimitNotices(sum, d);
      setToday(sum);
      setYest(y.length ? summarize(y).totalMin : null);
      setState('ready');
    };
    void load();
    // Back from the settings page, or back to the app later: read again.
    const off = onReturn(() => void load());
    return () => { alive = false; off(); };
  }, [state === 'web']);

  if (state === 'web') {
    return (
      <Screen tab="learn" gap={14} header={<Header title="Screen time" back={{ label: 'Brain', to: 'Cards' }} />}>
        <Card>
          {ios ? (
            <>
              <T size={17} lh={24} w={600} accessibilityRole="header">Screen time needs Android.</T>
              <T size={15} lh={20} color="sub" style={{ marginTop: 6 }}>iPhone keeps this to itself.</T>
            </>
          ) : (
            <>
              <T size={17} lh={24} w={600} accessibilityRole="header">Screen time is Android only.</T>
              <T size={15} lh={20} color="sub" style={{ marginTop: 6 }}>Open Betterish on an Android phone to see it.</T>
            </>
          )}
        </Card>
        {ios ? null : <Section title="On your phone" />}
        {ios ? null : <Group rows={[
          { key: 'a', lead: 'clock', title: 'Today so far', sub: 'Total time on your phone, and how it compares with yesterday.' },
          { key: 'b', lead: 'chart', title: 'Where it went', sub: 'Apps and kinds, biggest first. Video, Social, Games and the rest.' },
          { key: 'c', lead: 'bell', title: 'Limits', sub: 'Pick an app and a number of minutes. Betterish tells you when you pass it. It never blocks anything.' },
          { key: 'e', lead: 'lock', title: 'Scroll lock', sub: 'A daily limit on Reels and Shorts, with the count on screen while you scroll. At the limit they close until tomorrow.' },
          { key: 'd', lead: 'lock', title: 'Stays on the phone', sub: 'Needs Usage access, which you turn on once. Nothing is uploaded.' },
        ]} />}
        {Platform.OS === 'android' ? <ScrollLockCard /> : null}
      </Screen>
    );
  }

  if (state === 'needsAccess') {
    return (
      <Screen tab="learn" gap={14} header={<Header title="Screen time" back={{ label: 'Brain', to: 'Cards' }} />}>
        <Card>
          <T size={20} lh={26} w={700} title accessibilityRole="header">One switch, then the numbers</T>
          <T size={15} lh={21} color="sub" style={{ marginTop: 6 }}>Android keeps track of how long each app is open. Betterish needs Usage access to read it.</T>
          <View style={{ gap: 8, marginTop: 14 }}>
            {['Tap the button below.', 'Find Betterish in the list.', 'Switch on "Permit usage access".', 'Come back here.'].map((t, i) => (
              <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}><T size={13} lh={17} w={700} color={c.onink}>{String(i + 1)}</T></View>
                <T style={{ flex: 1 }} lh={22}>{t}</T>
              </View>
            ))}
          </View>
          <Btn label="Turn on Usage access" onPress={() => void openAccess()} style={{ marginTop: 16 }} />
        </Card>
        <Note>This stays on your phone. Betterish sees app names and minutes, never what you do inside them.</Note>
        <ScrollLockCard />
      </Screen>
    );
  }

  const rows: RowSpec[] = view === 'Apps'
    ? today.apps.slice(0, 12).map((a) => ({ key: a.pkg, title: a.label, sub: a.opens ? `${a.category}. Opened ${a.opens}x` : a.category, trail: hm(a.min) }))
    : today.categories.map((k) => ({ key: k.name, title: k.name, trail: hm(k.min) }));
  const top = today.apps[0];
  // The limit picker shows names. Kinds are their own key, an app is keyed by its package.
  const choices = [...KINDS.map((k) => ({ name: k as string, key: k as string })), ...today.apps.slice(0, 6).map((a) => ({ name: a.label, key: a.pkg }))];
  const nameOf = (key: string) => choices.find((x) => x.key === key)?.name ?? key;

  return (
    <Screen tab="learn" gap={16} header={<Header title="Screen time" back={{ label: 'Brain', to: 'Cards' }} />}>
      <View style={{ backgroundColor: HERO.sky, borderRadius: 24, borderWidth: 1.5, borderColor: '#17140f', padding: 20 }}>
        {state === 'loading' ? <ActivityIndicator color="#17140f" /> : (
          <>
            <T size={15} lh={20} w={600} color="#17140f">Today so far</T>
            <T size={52} lh={58} w={800} title em={-0.03} color="#17140f" accessibilityRole="header">{hm(today.totalMin)}</T>
            <T size={16} lh={22} color="#17140f">{compareLine(today.totalMin, yest)}</T>
            {top ? <T size={14} lh={19} color="#3a342a" style={{ marginTop: 6 }}>{`Most of it: ${top.label}, ${hm(top.min)}.`}</T> : null}
          </>
        )}
      </View>

      <ScrollLockCard />

      {state === 'ready' && today.apps.length ? (
        <>
          <Seg options={['Apps', 'Kinds'] as const} value={view} onChange={setView} />
          <Group rows={rows} />
        </>
      ) : state === 'ready' ? <Note>No app time yet today. Suspiciously calm.</Note> : null}

      <Section title="Limits" />
      <Group rows={[
        ...limits.map((l) => {
          const st = limitStatus(l, today);
          const name = nameOf(l.pkg);
          return { key: l.id, title: name, sub: `${hm(l.minutes)} a day`, trail: st.text, onPress: () => setEditing({ pkg: l.pkg, minutes: String(l.minutes) }) } as RowSpec;
        }),
        { key: 'add', title: 'Add a limit', onPress: () => setEditing({ pkg: today.categories[0]?.name ?? 'Video', minutes: '60' }) },
      ]} />
      {limits.some((l) => limitStatus(l, today).over) ? <T size={14} lh={19} color="danger" style={{ marginHorizontal: 4 }}>Over a limit. Phone down, touch grass.</T> : null}
      <Note>This stays on your phone. No judgment. Numbers refresh each time you open this page.</Note>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Daily limit">
        {editing ? (
          <>
            <T w={600}>For</T>
            <Pills wrap options={[...new Set(choices.map((x) => x.name))]} value={nameOf(editing.pkg)}
              onChange={(name) => setEditing({ ...editing, pkg: choices.find((x) => x.name === name)?.key ?? name })} />
            <T w={600}>Minutes a day</T>
            <Pills options={LIMIT_MIN} value={editing.minutes as (typeof LIMIT_MIN)[number]} onChange={(m) => setEditing({ ...editing, minutes: m })} />
            <Btn label="Save" onPress={() => { useScreenTime.getState().setLimit(editing.pkg, Number(editing.minutes)); setEditing(null); }} />
            {limits.find((l) => l.pkg === editing.pkg) ? (
              <TextBtn label="Remove this limit" onPress={() => { const l = limits.find((x) => x.pkg === editing.pkg); if (l) useScreenTime.getState().removeLimit(l.id); setEditing(null); }} />
            ) : null}
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
