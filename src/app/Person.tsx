import '@/features/squad/selectors';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { metaLine } from '@/features/memories/logic';
import { liveMemories, useMemories } from '@/features/memories/store';
import { liveStories, useStories } from '@/features/stories/store';
import { sortStories } from '@/features/stories/logic';
import { openBotim } from '@/features/squad/apps';
import { callWays, instaUrl, numbersOf, type CallWay } from '@/features/squad/links';
import { ManagePerson } from '@/features/squad/ManagePerson';
import { useNumberPick } from '@/features/squad/numbers';
import { useTasks } from '@/features/tasks/store';
import { daysSinceCall, firstName, fmtDM, heroSub, lastSpokeLabel, midnightLine, openWhatsApp, turnsLabel, wishOf, wishYear } from '@/features/squad/logic';
import { Springy } from '@/features/squad/motion';
import { RingFace, NotFound } from '@/features/squad/parts';
import { spokeFrac } from '@/features/squad/vibe';
import { finishedTalk, openTalk, textsOf, TRACK_OFF, usePerson, useSquad, type CallLog, type TalkPoint } from '@/features/squad/store';
import { canTrack, syncTalk } from '@/features/squad/talk';
import { callLine, lastTextLines, textLine } from '@/features/squad/talk-labels';
import { formatDay, relDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { touch } from '@/lib/record';
import { go } from '@/lib/routes';
import { addDays, atMin, dayKey, now as clockNow, useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Check, Checks, ConfirmSheet, DateField, Field, Group, Header, Hero, Icon, IconBtn, NavBtn, Screen, Section, Sheet, T, toast, type IconName } from '@/ui';
import { openUrl } from '@/lib/open-url';

/** Artboard: design/screens/Person.dc.html */

const ic = (n: IconName) => <Icon name={n} size={22} />;
const SOURCE: Record<CallLog['source'], string> = { manual: 'Logged by you', quickadd: 'From Quick add', mutual: 'You both said so', import: 'Imported', auto: 'From your phone' };
export const RECENT = 5;

/** After a merge: memories, stories and reminders of the double now point at the one who stays. Returns the undo. */
function moveKeepsakes(from: string, to: string): () => void {
  const M = useMemories.getState();
  const S = useStories.getState();
  const swap = (ids: string[]) => [...new Set(ids.map((x) => (x === from ? to : x)))];
  const memories = liveMemories(M).filter((m) => m.people.includes(from)).map((m) => ({ id: m.id, people: m.people }));
  const stories = liveStories(S).filter((s) => s.people.includes(from)).map((s) => ({ id: s.id, people: s.people }));
  const reminders = useTasks.getState().reminders.filter((r) => r.personId === from).map((r) => r.id);
  const point = (who: string) => useTasks.setState((s) => ({ reminders: s.reminders.map((r) => (reminders.includes(r.id) ? touch(r, { personId: who }) : r)) }));
  memories.forEach((m) => M.update(m.id, { people: swap(m.people) }));
  stories.forEach((s) => S.update(s.id, { people: swap(s.people) }));
  if (reminders.length) point(to);
  return () => {
    memories.forEach((m) => useMemories.getState().update(m.id, { people: m.people }));
    stories.forEach((s) => useStories.getState().update(s.id, { people: s.people }));
    if (reminders.length) point(from);
  };
}

export default function Person() {
  const { c } = useTheme();
  const { id, call: callParam, manage } = useLocalSearchParams<{ id?: string; call?: string; manage?: string }>();
  const p = usePerson(id);
  const allCalls = useSquad((s) => s.calls);
  const today = useDayKey();
  const [sheet, setSheet] = useState<'call' | 'ways' | 'when' | 'spoke' | null>(null);
  const [pickDay, setPickDay] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [drop, setDrop] = useState<CallLog | null>(null);
  /** The call whose note is open. */
  const [noteFor, setNoteFor] = useState<CallLog | null>(null);
  const [noteText, setNoteText] = useState('');
  const [allTexts, setAllTexts] = useState(false);
  const textRows = useSquad((s) => s.texts);
  const track = useSquad((s) => s.track) ?? TRACK_OFF;
  const allMemories = useMemories((s) => s.memories);
  const allStories = useStories((s) => s.stories);
  const loggedCall = useRef<string | null>(null);
  const [talkText, setTalkText] = useState('');
  const [doneOpen, setDoneOpen] = useState(false);
  const [dropTalk, setDropTalk] = useState<TalkPoint | null>(null);
  /** The talking points that were open when the "Spoke to" sheet opened. They stay in its list as they are ticked. */
  const [spokeIds, setSpokeIds] = useState<string[]>([]);
  const [remember, setRemember] = useState('');
  const pid = p?.id;
  const withThem = useMemo(() => liveMemories({ memories: allMemories }).filter((m) => !!pid && m.people.includes(pid)), [allMemories, pid]);
  const storiesWith = useMemo(() => sortStories(liveStories({ stories: allStories })).filter((s) => !!pid && s.people.includes(pid)), [allStories, pid]);
  const { withNumber, sheet: numberSheet } = useNumberPick();
  const squadPeople = useSquad((s) => s.people);
  const named = useMemo(() => squadPeople.filter((x) => x.deletedAt === null).map((x) => ({ id: x.id, name: x.name })), [squadPeople]);

  // From the "Add a note" notification: read the newest calls first, then open that call's note.
  useEffect(() => {
    if (!callParam) return;
    let gone = false;
    void syncTalk().then(() => {
      const c = useSquad.getState().calls.find((x) => x.deletedAt === null && (x.key === callParam || x.id === callParam));
      if (!gone && c) { setNoteFor(c); setNoteText(c.note ?? ''); }
    });
    return () => { gone = true; };
  }, [callParam]);

  if (!p) return <NotFound body="This person isn't here." back={{ label: 'Squad', to: 'People' }} />;

  const calls = allCalls.filter((c) => c.personId === p.id && c.deletedAt === null).sort((a, b) => b.at - a.at);
  const edit = (open?: string) => go('PersonAdd', open ? { id: p.id, open } : { id: p.id });

  /** Log a call on `day` (today means now; an earlier day means noon of that day, never in the future). */
  const logOn = (day: string) => {
    setSheet(null);
    const at = day >= dayKey() ? clockNow() : Math.min(atMin(day, 12 * 60), clockNow());
    const logId = useSquad.getState().logCall(p.id, at);
    loggedCall.current = logId;
    haptic.success();
    toast('Logged.', { ms: 6000, action: { label: 'Undo', onPress: () => useSquad.getState().removeCall(logId) } });
    setSpokeIds(openTalk(useSquad.getState().people.find((x) => x.id === p.id) ?? p).map((t) => t.id));
    setRemember('');
    setSheet('spoke');
  };

  const ways = callWays(p.phone);
  const numbers = numbersOf(p);
  const reach = (w: CallWay) => { setSheet(null); withNumber(p, (phone) => void reachOn(w.key, phone)); };
  const reachOn = async (key: CallWay['key'], phone: string) => {
    const w = callWays(phone).find((x) => x.key === key);
    if (!w) return;
    if (w.key === 'botim') {
      const r = await openBotim(phone);
      toast(r === 'opened' ? 'Number copied. Paste it in Botim.' : 'Botim is not on this phone.');
    } else if (w.key === 'whatsapp') await openWhatsApp('', phone);
    else if (w.url) await openUrl(w.url).catch(() => toast('Could not open the dialer.'));
  };

  const callDay = (at: number) => relDay(dayKey(at), today);
  const texts = textsOf({ texts: textRows }, p.id);
  const lastText = texts[0] ? lastTextLines(p, texts[0], today) : null;
  const showTexts = canTrack && (texts.length > 0 || track.texts || track.apps);
  const openNote = (x: CallLog) => { setNoteFor(x); setNoteText(x.note ?? ''); };
  const saveNote = () => {
    if (!noteFor) return;
    useSquad.getState().noteCall(noteFor.id, noteText);
    haptic.success();
    toast(noteText.trim() ? 'Note saved.' : 'Note cleared.');
    setNoteFor(null);
  };
  const add = (v: string | undefined, open: string) => (v ? { trail: v } : { trail: 'Add', onPress: () => edit(open) });
  const spoke = lastSpokeLabel(daysSinceCall(allCalls, p.id, today));
  const sub = heroSub(p, allCalls, today);
  const turns = p.birthday ? turnsLabel(p.birthday, today) : null;
  const bdaySub = p.birthday ? [midnightLine(p), turns].filter(Boolean).join(', ') : undefined;
  const shown = all ? calls : calls.slice(0, RECENT);
  const first = firstName(p.name);
  const pending = openTalk(p);
  const finished = finishedTalk(p);
  const addTalk = () => {
    if (useSquad.getState().addTalk(p.id, talkText)) { setTalkText(''); haptic.select(); }
  };
  const spokeRows = (p.talk ?? []).filter((t) => spokeIds.includes(t.id));
  const afterCall = (kind: 'memory' | 'next') => {
    const t = remember.trim();
    if (!t) { toast('Write a line first.'); return; }
    if (kind === 'memory') {
      useMemories.getState().add({ text: t, people: [p.id], day: dayKey() });
      toast('Memory saved.');
    } else {
      useSquad.getState().addTalk(p.id, t);
      toast('Added for next time.');
    }
    haptic.success();
    setRemember('');
    setSheet(null);
  };

  return (
    <Screen tab="people" header={<Header title={p.name} sub={p.note ?? p.rel} back={{ label: 'Squad', to: 'People' }} right={<NavBtn label="Edit" onPress={() => edit()} />} />}>
      <Hero bg={HERO.rose}>
        <View accessible accessibilityLabel={`${p.name}. ${spoke}. ${sub}.`} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <RingFace p={p} size={72} frac={spokeFrac(daysSinceCall(allCalls, p.id, today), p.everyDays)} font={26} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} lh={25} w={600}>{spoke}</T>
            <T size={15} lh={20} color="sub">{sub}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label="Call" onPress={() => setSheet(ways.length ? 'ways' : 'call')} style={{ flex: 1 }} />
          <Springy onPress={() => logOn(dayKey())} onLongPress={() => setSheet('when')} accessibilityRole="button" accessibilityLabel="We spoke" accessibilityHint="Long press to pick the day"
            style={{ flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
            <T w={600} lh={20} color={c.ink} center>We spoke</T>
          </Springy>
        </View>
      </Hero>
      {ways.length || p.insta ? (
        <Group rows={[
          ...(ways.length ? [{ lead: ic('call'), title: 'WhatsApp', sub: 'Open your chat', onPress: () => withNumber(p, (phone) => void openWhatsApp('', phone)) }] : []),
          ...(numbers.length > 1 ? [{ key: 'numbers', lead: ic('call'), title: `${numbers.length} numbers`, sub: numbers.join('\n'), trail: 'Edit', onPress: () => edit('phone') }] : []),
          ...(p.insta ? [{ lead: ic('heart'), title: 'Instagram', sub: `@${p.insta}`, onPress: () => void openUrl(instaUrl(p.insta!)).catch(() => undefined) }] : []),
        ]} />
      ) : null}
      <Group rows={[
        { lead: ic('cal'), title: 'Birthday', sub: bdaySub ?? 'Their midnight, their city', ...add(p.birthday && fmtDM(p.birthday), 'birthday') },
        ...(p.birthday ? [{ lead: ic('heart'), title: 'Send a birthday wish', sub: wishOf(p), onPress: () => { const b = p.birthday!; void openWhatsApp(wishOf(p), p.phone).then(() => useSquad.getState().markWished(p.id, wishYear(b, today))); } }] : []),
        { lead: ic('heart'), title: 'Anniversary', ...add(p.anniversary && fmtDM(p.anniversary), 'anniversary') },
        { lead: ic('pin'), title: 'Location', trail: 'Off', to: 'Map' },
      ]} />
      {calls.length ? (
        <>
          <Section title="Recent calls" />
          <Group rows={[
            ...shown.map((x) => {
              const line = callLine(x);
              if (!line && !x.note) return { key: x.id, lead: ic('call'), title: callDay(x.at), sub: SOURCE[x.source], trail: 'Remove', onPress: () => setDrop(x) };
              return { key: x.id, lead: ic('call'), title: callDay(x.at), sub: [line ?? SOURCE[x.source], x.note].filter(Boolean).join('\n'), trail: x.note ? 'Note' : 'Add note', onPress: () => openNote(x) };
            }),
            ...(calls.length > RECENT && !all ? [{ key: 'all', title: 'See all', trail: String(calls.length), onPress: () => setAll(true) }] : []),
          ]} />
        </>
      ) : null}
      {showTexts ? (
        <>
          <Section title="Texts" />
          <Group rows={[
            lastText ? { key: 'last', lead: ic('send'), title: lastText.title, sub: lastText.sub } : { key: 'none', lead: ic('send'), title: `No texts from ${first} yet`, sub: 'Texts from them show here' },
            ...(texts.length > 1 ? (allTexts ? texts : texts.slice(0, RECENT)).map((t) => ({ key: t.id, title: callDay(t.at), sub: textLine(t) })) : []),
            ...(texts.length > RECENT && !allTexts ? [{ key: 'all-texts', title: 'See all', trail: String(texts.length), onPress: () => setAllTexts(true) }] : []),
          ]} />
        </>
      ) : null}
      <Section title="Gifts" />
      <Group rows={[
        { lead: ic('gift'), title: 'Ideas', ...add(p.ideas, 'gifts') },
        { lead: ic('gift'), title: 'Last gift', ...add(p.lastGift, 'gifts') },
        { lead: ic('shirt'), title: 'Sizes', ...add(p.sizes, 'gifts') },
      ]} />
      <Section title="Talking points" />
      <Card padH={16} padV={4}>
        {pending.map((t, i) => (
          <Pressable key={t.id} onPress={() => { haptic.select(); useSquad.getState().doneTalk(p.id, t.id, true); }} onLongPress={() => setDropTalk(t)}
            accessibilityRole="checkbox" accessibilityState={{ checked: false }} accessibilityLabel={t.text} accessibilityHint="Hold to remove"
            style={{ minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <Check on={false} />
            <T lh={22} style={{ flex: 1, minWidth: 0 }}>{t.text}</T>
          </Pressable>
        ))}
        {finished.length ? (
          <Pressable onPress={() => setDoneOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: doneOpen }}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: pending.length ? 1 : 0, borderTopColor: c.line }}>
            <T size={15} lh={20} color="sub">{`${finished.length} done`}</T>
            <T size={15} lh={20} color="sub">{doneOpen ? 'Hide' : 'Show'}</T>
          </Pressable>
        ) : null}
        {doneOpen ? finished.map((t) => (
          <Pressable key={t.id} onPress={() => useSquad.getState().doneTalk(p.id, t.id, false)} onLongPress={() => setDropTalk(t)}
            accessibilityRole="checkbox" accessibilityState={{ checked: true }} accessibilityLabel={t.text} accessibilityHint="Hold to remove"
            style={{ minHeight: 48, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: 0.55, borderTopWidth: 1, borderTopColor: c.line }}>
            <Check on />
            <T lh={22} color="sub" style={{ flex: 1, minWidth: 0 }}>{t.text}</T>
          </Pressable>
        )) : null}
        <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: pending.length || finished.length ? 1 : 0, borderTopColor: c.line }}>
          <Field value={talkText} onChangeText={setTalkText} placeholder="Add a talking point" accessibilityLabel="Add a talking point" onSubmitEditing={addTalk} returnKeyType="done" style={{ flex: 1, minHeight: 44 }} />
          <IconBtn icon="plus" label="Add" onPress={addTalk} />
        </View>
      </Card>
      <Section title={`Memories with ${first}`} />
      <Group rows={[
        ...withThem.slice(0, 3).map((m) => ({ key: m.id, title: m.text, sub: metaLine(m, named), onPress: () => go('MemoryEdit', { id: m.id }) })),
        ...(withThem.length ? [{ key: 'all', title: 'See all', trail: String(withThem.length), onPress: () => go('Memories', { person: p.id }) }] : []),
        { key: 'new', lead: ic('heart'), title: `Save a memory with ${first}`, onPress: () => go('MemoryEdit', { person: p.id }) },
      ]} />
      {storiesWith.length ? (
        <>
          <Section title={`Stories with ${first}`} />
          <Group rows={[
            ...storiesWith.slice(0, 3).map((s) => ({ key: s.id, title: s.title, onPress: () => go('Story', { id: s.id }) })),
            { key: 'all-stories', title: 'See all', trail: String(storiesWith.length), onPress: () => go('Stories', { person: p.id }) },
          ]} />
        </>
      ) : null}
      <ManagePerson key={`${p.id}:${manage ?? ''}`} p={p} start={manage === 'merge' || manage === 'delete' ? manage : undefined} onMerged={moveKeepsakes} />
      {numberSheet}
      <Sheet open={sheet === 'spoke'} onClose={() => setSheet(null)} title={`Spoke to ${first}`}>
        {spokeRows.length ? (
          <Checks rows={spokeRows.map((t) => ({ title: t.text, on: t.doneAt !== undefined, onChange: (v) => useSquad.getState().doneTalk(p.id, t.id, v) }))} />
        ) : null}
        <T size={15} lh={20} color="sub">Anything to remember?</T>
        <Field value={remember} onChangeText={setRemember} placeholder="A line is enough" multiline accessibilityLabel="Anything to remember?" style={{ minHeight: 72 }} />
        <Btn label="Save as memory" onPress={() => afterCall('memory')} />
        <Btn label="Ask next time" kind="s" onPress={() => afterCall('next')} />
        <Btn label="Done" kind="s" onPress={() => setSheet(null)} />
        <Btn label="Undo call" kind="s" onPress={() => {
          if (loggedCall.current) useSquad.getState().removeCall(loggedCall.current);
          loggedCall.current = null;
          setSheet(null);
          toast('Call removed.');
        }} />
      </Sheet>
      <ConfirmSheet open={!!dropTalk} title="Remove this talking point?" body={dropTalk?.text} confirmLabel="Remove" danger
        onConfirm={() => { if (dropTalk) useSquad.getState().removeTalk(p.id, dropTalk.id); setDropTalk(null); }} onCancel={() => setDropTalk(null)} />
      <Sheet open={sheet === 'ways'} onClose={() => setSheet(null)} title={`Call ${firstName(p.name)}`}>
        {ways.map((w, i) => (
          <View key={w.key} style={{ gap: 4 }}>
            <Btn label={w.label} kind={i === 0 ? 'p' : 's'} onPress={() => reach(w)} />
            <T size={13} lh={18} color="sub" center>{w.hint}</T>
          </View>
        ))}
      </Sheet>
      <Sheet open={sheet === 'call'} onClose={() => setSheet(null)} title="No number yet">
        <T size={15} lh={20} color="sub">{`Add a number to call ${firstName(p.name)}.`}</T>
        <Btn label="Add number" onPress={() => { setSheet(null); edit('phone'); }} />
        <Btn label="Cancel" kind="s" onPress={() => setSheet(null)} />
      </Sheet>
      <Sheet open={sheet === 'when'} onClose={() => setSheet(null)} title="When did you speak?">
        <Btn label="Today" onPress={() => logOn(dayKey())} />
        <Btn label="Yesterday" kind="s" onPress={() => logOn(addDays(dayKey(), -1))} />
        <DateField label="Pick a date" value={pickDay} max={dayKey()} onChange={(d) => setPickDay(d > dayKey() ? dayKey() : d)} />
        {pickDay ? <Btn label="Log this day" onPress={() => { logOn(pickDay); setPickDay(null); }} /> : null}
      </Sheet>
      <Sheet open={!!noteFor} onClose={() => setNoteFor(null)} title={noteFor ? `${callDay(noteFor.at)}, with ${first}` : ''}>
        {noteFor ? <T size={15} lh={20} color="sub">{callLine(noteFor) ?? SOURCE[noteFor.source]}</T> : null}
        <Field value={noteText} onChangeText={setNoteText} placeholder="What did you talk about?" multiline accessibilityLabel="Note for this call" style={{ minHeight: 96 }} />
        <Btn label="Save note" onPress={saveNote} />
        <Btn label="Remove this call" kind="s" onPress={() => { const x = noteFor; setNoteFor(null); setDrop(x); }} />
      </Sheet>
      <ConfirmSheet open={!!drop} title="Remove this call?" body={drop ? formatDay(dayKey(drop.at), 'long') : undefined} confirmLabel="Remove" danger
        onConfirm={() => { if (drop) useSquad.getState().removeCall(drop.id); setDrop(null); }} onCancel={() => setDrop(null)} />
    </Screen>
  );
}
