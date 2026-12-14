import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useStat } from '@/lib/stats';
import { ago, plural } from '@/lib/format';
import { now } from '@/lib/time';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { EmptyState, Grid, Group, Header, IconBtn, Note as Hint, Screen, Section, T } from '@/ui';
import { searchNotes, tagCounts } from '@/features/notes/format';
import { FOLDER_BG, FolderSheet, FolderTile, NameSheet, NewFolderTile, newNote, SearchBar, Snippet, useDebounced } from '@/features/notes/parts';
import '@/features/notes/selectors';
import { foldersOf, useNotes, type Folder } from '@/features/notes/store';

/** Artboard: design/screens/Notes.dc.html */

export default function Notes() {
  const { c } = useTheme();
  const all = useNotes((s) => s.notes);
  const attachments = useNotes((s) => s.attachments);
  const stored = useNotes((s) => s.folders);
  const folders = useMemo(() => foldersOf({ folders: stored }).filter((f) => f.parentId === null), [stored]);
  const liveCount = useStat('notes.liveCount') ?? 0;
  const open = useStat('notes.openChecklists') ?? 0;
  const binned = useStat('notes.binnedCount') ?? 0;
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState<Folder | null>(null);
  const [adding, setAdding] = useState(false);
  const term = useDebounced(q, 150);
  const store = useNotes.getState;

  const live = useMemo(() => all.filter((n) => n.deletedAt === null && !n.binnedAt), [all]);
  const tags = useMemo(() => tagCounts(all).map(([t]) => t), [all]);
  const found = useMemo(() => (term.trim() ? searchNotes(live, attachments, term).sort((a, b) => b.updatedAt - a.updatedAt) : []), [live, attachments, term]);
  const per = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of live) if (n.folderId) m.set(n.folderId, (m.get(n.folderId) ?? 0) + 1);
    return m;
  }, [live]);
  const recent = useMemo(() => [...live].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3), [live]);
  const searching = term.trim().length > 0 || q.trim().length > 0;

  return (
    <Screen tab="today" gap={14}
      header={<Header title="Notes" sub={plural(liveCount, 'note')} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="pen" label="New note" onPress={() => newNote()} />} />}>
      <SearchBar value={q} onChange={setQ} placeholder="Search notes and tags" />
      {searching ? (
        found.length ? (
          <Group rows={found.map((n) => ({
            key: n.id, lead: n.locked ? 'lock' : undefined, title: n.title.trim() || 'New note',
            sub: n.locked ? 'Opens with your phone lock' : <Snippet n={n} q={term} />, chevron: true, onPress: () => go('NoteEdit', { id: n.id }),
          }))} />
        ) : term.trim() ? <Hint>No notes match.</Hint> : null
      ) : (
        <>
          <Grid cols={2} gap={10}>
            <FolderTile name="All notes" count={liveCount} bg={HERO.pop} onPress={() => go('NoteList', { f: 'all' })} />
            {folders.map((f) => (
              <FolderTile key={f.id} name={f.name} count={per.get(f.id) ?? 0} bg={FOLDER_BG[f.color]}
                onPress={() => go('NoteList', { f: f.id })} onLongPress={() => setSheet(f)} />
            ))}
            <NewFolderTile onPress={() => setAdding(true)} />
          </Grid>
          {recent.length ? (
            <>
              <Section title="Recent" />
              <Group rows={recent.map((n) => ({
                key: n.id, lead: n.locked ? 'lock' as const : undefined, title: n.title.trim() || 'New note',
                sub: n.locked ? 'Opens with your phone lock' : ago(n.updatedAt, now()), chevron: true, onPress: () => go('NoteEdit', { id: n.id }),
              }))} />
            </>
          ) : null}
          <Group rows={[
            { lead: 'tick', title: 'Open checklists', sub: 'Smart folder', trail: String(open), chevron: true, onPress: () => go('NoteList', { f: 'checklists' }) },
            { lead: 'bin', title: 'Recently deleted', sub: 'Gone after 30 days', trail: String(binned), chevron: true, onPress: () => go('NoteList', { f: 'deleted' }) },
          ]} />
          {tags.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {tags.map((t) => (
                <Pressable key={t} onPress={() => go('NoteList', { f: `#${t}` })} accessibilityRole="link" accessibilityLabel={`#${t}`}
                  style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                  <T size={15} w={600}>{`#${t}`}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
          {liveCount === 0 ? (
            <EmptyState title="Nothing here yet." body="Write it down before you forget it." action={{ label: 'New note', onPress: () => newNote() }} />
          ) : null}
        </>
      )}
      <FolderSheet folder={sheet} open={sheet !== null} onClose={() => setSheet(null)}
        onRename={(name) => sheet && store().renameFolder(sheet.id, name)}
        onColor={(color) => sheet && (store().recolorFolder(sheet.id, color), setSheet({ ...sheet, color }))}
        onDelete={() => sheet && store().deleteFolder(sheet.id)}
        onSub={(name) => sheet && store().addFolder(name, sheet.id)} />
      <NameSheet open={adding} title="New folder" onClose={() => setAdding(false)} onSave={(name) => store().addFolder(name)} />
    </Screen>
  );
}
