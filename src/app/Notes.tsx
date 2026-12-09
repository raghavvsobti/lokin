import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Grid, Group, Header, IconBtn, Note, Screen, T } from '@/ui';
import { hasOpenItems, matches } from '@/features/notes/format';
import { FOLDER_BG, FolderTile, noteRow, SearchBar } from '@/features/notes/parts';
import { useNotes } from '@/features/notes/store';

/** Artboard: design/screens/Notes.dc.html */

export default function Notes() {
  const { c } = useTheme();
  const all = useNotes((s) => s.notes);
  const folders = useNotes((s) => s.folders);
  const purge = useNotes((s) => s.purge);
  const [q, setQ] = useState('');

  useEffect(() => purge(), [purge]);

  const live = useMemo(() => all.filter((n) => !n.deletedAt), [all]);
  const binned = all.length - live.length;
  const tags = useMemo(() => {
    const count = new Map<string, number>();
    live.forEach((n) => n.tags.forEach((t) => count.set(t, (count.get(t) ?? 0) + 1)));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [live]);
  const found = useMemo(() => (q.trim() ? live.filter((n) => matches(n, q)).sort((a, b) => b.updatedAt - a.updatedAt) : []), [live, q]);

  return (
    <Screen tab="today" gap={14}
      header={<Header title="Notes" sub={`${live.length} ${live.length === 1 ? 'note' : 'notes'}`} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="pen" label="New note" to="NoteEdit" />} />}>
      <SearchBar value={q} onChange={setQ} placeholder="Search notes, scans and tags" />
      {q.trim() ? (
        found.length ? <Group rows={found.map((n) => noteRow(n))} /> : <Note>No notes match.</Note>
      ) : (
        <>
          <Grid cols={2} gap={10}>
            <FolderTile name="All notes" count={live.length} bg={HERO.lime} onPress={() => go('NoteList', { f: 'all' })} />
            {folders.map((f) => (
              <FolderTile key={f.id} name={f.name} count={live.filter((n) => n.folder === f.id).length} bg={FOLDER_BG[f.color]} onPress={() => go('NoteList', { f: f.id })} />
            ))}
          </Grid>
          <Group rows={[
            { lead: 'tick', title: 'Open checklists', sub: 'Smart folder', trail: String(live.filter(hasOpenItems).length), to: 'NoteList', onPress: () => go('NoteList', { f: 'checklists' }) },
            { lead: 'people', title: 'Shared', trail: String(live.filter((n) => n.shared).length), to: 'NoteList', onPress: () => go('NoteList', { f: 'shared' }) },
            { lead: 'bin', title: 'Recently deleted', sub: 'Gone after 30 days', trail: String(binned), to: 'NoteList', onPress: () => go('NoteList', { f: 'deleted' }) },
          ]} />
          {tags.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {tags.map((t) => (
                <Pressable key={t} onPress={() => go('NoteList', { f: `#${t}` })} accessibilityRole="link"
                  style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                  <T size={15} w={600}>{`#${t}`}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
