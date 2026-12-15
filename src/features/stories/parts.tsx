import { Image } from 'expo-image';
import { useMemo, useState } from 'react';

import { formatDay } from '@/lib/format';
import type { Day } from '@/lib/time';
import { HERO, HeroTheme, useTheme } from '@/theme';
import { Btn, Card, Checks, Field, Press, Sheet, T, useMediaUri } from '@/ui';
import { bottomLine, coverOf, excerpt, tagColor, whenText } from './logic';
import type { Story } from './store';

type Named = { id: string; name: string };

/** One story on the list. Its colour comes from its first tag, and an untagged story uses the card colour. */
export function StoryCard({ story, people, onPress }: { story: Story; people: readonly Named[]; onPress: () => void }) {
  const color = tagColor(story.tags[0]);
  const cover = coverOf(story);
  const coverUri = useMediaUri(cover && cover.kind === 'photo' ? cover : undefined);
  const top = [story.tags[0], whenText(story.when)].filter(Boolean).join(' · ');
  const bottom = bottomLine(story, people);
  const body = (
    <Card bg={color ? HERO[color] : undefined} onPress={onPress} accessibilityLabel={[story.title, top, bottom].filter(Boolean).join('. ')} style={{ gap: 8 }}>
      {coverUri ? <Image source={{ uri: coverUri }} style={{ width: '100%', height: 140, borderRadius: 16, marginBottom: 4 }} contentFit="cover" accessibilityLabel="Cover photo" accessibilityIgnoresInvertColors /> : null}
      {top ? <T size={14} lh={19} w={600} color="sub">{top}</T> : null}
      <T size={24} lh={28} w={700} title>{story.title}</T>
      <T size={16} lh={22}>{excerpt(story.body, 120)}</T>
      {bottom ? <T size={14} lh={19} color="sub">{bottom}</T> : null}
    </Card>
  );
  return color ? <HeroTheme>{body}</HeroTheme> : body;
}

/** A small tappable chip that opens something. */
export function LinkChip({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="link" accessibilityLabel={label} to={0.96}
      style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 22, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line, justifyContent: 'center' }}>
      <T size={15} lh={20} w={600}>{label}</T>
    </Press>
  );
}

export type PickMemory = { id: string; text: string; day: Day };

/** A sheet to pick memories. Search narrows the list, and the ticks stay when it does. */
export function MemoryPicker({ open, onClose, memories, picked, onDone, doneLabel = 'Done' }: {
  open: boolean; onClose: () => void; memories: readonly PickMemory[]; picked: readonly string[]; onDone: (ids: string[]) => void; doneLabel?: string;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[] | null>(null);
  const ids = sel ?? [...picked];
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return memories.filter((m) => words.every((w) => `${m.text} ${formatDay(m.day, 'short')}`.toLowerCase().includes(w)));
  }, [memories, q]);
  const close = () => { setSel(null); setQ(''); onClose(); };
  return (
    <Sheet open={open} onClose={close} title="Pick memories">
      {memories.length === 0 ? <T color="sub">No memories yet. Save one first.</T> : (
        <>
          <Field value={q} onChangeText={setQ} placeholder="Search memories" accessibilityLabel="Search memories" style={{ minHeight: 44 }} />
          {shown.length === 0 ? <T color="sub">Nothing matches.</T> : (
            <Checks rows={shown.map((m) => ({
              title: excerpt(m.text, 90), sub: formatDay(m.day, 'short'), on: ids.includes(m.id),
              onChange: (v) => setSel(v ? [...ids, m.id] : ids.filter((x) => x !== m.id)),
            }))} />
          )}
          <Btn label={doneLabel} onPress={() => { const out = ids; setSel(null); setQ(''); onDone(out); }} />
        </>
      )}
    </Sheet>
  );
}

/** A sheet to pick journal days, newest first. */
export function DayPicker({ open, onClose, days, picked, onDone }: { open: boolean; onClose: () => void; days: readonly Day[]; picked: readonly Day[]; onDone: (days: Day[]) => void }) {
  const [sel, setSel] = useState<Day[] | null>(null);
  const on = sel ?? [...picked];
  const close = () => { setSel(null); onClose(); };
  return (
    <Sheet open={open} onClose={close} title="Pick journal days">
      {days.length === 0 ? <T color="sub">No journal pages yet.</T> : (
        <>
          <Checks rows={[...days].sort().reverse().map((d) => ({
            title: formatDay(d, 'long'), on: on.includes(d),
            onChange: (v) => setSel(v ? [...on, d] : on.filter((x) => x !== d)),
          }))} />
          <Btn label="Done" onPress={() => { const out = on; setSel(null); onDone(out); }} />
        </>
      )}
    </Sheet>
  );
}

