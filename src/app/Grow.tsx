import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useHydrated } from '@/features/manifest/hooks';
import { learnState, totalHours, progressOf, skillError, skillStreak, todaysPick, topSkillId, type Skill, type Topic } from '@/features/grow/logic';
import { useGrow } from '@/features/grow/store';
import '@/features/grow/selectors';
import { nextPending, picturesLine, statementOf } from '@/features/manifest/logic';
import { useManifest } from '@/features/manifest/store';
import { undoable } from '@/features/manifest/undo';
import { formatDay, formatTime } from '@/lib/format';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { Btn, Card, ConfirmSheet, EmptyState, Field, Flame, Group, H2, Header, Hero, Icon, IconBtn, Pills, Screen, Sheet, T, Track } from '@/ui';

/** Artboard: design/screens/Grow.dc.html ("Level up": skills and learn new things) */

const DOTS = '<path d="M5 12h.01M12 12h.01M19 12h.01"/>';
const CHIPS = ['15 min', '30 min', '60 min'] as const;
const MINS = { '15 min': 15, '30 min': 30, '60 min': 60 } as const;

type Sheeted = null | { kind: 'skill'; id?: string } | { kind: 'log'; id: string } | { kind: 'menu'; id: string } | { kind: 'topic'; id?: string } | { kind: 'topicMenu'; id: string };

function SkillSheet({ skill, onClose }: { skill?: Skill; onClose: () => void }) {
  const { c } = useTheme();
  const { addSkill, editSkill } = useGrow.getState();
  const [name, setName] = useState(skill?.name ?? '');
  const [target, setTarget] = useState(skill ? String(skill.targetHours) : '');
  const [error, setError] = useState('');
  const save = () => {
    const hours = Number(target.replace(',', '.'));
    const err = skillError(name, hours);
    if (err) { setError(err); return; }
    if (skill) editSkill(skill.id, { name, targetHours: hours }); else addSkill(name, hours);
    onClose();
  };
  return (
    <Sheet open title={skill ? 'Edit skill' : 'Add a skill'} onClose={onClose}>
      <Field value={name} onChangeText={(s) => { setName(s); setError(''); }} placeholder="Skill, like Guitar" accessibilityLabel="Skill name" autoFocus
        style={{ minHeight: 44, borderBottomWidth: 1, borderBottomColor: c.line }} />
      <Field value={target} onChangeText={(s) => { setTarget(s.replace(/[^0-9.,]/g, '')); setError(''); }} placeholder="Hours to reach" accessibilityLabel="Hours to reach" keyboardType="decimal-pad"
        style={{ minHeight: 44, borderBottomWidth: 1, borderBottomColor: c.line }} />
      {error ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{error}</T> : null}
      <Btn label="Save" onPress={save} />
    </Sheet>
  );
}

function LogSheet({ skill, onClose }: { skill: Skill; onClose: () => void }) {
  const { c } = useTheme();
  const [chip, setChip] = useState<(typeof CHIPS)[number]>('30 min');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const log = () => {
    const mins = custom ? Math.round(Number(custom)) : MINS[chip];
    if (!Number.isFinite(mins) || mins < 1 || mins > 24 * 60) { setError('Enter minutes from 1 to 1440'); return; }
    const id = useGrow.getState().logPractice(skill.id, mins);
    onClose();
    undoable(`Logged ${mins} min of ${skill.name}`, { undo: () => useGrow.getState().removeLog(id), commit: () => undefined });
  };
  return (
    <Sheet open title={`Log ${skill.name}`} onClose={onClose}>
      <Pills options={CHIPS} value={chip} onChange={(v) => { setChip(v); setCustom(''); setError(''); }} />
      <Field value={custom} onChangeText={(s) => { setCustom(s.replace(/[^0-9]/g, '')); setError(''); }} placeholder="Or minutes" accessibilityLabel="Other minutes" keyboardType="number-pad"
        style={{ minHeight: 44, borderBottomWidth: 1, borderBottomColor: c.line }} />
      {error ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{error}</T> : null}
      <Btn label="Log practice" onPress={log} />
    </Sheet>
  );
}

function TopicSheet({ topic, onClose }: { topic?: Topic; onClose: () => void }) {
  const { c } = useTheme();
  const [title, setTitle] = useState(topic?.title ?? '');
  const [mins, setMins] = useState(topic ? String(topic.mins) : '10');
  const [error, setError] = useState('');
  const save = () => {
    const m = Math.round(Number(mins));
    if (!title.trim()) { setError('Write what you want to learn.'); return; }
    if (!Number.isFinite(m) || m < 1 || m > 600) { setError('Minutes must be 1 to 600'); return; }
    const g = useGrow.getState();
    if (topic) g.editTopic(topic.id, { title, mins: m }); else g.addTopic(title, m);
    onClose();
  };
  return (
    <Sheet open title={topic ? 'Edit topic' : 'Add a topic'} onClose={onClose}>
      <Field value={title} onChangeText={(s) => { setTitle(s); setError(''); }} placeholder="A question you are curious about" accessibilityLabel="Topic" multiline autoFocus
        style={{ minHeight: 44, borderBottomWidth: 1, borderBottomColor: c.line }} />
      <Field value={mins} onChangeText={(s) => { setMins(s.replace(/[^0-9]/g, '')); setError(''); }} placeholder="Minutes" accessibilityLabel="Minutes" keyboardType="number-pad"
        style={{ minHeight: 44, borderBottomWidth: 1, borderBottomColor: c.line }} />
      {error ? <T size={14} lh={19} color="danger" accessibilityRole="alert">{error}</T> : null}
      <Btn label="Save" onPress={save} />
    </Sheet>
  );
}

export default function Grow() {
  const hi = useHeroInk();
  const { c } = useTheme();
  const ready = useHydrated(useGrow);
  const today = useDayKey();
  const skills = useGrow((s) => s.skills).filter((s) => s.deletedAt === null);
  const logs = useGrow((s) => s.logs);
  const topics = useGrow((s) => s.topics);
  const items = useManifest((s) => s.items);
  const marks = useManifest((s) => s.marks);
  const pictureCount = useManifest((s) => s.pictures.filter((p) => p.deletedAt === null).length);
  const [sheet, setSheet] = useState<Sheeted>(null);
  const [confirm, setConfirm] = useState<null | { kind: 'skill' | 'topic'; id: string }>(null);
  const [list, setList] = useState(false);

  const next = nextPending(items, marks, today);
  const any = items.some((m) => m.deletedAt === null && m.pausedAt === null && m.cameTrueAt === null);
  const top = topSkillId(skills, logs);
  const state = learnState(topics, today);
  const pick = todaysPick(topics, today);
  const live = topics.filter((t) => t.deletedAt === null).sort((a, b) => a.sort - b.sort);
  const g = useGrow.getState();
  const skillOf = (id: string) => skills.find((s) => s.id === id);

  const delSkill = (id: string) => {
    const s = skillOf(id);
    g.removeSkill(id);
    undoable(`Deleted ${s?.name ?? 'skill'}`, { undo: () => useGrow.getState().restoreSkill(id), commit: () => undefined });
  };
  const delTopic = (id: string) => {
    g.removeTopic(id);
    undoable('Deleted topic', { undo: () => useGrow.getState().restoreTopic(id), commit: () => undefined });
  };
  const learn = (t: Topic) => {
    g.markLearned(t.id);
    undoable('Marked as learned', { undo: () => useGrow.getState().unlearn(t.id), commit: () => undefined });
  };

  if (!ready) return <Screen tab="learn" gap={12} header={<Header title="Level up" back={{ label: 'Brain', to: 'Cards' }} />}><View /></Screen>;

  return (
    <Screen tab="learn" gap={12} header={<Header title="Level up" back={{ label: 'Brain', to: 'Cards' }} right={<IconBtn icon="plus" label="Add skill" onPress={() => setSheet({ kind: 'skill' })} />} />}>
      {next ? (
        <Hero bg={HERO.sky} pad={20}>
          <T size={15} lh={20} color="sub">{`Next up, ${formatTime(next.slot.minutes)}`}</T>
          <T size={26} lh={32} w={700} title em={-0.02} style={{ marginTop: 10, marginBottom: 18 }}>{statementOf(next.m.text)}</T>
          <Btn label="Say it" {...(hi.pro ? {} : { bg: '#ffffff', color: hi.ink })} onPress={() => go('ManifestSession', { id: next.m.id, slotId: next.slot.id, time: String(next.slot.minutes) })} />
        </Hero>
      ) : any ? (
        <Hero bg={HERO.pop} pad={20}>
          <T size={15} lh={20} color="sub">Manifestation</T>
          <T size={26} lh={32} w={700} title em={-0.02} style={{ marginTop: 10, marginBottom: 18 }}>All done today</T>
          <Btn label="All done today" disabled />
        </Hero>
      ) : null}

      <Card>
        <H2 title="Skills" />
        {skills.length === 0 ? (
          <EmptyState title="No skills yet" body="Pick something to get better at and track the hours." action={{ label: 'Add a skill', onPress: () => setSheet({ kind: 'skill' }) }} />
        ) : (
          <View style={{ marginTop: 4 }}>
            {skills.map((s) => {
              const p = progressOf(totalHours(s, logs), s.targetHours);
              const st = skillStreak(logs, s.id, today).streak;
              return (
                <View key={s.id} style={{ paddingVertical: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Pressable onPress={() => setSheet({ kind: 'log', id: s.id })} accessibilityRole="button" accessibilityLabel={`Log practice for ${s.name}, ${p.label}, ${Math.round(p.pct)} percent`} accessibilityHint="Double tap to log practice" style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 7 }}>
                        <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <T style={{ flexShrink: 1 }}>{s.name}</T>
                          {st >= 2 ? <><Flame size={16} /><T size={14} lh={18} color="sub">{`${st} days`}</T></> : null}
                        </View>
                        <T color="sub" style={{ textAlign: 'right' }}>{p.label}</T>
                      </View>
                      <Track pct={p.pct} color={s.id === top ? c.tint : c.ink} />
                    </Pressable>
                    <Pressable onPress={() => setSheet({ kind: 'menu', id: s.id })} accessibilityRole="button" accessibilityLabel={`Options for ${s.name}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon d={DOTS} size={22} sw={3} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card>
        <H2 title="Learn today" right={pick ? `${pick.mins} min` : ''} />
        {state === 'empty' ? (
          <T color="sub" style={{ marginTop: 4, marginBottom: 14 }}>Nothing to learn yet. Add a question you are curious about.</T>
        ) : state === 'cleared' ? (
          <T color="sub" style={{ marginTop: 4, marginBottom: 14 }}>You cleared your list. Add more.</T>
        ) : (
          <T style={{ marginTop: 4, marginBottom: 14 }}>{pick?.title}</T>
        )}
        {state === 'done' && pick ? <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>{`Learned ${formatDay(pick.learnedOn ?? today, 'short')}`}</T> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {state === 'empty' || state === 'cleared' ? (
            <Btn kind="s" label="Add a topic" style={{ flexGrow: 1, flexBasis: 130 }} onPress={() => setSheet({ kind: 'topic' })} />
          ) : state === 'done' && pick ? (
            <>
              <Btn kind="s" label="Done" style={{ flexGrow: 1, flexBasis: 130 }} onPress={() => { if (g.unlearn(pick.id, today)) undefined; }} />
            </>
          ) : (
            <Btn kind="s" label="Mark done" style={{ flexGrow: 1, flexBasis: 130 }} onPress={() => pick && learn(pick)} />
          )}
          <Btn kind="s" label="My list" style={{ flexGrow: 1, flexBasis: 130 }} onPress={() => setList((v) => !v)} />
        </View>
        {list ? (
          <View style={{ marginTop: 10 }}>
            {live.map((t, i) => (
              <View key={t.id} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                <Pressable onPress={() => (t.learnedOn ? setSheet({ kind: 'topicMenu', id: t.id }) : learn(t))} accessibilityRole="checkbox" accessibilityState={{ checked: !!t.learnedOn }}
                  accessibilityLabel={t.title} style={{ flex: 1, minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Icon name={t.learnedOn ? 'check' : 'clock'} size={22} color={t.learnedOn ? c.tint : c.sub} sw={t.learnedOn ? 2.4 : 1.7} />
                  <T style={{ flex: 1 }}>{t.title}</T>
                  <T size={15} lh={20} color="sub">{t.learnedOn ? `Learned ${formatDay(t.learnedOn, 'short')}` : `${t.mins} min`}</T>
                </Pressable>
                <Pressable onPress={() => setSheet({ kind: 'topicMenu', id: t.id })} accessibilityRole="button" accessibilityLabel={`Options for ${t.title}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon d={DOTS} size={22} sw={3} />
                </Pressable>
              </View>
            ))}
            {live.length === 0 ? <T color="sub">Nothing on your list</T> : null}
            <Btn kind="s" label="Add a topic" style={{ marginTop: 10 }} onPress={() => setSheet({ kind: 'topic' })} />
          </View>
        ) : null}
      </Card>

      <Group rows={[
        { lead: <Icon name="flag" size={22} />, title: 'Manifest it', sub: 'All your statements', to: 'Manifest' },
        { lead: <Icon name="grow" size={22} />, title: 'Vision board', sub: picturesLine(pictureCount, pictureCount), to: 'VisionBoard' },
      ]} />

      {sheet?.kind === 'skill' ? <SkillSheet skill={sheet.id ? skillOf(sheet.id) : undefined} onClose={() => setSheet(null)} /> : null}
      {sheet?.kind === 'log' && skillOf(sheet.id) ? <LogSheet skill={skillOf(sheet.id)!} onClose={() => setSheet(null)} /> : null}
      {sheet?.kind === 'topic' ? <TopicSheet topic={sheet.id ? topics.find((t) => t.id === sheet.id) : undefined} onClose={() => setSheet(null)} /> : null}
      <Sheet open={sheet?.kind === 'menu'} title={sheet?.kind === 'menu' ? skillOf(sheet.id)?.name ?? '' : ''} onClose={() => setSheet(null)}>
        <Btn kind="s" label="Log practice" onPress={() => sheet?.kind === 'menu' && setSheet({ kind: 'log', id: sheet.id })} />
        <Btn kind="s" label="Edit" onPress={() => sheet?.kind === 'menu' && setSheet({ kind: 'skill', id: sheet.id })} />
        <Btn kind="s" label="Delete" color={c.danger} onPress={() => { if (sheet?.kind === 'menu') setConfirm({ kind: 'skill', id: sheet.id }); setSheet(null); }} />
      </Sheet>
      <Sheet open={sheet?.kind === 'topicMenu'} title="Topic" onClose={() => setSheet(null)}>
        {sheet?.kind === 'topicMenu' && topics.find((t) => t.id === sheet.id)?.learnedOn ? (
          <Btn kind="s" label="Learn it again" onPress={() => { if (sheet?.kind === 'topicMenu') g.learnAgain(sheet.id); setSheet(null); }} />
        ) : null}
        <Btn kind="s" label="Edit" onPress={() => sheet?.kind === 'topicMenu' && setSheet({ kind: 'topic', id: sheet.id })} />
        <Btn kind="s" label="Delete" color={c.danger} onPress={() => { if (sheet?.kind === 'topicMenu') setConfirm({ kind: 'topic', id: sheet.id }); setSheet(null); }} />
      </Sheet>
      <ConfirmSheet open={confirm?.kind === 'skill'} title="Delete this skill?" body="Its practice log goes too." confirmLabel="Delete" cancelLabel="Keep" danger
        onCancel={() => setConfirm(null)} onConfirm={() => { if (confirm) delSkill(confirm.id); setConfirm(null); }} />
      <ConfirmSheet open={confirm?.kind === 'topic'} title="Delete this topic?" confirmLabel="Delete" cancelLabel="Keep" danger
        onCancel={() => setConfirm(null)} onConfirm={() => { if (confirm) delTopic(confirm.id); setConfirm(null); }} />
    </Screen>
  );
}
