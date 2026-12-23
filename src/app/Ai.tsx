import '@/features/flame/selectors';

import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Keyboard, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { MAX_PHOTOS, send, stop, undoLast, useAiLive } from '@/features/ai/engine';
import { KeyBox } from '@/features/ai/KeyBox';
import { typedSoFar } from '@/features/ai/typed';
import { loadKeys, useAiKeys } from '@/features/ai/keys';
import { MOM_HOURS, momDay, momLine } from '@/features/ai/mom';
import { insights } from '@/features/ai/patterns';
import { PrefsSheet } from '@/features/ai/PrefsSheet';
import { useAi, type ChatMsg } from '@/features/ai/store';
import { canListen, canSpeak, hush, listen, speak, useVoice } from '@/features/ai/voice';
import { Mascot } from '@/features/flame/Mascot';
import { MOOD_LINE } from '@/features/flame/mood';
import { haptic } from '@/lib/haptics';
import { pickPhotos, takePhoto, uriOf, type MediaRef } from '@/lib/media';
import { live } from '@/lib/record';
import { useStat } from '@/lib/stats';
import { atMin, dayKey, now, useNow } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Field, Group, Header, Icon, IconBtn, MediaStrip, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/Ai.dc.html. Talk to Flick. */

const STARTERS = [
  { label: 'Plan my day', ask: 'Plan the rest of my day around what is open. Keep it real.' },
  { label: 'Review my week', ask: 'Review my last seven days. What went well, what slipped, one change for next week.' },
  { label: 'What am I avoiding?', ask: 'Look at my tasks, habits and goals. What have I been avoiding, and what is the smallest first step?' },
  { label: 'Roast my habits', ask: 'Roast my habits using my real numbers. Then help me.' },
  { label: 'Night debrief', ask: 'Do a night debrief with me. Ask me three short questions about today, one at a time, then save my mood and a journal line.' },
] as const;
/** Sent when the flame over a Reel was tapped. The count comes from the link, so only its digits are used. */
const fromReels = (n: number) => `I was scrolling Reels${n > 0 ? `, ${n} today so far` : ''}, and tapped you to get out. Pull me out: what should I do right now instead? One thing.`;
const SPEAKER = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/>';
const WAVES = '<path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11"/>';
const MUTE = '<path d="M16 9.5l5 5M21 9.5l-5 5"/>';
const STOP = '<rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/>';
const CHECKIN = 'Check in on me. What still needs doing today, and what should I do first?';

/** An answer written out as if typed. A tap shows the rest at once. */
function useTyped(text: string, on: boolean, onDone: () => void): string {
  const [ticks, setTicks] = useState(0);
  const shown = on ? typedSoFar(text, ticks) : text;
  const done = shown.length >= text.length;
  const end = useRef(onDone);
  end.current = onDone;
  useEffect(() => {
    if (!on) return;
    if (done) { end.current(); return; }
    const t = setInterval(() => setTicks((n) => n + 1), 30);
    return () => clearInterval(t);
  }, [on, done]);
  return shown;
}

function Bubble({ m, last, canUndo, reading, typing, onTyped, onRead, onRetry }: { m: ChatMsg; last: boolean; canUndo: boolean; reading: boolean; typing: boolean; onTyped: () => void; onRead?: () => void; onRetry?: () => void }) {
  const { c } = useTheme();
  const mine = m.role === 'user';
  const shown = useTyped(m.text, typing, onTyped);
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', gap: 6 }}>
      {m.photos?.length ? <MediaStrip items={m.photos} /> : null}
      {m.text ? (
        <View accessible accessibilityLabel={`${mine ? 'You' : 'Flick'}: ${m.text}`} style={{ paddingVertical: 11, paddingHorizontal: 15, borderRadius: 20, borderBottomRightRadius: mine ? 6 : 20, borderBottomLeftRadius: mine ? 20 : 6, backgroundColor: mine ? c.ink : c.card, borderWidth: 1.5, borderColor: mine ? c.ink : c.line }}>
          <T size={17} lh={24} color={mine ? c.onink : 'ink'} selectable={!typing} onPress={typing ? onTyped : undefined} testID={typing ? 'typing' : undefined}>{typing ? `${shown}▍` : m.text}</T>
        </View>
      ) : null}
      {m.did?.length && !typing ? (
        <View style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: HERO.mint, borderWidth: 1.5, borderColor: '#17140f', gap: 2 }}>
          {m.did.map((d, i) => <T key={`${i}${d}`} size={15} lh={21} w={600} color="#17140f">{`✓ ${d}`}</T>)}
          {last && canUndo ? (
            <Pressable onPress={() => { haptic.tap(); toast(undoLast() ? 'Taken back.' : 'Something there changed since. Fix it by hand.'); }} accessibilityRole="button" accessibilityLabel="Undo what Flick changed" style={{ minHeight: 44, justifyContent: 'center' }}>
              <T size={15} w={700} color="#17140f" style={{ textDecorationLine: 'underline' }}>Undo</T>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!mine && !typing && (onRead || onRetry) ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {onRetry ? (
            <Pressable onPress={onRetry} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line, justifyContent: 'center' }}>
              <T size={15} w={600}>Try again</T>
            </Pressable>
          ) : null}
          {onRead && m.text ? (
            <Pressable onPress={onRead} accessibilityRole="button" accessibilityLabel={reading ? 'Stop reading' : 'Read this out loud'} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: reading ? c.ink : c.fill, borderWidth: 1.5, borderColor: reading ? c.ink : c.line, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon d={reading ? STOP : SPEAKER + WAVES} size={18} color={reading ? c.onink : c.ink} />
              <T size={15} w={600} color={reading ? c.onink : 'ink'}>{reading ? 'Stop' : 'Read'}</T>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function Ai() {
  const { c } = useTheme();
  const { ask, checkin, say: nudgeWords, talk, from, n: countParam } = useLocalSearchParams<{ ask?: string; checkin?: string; say?: string; talk?: string; from?: string; n?: string }>();
  const at = useNow(60_000);
  const ai = useAi();
  const { busy, doing, ask: question, undo } = useAiLive();
  const { loaded, keys } = useAiKeys();
  const mood = useStat('flame.mood') ?? 'warm';
  // A link may fill the box. It never sends by itself: a message can change things in the app.
  const [text, setText] = useState(() => (typeof ask === 'string' ? ask.slice(0, 2000) : ''));
  const [photos, setPhotos] = useState<MediaRef[]>([]);
  const [prefs, setPrefs] = useState(false);
  const [adding, setAdding] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const reduce = useReducedMotion();
  /** The answer being written out now. */
  const [typingId, setTypingId] = useState<string | null>(null);
  const down = (animated: boolean) => scroll.current?.scrollToEnd({ animated });
  const greeted = useRef(false);
  const speaking = useVoice((x) => x.speaking);
  const readingId = useVoice((x) => x.msgId);
  /** True while a spoken back-and-forth is running: after each answer is read, it listens again. */
  const loop = useRef(false);
  const wasSpeaking = useRef(false);
  const msgs = useMemo(() => live(ai.msgs), [ai.msgs]);
  const notes = useMemo(() => insights(at, ai.hide).slice(0, 3), [at, ai.hide]);
  const hi = ai.lang === 'Hinglish';
  const hasKey = Object.keys(keys).length > 0;
  const canTalk = ai.consent && hasKey;

  useEffect(() => { void loadKeys(); return () => { loop.current = false; hush(); }; }, []);
  // The newest line stays in view: when one is sent, when one arrives, and when the keyboard comes up or goes.
  useEffect(() => {
    const subs = [Keyboard.addListener('keyboardDidShow', () => down(true)), Keyboard.addListener('keyboardDidHide', () => down(true))];
    return () => subs.forEach((x) => x.remove());
  }, []);
  useEffect(() => { if (msgs.length > 1) down(true); }, [msgs.length, busy]);

  /** Send, then read the answer out when reading is on or the person spoke. */
  const say = useCallback(async (words: string, pics: MediaRef[] = [], byVoice = false, hidden = false) => {
    hush();
    const aloud = canSpeak() && (byVoice || useAi.getState().speak);
    await send(words, pics, { spoken: aloud, hidden });
    const s = useAi.getState();
    const answer = s.msgs[s.msgs.length - 1];
    if (answer?.role !== 'ai' || answer.failed) { loop.current = false; return; }
    if (!reduce) setTypingId(answer.id);
    if (aloud) speak(answer.text, s, answer.id);
  }, [reduce]);

  const dictate = useCallback(async () => {
    haptic.tap();
    hush();
    const heard = await listen(useAi.getState().lang);
    if (!heard) { loop.current = false; return; }
    loop.current = useAi.getState().loop && canSpeak();
    await say(heard, [], true);
  }, [say]);

  /** Stop everything that makes sound or waits for it. */
  const quiet = () => { loop.current = false; hush(); };

  // Keep talking: when the answer has been read to the end, listen again.
  useEffect(() => {
    const ended = wasSpeaking.current && !speaking;
    wasSpeaking.current = speaking;
    if (ended && loop.current && !useAiLive.getState().busy) void dictate();
  }, [speaking, dictate]);

  // Opened by a ping, the flame over a Reel, or a quick way in: start once, with words Betterish wrote.
  useEffect(() => {
    if (greeted.current || !canTalk || useAiLive.getState().busy) return;
    // A tapped nudge: its own words land in the chat as Flick's line. Nothing is sent until the person answers.
    if (checkin && nudgeWords) { greeted.current = true; useAi.getState().nudge(String(nudgeWords).slice(0, 400)); }
    // An older ping that carries no words: ask the model, with a line the chat never shows.
    else if (checkin) { greeted.current = true; void say(CHECKIN, [], false, true); }
    else if (from === 'reels') { greeted.current = true; void say(fromReels(Math.min(9999, Math.max(0, Math.floor(Number(countParam)) || 0))), [], false, true); }
    else if (ai.hourly && !ask) {
      // Opened without a tap: this hour's nudge is waiting in the chat all the same.
      greeted.current = true;
      const hour = new Date(now()).getHours();
      const last = [...useAi.getState().msgs].reverse().find((m) => m.nudge);
      if ((MOM_HOURS as readonly number[]).includes(hour) && !(last && last.createdAt >= atMin(dayKey(now()), hour * 60))) {
        const line = momLine(momDay(now()), hour, { hi: ai.lang !== 'English', heat: ai.heat, hide: ai.hide });
        if (line) useAi.getState().nudge(line);
      }
      if (talk === '1' && canListen()) void dictate();
    }
    else if (talk === '1' && canListen()) { greeted.current = true; void dictate(); }
  }, [checkin, nudgeWords, from, countParam, talk, ask, canTalk, say, dictate, ai.hourly, ai.lang, ai.heat, ai.hide]);

  const submit = () => {
    if (!text.trim() && !photos.length) return;
    haptic.tap();
    const words = text;
    const pics = photos;
    setText('');
    setPhotos([]);
    loop.current = false;
    void say(words, pics);
  };
  const addPhotos = async (camera: boolean) => {
    setAdding(false);
    const r = camera ? await takePhoto({ feature: 'ai' }) : await pickPhotos({ feature: 'ai', max: MAX_PHOTOS - photos.length });
    if (r.ok) {
      const got = Array.isArray(r.value) ? r.value : [r.value];
      setPhotos((p) => [...p, ...got].slice(0, MAX_PHOTOS));
    } else if (r.reason !== 'cancelled') toast('That photo could not be opened.');
  };
  const composer = (
    <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, gap: 8 }}>
      {speaking ? (
        <Pressable testID="stop-reading" onPress={quiet} accessibilityRole="button" accessibilityLabel="Stop reading" style={{ minHeight: 48, borderRadius: 24, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon d={STOP} size={20} color={c.onink} />
          <T w={700} color={c.onink}>Stop reading</T>
        </Pressable>
      ) : null}
      {photos.length ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {photos.map((p, i) => (
            <Pressable key={p.id} onPress={() => setPhotos((l) => l.filter((x) => x.id !== p.id))} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`}>
              <Image source={{ uri: uriOf(p) }} style={{ width: 64, height: 64, borderRadius: 14 }} />
              <View style={{ position: 'absolute', right: -4, top: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}><T size={14} lh={18} color={c.onink}>×</T></View>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <IconBtn icon="plus" label="Add a photo" onPress={() => setAdding(true)} />
        <View style={{ flex: 1, minHeight: 48, maxHeight: 160, borderRadius: 24, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, paddingHorizontal: 16, justifyContent: 'center' }}>
          <Field value={text} onChangeText={setText} placeholder="Tell it or ask it" accessibilityLabel="Message to Flick" multiline style={{ maxHeight: 150, paddingVertical: 11 }} />
        </View>
        {busy ? <Btn label="Stop" kind="s" onPress={() => { loop.current = false; stop(); }} style={{ minHeight: 48, paddingHorizontal: 16 }} />
          : text.trim() || photos.length || !canListen() ? <Btn label="Send" onPress={submit} disabled={!canTalk || (!text.trim() && !photos.length)} style={{ minHeight: 48, paddingHorizontal: 18 }} />
            : <Btn label="Talk" onPress={() => { void dictate(); }} disabled={!canTalk} bg={HERO.pop} color="#17140f" style={{ minHeight: 48, paddingHorizontal: 18 }} />}
      </View>
    </View>
  );

  return (
    <Screen scroll={false} header={<Header title="Flick" sub={ai.heat === 'Roast me' ? 'Your flame. It has opinions.' : MOOD_LINE[mood]} back={{ label: 'Back', to: 'Main' }} right={(
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {canSpeak() && ai.consent ? (
          <Pressable onPress={() => { haptic.tap(); if (speaking) { quiet(); return; } const on = !ai.speak; ai.setPrefs({ speak: on }); toast(on ? 'Answers are read out loud.' : 'Reading is off.'); }}
            accessibilityRole="switch" accessibilityState={{ checked: ai.speak }} accessibilityLabel={speaking ? 'Stop reading' : 'Read answers out loud'}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: speaking || ai.speak ? c.ink : c.fill, borderWidth: 1.5, borderColor: speaking || ai.speak ? c.ink : c.line, alignItems: 'center', justifyContent: 'center' }}>
            <Icon d={speaking ? STOP : SPEAKER + (ai.speak ? WAVES : MUTE)} size={22} color={speaking || ai.speak ? c.onink : c.ink} />
          </Pressable>
        ) : null}
        <IconBtn icon="gear" label="Flick settings" onPress={() => setPrefs(true)} />
      </View>
    )} />}
      style={{ paddingHorizontal: 0, paddingBottom: 0 }} footer={ai.consent ? composer : undefined}>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 12 }} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => { if (msgs.length > 1 || busy) down(typingId === null); }}>
        {msgs.length < 2 ? <View style={{ alignItems: 'center', paddingVertical: 6 }}><Mascot mood={mood} size={132} disc /></View> : null}

        {!ai.consent ? (
          <Card style={{ gap: 12 }}>
            <T size={22} lh={27} w={800} title>Before we talk</T>
            <T size={16} lh={23}>To answer you, this device sends your message, its photos and the parts of the app it needs straight to the model you pick, with your own key. Betterish’s server sees none of it.</T>
            <T size={16} lh={23}>It can see your habits, tasks, journal, health logs, squad and lists. You switch off any of them in settings.</T>
            <T size={16} lh={23} w={600}>It never sees your notes, the vault, the private log or time capsules.</T>
            <T size={16} lh={23}>It adds and changes things when you ask. You get an Undo. It asks before it deletes.</T>
            <Btn label="Sounds good" onPress={() => ai.setPrefs({ consent: true })} />
            <Btn kind="s" label="Choose what it sees" onPress={() => setPrefs(true)} />
          </Card>
        ) : null}

        {ai.consent && loaded && !hasKey ? (
          <Card style={{ gap: 10 }}>
            <T size={22} lh={27} w={800} title>Add your key</T>
            <T size={16} lh={23}>Flick thinks with your own Claude or Gemini key. Make one, paste it here once.</T>
            <KeyBox />
          </Card>
        ) : null}

        {msgs.length < 2 && notes.length ? (
          <View style={{ gap: 8 }}>
            <T size={14} lh={19} color="sub" style={{ marginLeft: 4 }}>What I noticed</T>
            <Group rows={notes.map((n) => ({ key: n.id, title: hi ? n.hi : n.en, onPress: () => { if (canTalk) void say(n.ask); else setText(n.ask); } }))} />
          </View>
        ) : null}

        {msgs.map((m, i) => {
          if (m.hidden) return null;
          const last = i === msgs.length - 1;
          const before = msgs[i - 1];
          return (
            <Bubble key={m.id} m={m} last={last} canUndo={undo?.msgId === m.id} reading={speaking && readingId === m.id} typing={typingId === m.id} onTyped={() => setTypingId(null)}
              onRead={m.role === 'ai' && canSpeak() && !m.failed && (last || readingId === m.id) && !busy ? () => { if (speaking && readingId === m.id) quiet(); else { loop.current = false; speak(m.text, ai, m.id); } } : undefined}
              onRetry={last && m.failed && !busy && canTalk && before?.role === 'user' ? () => { ai.drop([m.id, before.id]); void say(before.text, before.photos ?? [], false, before.hidden === true); } : undefined} />
          );
        })}

        {canTalk && !busy && msgs.length < 2 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {STARTERS.map((s) => (
              <Pressable key={s.label} onPress={() => { haptic.tap(); void say(s.ask); }} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.fill, justifyContent: 'center' }}>
                <T size={15} w={600}>{s.label}</T>
              </Pressable>
            ))}
          </View>
        ) : null}

        {busy ? (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Mascot mood="blazing" size={40} />
            <T size={16} lh={22} color="sub">{`${doing}…`}</T>
          </View>
        ) : null}
        {question ? (
          <Card style={{ gap: 10 }}>
            <T size={17} lh={24} w={600}>{question.question}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {question.options ? question.options.map((o) => (
                <Btn key={o} kind="s" label={o} onPress={() => { haptic.tap(); question.pick?.(o); }} style={{ flex: 1 }} />
              )) : (
                <>
                  <Btn kind="s" label="Keep it" onPress={() => question.answer(false)} style={{ flex: 1 }} />
                  <Btn label="Yes" onPress={() => question.answer(true)} style={{ flex: 1 }} />
                </>
              )}
            </View>
          </Card>
        ) : null}
      </ScrollView>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a photo">
        <Btn label="Take a photo" onPress={() => { void addPhotos(true); }} />
        <Btn kind="s" label="Pick from gallery" onPress={() => { void addPhotos(false); }} />
      </Sheet>
      <PrefsSheet open={prefs} onClose={() => setPrefs(false)} />
    </Screen>
  );
}
