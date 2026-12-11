import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addStroke, commit, eraseWith, FULL, redo, startHistory, undo, type History, type Pt } from '@/features/notes/draw';
import { titleOf } from '@/features/notes/format';
import { SketchPad, TOOLS, type Tool } from '@/features/notes/sketch';
import { useNotes, type Block, type Stroke } from '@/features/notes/store';
import { newId } from '@/lib/id';
import { back } from '@/lib/routes';
import { F, useTheme } from '@/theme';
import { Btn, EmptyState, Header, Icon, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/NoteDraw.dc.html */

const SAVE_MS = 500;

export default function NoteDraw() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ id?: string; s?: string; n?: string; after?: string; folder?: string }>();
  const [fresh] = useState(() => ({ note: newId(), sketch: newId() }));
  const noteId = p.id ?? p.n ?? fresh.note;
  const sketchId = p.s ?? fresh.sketch;
  const note = useNotes((s) => s.notes.find((n) => n.id === noteId && n.deletedAt === null));
  const [tool, setTool] = useState<Tool>('Pen');
  const [hist, setHist] = useState<History>(() => startHistory(useNotes.getState().sketches.find((k) => k.id === sketchId && k.deletedAt === null)?.strokes ?? []));
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const latest = useRef(hist);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const refs = useRef({ noteId, sketchId, after: p.after, folder: p.folder });
  refs.current = { noteId, sketchId, after: p.after, folder: p.folder };

  /** Write the strokes: make the note and the sketch block the first time, then only the sketch record. */
  const save = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    const { noteId: nid, sketchId: sid, after, folder } = refs.current;
    const st = useNotes.getState();
    const strokes = latest.current.now;
    const known = st.sketches.some((k) => k.id === sid);
    if (!strokes.length && !known) return;
    const block: Block = { id: newId(), type: 'sketch', sketchId: sid };
    const existing = st.notes.find((n) => n.id === nid && n.deletedAt === null);
    if (!existing) st.add({ id: nid, title: 'Sketch', folderId: folder ?? null, blocks: [block] });
    else if (!existing.blocks.some((b) => b.type === 'sketch' && b.sketchId === sid)) {
      st.setBlocks(nid, (bs) => {
        const at = after ? bs.findIndex((b) => b.id === after) : -1;
        return at < 0 ? [...bs, block] : [...bs.slice(0, at + 1), block, ...bs.slice(at + 1)];
      });
    }
    st.saveSketch(sid, nid, strokes);
  }, []);

  const change = (next: History) => {
    latest.current = next;
    setHist(next);
    dirty.current = true;
    // The first stroke makes the records now. Later strokes wait for a pause.
    if (!useNotes.getState().sketches.some((k) => k.id === refs.current.sketchId)) save();
    else {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(save, SAVE_MS);
    }
  };

  useEffect(() => () => save(), [save]);

  const onStroke = (s: Stroke) => {
    const r = addStroke(latest.current.now, s);
    if (!r.ok) { toast(FULL); return; }
    change(commit(latest.current, r.strokes));
  };
  const onErase = (path: Pt[]) => {
    const next = eraseWith(latest.current.now, path);
    if (next.length !== latest.current.now.length) change(commit(latest.current, next));
  };

  if (p.id && !note) {
    return (
      <Screen header={<Header title="Sketch" back={{ label: 'Notes', to: 'Notes' }} />}>
        <EmptyState title="This isn't here anymore." body="This note isn't here." action={{ label: 'Back', onPress: () => back('Notes') }} />
      </Screen>
    );
  }

  const title = note ? titleOf(note) : 'Sketch';
  const label = note ? 'Note' : 'Notes';
  return (
    <Screen scroll={false} gap={12} style={{ paddingBottom: 28 }}
      header={
        <View style={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }}>
            <Pressable onPress={() => back('Notes')} accessibilityRole="link" accessibilityLabel={`Back to ${label}`}
              style={{ height: 44, marginLeft: -6, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Icon name="back" size={24} />
              <T>{label}</T>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Undo" kind="s" onPress={() => change(undo(latest.current))} disabled={!hist.past.length} />
              {hist.future.length ? <Btn label="Redo" kind="s" onPress={() => change(redo(latest.current))} /> : null}
            </View>
          </View>
          <Pressable disabled={!note} onPress={() => { setName(note?.title ?? ''); setRenaming(true); }} accessibilityRole="button" accessibilityLabel={note ? `Rename, ${title}` : title}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <T size={38} lh={40} w={800} title em={-0.02}>{title}</T>
          </Pressable>
          <T size={15} lh={20} color="sub">Sketch</T>
        </View>
      }>
      <View style={{ flex: 1, minHeight: 0, backgroundColor: '#ffffff', borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: c.line }}>
        <SketchPad strokes={hist.now} tool={tool} onStroke={onStroke} onErase={onErase} />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Tools" style={{ backgroundColor: c.card, borderRadius: 28, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', gap: 4, marginBottom: insets.bottom }}>
        {TOOLS.map((t) => {
          const on = t === tool;
          return (
            <Pressable key={t} onPress={() => setTool(t)} accessibilityRole="radio" accessibilityLabel={t} accessibilityState={{ selected: on, checked: on }}
              style={{ flex: 1, minHeight: 46, paddingHorizontal: 2, borderRadius: 23, backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <T size={15} w={600} color={on ? c.onink : c.ink}>{t}</T>
            </Pressable>
          );
        })}
      </View>
      <Sheet open={renaming} onClose={() => setRenaming(false)} title="Rename">
        <View style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.fill, justifyContent: 'center' }}>
          <TextInput value={name} onChangeText={setName} placeholder="Title" placeholderTextColor={c.sub} accessibilityLabel="Title" autoFocus
            style={{ fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0, textAlignVertical: 'center', includeFontPadding: false, paddingVertical: 0 }} />
        </View>
        <Btn label="Save" onPress={() => { useNotes.getState().update(noteId, { title: name.trim() }); setRenaming(false); }} />
      </Sheet>
    </Screen>
  );
}
