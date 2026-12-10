import { useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native';

import { destroyNote, emptyBin } from '@/features/notes/actions';
import { hasOpenItems, searchNotes, sectionOf, sortNotes } from '@/features/notes/format';
import { FolderTile, NoteRow, NoteTile, newNote, openNote, SearchBar, Snippet, tileBg, useDebounced, FOLDER_BG, type RowPos } from '@/features/notes/parts';
import { foldersOf, SORTS, useNotes, type Note, type SortKey } from '@/features/notes/store';
import { plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { Btn, ConfirmSheet, EmptyState, Header, IconBtn, Screen, Section, Seg, Sheet, T, TextBtn, toast } from '@/ui';

/** Artboard: design/screens/NoteList.dc.html */

const VIEWS = ['List', 'Gallery'] as const;
const PIN_LIMIT = 10;

type Item = { k: 'head'; title: string } | { k: 'note'; n: Note; pos: RowPos } | { k: 'more'; hidden: number } | { k: 'tile'; n: Note; i: number };
type Kind = 'all' | 'folder' | 'checklists' | 'shared' | 'bin' | 'tag';

const kindOf = (f: string, isFolder: boolean): Kind =>
  f === 'deleted' ? 'bin' : f === 'checklists' ? 'checklists' : f === 'shared' ? 'shared' : f.startsWith('#') ? 'tag' : isFolder ? 'folder' : 'all';

const EMPTY: Record<Kind, (f: string) => string> = {
  all: () => 'No notes here yet.',
  folder: () => 'No notes here yet.',
  checklists: () => 'No open checklists.',
  shared: () => 'No notes here yet.',
  bin: () => 'The bin is empty.',
  tag: (f) => `Nothing tagged ${f}.`,
};

export default function NoteList() {
  const { f = 'all' } = useLocalSearchParams<{ f?: string }>();
  const all = useNotes((s) => s.notes);
  const atts = useNotes((s) => s.attachments);
  const stored = useNotes((s) => s.folders);
  const view = useNotes((s) => s.view);
  const sorts = useNotes((s) => s.sorts);
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const term = useDebounced(q, 150);
  const [sortOpen, setSortOpen] = useState(false);
  const [menu, setMenu] = useState<Note | null>(null);
  const [forever, setForever] = useState<Note | null>(null);
  const [emptying, setEmptying] = useState(false);
  const [showAllPinned, setShowAllPinned] = useState(false);
  const store = useNotes.getState;

  const folders = useMemo(() => foldersOf({ folders: stored }), [stored]);
  const smart = f === 'all' || f === 'checklists' || f === 'shared' || f === 'deleted' || f.startsWith('#');
  const folder = smart ? undefined : folders.find((x) => x.id === f);
  const missing = !smart && !folder;
  const kind = kindOf(f, !!folder);
  const sort: SortKey = sorts[kind] ?? 'edited';
  const bin = kind === 'bin';
  const title = folder?.name ?? (f === 'checklists' ? 'Open checklists' : f === 'shared' ? 'Shared' : bin ? 'Recently deleted' : f.startsWith('#') ? f : 'All notes');

  const notes = useMemo(() => {
    const pick = (n: Note) => {
      if (n.deletedAt !== null) return false;
      if (bin) return !!n.binnedAt;
      if (n.binnedAt) return false;
      if (folder) return n.folderId === folder.id;
      if (f === 'checklists') return hasOpenItems(n);
      if (f === 'shared') return n.sharedWith.length > 0;
      if (f.startsWith('#')) return n.tags.includes(f.slice(1));
      return true;
    };
    const mine = all.filter(pick);
    return sortNotes(term.trim() ? searchNotes(mine, atts, term) : mine, sort);
  }, [all, atts, bin, folder, f, term, sort]);

  const subfolders = useMemo(() => (folder ? folders.filter((x) => x.parentId === folder.id) : []), [folder, folders]);
  const countIn = useCallback((id: string) => all.filter((n) => n.deletedAt === null && !n.binnedAt && n.folderId === id).length, [all]);

  const cols = width > 600 ? 3 : 2;
  const items = useMemo<Item[]>(() => {
    if (view === 'Gallery') return notes.map((n, i) => ({ k: 'tile', n, i }));
    const out: Item[] = [];
    const pinned = bin ? [] : notes.filter((n) => n.pinned);
    const rest = notes.filter((n) => !pinned.includes(n));
    const push = (title: string | null, list: Note[]) => {
      if (title) out.push({ k: 'head', title });
      list.forEach((n, i) => out.push({ k: 'note', n, pos: list.length === 1 ? 'only' : i === 0 ? 'first' : i === list.length - 1 ? 'last' : 'mid' }));
    };
    if (pinned.length) {
      const shown = showAllPinned ? pinned : pinned.slice(0, PIN_LIMIT);
      push('Pinned', shown);
      if (shown.length < pinned.length) out.push({ k: 'more', hidden: pinned.length - shown.length });
    }
    if (sort === 'title') push(null, rest);
    else {
      const stamp = (n: Note) => (sort === 'created' ? n.createdAt : n.updatedAt);
      let group: Note[] = [];
      let name = '';
      for (const n of rest) {
        const s = sectionOf(stamp(n));
        if (s !== name) { if (group.length) push(name, group); group = []; name = s; }
        group.push(n);
      }
      if (group.length) push(name, group);
    }
    return out;
  }, [notes, view, bin, sort, showAllPinned]);

  const binIt = (n: Note) => {
    store().bin(n.id);
    toast('Moved to bin.', { ms: 6000, action: { label: 'Undo', onPress: () => store().unbin(n.id) } });
  };
  const rowActions = (n: Note) =>
    bin
      ? [
          { name: 'restore', label: 'Restore', run: () => store().unbin(n.id) },
          { name: 'delete', label: 'Delete forever', run: () => setForever(n) },
        ]
      : [
          { name: 'bin', label: 'Move to bin', run: () => binIt(n) },
          { name: 'pin', label: n.pinned ? 'Unpin' : 'Pin', run: () => store().update(n.id, { pinned: !n.pinned }) },
        ];
  const open = (n: Note) => (bin ? () => go('NoteEdit', { id: n.id }) : () => void openNote(n));

  const header = (
    <View style={{ gap: 14, paddingBottom: 14 }}>
      <SearchBar value={q} onChange={setQ} placeholder="Search" />
      <Seg options={VIEWS} value={view} onChange={(v) => store().setView(v)} />
      {subfolders.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {subfolders.map((s) => (
            <View key={s.id} style={{ flexBasis: '47%', flexGrow: 1 }}>
              <FolderTile name={s.name} count={countIn(s.id)} bg={FOLDER_BG[s.color]} onPress={() => go('NoteList', { f: s.id })} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );

  const render = ({ item }: { item: Item }) => {
    if (item.k === 'head') return <View style={{ paddingTop: 4, paddingBottom: 12 }}><Section title={item.title} /></View>;
    if (item.k === 'more') {
      return (
        <Pressable onPress={() => setShowAllPinned(true)} accessibilityRole="button" accessibilityLabel={`Show all ${item.hidden} more pinned`} style={{ minHeight: 44, justifyContent: 'center', paddingBottom: 12 }}>
          <T w={600}>{`Show all (${plural(item.hidden, 'more note')})`}</T>
        </Pressable>
      );
    }
    if (item.k === 'tile') {
      return (
        <View style={{ flex: 1, padding: 6 }}>
          <NoteTile n={item.n} atts={atts} bg={tileBg(item.i)} onPress={open(item.n)} onLongPress={() => setMenu(item.n)} />
        </View>
      );
    }
    const { n, pos } = item;
    const a = rowActions(n);
    return (
      <View style={{ paddingBottom: pos === 'last' || pos === 'only' ? 14 : 0 }}>
        <NoteRow n={n} atts={atts} pos={pos} onPress={open(n)} onLongPress={() => setMenu(n)} actions={a}
          sub={term.trim() && !n.locked ? <Snippet n={n} q={term} /> : undefined}
          onSwipeLeft={a[0].run} onSwipeRight={a[1].run} />
      </View>
    );
  };

  const sortLabel = SORTS.find((x) => x.key === sort)?.label ?? 'Newest edited';
  const sub = bin ? (
    <T size={15} lh={20} color="sub">Tap a note to read it</T>
  ) : (
    <Pressable onPress={() => setSortOpen(true)} accessibilityRole="button" accessibilityLabel={`Sort, ${sortLabel}`} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
      <T size={15} lh={20} color="sub">{sortLabel}</T>
    </Pressable>
  );
  const params = folder ? { folder: folder.id } : f.startsWith('#') ? { tag: f.slice(1) } : {};

  if (missing) {
    return (
      <Screen tab="today" header={<Header title="Notes" back={{ label: 'Notes', to: 'Notes' }} />}>
        <EmptyState title="This folder isn't here." action={{ label: 'Back to Notes', to: 'Notes' }} />
      </Screen>
    );
  }

  return (
    <Screen tab="today" scroll={false} gap={0}
      header={<Header title={title} sub={sub} back={{ label: 'Notes', to: 'Notes' }}
        right={bin ? (notes.length ? <TextBtn label="Empty bin" onPress={() => setEmptying(true)} /> : undefined) : <IconBtn icon="pen" label="New note" onPress={() => newNote(params)} />} />}>
      <FlatList
        key={view === 'Gallery' ? `g${cols}` : 'l'}
        data={items}
        renderItem={render}
        keyExtractor={(it) => (it.k === 'head' ? `h:${it.title}` : it.k === 'more' ? 'more' : it.n.id)}
        numColumns={view === 'Gallery' ? cols : 1}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <T size={13} lh={18} color="sub" style={{ marginHorizontal: 4 }}>{term.trim() ? 'No notes match.' : EMPTY[kind](f)}</T>
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        style={{ flex: 1 }}
      />

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
        {SORTS.map((s) => (
          <Btn key={s.key} label={s.label} kind={s.key === sort ? 'p' : 's'} onPress={() => { store().setSort(kind, s.key); setSortOpen(false); }} />
        ))}
      </Sheet>

      <Sheet open={menu !== null} onClose={() => setMenu(null)} title={menu?.title.trim() || 'Note'}>
        {menu ? rowActions(menu).map((a) => <Btn key={a.name} label={a.label} kind="s" onPress={() => { const run = a.run; setMenu(null); run(); }} />) : null}
      </Sheet>

      <ConfirmSheet open={forever !== null} title="Delete forever? This can't be undone." confirmLabel="Delete forever" danger
        onConfirm={() => { if (forever) void destroyNote(forever.id); setForever(null); }} onCancel={() => setForever(null)} />
      <ConfirmSheet open={emptying} title="Delete forever? This can't be undone." body={`${plural(notes.length, 'note')} will be deleted.`} confirmLabel="Empty bin" danger
        onConfirm={() => { emptyBin(); setEmptying(false); }} onCancel={() => setEmptying(false)} />
    </Screen>
  );
}

