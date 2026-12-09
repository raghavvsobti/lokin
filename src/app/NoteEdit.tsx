import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { back, go } from '@/lib/routes';
import { uid } from '@/lib/store';
import { F, useTheme } from '@/theme';
import { Btn, Icon, IconBtn, T } from '@/ui';
import { applyList, BlockView, haptic, MARKS, SketchBlock } from '@/features/notes/editor';
import { haystack, savedLabel, titleOf, toMarkdown } from '@/features/notes/format';
import { ChipWrap, Sheet, SheetChip, unlock, unlocked } from '@/features/notes/parts';
import { RecorderSheet } from '@/features/notes/recorder';
import { useNotes, type Block, type ListStyle, type Note, type TextBlock, type TextStyleName } from '@/features/notes/store';

/** Artboard: design/screens/NoteEdit.dc.html */

type Panel = '' | 'F' | 'A' | 'M' | 'move' | 'tag' | 'link' | 'rec';

const STYLES: TextStyleName[] = ['Title', 'Heading', 'Body', 'Mono'];
const LISTS: ListStyle[] = ['Bullets', 'Numbers', 'Quote'];

const isEmpty = (n: Note) => !n.title.trim() && !n.sketch?.length && n.blocks.every((b) => b.type === 'text' && !b.text.trim());

function fileSize(bytes?: number | null) {
  if (!bytes) return '';
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

/** Inline text box with an Add button, used for new folder and new tag. */
function AddField({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const { c } = useTheme();
  const [v, setV] = useState('');
  const add = () => { if (v.trim()) { onAdd(v.trim()); setV(''); } };
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' }}>
      <TextInput value={v} onChangeText={setV} placeholder={placeholder} placeholderTextColor={c.sub} onSubmitEditing={add} autoFocus accessibilityLabel={placeholder}
        style={{ flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, fontFamily: F.regular, fontSize: 17, color: c.ink }} />
      <Btn label="Add" onPress={add} />
    </View>
  );
}

export default function NoteEdit() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; folder?: string }>();
  const s = useNotes();
  const [id] = useState(() => params.id ?? uid());
  const note = s.notes.find((n) => n.id === id);
  const [panel, setPanel] = useState<Panel>('');
  const [focus, setFocus] = useState<string | null>(null);
  const [autoFocus, setAutoFocus] = useState<string | null>(null);
  const [find, setFind] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [linkQ, setLinkQ] = useState('');
  const [, setOpened] = useState(0);
  const [, tick] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);

  // A new note is made once, then the route carries its id.
  useEffect(() => {
    if (params.id) return;
    if (!useNotes.getState().notes.some((n) => n.id === id)) useNotes.getState().create(params.folder ?? null, id);
    router.setParams({ id });
  }, [params.id, params.folder, id]);

  // "Saved just now" ages while the note is open.
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  // A new note left empty is not kept.
  useEffect(() => () => {
    const n = useNotes.getState().notes.find((x) => x.id === id);
    if (n && isEmpty(n)) useNotes.getState().destroy(id);
  }, [id]);

  const others = useMemo(() => s.notes.filter((n) => n.id !== id && !n.deletedAt && (!linkQ.trim() || haystack(n).includes(linkQ.toLowerCase()))).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8), [s.notes, id, linkQ]);
  const allTags = useMemo(() => [...new Set(s.notes.flatMap((n) => n.tags))], [s.notes]);

  if (!note && !params.id) return <View style={{ flex: 1, backgroundColor: c.paper }} />;

  if (!note || note.deletedAt) {
    return (
      <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top + 8, paddingHorizontal: 20, gap: 12 }}>
        <IconBtn icon="back" label="Back" onPress={() => back('NoteList')} />
        <T size={22} w={700} title>This note is in Recently deleted.</T>
      </View>
    );
  }

  if (note.locked && !unlocked.has(note.id)) {
    const open = async () => { if (await unlock()) { unlocked.add(note.id); setOpened((x) => x + 1); } };
    return (
      <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top + 8, paddingHorizontal: 20, gap: 16 }}>
        <Pressable onPress={() => back('NoteList')} accessibilityRole="link" style={{ height: 44, marginLeft: -6, flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' }}>
          <Icon name="back" size={24} /><T>All notes</T>
        </Pressable>
        <Icon name="lock" size={40} />
        <T size={38} lh={40} w={800} title em={-0.02}>{titleOf(note)}</T>
        <T color="sub">Fingerprint to open</T>
        <Btn label="Unlock" onPress={open} />
      </View>
    );
  }

  const nid = note.id;
  const close = () => setPanel('');
  const flip = (p: Panel) => setPanel((x) => (x === p ? '' : p));

  /** Insert blocks after the focused one, or at the end. */
  const insert = (blocks: Block[]) => {
    s.setBlocks(nid, (bs) => {
      const at = bs.findIndex((b) => b.id === focus);
      if (at < 0) return [...bs, ...blocks];
      return [...bs.slice(0, at + 1), ...blocks, ...bs.slice(at + 1)];
    });
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  /** Text block the style sheet works on. */
  const target = (): TextBlock => {
    const t = note.blocks.find((b): b is TextBlock => b.type === 'text' && b.id === focus) ?? note.blocks.find((b): b is TextBlock => b.type === 'text');
    if (t) return t;
    const fresh: TextBlock = { id: uid(), type: 'text', text: '', style: 'Body', marks: [] };
    insert([fresh]);
    return fresh;
  };
  const cur = note.blocks.find((b): b is TextBlock => b.type === 'text' && b.id === focus) ?? note.blocks.find((b): b is TextBlock => b.type === 'text');

  const setStyle = (st: TextStyleName) => s.updateBlock(nid, target().id, { style: st });
  const toggleMark = (m: (typeof MARKS)[number]) => {
    const t = target();
    s.updateBlock(nid, t.id, { marks: t.marks.includes(m) ? t.marks.filter((x) => x !== m) : [...t.marks, m] });
  };
  const toggleList = (l: ListStyle) => {
    const t = target();
    const list = t.list === l ? undefined : l;
    s.updateBlock(nid, t.id, { list, text: applyList(t.text, list) });
  };
  const toggleCollapse = () => { const t = target(); s.updateBlock(nid, t.id, { collapsed: !t.collapsed }); close(); };

  const checklist = () => {
    const item = { id: uid(), text: '', done: false };
    const fb = note.blocks.find((b) => b.id === focus);
    if (fb?.type === 'check') s.updateBlock(nid, fb.id, { items: [...fb.items, item] });
    else insert([{ id: uid(), type: 'check', items: [item] }]);
    setAutoFocus(item.id);
    close();
  };
  const untickAll = () => {
    haptic();
    s.setBlocks(nid, (bs) => bs.map((b) => (b.type === 'check' ? { ...b, items: b.items.map((i) => ({ ...i, done: false })) } : b)));
    close();
  };
  const onItemSubmit = (blockId: string, itemId: string) => {
    const item = { id: uid(), text: '', done: false };
    s.setBlocks(nid, (bs) => bs.map((b) => {
      if (b.id !== blockId || b.type !== 'check') return b;
      const i = b.items.findIndex((x) => x.id === itemId);
      return { ...b, items: [...b.items.slice(0, i + 1), item, ...b.items.slice(i + 1)] };
    }));
    setAutoFocus(item.id);
  };

  /* ---------- attach ---------- */

  const photo = async (camera: boolean, caption: string) => {
    close();
    if (camera && Platform.OS !== 'web') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) { Alert.alert('Camera is off', 'Allow the camera in settings to scan or take photos.'); return; }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets[0]) return;
    insert([{ id: uid(), type: 'image', uri: r.assets[0].uri, caption }]);
  };
  const file = async () => {
    close();
    const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    insert([{ id: uid(), type: 'file', name: a.name, uri: a.uri, info: fileSize(a.size) }]);
  };
  const table = () => { close(); insert([{ id: uid(), type: 'table', rows: [['', ''], ['', '']] }]); };

  /* ---------- this note ---------- */

  const share = async () => { close(); await Share.share({ title: titleOf(note), message: toMarkdown(note, s.notes) }).catch(() => {}); };
  const copyForAI = async () => {
    await Clipboard.setStringAsync(`Here is a note from my notes app, in Markdown.\n\n${toMarkdown(note, s.notes)}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const exportPdf = async () => {
    close();
    if (Platform.OS === 'web' && typeof window !== 'undefined') { window.print(); return; }
    await Share.share({ title: `${titleOf(note)}.pdf`, message: toMarkdown(note, s.notes) }).catch(() => {});
  };
  const toggleLock = async () => {
    if (note.locked && !(await unlock('Remove the lock'))) return;
    if (!note.locked) unlocked.add(nid);
    s.update(nid, { locked: !note.locked });
  };
  const del = () => { close(); s.remove(nid); back('NoteList'); };

  const meta = [savedLabel(note.updatedAt), ...note.tags.map((t) => `#${t}`)].join(' ');
  const findCount = find ? note.blocks.reduce((k, b) => {
    const q = find.toLowerCase();
    if (!q) return k;
    const txt = b.type === 'text' ? b.text : b.type === 'check' ? b.items.map((i) => i.text).join('\n') : b.type === 'table' ? b.rows.flat().join('\n') : b.type === 'file' ? b.name : b.type === 'image' ? b.caption : '';
    return k + (txt.toLowerCase().split(q).length - 1);
  }, (note.title.toLowerCase().split(find.toLowerCase()).length - 1) * (find ? 1 : 0)) : 0;

  const tool = { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' } as const;
  const blockProps = { note, find: find ?? '', focus, autoFocus, onFocus: (b: string) => { setFocus(b); setPanel((p) => (p === 'F' ? p : '')); }, onItemSubmit };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top }}>
      <View style={{ paddingTop: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={() => back('NoteList')} accessibilityRole="link" accessibilityLabel="Back to All notes" style={{ height: 44, marginRight: 'auto', flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Icon name="back" size={24} />
          <T>All notes</T>
        </Pressable>
        <IconBtn icon="send" label="Share and more" onPress={() => flip('M')} />
      </View>

      {find != null ? (
        <View style={{ marginHorizontal: 16, marginTop: 8, backgroundColor: c.card, borderRadius: 26, minHeight: 50, paddingLeft: 18, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="find" size={22} />
          <TextInput value={find} onChangeText={setFind} autoFocus placeholder="Find in note" placeholderTextColor={c.sub} accessibilityLabel="Find in note"
            style={{ flex: 1, minWidth: 0, height: 46, fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0 }} />
          {find ? <T size={15} color="sub">{`${findCount} found`}</T> : null}
          <Pressable onPress={() => setFind(null)} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}><T w={600}>Done</T></Pressable>
        </View>
      ) : null}

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View>
          <T size={14} lh={19} color="sub">{meta}</T>
          <TextInput value={note.title} onChangeText={(title) => s.update(nid, { title })} placeholder="Title" placeholderTextColor={c.sub} multiline scrollEnabled={false}
            accessibilityLabel="Title" onFocus={() => setFocus(null)}
            style={{ marginTop: 2, fontFamily: F.heavy, fontSize: 38, lineHeight: 40, letterSpacing: -0.76, color: c.ink, padding: 0 }} />
        </View>
        {note.blocks.map((b) => <BlockView key={b.id} {...blockProps} b={b} />)}
        {note.sketch?.length ? <SketchBlock note={note} onPress={() => go('NoteDraw', { id: nid })} /> : null}
        <Pressable accessibilityLabel="Write more" style={{ minHeight: 120 }}
          onPress={() => {
            const last = note.blocks[note.blocks.length - 1];
            const t: TextBlock = { id: uid(), type: 'text', text: '', style: 'Body', marks: [] };
            if (last?.type === 'text' && !last.text) { setAutoFocus(null); setTimeout(() => setAutoFocus(last.id), 0); return; }
            s.setBlocks(nid, (bs) => [...bs, t]);
            setAutoFocus(t.id);
          }} />
      </ScrollView>

      <View accessibilityRole="toolbar" accessibilityLabel="Note tools"
        style={{ marginHorizontal: 12, marginBottom: 28 + insets.bottom, backgroundColor: c.card, borderRadius: 28, padding: 4, flexDirection: 'row', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 2 }, elevation: 6 }}>
        <Pressable onPress={() => flip('F')} accessibilityRole="button" accessibilityLabel="Text style" style={tool}>
          <T size={20} lh={24} w={700}>Aa</T>
        </Pressable>
        <Pressable onPress={checklist} onLongPress={untickAll} accessibilityRole="button" accessibilityLabel="Checklist" accessibilityHint="Long press to untick all" style={tool}>
          <Icon name="tick" />
        </Pressable>
        <Pressable onPress={() => flip('A')} accessibilityRole="button" accessibilityLabel="Attach" style={tool}>
          <Icon name="clip" />
        </Pressable>
        <Pressable onPress={() => { close(); go('NoteDraw', { id: nid }); }} accessibilityRole="link" accessibilityLabel="Sketch" style={tool}>
          <Icon name="draw" />
        </Pressable>
      </View>

      {panel === 'F' ? (
        <Sheet title="Text style" bottom={92 + insets.bottom}>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {STYLES.map((st) => {
              const on = (cur?.style ?? 'Body') === st;
              return (
                <Pressable key={st} onPress={() => setStyle(st)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={{ flex: 1, minHeight: 46, paddingHorizontal: 2, borderRadius: 23, backgroundColor: on ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={15} w={600} color={on ? c.onink : c.ink}>{st}</T>
                </Pressable>
              );
            })}
          </View>
          <ChipWrap>
            {MARKS.map((m) => <SheetChip key={m} label={m} on={!!cur?.marks.includes(m)} onPress={() => toggleMark(m)} />)}
            {LISTS.map((l) => <SheetChip key={l} label={l} on={cur?.list === l} onPress={() => toggleList(l)} />)}
            <SheetChip label="Collapse" onPress={toggleCollapse} />
          </ChipWrap>
        </Sheet>
      ) : null}

      {panel === 'A' ? (
        <Sheet title="Add to note" bottom={92 + insets.bottom}>
          <ChipWrap>
            <SheetChip label="Scan document" onPress={() => photo(true, 'Scanned document')} />
            <SheetChip label="Scan text" onPress={() => photo(true, 'Text scan')} />
            <SheetChip label="Photo" onPress={() => photo(false, '')} />
            <SheetChip label="Camera" onPress={() => photo(true, '')} />
            <SheetChip label="Record audio" onPress={() => setPanel('rec')} />
            <SheetChip label="File" onPress={file} />
            <SheetChip label="Table" onPress={table} />
            <SheetChip label="Link a note" onPress={() => { setLinkQ(''); setPanel('link'); }} />
          </ChipWrap>
        </Sheet>
      ) : null}

      {panel === 'rec' ? (
        <RecorderSheet onCancel={close} onDone={(uri, secs) => { insert([{ id: uid(), type: 'audio', uri, secs }]); close(); }} />
      ) : null}

      {panel === 'link' ? (
        <Sheet title="Link a note" bottom={92 + insets.bottom}>
          <TextInput value={linkQ} onChangeText={setLinkQ} placeholder="Search" placeholderTextColor={c.sub} accessibilityLabel="Search notes to link"
            style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, fontFamily: F.regular, fontSize: 17, color: c.ink, marginBottom: 10 }} />
          <ChipWrap>
            {others.map((o) => <SheetChip key={o.id} label={titleOf(o)} onPress={() => { insert([{ id: uid(), type: 'link', noteId: o.id }]); close(); }} />)}
          </ChipWrap>
        </Sheet>
      ) : null}

      {panel === 'M' ? (
        <Sheet title="This note" bottom={92 + insets.bottom}>
          <ChipWrap>
            <SheetChip label="Share" onPress={share} />
            <SheetChip label="Pin" on={note.pinned} onPress={() => s.update(nid, { pinned: !note.pinned })} />
            <SheetChip label="Lock" on={note.locked} onPress={toggleLock} />
            <SheetChip label="Move" onPress={() => setPanel('move')} />
            <SheetChip label="Find in note" onPress={() => { setFind(''); close(); }} />
            <SheetChip label="Add tag" onPress={() => setPanel('tag')} />
            <SheetChip label={copied ? 'Copied' : 'Copy for AI'} on={copied} onPress={copyForAI} />
            <SheetChip label="Export PDF" onPress={exportPdf} />
            <SheetChip label="Delete" onPress={del} />
          </ChipWrap>
        </Sheet>
      ) : null}

      {panel === 'move' ? (
        <Sheet title="Move" bottom={92 + insets.bottom}>
          <ChipWrap>
            <SheetChip label="No folder" on={!note.folder} onPress={() => { s.update(nid, { folder: null }); close(); }} />
            {s.folders.map((f) => <SheetChip key={f.id} label={f.name} on={note.folder === f.id} onPress={() => { s.update(nid, { folder: f.id }); close(); }} />)}
          </ChipWrap>
          <AddField placeholder="New folder" onAdd={(name) => { const fid = s.addFolder(name); s.update(nid, { folder: fid }); close(); }} />
        </Sheet>
      ) : null}

      {panel === 'tag' ? (
        <Sheet title="Add tag" bottom={92 + insets.bottom}>
          <ChipWrap>
            {allTags.map((t) => {
              const on = note.tags.includes(t);
              return <SheetChip key={t} label={`#${t}`} on={on} onPress={() => s.update(nid, { tags: on ? note.tags.filter((x) => x !== t) : [...note.tags, t] })} />;
            })}
          </ChipWrap>
          <AddField placeholder="New tag" onAdd={(v) => {
            const t = v.replace(/^#+/, '').replace(/\s+/g, '-').toLowerCase();
            if (t && !note.tags.includes(t)) s.update(nid, { tags: [...note.tags, t] });
          }} />
        </Sheet>
      ) : null}
    </KeyboardAvoidingView>
  );
}
