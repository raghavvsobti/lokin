import * as Clipboard from 'expo-clipboard';
import { useSecureScreen } from '@/features/security/secureScreen';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  AppState, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Share, Switch, TextInput, View, type ScrollViewInstance, type ViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { destroyNote, makeTask } from '@/features/notes/actions';
import {
  AttachBlockView, CheckBlockView, LinkBlockView, MARKS, SketchBlockView, TableBlockView, TextBlockView, useStable, type Api,
} from '@/features/notes/editor';
import { daysInBin, matches, normTag, savedLabel, titleOf, toMarkdown } from '@/features/notes/format';
import { appStateChanged, hasDeviceLock, NO_LOCK, unlock, unlocked } from '@/features/notes/lock';
import { ChipWrap, focusElement, openNote, Sheet, SheetChip } from '@/features/notes/parts';
import { persistNotes } from '@/features/notes/persist';
import { RecorderSheet } from '@/features/notes/recorder';
import {
  foldersOf, useNotes, type Attachment, type Block, type ListStyle, type Note, type TextBlock, type TextStyleName,
} from '@/features/notes/store';
import { haptic } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { importUri, mediaExists, pickFile, pickPhotos, removeMedia, takePhoto, uriOf, type MediaFail, type MediaRef, type MediaResult } from '@/lib/media';
import { create as makeRecord } from '@/lib/record';
import { back, go } from '@/lib/routes';
import { now } from '@/lib/time';
import { F, useTheme } from '@/theme';
import { Btn, ConfirmSheet, EmptyState, Header, Icon, IconBtn, Screen, T, toast } from '@/ui';

/** Artboard: design/screens/NoteEdit.dc.html */

type Panel = '' | 'F' | 'A' | 'M' | 'move' | 'tag' | 'link' | 'rec';
type Ask = { title: string; body?: string; label: string; cancel?: string; danger?: boolean; run: () => void };

const STYLES: TextStyleName[] = ['Title', 'Heading', 'Body', 'Mono'];
const LISTS: ListStyle[] = ['Bullets', 'Numbers', 'Quote'];
const SAVE_MS = 500;
const SETTLE_MS = 350;
/** A note over 1 MB of text is cut and warned about. */
const LIMIT = 1_000_000;
/** A paste of more lines than this is split into blocks of this many lines, so every input stays small. */
const CHUNK = 100;
const MAX_FILE = 25 * 1024 * 1024;
const UNDO_MS = 6000;

const blank = (): TextBlock => ({ id: newId(), type: 'text', text: '', style: 'Body', marks: [] });

const totalChars = (bs: readonly Block[]) => bs.reduce((k, b) => k + (b.type === 'text' ? b.text.length : 0), 0);

/** Index where exactly one new line character was typed, or -1 for any other edit. */
function enterAt(old: string, next: string): number {
  if (next.length !== old.length + 1) return -1;
  let i = 0;
  while (i < old.length && old[i] === next[i]) i++;
  return next[i] === '\n' && next.slice(i + 1) === old.slice(i) ? i : -1;
}

/** Ticked items below the open ones, each group keeping its order. */
const settle = (bs: Block[]): Block[] =>
  bs.map((b) => (b.type === 'check' ? { ...b, items: [...b.items.filter((i) => !i.done), ...b.items.filter((i) => i.done)] } : b));

function sizeLabel(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const FAIL: Record<MediaFail, string> = {
  cancelled: '',
  denied: 'Camera is off. Allow it in settings.',
  blocked: 'Camera is off. Allow it in settings.',
  'too-big': 'That file is over 25 MB.',
  'no-space': 'There is not enough space on this phone.',
  unsupported: "This kind of file can't be added.",
  io: "That didn't work. Try again.",
};

/** Inline text box with an Add button, used for new folder and new tag. */
function AddField({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const { c } = useTheme();
  const [v, setV] = useState('');
  const add = () => { if (v.trim()) { onAdd(v.trim()); setV(''); } };
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' }}>
      <TextInput value={v} onChangeText={setV} placeholder={placeholder} placeholderTextColor={c.sub} onSubmitEditing={add} accessibilityLabel={placeholder}
        style={{ flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, fontFamily: F.regular, fontSize: 17, color: c.ink, textAlignVertical: 'center', includeFontPadding: false, paddingVertical: 0 }} />
      <Btn label="Add" onPress={add} />
    </View>
  );
}

function Missing() {
  return (
    <Screen header={<Header title="Note" back={{ label: 'Notes', to: 'Notes' }} />}>
      <EmptyState title="This isn't here anymore." body="This note isn't here." action={{ label: 'Back', onPress: () => back('Notes') }} />
    </Screen>
  );
}

export default function NoteEdit() {
  const p = useLocalSearchParams<{ id?: string; new?: string; folder?: string; tag?: string }>();
  const id = p.id ?? '';
  const exists = useNotes((s) => s.notes.some((n) => n.id === id && n.deletedAt === null));
  if (!id || (!exists && p.new !== '1')) return <Missing />;
  return <Editor key={id} id={id} folder={p.folder} tag={p.tag} />;
}

function Editor({ id, folder, tag }: { id: string; folder?: string; tag?: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const stored = useNotes((s) => s.notes.find((n) => n.id === id && n.deletedAt === null));
  const allNotes = useNotes((s) => s.notes);
  const attachments = useNotes((s) => s.attachments);
  const sketches = useNotes((s) => s.sketches);
  const folders = useNotes((s) => s.folders);

  // A note that is not written yet is only this object. The first change writes it.
  const [draft] = useState<Note>(() => {
    const known = folder && foldersOf({ folders: useNotes.getState().folders }).some((f) => f.id === folder);
    const t = tag ? normTag(tag) : '';
    return makeRecord<Note>({
      id, title: '', folderId: known ? (folder as string) : null, tags: t ? [t] : [], pinned: false, locked: false, sharedWith: [],
      blocks: [blank()], doneToBottom: false, binnedAt: null, taskId: null,
    });
  });
  const note = stored ?? draft;
  // A locked note never shows in screenshots or the recents thumbnail.
  useSecureScreen('note', !!note.locked);
  const ro = !!note.binnedAt;

  const [panel, setPanel] = useState<Panel>('');
  const [focus, setFocus] = useState<string | null>(null);
  const [focusItem, setFocusItem] = useState<string | null>(null);
  const [focusReq, setFocusReq] = useState<{ id: string; tick: number } | null>(null);
  const [cell, setCell] = useState<{ id: string; row: number; col: number } | null>(null);
  const [find, setFind] = useState<string | null>(null);
  const [findAt, setFindAt] = useState(0);
  const [linkQ, setLinkQ] = useState('');
  const [linkMax, setLinkMax] = useState(8);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [kb, setKb] = useState(false);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const createdHere = useRef(false);
  const dirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const scroll = useRef<ScrollViewInstance>(null);
  const toolbar = useRef<ViewInstance>(null);
  const ys = useRef<Record<string, number>>({});
  const tick = useRef(0);

  /* ---------- saving ---------- */

  const flush = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    setStatus('saving');
    const ok = await persistNotes(id).catch(() => false);
    if (!ok) dirty.current = true;
    if (mounted.current) setStatus(ok ? 'saved' : 'failed');
  };
  const touched = () => {
    dirty.current = true;
    setStatus('saving');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void flush(); }, SAVE_MS);
  };
  const live = () => useNotes.getState().notes.find((n) => n.id === id && n.deletedAt === null);
  const ensure = () => {
    if (live()) return;
    useNotes.getState().add({ id, title: draft.title, folderId: draft.folderId, tags: draft.tags, blocks: draft.blocks });
    createdHere.current = true;
  };
  const blocksNow = () => live()?.blocks ?? draft.blocks;
  const setBlocks = (fn: (b: Block[]) => Block[]) => { ensure(); useNotes.getState().setBlocks(id, fn); touched(); };
  const update = (patch: Partial<Note>) => { ensure(); useNotes.getState().update(id, patch); touched(); };
  const focusOn = (target: string) => { tick.current += 1; setFocusReq({ id: target, tick: tick.current }); };

  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') void flush();
      if (appStateChanged(st, now())) bump();
    });
    const age = setInterval(() => bump(), 30000);
    const kbShow = Keyboard.addListener('keyboardDidShow', () => setKb(true));
    const kbHide = Keyboard.addListener('keyboardDidHide', () => setKb(false));
    return () => {
      mounted.current = false;
      sub.remove();
      clearInterval(age);
      kbShow.remove();
      kbHide.remove();
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (settleTimer.current) {
        clearTimeout(settleTimer.current);
        useNotes.getState().setBlocks(id, settle);
      }
      // A note this screen made that ended up empty is not kept.
      const n = useNotes.getState().notes.find((x) => x.id === id && x.deletedAt === null);
      if (n && createdHere.current && !n.title.trim() && n.tags.length === 0 && n.blocks.every((b) => b.type === 'text' && !b.text.trim())) useNotes.getState().destroy(id);
      else if (dirty.current) void persistNotes(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Screen reader focus returns to the toolbar when a sheet closes.
  const was = useRef<Panel>('');
  useEffect(() => {
    if (was.current && !panel) {
      focusElement(toolbar.current);
    }
    was.current = panel;
  }, [panel]);

  /* ---------- find ---------- */

  const matchList = useMemo(() => {
    const q = (find ?? '').trim().toLowerCase();
    if (!q) return [] as string[];
    const out: string[] = [];
    const count = (text: string, at: string) => { for (let i = text.toLowerCase().indexOf(q); i >= 0; i = text.toLowerCase().indexOf(q, i + q.length)) out.push(at); };
    count(note.title, 'title');
    for (const b of note.blocks) {
      if (b.type === 'text') count(b.text, b.id);
      if (b.type === 'check') for (const it of b.items) count(it.text, b.id);
      if (b.type === 'table') for (const r of b.rows) for (const cl of r) count(cl, b.id);
    }
    return out;
  }, [find, note.title, note.blocks]);
  const at = matchList.length ? findAt % matchList.length : 0;
  const activeId = matchList.length ? matchList[at] : null;
  useEffect(() => {
    if (!activeId) return;
    const y = activeId === 'title' ? 0 : ys.current[activeId] ?? 0;
    scroll.current?.scrollTo({ y: Math.max(0, y - 90), animated: true });
  }, [activeId, at]);

  /* ---------- block editing ---------- */

  const onText = (bid: string, text: string) => {
    const blocks = blocksNow();
    const i = blocks.findIndex((b) => b.id === bid);
    const b = blocks[i];
    if (!b || b.type !== 'text' || ro || text === b.text) return;
    const room = LIMIT - (totalChars(blocks) - b.text.length);
    const t = text.length > room ? text.slice(0, Math.max(0, room)) : text;
    const cut = t.length < text.length;
    const cutAt = enterAt(b.text, t);
    if (cutAt >= 0) {
      if (!b.text && b.list) { setBlocks((bs) => bs.map((x) => (x.id === bid ? { ...x, list: undefined } : x))); return; }
      const next: TextBlock = { ...b, id: newId(), text: b.text.slice(cutAt), style: b.style === 'Title' || b.style === 'Heading' ? 'Body' : b.style };
      setBlocks((bs) => bs.flatMap((x) => (x.id === bid ? [{ ...b, text: b.text.slice(0, cutAt) }, next] : [x])));
      focusOn(next.id);
      return;
    }
    if (t.length - b.text.length > 1 && t.split('\n').length > CHUNK) {
      const lines = t.split('\n');
      const parts: string[] = [];
      for (let k = 0; k < lines.length; k += CHUNK) parts.push(lines.slice(k, k + CHUNK).join('\n'));
      const rest: TextBlock[] = parts.slice(1).map((text2) => ({ ...b, id: newId(), text: text2, style: b.style === 'Title' || b.style === 'Heading' ? 'Body' : b.style }));
      setBlocks((bs) => bs.flatMap((x) => (x.id === bid ? [{ ...b, text: parts[0] }, ...rest] : [x])));
    } else {
      setBlocks((bs) => bs.map((x) => (x.id === bid ? { ...x, text: t } : x)));
    }
    if (cut) toast('This note is very large. It may sync slowly.');
  };

  const mergeUp = (bid: string) => {
    const blocks = blocksNow();
    const i = blocks.findIndex((b) => b.id === bid);
    const b = blocks[i];
    if (i < 1 || !b || b.type !== 'text' || ro) return;
    if (b.list && !b.text) { setBlocks((bs) => bs.map((x) => (x.id === bid ? { ...x, list: undefined } : x))); return; }
    const prev = blocks[i - 1];
    if (prev.type === 'text') {
      setBlocks((bs) => bs.flatMap((x) => (x.id === prev.id ? [{ ...prev, text: prev.text + b.text }] : x.id === bid ? [] : [x])));
      focusOn(prev.id);
    } else if (!b.text) {
      setBlocks((bs) => bs.filter((x) => x.id !== bid));
    }
  };

  const patchBlock = (bid: string, patch: Partial<Block>) => setBlocks((bs) => bs.map((x) => (x.id === bid ? ({ ...x, ...patch } as Block) : x)));

  const mapItems = (bid: string, fn: (items: Extract<Block, { type: 'check' }>['items']) => Extract<Block, { type: 'check' }>['items']) =>
    setBlocks((bs) => bs.flatMap((x) => {
      if (x.id !== bid || x.type !== 'check') return [x];
      const items = fn(x.items);
      return items.length ? [{ ...x, items }] : [];
    }));

  const toggleItem = (bid: string, iid: string) => {
    haptic.tap();
    mapItems(bid, (items) => items.map((it) => (it.id === iid ? { ...it, done: !it.done } : it)));
    if (note.doneToBottom) {
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => { settleTimer.current = null; setBlocks(settle); }, SETTLE_MS);
    }
  };
  const itemEnter = (bid: string, iid: string) => {
    const b = blocksNow().find((x) => x.id === bid);
    if (!b || b.type !== 'check') return;
    const k = b.items.findIndex((x) => x.id === iid);
    const it = b.items[k];
    if (it && !it.text && k === b.items.length - 1 && b.items.length > 1) {
      const t = blank();
      setBlocks((bs) => bs.flatMap((x) => (x.id === bid && x.type === 'check' ? [{ ...x, items: x.items.filter((y) => y.id !== iid) }, t] : [x])));
      focusOn(t.id);
      return;
    }
    const fresh = { id: newId(), text: '', done: false };
    mapItems(bid, (items) => [...items.slice(0, k + 1), fresh, ...items.slice(k + 1)]);
    setFocusItem(fresh.id);
    focusOn(fresh.id);
  };
  const itemBackspace = (bid: string, iid: string) => {
    const before = blocksNow();
    const b = before.find((x) => x.id === bid);
    if (!b || b.type !== 'check') return;
    const k = b.items.findIndex((x) => x.id === iid);
    mapItems(bid, (items) => items.filter((x) => x.id !== iid));
    if (b.items.length === 1) {
      toast('Checklist removed.', { ms: UNDO_MS, action: { label: 'Undo', onPress: () => setBlocks(() => before) } });
    } else if (k > 0) {
      setFocusItem(b.items[k - 1].id);
      focusOn(b.items[k - 1].id);
    }
  };
  const moveItem = (bid: string, from: number, to: number) =>
    mapItems(bid, (items) => {
      if (to < 0 || to >= items.length || from === to) return items;
      const next = [...items];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });

  const tableOp = (op: 'row+' | 'col+' | 'row-' | 'col-') => {
    if (!cell) return;
    setBlocks((bs) => bs.map((x) => {
      if (x.id !== cell.id || x.type !== 'table') return x;
      const cols = x.rows[0]?.length ?? 0;
      if (op === 'row+') return { ...x, rows: [...x.rows.slice(0, cell.row + 1), Array(cols).fill(''), ...x.rows.slice(cell.row + 1)] };
      if (op === 'col+') return { ...x, rows: x.rows.map((r) => [...r.slice(0, cell.col + 1), '', ...r.slice(cell.col + 1)]) };
      if (op === 'row-') return x.rows.length > 1 ? { ...x, rows: x.rows.filter((_, i) => i !== cell.row) } : x;
      return cols > 1 ? { ...x, rows: x.rows.map((r) => r.filter((_, j) => j !== cell.col)) } : x;
    }));
    if (op === 'row-') setCell({ ...cell, row: Math.max(0, cell.row - 1) });
    if (op === 'col-') setCell({ ...cell, col: Math.max(0, cell.col - 1) });
    if (op === 'row+') setCell({ ...cell, row: cell.row + 1 });
    if (op === 'col+') setCell({ ...cell, col: cell.col + 1 });
  };

  /** Insert blocks after the focused one, or at the end. A note never ends on a block you cannot type after. */
  const insert = (blocks: Block[], after: string | null = focus) => {
    setBlocks((bs) => {
      const k = after ? bs.findIndex((b) => b.id === after) : -1;
      const next = k < 0 ? [...bs, ...blocks] : [...bs.slice(0, k + 1), ...blocks, ...bs.slice(k + 1)];
      return next[next.length - 1]?.type === 'text' ? next : [...next, blank()];
    });
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  /* ---------- the toolbar and its sheets ---------- */

  const close = () => setPanel('');
  const flip = (next: Panel) => setPanel((x) => (x === next ? '' : next));
  const textBlock = (): TextBlock | undefined => {
    const bs = blocksNow();
    return (bs.find((b): b is TextBlock => b.type === 'text' && b.id === focus) ?? bs.find((b): b is TextBlock => b.type === 'text'));
  };
  const target = (): TextBlock => {
    const t = textBlock();
    if (t) return t;
    const fresh = blank();
    insert([fresh]);
    return fresh;
  };
  const cur = note.blocks.find((b): b is TextBlock => b.type === 'text' && b.id === focus) ?? note.blocks.find((b): b is TextBlock => b.type === 'text');

  const toggleMark = (m: (typeof MARKS)[number]) => { const t = target(); patchBlock(t.id, { marks: t.marks.includes(m) ? t.marks.filter((x) => x !== m) : [...t.marks, m] }); };
  const toggleList = (l: ListStyle) => { const t = target(); patchBlock(t.id, { list: t.list === l ? undefined : l }); };

  const checklist = () => {
    const item = { id: newId(), text: '', done: false };
    const fb = blocksNow().find((b) => b.id === focus);
    if (fb?.type === 'check') mapItems(fb.id, (items) => [...items, item]);
    else insert([{ id: newId(), type: 'check', items: [item] }]);
    setFocusItem(item.id);
    focusOn(item.id);
    close();
  };
  const hasChecks = note.blocks.some((b) => b.type === 'check');
  const askUntick = () => {
    close();
    setAsk({ title: 'Untick every item?', label: 'Untick', run: () => { haptic.tap(); setBlocks((bs) => bs.map((b) => (b.type === 'check' ? { ...b, items: b.items.map((i) => ({ ...i, done: false })) } : b))); } });
  };

  /* ---------- attachments ---------- */

  const reportFail = (reason: MediaFail) => {
    const message = FAIL[reason];
    if (!message) return;
    if (reason === 'denied' || reason === 'blocked') toast(message, { action: { label: 'Open settings', onPress: () => { Linking.openSettings().catch(() => undefined); } } });
    else toast(message);
  };
  const attachRef = (ref: MediaRef, kind: Attachment['kind'], extra: Partial<Attachment> = {}) => {
    ensure();
    const aid = useNotes.getState().addAttachment({
      noteId: id, kind, media: ref, name: ref.name ?? (kind === 'audio' ? 'Recording' : 'Photo'), info: kind === 'file' ? sizeLabel(ref.bytes) : '', caption: '', ...extra,
    });
    insert([{ id: newId(), type: 'attach', attachmentId: aid }]);
  };
  const addPhotos = async (camera: boolean) => {
    close();
    const r: MediaResult<MediaRef[]> = camera
      ? await takePhoto({ feature: 'notes' }).then((x) => (x.ok ? { ok: true as const, value: [x.value] } : x))
      : await pickPhotos({ feature: 'notes', max: 5 });
    if (!r.ok) { reportFail(r.reason); return; }
    for (const ref of r.value) attachRef(ref, 'image');
  };
  const addFile = async () => {
    close();
    const r = await pickFile({ feature: 'notes', types: ['*/*'] });
    if (!r.ok) { reportFail(r.reason); return; }
    if (r.value.bytes > MAX_FILE) { await removeMedia(r.value).catch(() => undefined); toast(FAIL['too-big']); return; }
    attachRef(r.value, 'file');
  };
  const addTable = () => { close(); insert([{ id: newId(), type: 'table', rows: [['', ''], ['', '']] }]); };
  const addRecording = async (uri: string, secs: number) => {
    close();
    const r = await importUri(uri, { feature: 'notes', kind: 'audio', mime: 'audio/mp4' });
    if (!r.ok) { reportFail(r.reason); return; }
    attachRef({ ...r.value, secs }, 'audio', { secs: Math.round(secs), name: 'Recording' });
  };
  const openAttachment = async (a: Attachment) => {
    const uri = a.media ? ((await mediaExists(a.media)) ? uriOf(a.media) : null) : a.legacyUri ?? null;
    if (!uri) { toast("This file isn't on this phone."); return; }
    try {
      if (Platform.OS === 'web') await Linking.openURL(uri);
      else if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, a.media?.mime ? { mimeType: a.media.mime } : undefined);
      else toast("This phone can't open files from here.");
    } catch {
      toast("This file isn't on this phone.");
    }
  };
  const askRemoveAttachment = (a: Attachment, bid: string) => {
    const what = a.kind === 'audio' ? 'recording' : a.kind === 'file' ? 'file' : 'photo';
    setAsk({
      title: `Remove this ${what}?`, label: 'Remove', cancel: 'Keep', danger: true,
      run: () => {
        const at2 = blocksNow().findIndex((b) => b.id === bid);
        const block: Block = { id: bid, type: 'attach', attachmentId: a.id };
        useNotes.getState().removeAttachment(a.id);
        setBlocks((bs) => bs.filter((b) => b.id !== bid));
        toast('Removed.', { ms: UNDO_MS, action: { label: 'Undo', onPress: () => {
          useNotes.getState().restoreAttachment(a.id);
          setBlocks((bs) => (bs.some((b) => b.id === bid) ? bs : [...bs.slice(0, Math.max(0, at2)), block, ...bs.slice(Math.max(0, at2))]));
        } } });
      },
    });
  };
  const askRemoveLink = (bid: string) => setAsk({ title: 'Remove this link?', label: 'Remove', cancel: 'Keep', danger: true, run: () => setBlocks((bs) => bs.filter((b) => b.id !== bid)) });

  const api = useStable<Api>({
    onText,
    onFocus: (bid, where) => {
      setFocus(bid);
      setFocusItem(where?.item ?? null);
      if (where?.row !== undefined) setCell({ id: bid, row: where.row, col: where.col ?? 0 });
      else setCell(null);
      setPanel((x) => (x === 'F' ? x : ''));
    },
    onBlur: () => { void flush(); },
    mergeUp,
    patchBlock,
    toggleItem,
    editItem: (bid, iid, text) => mapItems(bid, (items) => items.map((it) => (it.id === iid ? { ...it, text } : it))),
    itemEnter,
    itemBackspace,
    moveItem,
    setCell: (bid, r, col, v) => setBlocks((bs) => bs.map((x) => (x.id === bid && x.type === 'table' ? { ...x, rows: x.rows.map((row, i) => (i === r ? row.map((y, j) => (j === col ? v : y)) : row)) } : x))),
    openAttachment,
    askRemoveAttachment,
    openSketch: (sid) => go('NoteDraw', { id, s: sid }),
    openLinked: (nid) => { const n = useNotes.getState().notes.find((x) => x.id === nid); if (n) void openNote(n); },
    askRemoveLink,
    layout: (bid, y) => { ys.current[bid] = y; },
  });

  /* ---------- this note ---------- */

  const toMd = () => toMarkdown(note, allNotes, attachments);
  const share = async () => { close(); await Share.share({ title: titleOf(note), message: toMd() }).catch(() => undefined); };
  const copy = async () => { await Clipboard.setStringAsync(`Here is a note from my notes app, in Markdown.\n\n${toMd()}`); toast('Copied.'); };
  const copyForAI = () => {
    close();
    if (note.locked) setAsk({ title: 'This note is locked. Copy anyway?', label: 'Copy', run: () => { void copy(); } });
    else void copy();
  };
  const toggleLock = async () => {
    close();
    if (note.locked) {
      if (await unlock('Remove the lock')) update({ locked: false });
      return;
    }
    if (!(await hasDeviceLock())) { toast(NO_LOCK); return; }
    unlocked.add(id);
    update({ locked: true });
    toast('Locked. Opens with your phone lock.');
  };
  const makeATask = () => {
    close();
    ensure();
    const r = makeTask(id);
    if (!r.ok) return;
    toast(r.already ? 'Already a task.' : 'Task made.', { action: { label: 'Open it', onPress: () => go('Todo', { id: r.taskId }) } });
    if (!r.already) touched();
  };
  const toBin = () => {
    close();
    useNotes.getState().bin(id);
    touched();
    void flush();
    toast('Moved to bin.', { ms: UNDO_MS, action: { label: 'Undo', onPress: () => { useNotes.getState().unbin(id); touched(); } } });
    back('NoteList');
  };
  const askDeleteForever = () => setAsk({
    title: "Delete forever? This can't be undone.", body: 'This note and its files will be deleted.', label: 'Delete forever', danger: true,
    run: () => { void destroyNote(id).then(() => back('NoteList')); },
  });
  const setTag = (t: string) => {
    const tags = note.tags.includes(t) ? note.tags.filter((x) => x !== t) : [...note.tags, t];
    update({ tags });
  };
  const allTags = useMemo(() => [...new Set(allNotes.filter((n) => n.deletedAt === null && !n.binnedAt).flatMap((n) => n.tags))].sort(), [allNotes]);
  const linkables = useMemo(
    () => (panel === 'link' ? allNotes.filter((n) => n.id !== id && n.deletedAt === null && !n.binnedAt && matches(n, linkQ)).sort((a, b) => b.updatedAt - a.updatedAt) : []),
    [panel, allNotes, id, linkQ],
  );
  const bigNote = totalChars(note.blocks) >= LIMIT;

  /* ---------- locked and not found ---------- */

  if (note.locked && !unlocked.has(id)) {
    const open = async () => { if (await unlock()) { unlocked.add(id); bump(); } };
    return (
      <Screen header={<Header title={titleOf(note)} back={{ label: 'All notes', to: 'NoteList' }} />}>
        <View style={{ gap: 16, alignItems: 'flex-start' }}>
          <Icon name="lock" size={40} />
          <T color="sub">Opens with your phone lock.</T>
          <Btn label="Unlock" onPress={open} />
        </View>
      </Screen>
    );
  }

  /* ---------- the screen ---------- */

  let run = 0;
  const nums = note.blocks.map((b) => (run = b.type === 'text' && b.list === 'Numbers' ? run + 1 : 0));
  const status2 = status === 'failed' ? 'Not saved. Storage is full.' : status === 'saving' ? 'Saving' : stored ? savedLabel(stored.updatedAt) : 'New note';
  const sheetBottom = kb ? 72 : 92 + insets.bottom;
  const tool = { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' } as const;
  const findHit = (bid: string) => (activeId === bid ? true : false);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top }}>
      <View style={{ paddingTop: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={() => { void flush(); back('NoteList'); }} accessibilityRole="link" accessibilityLabel="Back to All notes" style={{ height: 44, marginRight: 'auto', flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Icon name="back" size={24} />
          <T>All notes</T>
        </Pressable>
        {ro ? null : <IconBtn icon="send" label="Share and more" onPress={() => flip('M')} />}
      </View>

      {ro ? (
        <View style={{ marginHorizontal: 16, marginTop: 8, backgroundColor: c.card, borderRadius: 22, padding: 16, gap: 12 }}>
          <T w={600}>{`In the bin. Gone in ${daysInBin(note)} days.`}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Restore" style={{ flex: 1 }} onPress={() => { useNotes.getState().unbin(id); touched(); }} />
            <Btn label="Delete forever" kind="s" style={{ flex: 1 }} onPress={askDeleteForever} />
          </View>
        </View>
      ) : null}

      {find !== null && !ro ? (
        <View style={{ marginHorizontal: 16, marginTop: 8, backgroundColor: c.card, borderRadius: 26, minHeight: 50, paddingLeft: 18, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="find" size={22} />
          <TextInput value={find} onChangeText={(v) => { setFind(v); setFindAt(0); }} autoFocus placeholder="Find in note" placeholderTextColor={c.sub} accessibilityLabel="Find in note"
            style={{ flex: 1, minWidth: 0, height: 46, fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0, textAlignVertical: 'center', includeFontPadding: false }} />
          {find.trim() ? <T size={15} color="sub">{matchList.length ? `${at + 1} of ${matchList.length}` : 'No matches'}</T> : null}
          <IconBtn icon="back" label="Previous match" size={20} onPress={() => matchList.length && setFindAt((x) => (x - 1 + matchList.length) % matchList.length)} />
          <IconBtn icon="go" label="Next match" size={20} onPress={() => matchList.length && setFindAt((x) => (x + 1) % matchList.length)} />
          <Pressable onPress={() => { setFind(null); setFindAt(0); }} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}><T w={600}>Done</T></Pressable>
        </View>
      ) : null}

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View onLayout={(e) => { ys.current.title = e.nativeEvent.layout.y; }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }}>
            <T size={14} lh={19} color="sub" accessibilityLiveRegion={status === 'failed' ? 'polite' : 'none'}>{status2}</T>
            {status === 'failed' ? (
              <Pressable onPress={() => { dirty.current = true; void flush(); }} accessibilityRole="button" style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
                <T size={14} w={700}>Retry</T>
              </Pressable>
            ) : null}
            {note.tags.length ? <T size={14} lh={19} color="sub">{note.tags.map((t) => `#${t}`).join(' ')}</T> : null}
          </View>
          {bigNote ? <T size={14} lh={19} color="sub">This note is very large. It may sync slowly.</T> : null}
          <TextInput value={note.title} onChangeText={(title) => update({ title })} placeholder="Title" placeholderTextColor={c.sub} multiline scrollEnabled={false} editable={!ro}
            accessibilityLabel="Title" onFocus={() => { setFocus(null); setCell(null); }} onBlur={() => { void flush(); }}
            style={{ marginTop: 2, fontFamily: F.heavy, fontSize: 38, lineHeight: 40, letterSpacing: -0.76, color: c.ink, padding: 0, backgroundColor: findHit('title') ? 'rgba(255,200,40,0.7)' : 'transparent' }} />
        </View>

        {note.blocks.map((b, i) => {
          const common = { api, ro, find: find ?? '', active: activeId === b.id };
          const ft = focusReq?.id === b.id ? focusReq.tick : 0;
          switch (b.type) {
            case 'text': return <TextBlockView key={b.id} b={b} num={nums[i]} first={i === 0} only={note.blocks.length === 1} {...common} focusTick={ft} />;
            case 'check': return <CheckBlockView key={b.id} b={b} focusItem={focusReq && b.items.some((x) => x.id === focusReq.id) ? focusReq.id : null} {...common} focusTick={focusReq && b.items.some((x) => x.id === focusReq.id) ? focusReq.tick : 0} />;
            case 'table': return (
              <View key={b.id} style={{ gap: 8 }}>
                <TableBlockView b={b} {...common} focusTick={0} />
                {cell?.id === b.id && !ro ? (
                  <ChipWrap>
                    <SheetChip label="Add row" onPress={() => tableOp('row+')} />
                    <SheetChip label="Add column" onPress={() => tableOp('col+')} />
                    <SheetChip label="Delete row" disabled={b.rows.length < 2} onPress={() => tableOp('row-')} />
                    <SheetChip label="Delete column" disabled={(b.rows[0]?.length ?? 0) < 2} onPress={() => tableOp('col-')} />
                    <SheetChip label="Remove table" onPress={() => setAsk({ title: 'Remove this table?', label: 'Remove', cancel: 'Keep', danger: true, run: () => { setBlocks((bs) => bs.filter((x) => x.id !== b.id)); setCell(null); } })} />
                  </ChipWrap>
                ) : null}
              </View>
            );
            case 'attach': return <AttachBlockView key={b.id} b={b} a={attachments.find((x) => x.id === b.attachmentId)} {...common} focusTick={0} />;
            case 'sketch': return <SketchBlockView key={b.id} b={b} k={sketches.find((x) => x.id === b.sketchId && x.deletedAt === null)} api={api} active={activeId === b.id} />;
            case 'link': {
              const t = allNotes.find((x) => x.id === b.noteId && x.deletedAt === null && !x.binnedAt);
              return <LinkBlockView key={b.id} b={b} target={t} label={t ? titleOf(t) : ''} api={api} ro={ro} />;
            }
          }
        })}
        {ro ? null : (
          <Pressable accessibilityLabel="Write more" accessibilityRole="button" style={{ minHeight: 120 }}
            onPress={() => {
              const last = blocksNow()[blocksNow().length - 1];
              if (last?.type === 'text' && !last.text) { focusOn(last.id); return; }
              const t = blank();
              setBlocks((bs) => [...bs, t]);
              focusOn(t.id);
            }} />
        )}
      </ScrollView>

      {ro ? null : (
        <View ref={toolbar} accessible={false} accessibilityRole="toolbar" accessibilityLabel="Note tools"
          style={{ marginHorizontal: 12, marginBottom: kb ? 8 : 28 + insets.bottom, backgroundColor: c.card, borderRadius: 28, padding: 4, flexDirection: 'row', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 2 }, elevation: 6 }}>
          <Pressable onPress={() => flip('F')} accessibilityRole="button" accessibilityLabel="Text style" style={tool}>
            <T size={20} lh={24} w={700}>Aa</T>
          </Pressable>
          <Pressable onPress={checklist} onLongPress={hasChecks ? askUntick : undefined} accessibilityRole="button" accessibilityLabel="Checklist" accessibilityHint="Long press to untick all" style={tool}>
            <Icon name="tick" />
          </Pressable>
          <Pressable onPress={() => flip('A')} accessibilityRole="button" accessibilityLabel="Attach" style={tool}>
            <Icon name="clip" />
          </Pressable>
          <Pressable
            onPress={() => {
              close();
              const sid = newId();
              if (live()) go('NoteDraw', { id, s: sid, ...(focus ? { after: focus } : {}) });
              else go('NoteDraw', { n: id, s: sid, ...(draft.folderId ? { folder: draft.folderId } : {}) });
            }}
            accessibilityRole="link" accessibilityLabel="Sketch" style={tool}>
            <Icon name="draw" />
          </Pressable>
        </View>
      )}

      {panel === 'F' ? (
        <Sheet title="Text style" bottom={sheetBottom}>
          <T size={14} lh={19} color="sub" style={{ marginTop: -8, marginBottom: 10 }}>This paragraph</T>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {STYLES.map((st) => {
              const on = (cur?.style ?? 'Body') === st;
              return (
                <Pressable key={st} onPress={() => { const t = target(); patchBlock(t.id, { style: st }); }} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={st}
                  style={{ flex: 1, minHeight: 46, paddingHorizontal: 2, borderRadius: 23, backgroundColor: on ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={15} w={600} color={on ? c.onink : c.ink}>{st}</T>
                </Pressable>
              );
            })}
          </View>
          <ChipWrap>
            {MARKS.map((m) => <SheetChip key={m} label={m} on={!!cur?.marks.includes(m)} onPress={() => toggleMark(m)} />)}
            {LISTS.map((l) => <SheetChip key={l} label={l} on={cur?.list === l} onPress={() => toggleList(l)} />)}
            <SheetChip label="Collapse" onPress={() => { const t = target(); patchBlock(t.id, { collapsed: !t.collapsed }); close(); }} />
            {hasChecks ? <SheetChip label="Untick all" onPress={askUntick} /> : null}
          </ChipWrap>
        </Sheet>
      ) : null}

      {panel === 'A' ? (
        <Sheet title="Add to note" bottom={sheetBottom}>
          <ChipWrap>
            <SheetChip label="Photo" onPress={() => void addPhotos(false)} />
            <SheetChip label="Camera" onPress={() => void addPhotos(true)} />
            <SheetChip label="Record audio" onPress={() => setPanel('rec')} />
            <SheetChip label="File" onPress={() => void addFile()} />
            <SheetChip label="Table" onPress={addTable} />
            <SheetChip label="Link a note" onPress={() => { setLinkQ(''); setLinkMax(8); setPanel('link'); }} />
          </ChipWrap>
        </Sheet>
      ) : null}

      {panel === 'rec' ? <RecorderSheet bottom={sheetBottom} onCancel={close} onDone={(uri, secs) => { void addRecording(uri, secs); }} /> : null}

      {panel === 'link' ? (
        <Sheet title="Link a note" bottom={sheetBottom}>
          <TextInput value={linkQ} onChangeText={(v) => { setLinkQ(v); setLinkMax(8); }} placeholder="Search" placeholderTextColor={c.sub} accessibilityLabel="Search notes to link"
            style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 0, borderRadius: 22, backgroundColor: c.fill, fontFamily: F.regular, fontSize: 17, color: c.ink, marginBottom: 10, textAlignVertical: 'center', includeFontPadding: false }} />
          {linkables.length === 0 ? <T color="sub">No notes found.</T> : null}
          <ChipWrap>
            {linkables.slice(0, linkMax).map((o) => (
              <SheetChip key={o.id} label={titleOf(o)} a11y={`Link to ${titleOf(o)}`} onPress={() => { insert([{ id: newId(), type: 'link', noteId: o.id }]); close(); }} />
            ))}
            {linkables.length > linkMax ? <SheetChip label="Show more" onPress={() => setLinkMax((x) => x + 8)} /> : null}
          </ChipWrap>
        </Sheet>
      ) : null}

      {panel === 'M' ? (
        <Sheet title="This note" bottom={sheetBottom}>
          <ChipWrap>
            <SheetChip label="Share" onPress={() => void share()} />
            <SheetChip label="Pin" on={note.pinned} onPress={() => update({ pinned: !note.pinned })} />
            <SheetChip label="Lock" on={note.locked} onPress={() => void toggleLock()} />
            <SheetChip label="Move" onPress={() => setPanel('move')} />
            <SheetChip label="Find in note" onPress={() => { setFind(''); setFindAt(0); close(); }} />
            <SheetChip label="Add tag" onPress={() => setPanel('tag')} />
            <SheetChip label="Copy for AI" onPress={copyForAI} />
            <SheetChip label="Make a task" onPress={makeATask} />
            <SheetChip label="Move to bin" onPress={toBin} />
          </ChipWrap>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, marginTop: 8 }}>
            <T style={{ flex: 1 }}>Move ticked to bottom</T>
            <Switch value={note.doneToBottom} accessibilityLabel="Move ticked to bottom"
              onValueChange={(v) => { update({ doneToBottom: v }); if (v) setBlocks(settle); }} />
          </View>
        </Sheet>
      ) : null}

      {panel === 'move' ? (
        <Sheet title="Move" bottom={sheetBottom}>
          <ChipWrap>
            <SheetChip label="No folder" on={!note.folderId} onPress={() => { update({ folderId: null }); close(); }} />
            {foldersOf({ folders }).map((f) => (
              <SheetChip key={f.id} label={f.parentId ? `${f.name} (inside ${foldersOf({ folders }).find((x) => x.id === f.parentId)?.name ?? 'folder'})` : f.name} on={note.folderId === f.id}
                onPress={() => { update({ folderId: f.id }); close(); }} />
            ))}
          </ChipWrap>
          <AddField placeholder="New folder" onAdd={(name) => { const fid = useNotes.getState().addFolder(name); update({ folderId: fid }); close(); }} />
        </Sheet>
      ) : null}

      {panel === 'tag' ? (
        <Sheet title="Add tag" bottom={sheetBottom}>
          <ChipWrap>
            {[...new Set([...allTags, ...note.tags])].map((t) => <SheetChip key={t} label={`#${t}`} on={note.tags.includes(t)} onPress={() => setTag(t)} />)}
          </ChipWrap>
          <AddField placeholder="New tag" onAdd={(v) => { const t = normTag(v); if (t && !note.tags.includes(t)) update({ tags: [...note.tags, t] }); }} />
        </Sheet>
      ) : null}

      <ConfirmSheet open={!!ask} title={ask?.title ?? ''} body={ask?.body} confirmLabel={ask?.label ?? ''} cancelLabel={ask?.cancel} danger={ask?.danger}
        onConfirm={() => { const a = ask; setAsk(null); a?.run(); }} onCancel={() => setAsk(null)} />
    </KeyboardAvoidingView>
  );
}
