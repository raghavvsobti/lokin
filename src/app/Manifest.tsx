import { useEffect, useMemo } from 'react';
import { View } from 'react-native';

import { scheduleManifestation } from '@/features/manifest/schedule';
import { daysBetween, dayKey, partOfDay, shortTime } from '@/features/manifest/time';
import { describe, nextPending, slotsOf, streakOf, useManifest } from '@/features/manifest/store';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Btn, Flame, Group, Header, Hero, Icon, IconBtn, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/Manifest.dc.html */

/** Manifestations whose first-run pings are being scheduled, so a re-render does not schedule twice. */
const inFlight = new Set<string>();

export default function Manifest() {
  const { c } = useTheme();
  const items = useManifest((s) => s.items);
  const marks = useManifest((s) => s.marks);
  const lit = useManifest((s) => s.lit);
  const pictures = useManifest((s) => s.pictures.length);
  const cameTrue = useManifest((s) => s.cameTrue);
  const setNotifs = useManifest((s) => s.setNotifs);

  const today = dayKey();
  const slots = useMemo(() => slotsOf(items, marks, today), [items, marks, today]);
  const next = useMemo(() => nextPending(items, marks, today), [items, marks, today]);
  const litToday = lit.includes(today);
  const streak = streakOf(lit);
  const left = slots.filter((s) => !s.done).length;

  // First run: schedule the seeded manifestations' daily pings once.
  useEffect(() => {
    for (const m of items) {
      if (m.scheduled || !m.times.length || inFlight.has(m.id)) continue;
      inFlight.add(m.id);
      scheduleManifestation(m).then((ids) => setNotifs(m.id, ids)).catch(() => {}).finally(() => inFlight.delete(m.id));
    }
  }, [items, setNotifs]);

  const status = slots.length === 0
    ? 'Add a reminder time to start'
    : litToday || left === 0
      ? `Lit today. All ${slots.length} done`
      : `Lights up after all ${slots.length} today. ${left} to go`;

  return (
    <Screen tab="learn" gap={12} header={<Header title="Manifest it" sub="Say it. See it. Live it." back={{ label: 'Level up', to: 'Grow' }} right={<IconBtn icon="plus" label="New manifestation" to="ManifestAdd" />} />}>
      <Hero bg={HERO.lav} pad={18}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          {litToday ? <Flame size={48} /> : <Flame size={48} outer="rgba(0,0,0,.15)" inner="rgba(0,0,0,.1)" />}
          <View style={{ flex: 1 }}>
            <T size={26} lh={30} w={800} title>{`${streak} ${streak === 1 ? 'day' : 'days'}`}</T>
            <T size={15} lh={20}>{status}</T>
          </View>
        </View>
        {slots.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {slots.map((s) => (
              <View key={s.time} accessibilityLabel={`${s.time}, ${s.done ? 'done' : 'pending'}`}
                style={{ flexGrow: 1, flexBasis: 0, minWidth: 92, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center', backgroundColor: s.done ? '#1d1d1f' : 'rgba(255,255,255,.55)' }}>
                <View style={{ height: 22, justifyContent: 'center' }}>
                  {s.done ? <Icon name="check" size={20} color={HERO.lime} sw={2.6} /> : <Icon name="clock" size={20} color="#1d1d1f" />}
                </View>
                <T size={15} lh={20} w={600} color={s.done ? '#ffffff' : '#1d1d1f'} center>{s.time}</T>
                <T size={13} lh={18} color={s.done ? '#ffffff' : '#1d1d1f'} center style={{ opacity: 0.75 }}>{partOfDay(s.time)}</T>
              </View>
            ))}
          </View>
        ) : null}
        {next ? (
          <Btn label={`Start ${shortTime(next.time)} session now`} style={{ minHeight: 64 }} onPress={() => go('ManifestSession', { id: next.m.id, time: next.time })} />
        ) : (
          <Btn label={slots.length ? 'All sessions done today' : 'New manifestation'} disabled={!!slots.length} onPress={() => go('ManifestAdd')} />
        )}
      </Hero>

      <Section title="Manifesting" />
      {items.length ? (
        <Group rows={items.map((m) => {
          const pending = nextPending([m], marks, today);
          return {
            key: m.id,
            title: m.title,
            sub: describe(m, partOfDay),
            trail: `Day ${daysBetween(m.since, today) + 1}`,
            to: 'ManifestSession',
            onPress: () => go('ManifestSession', pending ? { id: m.id, time: pending.time } : { id: m.id }),
          };
        })} />
      ) : (
        <Group rows={[{ title: 'Nothing yet', sub: 'Write your first one', to: 'ManifestAdd' }]} />
      )}

      <Group rows={[{ lead: <Icon name="grow" size={22} />, title: 'Vision board', sub: `${pictures} pictures`, to: 'VisionBoard' }]} />

      {cameTrue.length ? <Section title="Came true" /> : null}
      {cameTrue.length ? (
        <Group rows={cameTrue.map((x) => ({ key: x.id, lead: <Icon name="check" size={22} color={c.tint} sw={2.4} />, title: x.title, sub: x.sub, trail: x.when, to: x.to }))} />
      ) : null}
    </Screen>
  );
}
