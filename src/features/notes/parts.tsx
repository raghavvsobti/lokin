import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, PanResponder, Pressable, TextInput, View, type ViewInstance } from 'react-native';

import { Rise } from '@/features/fx/motion';
import { tiltOf } from '@/features/notes/tilt';
import { plural } from '@/lib/format';
import { newId } from '@/lib/id';
import { go } from '@/lib/routes';
import { F, HERO, ON_HERO, useTheme } from '@/theme';
import { Btn, ConfirmSheet, Icon, Pills, Sheet as ModalSheet, T } from '@/ui';
import { snippet, subOf, titleOf, whenLabel } from './format';
import { unlock, unlocked } from './lock';
import { COLORS, IDEAS_ID, type Attachment, type Folder, type FolderColor, type Note } from './store';

export const FOLDER_BG: Record<FolderColor, string> = { lime: HERO.pop, lav: HERO.sky, pink: HERO.rose, yellow: HERO.butter };
const TILE_ORDER = [HERO.pop, HERO.sky, HERO.rose, HERO.butter];
export const tileBg = (i: number) => TILE_ORDER[i % TILE_ORDER.length];

const COLOR_NAMES: Record<FolderColor, string> = { lime: 'Lime', lav: 'Lavender', pink: 'Pink', yellow: 'Yellow' };

/** The value after `ms` of quiet. Search and filters wait on this. */
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Open a note. A locked note asks the phone first; a cancelled or failed prompt stays where it is. */
export async function openNote(n: Pick<Note, 'id' | 'locked'>): Promise<boolean> {
  if (n.locked && !unlocked.has(n.id)) {
    if (!(await unlock())) return false;
    unlocked.add(n.id);
  }
  go('NoteEdit', { id: n.id });
  return true;
}

/** Open the editor on a note that does not exist yet. It is written when the first character is typed. */
export function newNote(params: { folder?: string; tag?: string } = {}) {
  go('NoteEdit', { id: newId(), new: '1', ...params });
}

/** The words a screen reader says for a row or tile. */
export function noteLabel(n: Note, atts: readonly Attachment[] = []): string {
  return [titleOf(n), subOf(n, false, atts), whenLabel(n.updatedAt), n.pinned ? 'pinned' : '', n.locked ? 'locked' : ''].filter(Boolean).join(', ');
}

/** Rounded search field. Canvas: card bg, radius 26, min 50 high, padding 0 18. */
export function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (s: string) => void; placeholder: string }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.card, borderRadius: 26, minHeight: 50, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name="find" size={22} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.sub} accessibilityLabel={placeholder}
        returnKeyType="search" style={{ flex: 1, minWidth: 0, height: 46, fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0 }} />
      {value ? (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search" style={{ width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' }}>
          <Icon d='<path d="M7 7l10 10M17 7L7 17"/>' size={20} color="sub" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Folder tile on Notes. Canvas: 100 high, radius 24, padding 14 16. It grows with a long name. */
export function FolderTile({ name, count, bg, onPress, onLongPress }: { name: string; count: number; bg: string; onPress: () => void; onLongPress?: () => void }) {
  const { dark, c } = useTheme();
  return (
    <Rise>
      <View style={{ transform: [{ rotate: tiltOf(name) }] }}>
        <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={`${name}, ${plural(count, 'note')}`}
          accessibilityHint={onLongPress ? 'Long press for folder options' : undefined}
          style={({ pressed }) => ({ backgroundColor: bg, borderRadius: 8, borderTopRightRadius: 24, minHeight: 100, paddingVertical: 14, paddingHorizontal: 16, justifyContent: 'space-between', gap: 8, borderWidth: 2, borderColor: dark ? c.line : '#ffffff', shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Icon name="folder" color={ON_HERO} />
            <T color={ON_HERO}>{String(count)}</T>
          </View>
          <T size={19} lh={24} w={700} color={ON_HERO}>{name}</T>
        </Pressable>
      </View>
    </Rise>
  );
}

/** The dashed tile that makes a folder. */
export function NewFolderTile({ onPress }: { onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="New folder"
      style={{ minHeight: 100, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: c.line, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 12 }}>
      <Icon name="plus" size={24} />
      <T size={15} w={600}>New folder</T>
    </Pressable>
  );
}

/** Gallery tile on NoteList. Canvas: 138 high, radius 24, padding 16. It grows with the title. */
export function NoteTile({ n, bg, atts, onPress, onLongPress }: { n: Note; bg: string; atts?: readonly Attachment[]; onPress?: () => void; onLongPress?: () => void }) {
  return (
    <Pressable onPress={onPress ?? (() => void openNote(n))} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={noteLabel(n, atts)}
      style={({ pressed }) => ({ backgroundColor: bg, borderRadius: 24, minHeight: 138, padding: 16, opacity: pressed ? 0.8 : 1 })}>
      <T size={19} lh={23} w={700} color={ON_HERO}>{titleOf(n)}</T>
      <T size={15} lh={20} color={ON_HERO} style={{ marginTop: 6 }}>{subOf(n, true, atts)}</T>
    </Pressable>
  );
}

/** A matched snippet with the term in bold. */
export function Snippet({ n, q }: { n: Note; q: string }) {
  const s = snippet(n, q);
  if (!s) return null;
  return (
    <T size={14} lh={19} color="sub">
      {s.before}
      <T size={14} lh={19} w={700} color="ink">{s.hit}</T>
      {s.after}
    </T>
  );
}

export type RowPos = 'first' | 'mid' | 'last' | 'only';

/**
 * One note row. Press opens, long press opens the same actions a swipe does (an alternative for screen
 * readers), and a swipe left or right calls `onSwipeLeft` or `onSwipeRight`.
 */
export function NoteRow({ n, atts, pos = 'only', sub, onPress, onLongPress, onSwipeLeft, onSwipeRight, actions }: {
  n: Note;
  atts?: readonly Attachment[];
  pos?: RowPos;
  sub?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  actions?: { name: string; label: string; run: () => void }[];
}) {
  const { c } = useTheme();
  const cb = useRef({ onSwipeLeft, onSwipeRight });
  cb.current = { onSwipeLeft, onSwipeRight };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (g.dx <= -80) cb.current.onSwipeLeft?.();
          else if (g.dx >= 80) cb.current.onSwipeRight?.();
        },
      }),
    [],
  );
  const lead = n.pinned ? 'pin' : n.locked ? 'lock' : null;
  const r = 22;
  const corners = {
    borderTopLeftRadius: pos === 'first' || pos === 'only' ? r : 0, borderTopRightRadius: pos === 'first' || pos === 'only' ? r : 0,
    borderBottomLeftRadius: pos === 'last' || pos === 'only' ? r : 0, borderBottomRightRadius: pos === 'last' || pos === 'only' ? r : 0,
  };
  const line = n.updatedAt;
  return (
    <View {...pan.panHandlers} accessibilityRole="none" style={[{ backgroundColor: c.card, paddingHorizontal: 16 }, corners]}>
      <Pressable onPress={onPress ?? (() => void openNote(n))} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={noteLabel(n, atts)}
        accessibilityActions={actions?.map((a) => ({ name: a.name, label: a.label }))}
        onAccessibilityAction={(e) => actions?.find((a) => a.name === e.nativeEvent.actionName)?.run()}
        style={({ pressed }) => [{ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: pos === 'first' || pos === 'only' ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 }]}>
        {lead ? <Icon name={lead} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T lh={22}>{titleOf(n)}</T>
          {sub ?? <T size={14} lh={19} color="sub">{subOf(n, false, atts)}</T>}
        </View>
        <View style={{ maxWidth: '40%', flexShrink: 1, alignItems: 'flex-end' }}>
          <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{whenLabel(line)}</T>
        </View>
        <Icon name="go" size={18} color="sub" />
      </Pressable>
    </View>
  );
}

/* ---------- folder sheet ---------- */

/** What a long press on a folder tile opens: rename, colour, subfolder, delete. The system folder offers none of them. */
export function FolderSheet({ folder, open, onClose, onRename, onColor, onDelete, onSub }: {
  folder: Folder | null;
  open: boolean;
  onClose: () => void;
  onRename: (name: string) => void;
  onColor: (c: FolderColor) => void;
  onDelete: () => void;
  onSub: (name: string) => void;
}) {
  const { c } = useTheme();
  const [mode, setMode] = useState<'menu' | 'rename' | 'sub'>('menu');
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (open) { setMode('menu'); setName(''); setConfirm(false); }
  }, [open, folder?.id]);
  if (!folder) return null;
  const system = folder.id === IDEAS_ID;
  const field = (label: string, onSave: () => void) => (
    <>
      <View style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.fill, justifyContent: 'center' }}>
        <TextInput value={name} onChangeText={setName} placeholder={label} placeholderTextColor={c.sub} accessibilityLabel={label} autoFocus onSubmitEditing={onSave}
          style={{ fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0 }} />
      </View>
      <Btn label="Save" onPress={onSave} disabled={!name.trim()} />
    </>
  );
  return (
    <>
      <ModalSheet open={open && !confirm} onClose={onClose} title={mode === 'rename' ? 'Rename folder' : mode === 'sub' ? 'New subfolder' : folder.name}>
        {mode === 'menu' ? (
          system ? (
            <T size={15} lh={20} color="sub">Ideas stays where it is. Quick add files ideas here.</T>
          ) : (
            <>
              <Btn label="Rename" kind="s" onPress={() => { setName(folder.name); setMode('rename'); }} />
              <T size={15} lh={20} color="sub">Colour</T>
              <Pills options={COLORS.map((x) => COLOR_NAMES[x])} value={COLOR_NAMES[folder.color]} wrap
                onChange={(label) => { const next = COLORS.find((x) => COLOR_NAMES[x] === label); if (next) onColor(next); }} />
              {folder.parentId === null ? <Btn label="New subfolder" kind="s" onPress={() => { setName(''); setMode('sub'); }} /> : null}
              <Btn label="Delete" kind="s" onPress={() => setConfirm(true)} />
            </>
          )
        ) : mode === 'rename' ? (
          field('Folder name', () => { if (name.trim()) { onRename(name.trim()); onClose(); } })
        ) : (
          field('Folder name', () => { if (name.trim()) { onSub(name.trim()); onClose(); } })
        )}
      </ModalSheet>
      <ConfirmSheet open={open && confirm} title={`Delete ${folder.name}?`} body="Its notes move to All notes." confirmLabel="Delete" danger
        onConfirm={() => { onDelete(); onClose(); }} onCancel={() => setConfirm(false)} />
    </>
  );
}

/** A small sheet with a name field, for a new folder. */
export function NameSheet({ open, title, onClose, onSave }: { open: boolean; title: string; onClose: () => void; onSave: (name: string) => void }) {
  const { c } = useTheme();
  const [name, setName] = useState('');
  useEffect(() => { if (open) setName(''); }, [open]);
  const save = () => { if (name.trim()) { onSave(name.trim()); onClose(); } };
  return (
    <ModalSheet open={open} onClose={onClose} title={title}>
      <View style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.fill, justifyContent: 'center' }}>
        <TextInput value={name} onChangeText={setName} placeholder="Folder name" placeholderTextColor={c.sub} accessibilityLabel="Folder name" autoFocus onSubmitEditing={save}
          style={{ fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0 }} />
      </View>
      <Btn label="Save" onPress={save} disabled={!name.trim()} />
    </ModalSheet>
  );
}

/* ---------- editor sheets ---------- */

/** Move screen reader focus to an element. The web build has no such call, so it does nothing there. */
export function focusElement(el: ViewInstance | null) {
  if (!el || typeof AccessibilityInfo.sendAccessibilityEvent !== 'function') return;
  try { AccessibilityInfo.sendAccessibilityEvent(el, 'focus'); } catch { /* focus is a courtesy */ }
}

/** Floating sheet over the editor. Canvas: left/right 12, radius 28, padding 18, heavy shadow. Screen reader focus goes to its title. */
export function Sheet({ title, children, bottom = 92 }: { title: string; children: ReactNode; bottom?: number }) {
  const { c } = useTheme();
  const head = useRef<ViewInstance>(null);
  useEffect(() => {
    focusElement(head.current);
  }, [title]);
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 12, right: 12, bottom, backgroundColor: c.card, borderRadius: 28, padding: 18, shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 16 }}>
      <View ref={head} accessible accessibilityRole="header" accessibilityLabel={title} style={{ marginBottom: 12 }}>
        <T size={19} lh={24} w={700}>{title}</T>
      </View>
      {children}
    </View>
  );
}

/** Tappable chip inside a sheet. `on` shows a toggled mark. */
export function SheetChip({ label, onPress, on, disabled, a11y }: { label: string; onPress: () => void; on?: boolean; disabled?: boolean; a11y?: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ selected: on, disabled }}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? c.ink : c.fill, justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}>
      <T size={15} w={600} color={on ? c.onink : c.ink}>{label}</T>
    </Pressable>
  );
}

export function ChipWrap({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

