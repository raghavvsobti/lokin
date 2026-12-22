import '@/features/flame/selectors';

import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { aiStatus, MAX_PHOTOS, sayError, send, stop, undoLast, useAiLive, type AiStatus } from '@/features/ai/engine';
import { insights } from '@/features/ai/patterns';
import { PrefsSheet } from '@/features/ai/PrefsSheet';
import { useAi, type ChatMsg } from '@/features/ai/store';
import { canListen, canSpeak, hush, listen, speak } from '@/features/ai/voice';
import { Mascot } from '@/features/flame/Mascot';
import { cloudConfigured, loadCloud, useCloud } from '@/lib/cloud';
import { haptic } from '@/lib/haptics';
import { pickPhotos, takePhoto, uriOf, type MediaRef } from '@/lib/media';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { useNow } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Field, Group, Header, IconBtn, MediaStrip, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/Ai.dc.html. Talk to lokinAi. */

const STARTERS = [
  { label: 'Plan my day', ask: 'Plan the rest of my day around what is open. Keep it real.' },
  { label: 'Review my week', ask: 'Review my last seven days. What went well, what slipped, one change for next week.' },
  { label: 'What am I avoiding?', ask: 'Look at my tasks, habits and goals. What have I been avoiding, and what is the smallest first step?' },
  { label: 'Roast my habits', ask: 'Roast my habits using my real numbers. Then help me.' },
  { label: 'Night debrief', ask: 'Do a night debrief with me. Ask me three short questions about today, one at a time, then save my mood and a journal line.' },
] as const;
const CHECKIN = 'Check in on me. What still needs doing today, and what should I do first?';

function Bubble({ m, last, canUndo }: { m: ChatMsg; last: boolean; canUndo: boolean }) {
  const { c } = useTheme();
  const mine = m.role === 'user';
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', gap: 6 }}>
      {m.photos?.length ? <MediaStrip items={m.photos} /> : null}
      {m.text ? (
        <View accessible accessibilityLabel={`${mine ? 'You' : 'lokinAi'}: ${m.text}`} style={{ paddingVertical: 11, paddingHorizontal: 15, borderRadius: 20, borderBottomRightRadius: mine ? 6 : 20, borderBottomLeftRadius: mine ? 20 : 6, backgroundColor: mine ? c.ink : c.card, borderWidth: 1.5, borderColor: mine ? c.ink : c.line }}>
          <T size={17} lh={24} color={mine ? c.onink : 'ink'} selectable>{m.text}</T>
        </View>
      ) : null}
      {m.did?.length ? (
        <View style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: HERO.mint, borderWidth: 1.5, borderColor: '#17140f', gap: 2 }}>
          {m.did.map((d, i) => <T key={`${i}${d}`} size={15} lh={21} w={600} color="#17140f">{`✓ ${d}`}</T>)}
          {last && canUndo ? (
            <Pressable onPress={() => { haptic.tap(); toast(undoLast() ? 'Taken back.' : 'Something there changed since. Fix it by hand.'); }} accessibilityRole="button" accessibilityLabel="Undo what lokinAi changed" style={{ minHeight: 44, justifyContent: 'center' }}>
              <T size={15} w={700} color="#17140f" style={{ textDecorationLine: 'underline' }}>Undo</T>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function Ai() {
  const { c } = useTheme();
  const { ask, checkin } = useLocalSearchParams<{ ask?: string; checkin?: string }>();
  const at = useNow(60_000);
  const ai = useAi();
  const { busy, doing, ask: question, undo } = useAiLive();
  const user = useCloud((s) => s.user);
  const mood = useStat('flame.mood') ?? 'warm';
  // A link may fill the box. It never sends by itself: a message can change things in the app.
  const [text, setText] = useState(() => (typeof ask === 'string' ? ask.slice(0, 2000) : ''));
  const [photos, setPhotos] = useState<MediaRef[]>([]);
  const [prefs, setPrefs] = useState(false);
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const greeted = useRef(false);
  const msgs = useMemo(() => live(ai.msgs), [ai.msgs]);
  const notes = useMemo(() => insights(at, ai.hide).slice(0, 3), [at, ai.hide]);
  const hi = ai.lang === 'Hinglish';
  const canTalk = ai.consent && !!user && status?.ready === true && status.allowed;

  useEffect(() => { void loadCloud(); return () => hush(); }, []);
  const check = useCallback(async () => {
    setTrouble(null);
    try {
      const s = await aiStatus();
      setStatus(s);
      if (!s.ready) setTrouble('The server has no model key yet. Add ANTHROPIC_API_KEY or GEMINI_API_KEY to it.');
      else if (!s.allowed) setTrouble('This account is not on the lokinAi list yet. Add its email to AI_ALLOWED_EMAILS on the server.');
    } catch (e) {
      setTrouble(sayError(e));
    }
  }, []);
  useEffect(() => { if (user && cloudConfigured()) void check(); }, [user, check]);

  const say = useCallback(async (words: string, pics: MediaRef[] = []) => {
    hush();
    await send(words, pics);
    const s = useAi.getState();
    const answer = s.msgs[s.msgs.length - 1];
    if (s.speak && answer?.role === 'ai') speak(answer.text, s.lang);
  }, []);

  // Opened from a check-in ping: start with today, once.
  useEffect(() => {
    if (!checkin || greeted.current || !canTalk || useAiLive.getState().busy) return;
    greeted.current = true;
    void say(CHECKIN);
  }, [checkin, canTalk, say]);

  const submit = () => {
    if (!text.trim() && !photos.length) return;
    haptic.tap();
    const words = text;
    const pics = photos;
    setText('');
    setPhotos([]);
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
  const dictate = async () => {
    haptic.tap();
    hush();
    const heard = await listen(ai.lang);
    if (heard) void say(heard);
  };

  const composer = (
    <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, gap: 8 }}>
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
          <Field value={text} onChangeText={setText} placeholder="Tell it or ask it" accessibilityLabel="Message to lokinAi" multiline style={{ maxHeight: 150, paddingVertical: 11 }} />
        </View>
        {busy ? <Btn label="Stop" kind="s" onPress={stop} style={{ minHeight: 48, paddingHorizontal: 16 }} />
          : text.trim() || photos.length || !canListen() ? <Btn label="Send" onPress={submit} disabled={!canTalk || (!text.trim() && !photos.length)} style={{ minHeight: 48, paddingHorizontal: 18 }} />
            : <Btn label="Talk" onPress={() => { void dictate(); }} disabled={!canTalk} bg={HERO.pop} color="#17140f" style={{ minHeight: 48, paddingHorizontal: 18 }} />}
      </View>
    </View>
  );

  return (
    <Screen scroll={false} header={<Header title="lokinAi" sub={ai.heat === 'Roast me' ? 'Your flame. It has opinions.' : 'Your flame. It knows your day.'} back={{ label: 'Back', to: 'Main' }} right={<IconBtn icon="gear" label="lokinAi settings" onPress={() => setPrefs(true)} />} />}
      style={{ paddingHorizontal: 0, paddingBottom: 0 }} footer={ai.consent ? composer : undefined}>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 12 }} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => { if (msgs.length > 1 || busy) scroll.current?.scrollToEnd({ animated: false }); }}>
        {msgs.length < 2 ? <View style={{ alignItems: 'center', paddingVertical: 6 }}><Mascot mood={mood} size={132} disc /></View> : null}

        {!ai.consent ? (
          <Card style={{ gap: 12 }}>
            <T size={22} lh={27} w={800} title>Before we talk</T>
            <T size={16} lh={23}>To answer you, lokin sends your message, your photos for it, and the parts of the app it needs to a model: Claude, Gemini or the one your server uses.</T>
            <T size={16} lh={23}>It can see your habits, tasks, journal, health logs, squad and lists. You switch off any of them in settings.</T>
            <T size={16} lh={23} w={600}>It never sees your notes, the vault, the private log or time capsules.</T>
            <T size={16} lh={23}>It adds and changes things when you ask. You get an Undo. It asks before it deletes.</T>
            <Btn label="Sounds good" onPress={() => ai.setPrefs({ consent: true })} />
            <Btn kind="s" label="Choose what it sees" onPress={() => setPrefs(true)} />
          </Card>
        ) : null}

        {ai.consent && !user ? (
          <Card style={{ gap: 10 }}>
            <T size={16} lh={23}>{msgs.length < 2 && notes.length ? 'Sign in to your lokin account to talk. What I noticed works without it.' : 'Sign in to your lokin account to talk.'}</T>
            <Btn label="Sign in" onPress={() => go('SignIn', { from: 'Ai' })} />
          </Card>
        ) : null}
        {ai.consent && user && trouble ? (
          <Card style={{ gap: 10 }}>
            <T size={16} lh={23} accessibilityLiveRegion="polite">{trouble}</T>
            <Btn kind="s" label="Try again" onPress={() => { void check(); }} />
          </Card>
        ) : null}

        {msgs.length < 2 && notes.length ? (
          <View style={{ gap: 8 }}>
            <T size={14} lh={19} color="sub" style={{ marginLeft: 4 }}>What I noticed</T>
            <Group rows={notes.map((n) => ({ key: n.id, title: hi ? n.hi : n.en, onPress: () => { if (canTalk) void say(n.ask); else setText(n.ask); } }))} />
          </View>
        ) : null}

        {msgs.map((m, i) => <Bubble key={m.id} m={m} last={i === msgs.length - 1} canUndo={undo?.msgId === m.id} />)}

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
              <Btn kind="s" label="Keep it" onPress={() => question.answer(false)} style={{ flex: 1 }} />
              <Btn label="Yes" onPress={() => question.answer(true)} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : null}
        {!busy && canSpeak() && msgs.length > 1 && msgs[msgs.length - 1]!.role === 'ai' ? (
          <View style={{ alignSelf: 'flex-start' }}><Btn kind="s" label="Read it to me" onPress={() => speak(msgs[msgs.length - 1]!.text, ai.lang)} style={{ minHeight: 44 }} /></View>
        ) : null}
      </ScrollView>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a photo">
        <Btn label="Take a photo" onPress={() => { void addPhotos(true); }} />
        <Btn kind="s" label="Pick from gallery" onPress={() => { void addPhotos(false); }} />
      </Sheet>
      <PrefsSheet open={prefs} onClose={() => setPrefs(false)} status={status} />
    </Screen>
  );
}
