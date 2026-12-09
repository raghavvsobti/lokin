import { useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';

import { go } from '@/lib/routes';
import { Grid, Group, Header, IconBtn, Note as Hint, Screen, Section, Seg } from '@/ui';
import { hasOpenItems, matches, sectionOf } from '@/features/notes/format';
import { NoteTile, noteRow, SearchBar, tileBg } from '@/features/notes/parts';
import { useNotes, type Note } from '@/features/notes/store';

/** Artboard: design/screens/NoteList.dc.html */

const VIEWS = ['List', 'Gallery'] as const;

export default function NoteList() {
  const { f = 'all' } = useLocalSearchParams<{ f?: string }>();
  const all = useNotes((s) => s.notes);
  const folders = useNotes((s) => s.folders);
  const view = useNotes((s) => s.view);
  const setView = useNotes((s) => s.setView);
  const restore = useNotes((s) => s.restore);
  const [q, setQ] = useState('');

  const folder = folders.find((x) => x.id === f);
  const bin = f === 'deleted';
  const title = folder?.name ?? (f === 'checklists' ? 'Open checklists' : f === 'shared' ? 'Shared' : bin ? 'Recently deleted' : f.startsWith('#') ? f : 'All notes');

  const notes = useMemo(() => {
    const pick = (n: Note) => {
      if (bin) return !!n.deletedAt;
      if (n.deletedAt) return false;
      if (folder) return n.folder === folder.id;
      if (f === 'checklists') return hasOpenItems(n);
      if (f === 'shared') return n.shared;
      if (f.startsWith('#')) return n.tags.includes(f.slice(1));
      return true;
    };
    return all.filter((n) => pick(n) && matches(n, q)).sort((a, b) => b.updatedAt - a.updatedAt);
  }, [all, bin, folder, f, q]);

  const open = (n: Note) => (bin ? () => { restore(n.id); go('NoteEdit', { id: n.id }); } : undefined);

  const pinned = bin ? [] : notes.filter((n) => n.pinned);
  const rest = notes.filter((n) => !pinned.includes(n));
  const sections: { title: string; items: Note[] }[] = [];
  for (const n of rest) {
    const s = sectionOf(n.updatedAt);
    if (sections[sections.length - 1]?.title !== s) sections.push({ title: s, items: [] });
    sections[sections.length - 1].items.push(n);
  }
  if (pinned.length) sections.unshift({ title: 'Pinned', items: pinned });

  return (
    <Screen tab="today" gap={14}
      header={<Header title={title} sub={bin ? 'Tap a note to put it back' : 'Newest first'} back={{ label: 'Notes', to: 'Notes' }}
        right={bin ? undefined : <IconBtn icon="pen" label="New note" onPress={() => go('NoteEdit', folder ? { folder: folder.id } : undefined)} />} />}>
      <SearchBar value={q} onChange={setQ} placeholder="Search" />
      <Seg options={VIEWS} value={view} onChange={setView} />
      {!notes.length ? <Hint>{q ? 'No notes match.' : bin ? 'Nothing in the bin.' : 'No notes here yet.'}</Hint> : null}
      {view === 'List' ? (
        <View style={{ gap: 14 }}>
          {sections.map((s) => (
            <Fragment key={s.title}>
              <Section title={s.title} />
              <Group rows={s.items.map((n) => noteRow(n, open(n)))} />
            </Fragment>
          ))}
        </View>
      ) : (
        <Grid cols={2} gap={12}>
          {[...pinned, ...rest].map((n, i) => <NoteTile key={n.id} n={n} bg={tileBg(i)} onPress={open(n)} />)}
        </Grid>
      )}
    </Screen>
  );
}
