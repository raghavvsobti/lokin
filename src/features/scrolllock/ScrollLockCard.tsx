import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';

import { dayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Mascot } from '@/features/flame/Mascot';
import { Btn, Card, Field, Pills, Seg, Sheet, T, Toggles, Track } from '@/ui';

import { costLine, FEEDS, flameOf, LIMITS, MODES, modeOf, parseLimit, split, standing, streakLine, type Counts } from './logic';
import { canLock, canTest, counts, openAccessibility, openAppInfo, push, serviceOff, serviceOn, testAction, type TestAction } from './phone';
import { useScrollLock } from './store';

const STEPS = [
  'Tap "Open Accessibility" below.',
  'Find "Betterish Scroll lock" under Installed apps (or Downloaded apps).',
  'Switch it on and allow it.',
  'Come back here.',
];

/**
 * Scroll lock on the Screen time page: today's Reels and Shorts against the daily limit, the
 * switch, and the settings. Android only, and only in a build that carries the betterish-scroll
 * module: an older build shows what it is and says a newer app is needed.
 */
export function ScrollLockCard() {
  const { c } = useTheme();
  const s = useScrollLock();
  const able = canLock();
  const [granted, setGranted] = useState(() => serviceOn());
  const [data, setData] = useState<Counts>(() => counts(dayKey()));
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');

  const refresh = useCallback(() => {
    setGranted(serviceOn());
    setData(counts(dayKey()));
  }, []);
  // Back from the phone's settings, or back from scrolling: the numbers have moved.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const run = (a: TestAction) => { testAction(a); refresh(); };

  // Off happens at once. On is the phone's to give, so that way opens its Accessibility page.
  const recheck = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (recheck.current) clearTimeout(recheck.current); }, []);
  const setAccess = (on: boolean) => {
    if (on) { if (!s.on) s.setOn(true); void openAccessibility(); return; }
    if (!serviceOff()) { void openAccessibility(); return; }
    setGranted(false);
    // The phone takes a moment to write it down. Then show what it really says.
    recheck.current = setTimeout(refresh, 1200);
  };

  if (!able) {
    return (
      <Card>
        <T size={20} lh={26} w={700} title accessibilityRole="header">Scroll lock</T>
        <T size={15} lh={21} color="sub" style={{ marginTop: 6 }}>A daily limit on Reels and Shorts, with the count on screen while you scroll. It needs the newest Betterish for Android. Install the latest build to turn it on.</T>
      </Card>
    );
  }

  const st = standing(data.today.total, s.limit);
  const flame = flameOf(data.today.total, s.limit);
  const mode = MODES.find((m) => m.key === s.mode) ?? MODES[0]!;
  const streak = streakLine(data.streak);
  const parts = split(data.today.byFeed);
  const live = s.on && granted;
  const peak = Math.max(s.limit, ...data.week.map((d) => d.total), 1);
  const typed = parseLimit(custom);
  const preset = (LIMITS as readonly number[]).includes(s.limit) ? String(s.limit) : '';

  const turnOn = () => {
    s.setOn(true);
    push({ ...useScrollLock.getState(), on: true });
    refresh();
  };

  return (
    <>
      {s.on || granted ? (
        <Toggles rows={[{
          title: 'Accessibility access',
          sub: granted
            ? 'Bank apps can refuse to open while this is on. Turn it off here, then back on after.'
            : 'Off. Reels and Shorts are not counted or capped. Turning it on opens your phone’s settings: pick Betterish Scroll lock.',
          on: granted, onChange: setAccess,
        }]} />
      ) : null}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} lh={26} w={700} title accessibilityRole="header">Scroll lock</T>
            <T size={15} lh={20} color="sub">{live ? 'Reels and Shorts, counted and capped.' : s.on ? 'Switched on here. One phone setting to go.' : 'A daily limit on Reels and Shorts.'}</T>
          </View>
          {live ? <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: HERO.mint }}><T size={13} lh={17} w={700} color="#17140f">On</T></View> : null}
        </View>

        {live ? (
          <View testID="scroll-today" style={{ marginTop: 14 }}>
            <View testID="scroll-streak" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: c.fill }}>
              <Mascot mood={data.streak > 0 ? 'blazing' : 'asleep'} size={56} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={22} lh={27} w={800} title>{streak.title}</T>
                <T size={14} lh={19} color="sub">{streak.sub}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 }}>
              <Mascot mood={flame.mood} size={84} disc />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <T size={40} lh={44} w={800} title>{String(st.used)}</T>
                  <T size={17} lh={22} color="sub">{`of ${s.limit} today`}</T>
                </View>
                <T size={16} lh={21} w={700}>{flame.name}</T>
                <T size={14} lh={19} color="sub">{flame.line}</T>
              </View>
            </View>
            <View style={{ marginTop: 8 }}><Track pct={Math.min(100, (st.used / s.limit) * 100)} color={st.spent ? c.danger : undefined} h={8} /></View>
            <T size={15} lh={20} w={600} color={st.spent ? 'danger' : 'ink'} style={{ marginTop: 8 }}>{st.line}</T>
            {data.today.total > 0 ? <T testID="scroll-cost" size={14} lh={19} color="sub" style={{ marginTop: 2 }}>{`What it cost: ${costLine(data.today.total, data.mins, data.visits)}.`}</T> : null}
            {parts ? <T size={14} lh={19} color="sub" style={{ marginTop: 2 }}>{parts}</T> : null}
            {data.bonus > 0 ? <T size={14} lh={19} color="sub" style={{ marginTop: 2 }}>{`${mode.label} mode gave ${data.bonus} extra today.`}</T> : null}
            {data.trapped ? <T size={14} lh={19} color="sub" style={{ marginTop: 2 }}>A look-up turned into scrolling today. The ask is off until tomorrow.</T> : null}
            <View accessibilityLabel={`The last 7 days: ${data.week.map((d) => d.total).join(', ')}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 56, marginTop: 14 }}>
              {data.week.map((d) => (
                <View key={d.day} style={{ flex: 1, height: Math.max(4, Math.round((d.total / peak) * 56)), borderRadius: 4, backgroundColor: d.total > s.limit ? c.danger : d.day === data.today.day ? c.ink : c.line }} />
              ))}
            </View>
            <T size={13} lh={18} color="sub" style={{ marginTop: 4 }}>Last 7 days. Today is the dark bar.</T>
          </View>
        ) : null}

        {s.on && !granted ? (
          <View testID="scroll-setup" style={{ marginTop: 14, gap: 8 }}>
            {STEPS.map((t, i) => (
              <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}><T size={13} lh={17} w={700} color={c.onink}>{String(i + 1)}</T></View>
                <T size={15} lh={21} style={{ flex: 1 }}>{t}</T>
              </View>
            ))}
            <T size={14} lh={19} color="sub" style={{ marginTop: 4 }}>If the switch is greyed out with "Restricted setting": open App info, tap the three dots at the top right, and choose "Allow restricted settings". Then try again.</T>
          </View>
        ) : null}

        <View style={{ gap: 8, marginTop: 14 }}>
          {!s.on ? <Btn label="Turn on Scroll lock" onPress={turnOn} /> : null}
          {s.on && !granted ? <Btn label="Open Accessibility" onPress={() => void openAccessibility()} /> : null}
          {s.on && !granted ? <Btn kind="s" label="Open App info" onPress={() => void openAppInfo()} /> : null}
          {s.on ? <Btn kind="s" label={`Limit and settings: ${s.limit} a day, ${mode.label}`} onPress={() => { setCustom(''); setOpen(true); }} /> : null}
        </View>
        <T size={13} lh={18} color="sub" style={{ marginTop: 10 }}>It only looks for the Reels or Shorts player in the apps you pick. It reads no text and nothing leaves this phone.</T>
      </Card>

      <Sheet open={open} onClose={() => setOpen(false)} title="Scroll lock">
        <T w={600}>Reels and Shorts a day</T>
        <Pills wrap options={LIMITS.map(String)} value={preset} onChange={(v) => { s.setLimit(Number(v)); setCustom(''); }} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1, minHeight: 48, borderRadius: 14, backgroundColor: c.fill, paddingHorizontal: 14, justifyContent: 'center' }}>
            <Field value={custom} onChangeText={setCustom} placeholder={preset ? 'Or your own number' : `Now ${s.limit}. Type another`} accessibilityLabel="Your own limit" keyboardType="number-pad" />
          </View>
          <Btn kind="s" label="Set" disabled={typed === null} onPress={() => { if (typed !== null) { s.setLimit(typed); setCustom(''); } }} />
        </View>
        {custom.trim() && typed === null ? <T size={14} lh={19} color="danger">A whole number from 1 to 500.</T> : null}
        <T size={14} lh={19} color="sub">Each new video counts one, across every app below. Your flame burns down as the count climbs. Stop at the wall and your streak grows.</T>

        <T w={600} style={{ marginTop: 6 }}>Past the limit</T>
        <Seg options={MODES.map((m) => m.label)} value={mode.label} onChange={(v) => s.setMode(modeOf(v))} />
        <T testID="scroll-mode-line" size={14} lh={19} color="sub">{mode.line}</T>
        {s.mode !== 'strict' ? <T size={14} lh={19} color="sub">Extra videos burn your streak.</T> : null}

        <T w={600} style={{ marginTop: 6 }}>Count these</T>
        <Toggles rows={FEEDS.map((f) => ({ title: f.label, on: s.feeds[f.key] !== false, onChange: (v: boolean) => s.setFeed(f.key, v) }))} />

        <Toggles rows={[
          { title: 'Let Reels from friends through', sub: 'A Reel opened from a chat plays free and is not counted. Swipe on to other Reels and counting starts again.', on: s.shared, onChange: s.setShared },
          { title: 'Ask when I open Shorts', sub: 'Say you are looking something up and that video is free. Swipe through more than two and it counts as scrolling. The ask then stays off until tomorrow.', on: s.lookup, onChange: s.setLookup },
          { title: 'Breathers', sub: 'A few seconds of pause when you come back for more, and every few videos once your flame is low. The scroll stops being automatic.', on: s.bumps, onChange: s.setBumps },
          { title: 'Fade the screen', sub: 'The video gets darker as your flame dies. Less shine, less pull.', on: s.dim, onChange: s.setDim },
          { title: 'Tap the flame for Flick', sub: 'The flame over a Reel becomes a button. One tap and you are out of the feed, talking to Flick.', on: s.ai, onChange: s.setAi },
          { title: 'Show the flame and the count while I scroll', sub: 'Your flame and how many you have watched. No total, so there is nothing to spend down.', on: s.counter, onChange: s.setCounter },
          { title: 'Scroll lock', sub: 'Off stops the counting and the limit.', on: s.on, onChange: (v: boolean) => { s.setOn(v); if (!v) setOpen(false); } },
        ]} />

        {canTest() ? (
          <View testID="scroll-testing" style={{ gap: 8, marginTop: 6 }}>
            <T w={600}>Testing</T>
            <T size={14} lh={19} color="sub">For trying the lock out. These change real numbers on this phone.</T>
            <Btn kind="s" label="Set streak to 0" onPress={() => run('streak0')} />
            <Btn kind="s" label="Start a new streak" onPress={() => run('streakNew')} />
            <Btn kind="s" label="Reset today’s count" onPress={() => run('today')} />
            <T testID="scroll-seen" size={13} lh={18} color="sub">{`Seen today: player found ${data.enters} times, ${data.swipes} swipes, ${data.visits} visits. Streak ${data.streak}.`}</T>
          </View>
        ) : null}
      </Sheet>
    </>
  );
}
