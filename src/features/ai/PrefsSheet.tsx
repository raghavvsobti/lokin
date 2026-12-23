import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, dayKey } from '@/lib/time';
import { Btn, Card, Chips, Group, Icon, Seg, Sheet, T, Toggles, toast } from '@/ui';

import { visible } from './areas';
import { KeyBox, ModelRow } from './KeyBox';
import { modelName, useAiKeys } from './keys';
import { MODELS } from './providers';
import { byModel, money, priceOf, spendLine, tokens, total } from './spend';
import { HEATS, LANGS, useAi } from './store';
import { canFast, canListen, canSpeak, hush, iconOn, isAssistant, openAssistSettings, PACES, setIcon, speak, TONES, useVoice, voices, type VoiceInfo } from './voice';

export type PrefsPage = 'menu' | 'model' | 'talk' | 'voice' | 'fast' | 'spend' | 'sees' | 'facts';
const TITLES: Record<PrefsPage, string> = { menu: 'Flick', model: 'Model and key', talk: 'How it talks', voice: 'Voice', fast: 'Open it fast', spend: 'Tokens and cost', sees: 'What it sees', facts: 'What it remembers' };

/** The areas in the order of the tabs, so 30 switches read as five short lists. */
const GROUPS: readonly { name: string; keys: readonly string[] }[] = [
  { name: 'Today', keys: ['habits', 'tasks', 'alarms', 'calendar', 'today', 'goals'] },
  { name: 'Body and mind', keys: ['water', 'glow', 'checkin', 'sips', 'gym', 'medicine', 'journal', 'zen', 'manifest', 'salon'] },
  { name: 'People', keys: ['squad', 'kids', 'memories', 'stories'] },
  { name: 'Brain', keys: ['reading', 'cards', 'words', 'grow', 'screentime', 'scrolllock'] },
  { name: 'Things', keys: ['lists', 'wardrobe', 'supplies', 'gadgets', 'car', 'home'] },
];

/** Every area lands in a group: one added later and not placed above shows under More. */
export function areaGroups(): { name: string; areas: ReturnType<typeof visible> }[] {
  const all = visible([]);
  const placed = new Set(GROUPS.flatMap((g) => g.keys));
  return [
    ...GROUPS.map((g) => ({ name: g.name, areas: g.keys.flatMap((k) => all.filter((a) => a.key === k)) })),
    { name: 'More', areas: all.filter((a) => !placed.has(a.key)) },
  ].filter((g) => g.areas.length > 0);
}

const SAMPLE = 'Hi. I am your flame. Gym is still open today.';
const nameOf = (model: string): string => Object.values(MODELS).flat().find((m) => m.id === model)?.name ?? model;

function Steps({ title, steps }: { title: string; steps: readonly string[] }) {
  return (
    <Card style={{ gap: 6 }}>
      <T w={600}>{title}</T>
      {steps.map((t, i) => <T key={t} size={15} lh={21} color="sub">{`${i + 1}. ${t}`}</T>)}
    </Card>
  );
}

/** Voice: when it reads, which voice, how fast. Picking a voice plays it. */
function VoicePage() {
  const s = useAi();
  const speaking = useVoice((x) => x.speaking);
  const [list, setList] = useState<VoiceInfo[] | null>(null);
  useEffect(() => { let on = true; void voices().then((v) => { if (on) setList(v); }); return () => { on = false; hush(); }; }, []);
  const prefs = { lang: s.lang, voice: s.voice, pace: s.pace, tone: s.tone };
  const tryIt = (over: Partial<typeof prefs> = {}) => speak(SAMPLE, { ...prefs, ...over });
  return (
    <>
      <Toggles rows={[
        { title: 'Read answers out loud', sub: 'Every answer. Off, an answer is read only when you spoke to it or tap Read.', on: s.speak, onChange: (speak_) => { if (!speak_) hush(); s.setPrefs({ speak: speak_ }); } },
        ...(canListen() ? [{ title: 'Keep talking', sub: 'After it answers out loud, it listens again. Say nothing to end it.', on: s.loop, onChange: (loop: boolean) => s.setPrefs({ loop }) }] : []),
      ]} />
      <Btn kind="s" label={speaking ? 'Stop' : 'Hear this voice'} onPress={() => (speaking ? hush() : tryIt())} />
      <T w={600}>Speed</T>
      <Seg options={PACES} value={s.pace} onChange={(pace) => { s.setPrefs({ pace }); tryIt({ pace }); }} />
      <T w={600}>Pitch</T>
      <Seg options={TONES} value={s.tone} onChange={(tone) => { s.setPrefs({ tone }); tryIt({ tone }); }} />
      <T w={600}>Voice</T>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        <ModelRow m={{ id: '', name: 'This device’s usual voice', line: 'Changes with the language of the answer.' }} on={s.voice === null} onPress={() => { s.setPrefs({ voice: null }); tryIt({ voice: null }); }} />
        {(list ?? []).map((v) => (
          <ModelRow key={v.id} m={{ id: v.id, name: v.name, ...(v.net ? { tag: 'Needs internet' } : {}) }} on={s.voice === v.id} onPress={() => { s.setPrefs({ voice: v.id }); tryIt({ voice: v.id }); }} />
        ))}
      </View>
      {list && list.length === 0 ? <T size={14} lh={19} color="sub">This device offers no other voices. Add more in the phone’s settings, under Text-to-speech.</T> : null}
      {list && list.length > 0 ? <T size={13} lh={18} color="sub">Voices come from your phone. Indian English reads Hinglish best. Add more in the phone’s settings, under Text-to-speech.</T> : null}
    </>
  );
}

/** The ways to reach Flick without opening Betterish first. */
function FastPage() {
  const [icon, setIconOn] = useState(() => iconOn());
  const [assistant] = useState(() => isAssistant());
  return (
    <>
      <T size={15} lh={21} color="sub">Each of these opens Flick already listening.</T>
      <Toggles rows={[{ title: 'Flick icon on the home screen', sub: 'A second icon, next to Betterish. Back tap and side key settings can pick it.', on: icon, onChange: (on) => { setIcon(on); setIconOn(on); toast(on ? 'Icon added. It can take a few seconds to show.' : 'Icon removed.'); } }]} />
      <Group rows={[{ title: 'Make Betterish your phone’s assistant', sub: assistant ? 'Done. Hold the side key or swipe up from a bottom corner.' : 'Pick Betterish under Digital assistant app. Then hold the side key or swipe up from a bottom corner.', onPress: () => { void openAssistSettings(); } }]} />
      <Steps title="Double tap the back (Samsung)" steps={['Switch on the Flick icon above.', 'Install Good Lock from the Galaxy Store, then RegiStar inside it.', 'Open RegiStar, Back-Tap action, Double tap.', 'Choose Open app, then Flick.']} />
      <Steps title="Quick settings tile" steps={['Pull down the quick settings.', 'Tap the pencil or Edit.', 'Drag Flick into your tiles.']} />
      <Steps title="From Reels and Shorts" steps={['Tap the flame over a video.', 'Switch it in Screen time, Scroll lock, Limit and settings.']} />
    </>
  );
}

/** Tokens used and what they cost, at list prices. */
function SpendPage() {
  const spend = useAi((x) => x.spend);
  const today = dayKey();
  const month = `${today.slice(0, 8)}01`;
  const rows = [
    { name: 'Today', t: total(spend, today) },
    { name: 'Last 7 days', t: total(spend, addDays(today, -6)) },
    { name: 'This month', t: total(spend, month) },
    { name: 'All time', t: total(spend) },
  ];
  const models = byModel(spend, month);
  return (
    <>
      <Card padH={16} padV={2}>
        {rows.map((r, i) => (
          <View key={r.name} accessible accessibilityLabel={`${r.name}: ${spendLine(r.t)}`} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: 'rgba(128,128,128,0.25)', gap: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <T w={600}>{r.name}</T>
              <T w={700} title>{r.t.calls ? money(r.t) : 'Nothing yet'}</T>
            </View>
            {r.t.calls ? <T size={14} lh={19} color="sub">{`${tokens(r.t.in)} sent, ${tokens(r.t.out)} back, ${r.t.calls} ${r.t.calls === 1 ? 'call' : 'calls'}`}</T> : null}
          </View>
        ))}
      </Card>
      {models.length ? (
        <>
          <T w={600}>This month by model</T>
          <Group rows={models.map((m) => ({ key: m.model, title: nameOf(m.model), sub: `${tokens(m.in + m.out)} tokens, ${m.calls} ${m.calls === 1 ? 'call' : 'calls'}`, trail: priceOf(m.model) ? money(m) : 'No price known' }))} />
        </>
      ) : null}
      <T size={13} lh={18} color="sub">Counted on this device from what each answer reports. Money is an estimate at list prices in US dollars. The bill from your service is the real number. One message can take a few calls, and each call sends your day’s summary again.</T>
      {spend.length ? <Btn kind="s" label="Reset the count" color="danger" onPress={() => { const was = spend; useAi.getState().clearSpend(); toast('Count reset.', { action: { label: 'Undo', onPress: () => useAi.setState({ spend: was }) } }); }} /> : null}
    </>
  );
}

/** Flick settings: a short menu, each part on its own page. `start` opens one directly. */
export function PrefsSheet({ open, onClose, start = 'menu' }: { open: boolean; onClose: () => void; start?: PrefsPage }) {
  const s = useAi();
  const keys = useAiKeys((x) => x.keys);
  const [page, setPage] = useState<PrefsPage>(start);
  const all = visible([]).length;
  const seen = all - s.hide.length;
  const today = total(s.spend, dayKey());
  const close = () => { setPage(start); onClose(); };

  return (
    <Sheet open={open} onClose={close} title={TITLES[page]}>
      {page !== 'menu' ? (
        <Pressable onPress={() => setPage('menu')} accessibilityRole="button" accessibilityLabel="Back to Flick settings" style={{ minHeight: 44, marginTop: -8, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
          <Icon name="back" size={20} /><T w={600}>All settings</T>
        </Pressable>
      ) : null}

      {page === 'menu' ? (
        <>
          <Group rows={[
            { title: 'Model and key', sub: modelName(keys, s.provider) ?? 'Add your key to start', onPress: () => setPage('model') },
            { title: 'Tokens and cost', sub: `Today: ${today.calls ? spendLine(today) : 'nothing yet'}`, onPress: () => setPage('spend') },
            { title: 'How it talks', sub: `${s.lang}, ${s.heat.toLowerCase()}`, onPress: () => setPage('talk') },
            ...(canSpeak() ? [{ title: 'Voice', sub: s.speak ? 'Reads every answer out loud' : 'Reads when you speak to it', onPress: () => setPage('voice') }] : []),
            ...(canFast() ? [{ title: 'Open it fast', sub: 'Back tap, side key, tile, second icon', onPress: () => setPage('fast') }] : []),
            { title: 'What it sees', sub: seen === all ? 'Everything except what is sealed' : `${seen} of ${all} parts of Betterish`, onPress: () => setPage('sees') },
            { title: 'What it remembers', sub: s.facts.length ? `${s.facts.length} ${s.facts.length === 1 ? 'thing' : 'things'} about you` : 'Nothing yet', onPress: () => setPage('facts') },
          ]} />
          <Toggles rows={[
            { title: 'Flame button', sub: 'On every page with the tab bar', on: s.bubble, onChange: (bubble) => s.setPrefs({ bubble }) },
            { title: 'Two check-ins a day', sub: 'After lunch and in the evening', on: s.checkins, onChange: (checkins) => s.setPrefs({ checkins }) },
            { title: 'A nudge every hour', sub: 'Water, gym, meals and what is still open. Quiet when nothing is missing', on: s.hourly, onChange: (hourly) => s.setPrefs({ hourly }) },
          ]} />
          {s.msgs.length ? <Btn kind="s" label="Clear this chat" color="danger" onPress={() => { s.clearChat(); close(); }} /> : null}
        </>
      ) : null}

      {page === 'model' ? <KeyBox /> : null}
      {page === 'voice' ? <VoicePage /> : null}
      {page === 'fast' ? <FastPage /> : null}
      {page === 'spend' ? <SpendPage /> : null}

      {page === 'talk' ? (
        <>
          <T w={600}>Language</T>
          <Seg options={LANGS} value={s.lang} onChange={(lang) => s.setPrefs({ lang })} />
          <T w={600}>How hard it goes on you</T>
          <Seg options={HEATS} value={s.heat} onChange={(heat) => s.setPrefs({ heat })} />
          <T size={15} lh={21} color="sub">{s.heat === 'Soft' ? 'Gentle. No teasing.' : s.heat === 'Straight' ? 'Says what the numbers say. A light joke now and then.' : 'Best friend roasts, then real help. It stops joking when you sound low.'}</T>
        </>
      ) : null}

      {page === 'sees' ? (
        <>
          <T size={15} lh={21} color="sub">Filled means it can look there. Notes, the vault, the private log and time capsules are always sealed, and phone numbers never leave this device.</T>
          {areaGroups().map((g) => {
            const on = g.areas.filter((a) => !s.hide.includes(a.key));
            return (
              <View key={g.name} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <T w={600}>{g.name}</T>
                  <Pressable onPress={() => { const next = on.length === 0; for (const a of g.areas) s.setArea(a.key, next); }} accessibilityRole="button" accessibilityLabel={`${on.length ? 'Hide' : 'Show'} everything in ${g.name}`} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
                    <T size={15} w={600} color="sub">{on.length ? 'Hide all' : 'Show all'}</T>
                  </Pressable>
                </View>
                <Chips options={g.areas.map((a) => a.name)} values={on.map((a) => a.name)} onToggle={(name) => { const a = g.areas.find((x) => x.name === name)!; s.setArea(a.key, s.hide.includes(a.key)); }} />
              </View>
            );
          })}
        </>
      ) : null}

      {page === 'facts' ? (
        s.facts.length ? (
          <Group rows={s.facts.map((f) => ({ key: f, title: f, trail: 'Forget', onPress: () => { s.forget(f); toast('Forgotten.', { action: { label: 'Undo', onPress: () => { s.remember(f); } } }); } }))} />
        ) : <T size={16} lh={23} color="sub">Nothing yet. Tell it “remember that I hate mornings” and it lands here.</T>
      ) : null}

      <Btn label="Done" onPress={close} />
    </Sheet>
  );
}
