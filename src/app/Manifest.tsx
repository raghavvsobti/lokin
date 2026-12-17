import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useHydrated } from '@/features/manifest/hooks';
import { describe, nextPending, partOfDay, tilesOf, type CameTrue, type Manifestation } from '@/features/manifest/logic';
import '@/features/manifest/selectors';
import { RemindersOff } from '@/features/manifest/parts';
import { useManifest } from '@/features/manifest/store';
import { undoable } from '@/features/manifest/undo';
import { formatDay, formatTime, plural } from '@/lib/format';
import { removeMedia } from '@/lib/media';
import { go } from '@/lib/routes';
import { diffDays, useDayKey } from '@/lib/time';
import { useStat } from '@/lib/stats';
import { haptic } from '@/lib/haptics';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { Btn, Card, ConfirmSheet, DateField, Field, Flame, Group, Header, Hero, Icon, IconBtn, Note, Screen, Section, Sheet, T } from '@/ui';
import { manifestedDays, manifestedLine } from '@/features/manifest/logic';
import { rowMain, rowWrap } from '@/features/fx/rowfit';

/** Artboard: design/screens/Manifest.dc.html */

const DOTS = '<path d="M5 12h.01M12 12h.01M19 12h.01"/>';

type Menu = { kind: 'options'; m: Manifestation } | { kind: 'delete'; m: Manifestation } | { kind: 'true'; m: Manifestation } | { kind: 'win'; c: CameTrue } | null;

const sub = (m: Manifestation) => describe(m, (min) => formatTime(min));

function ItemRow({ m, today, first, onOpen, onMenu }: { m: Manifestation; today: string; first: boolean; onOpen: () => void; onMenu: () => void }) {
  const { c } = useTheme();
  const paused = m.pausedAt !== null;
  return (
    <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${m.title}, ${sub(m)}${paused ? ', paused' : ''}`}
        style={({ pressed }) => ({ ...rowWrap, flex: 1, minHeight: 50, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
        <View style={rowMain}>
          <T lh={22}>{m.title}</T>
          <T size={14} lh={19} color="sub">{paused ? 'Paused' : sub(m)}</T>
        </View>
        <T size={15} lh={20} color="sub" style={{ flexShrink: 1, textAlign: 'right' }}>{`Day ${diffDays(m.since, today) + 1}`}</T>
      </Pressable>
      <Pressable onPress={onMenu} accessibilityRole="button" accessibilityLabel={`Options for ${m.title}`} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={DOTS} size={22} sw={3} />
      </Pressable>
    </View>
  );
}

export default function Manifest() {
  const hi = useHeroInk();
  const { c } = useTheme();
  const ready = useHydrated(useManifest);
  const items = useManifest((s) => s.items);
  const marks = useManifest((s) => s.marks);
  const lit = useManifest((s) => s.lit);
  const cameTrue = useManifest((s) => s.cameTrue);
  const today = useDayKey();
  const [menu, setMenu] = useState<Menu>(null);
  const [day, setDay] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const live = useMemo(() => items.filter((m) => m.deletedAt === null && m.cameTrueAt === null), [items]);
  const wins = useMemo(() => cameTrue.filter((x) => x.deletedAt === null).sort((a, b) => (a.day < b.day ? 1 : -1)), [cameTrue]);
  const tiles = useMemo(() => tilesOf(items, marks, today), [items, marks, today]);
  const next = useMemo(() => nextPending(items, marks, today), [items, marks, today]);
  const streak = useStat('manifest.streak') ?? 0;
  const best = useStat('manifest.best') ?? 0;
  const pictures = useStat('manifest.pictureCount') ?? 0;
  const litToday = lit.includes(today);
  const left = tiles.filter((t) => !t.done).length;
  const total = tiles.length;

  if (!ready) {
    return (
      <Screen tab="learn" gap={12} header={<Header title="Manifest it" sub="Say it. See it. Live it." back={{ label: 'Level up', to: 'Grow' }} />}>
        <Hero bg={HERO.sky} pad={18}><View accessibilityLabel="Loading" style={{ height: 120 }} /></Hero>
      </Screen>
    );
  }

  const status = live.length === 0
    ? 'Write the first one'
    : total === 0
      ? 'Nothing to say today'
      : litToday || left === 0
        ? `Lit today. All ${total} done`
        : `Lights up after all ${total} today. ${left} to go`;

  const open = (m: Manifestation) => {
    const p = nextPending([m], marks, today);
    go('ManifestSession', p ? { id: m.id, slotId: p.slot.id, time: String(p.slot.minutes) } : { id: m.id });
  };

  const remove = (m: Manifestation) => {
    useManifest.getState().removeItem(m.id);
    undoable('Deleted', {
      undo: () => useManifest.getState().restoreItem(m.id),
      commit: () => {
        // The undo window is over: the recording goes with the item, file included.
        const st = useManifest.getState();
        const own = st.recordings.filter((r) => r.manifestationId === m.id || r.id === m.recordingId);
        st.finalizeItem(m.id);
        for (const r of own) {
          st.dropRecording(r.id);
          if (r.media) void removeMedia(r.media);
        }
      },
    });
  };

  const saveTrue = (m: Manifestation) => {
    const when = day ?? today;
    const id = useManifest.getState().markCameTrue(m.id, when, note);
    haptic.success();
    setMenu(null);
    setNote('');
    setDay(null);
    if (id) undoable('Moved to Came true', { undo: () => useManifest.getState().undoCameTrue(id), commit: () => undefined });
  };

  return (
    <Screen tab="learn" gap={12} header={<Header title="Manifest it" sub="Say it. See it. Live it." back={{ label: 'Level up', to: 'Grow' }} right={live.length ? <IconBtn icon="plus" label="New manifestation" to="ManifestAdd" /> : undefined} />}>
      <RemindersOff />
      <Hero bg={HERO.sky} pad={18}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }} accessible accessibilityLabel={`${litToday ? 'Flame lit' : 'Flame not lit'}, ${plural(streak, 'day')}${total ? `, ${left === 1 ? '1 session' : `${left} sessions`} to go` : ''}`}>
          {litToday ? <Flame size={48} /> : <Flame size={48} lit={false} />}
          <View style={{ flex: 1 }}>
            <T size={26} lh={30} w={800} title accessibilityRole="header">{plural(streak, 'day')}</T>
            <T size={15} lh={20}>{status}</T>
            {best > 0 && best >= streak ? <T size={14} lh={19}>{`Best ${best}`}</T> : null}
          </View>
        </View>
        {tiles.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {tiles.map((t) => (
              <View key={t.minutes} accessible accessibilityLabel={`${formatTime(t.minutes)}, ${partOfDay(t.minutes).toLowerCase()}, ${t.done ? 'done' : 'to do'}`}
                style={{ flexGrow: 1, flexBasis: 0, minWidth: 92, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center', backgroundColor: t.done ? hi.ink : hi.pro ? hi.chip : 'rgba(255,255,255,.55)' }}>
                <View style={{ height: 22, justifyContent: 'center' }}>
                  {t.done ? <Icon name="check" size={20} color={HERO.pop} sw={2.6} /> : <Icon name="clock" size={20} color={hi.ink} />}
                </View>
                <T size={15} lh={20} w={600} color={t.done ? hi.on : hi.ink} center>{formatTime(t.minutes)}</T>
                <T size={14} lh={19} color={t.done ? hi.on : hi.ink} center style={{ opacity: 0.75 }}>{partOfDay(t.minutes)}</T>
              </View>
            ))}
          </View>
        ) : null}
        {next ? (
          <Btn label={`Start ${formatTime(next.slot.minutes).replace(':00 ', ' ')} session now`} style={{ minHeight: 64 }}
            onPress={() => go('ManifestSession', { id: next.m.id, slotId: next.slot.id, time: String(next.slot.minutes) })} />
        ) : live.length === 0 ? (
          <Btn label="New manifestation" onPress={() => go('ManifestAdd')} />
        ) : (
          <Btn label={total ? 'All sessions done today' : 'No sessions today'} disabled />
        )}
      </Hero>

      {live.length === 0 ? <Note>Write what you want as if it is already true. Read it, or play your own voice, a few times a day. Do every session and the flame lights up.</Note> : null}

      {live.length ? <Section title="Manifesting" /> : null}
      {live.length ? (
        <Card padH={16} padV={2}>
          {live.map((m, i) => <ItemRow key={m.id} m={m} today={today} first={i === 0} onOpen={() => open(m)} onMenu={() => setMenu({ kind: 'options', m })} />)}
        </Card>
      ) : null}

      <Group rows={[{ lead: <Icon name="grow" size={22} />, title: 'Vision board', sub: pictures === 0 ? 'No pictures' : plural(pictures, 'picture'), to: 'VisionBoard' }]} />

      {wins.length ? <Section title="Came true" /> : null}
      {wins.length ? (
        <Group rows={wins.map((x) => ({
          key: x.id, lead: <Icon name="check" size={22} color={c.tint} sw={2.4} />, title: x.title,
          sub: x.startedOn ? manifestedLine(manifestedDays(x.startedOn, x.day)) : x.note || undefined, trail: formatDay(x.day, 'short'), onPress: () => setMenu({ kind: 'win', c: x }),
        }))} />
      ) : null}

      <Sheet open={menu?.kind === 'options'} onClose={() => setMenu(null)} title={menu?.kind === 'options' ? menu.m.title : ''}>
        {menu?.kind === 'options' ? (
          <View style={{ gap: 8 }}>
            <Btn kind="s" label="Edit" onPress={() => { const m = menu.m; setMenu(null); go('ManifestAdd', { id: m.id }); }} />
            <Btn kind="s" label={menu.m.pausedAt === null ? 'Pause' : 'Resume'} onPress={() => {
              const m = menu.m;
              setMenu(null);
              useManifest.getState().setPaused(m.id, m.pausedAt === null);
            }} />
            <Btn kind="s" label="It came true" onPress={() => setMenu({ kind: 'true', m: menu.m })} />
            <Btn kind="s" label="Delete" onPress={() => setMenu({ kind: 'delete', m: menu.m })} />
          </View>
        ) : null}
      </Sheet>

      <ConfirmSheet open={menu?.kind === 'delete'} title="Delete this manifestation?" body="Its recording is deleted too" confirmLabel="Delete" cancelLabel="Keep" danger
        onCancel={() => setMenu(null)} onConfirm={() => { if (menu?.kind === 'delete') remove(menu.m); setMenu(null); }} />

      <Sheet open={menu?.kind === 'true'} onClose={() => setMenu(null)} title="It came true">
        {menu?.kind === 'true' ? (
          <View style={{ gap: 12 }}>
            <DateField label="Day it came true" value={day ?? today} max={today} onChange={setDay} />
            <Field value={note} onChangeText={setNote} placeholder="Add a note (optional)" accessibilityLabel="Note" multiline style={{ minHeight: 60 }} />
            <Btn label="Save" onPress={() => saveTrue(menu.m)} />
          </View>
        ) : null}
      </Sheet>

      <Sheet open={menu?.kind === 'win'} onClose={() => setMenu(null)} title={menu?.kind === 'win' ? menu.c.title : ''}>
        {menu?.kind === 'win' ? (
          <View style={{ gap: 12 }}>
            <T color="sub">{`${formatDay(menu.c.day, 'long')}${menu.c.startedOn ? `. ${manifestedLine(manifestedDays(menu.c.startedOn, menu.c.day))}` : ''}`}</T>
            {menu.c.note ? <T>{menu.c.note}</T> : null}
            {menu.c.manifestationId ? (
              <Btn kind="s" label="Undo, still manifesting" onPress={() => { useManifest.getState().undoCameTrue(menu.c.id); setMenu(null); }} />
            ) : null}
            <Btn label="Close" onPress={() => setMenu(null)} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
