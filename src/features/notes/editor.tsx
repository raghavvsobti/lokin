import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, TextInput, View, type LayoutChangeEvent, type TextInputInstance, type TextStyle } from 'react-native';

import { uriOf } from '@/lib/media';
import { F, useTheme } from '@/theme';
import { Check, Icon, T } from '@/ui';
import { SketchView } from './sketch';
import {
  type Attachment, type Block, type CheckItem, type Mark, type Note, type Sketch, type TextBlock, type TextStyleName,
} from './store';

/** Text styles from the NoteEdit artboard: size and weight. Line height is 1.35. */
export const STYLE: Record<TextStyleName, { size: number; w: 400 | 700; mono?: boolean }> = {
  Title: { size: 26, w: 700 },
  Heading: { size: 21, w: 700 },
  Body: { size: 17, w: 400 },
  Mono: { size: 16, w: 400, mono: true },
};
export const MARKS: Mark[] = ['Bold', 'Italic', 'Underline', 'Strike', 'Highlight'];

const HIGHLIGHT = 'rgba(255,228,92,0.45)';
const FOUND = 'rgba(255,228,92,0.35)';
const ACTIVE = 'rgba(255,200,40,0.7)';
/** Height of one checklist row. Dragging maps pixels to rows with it. */
export const ROW = 48;

/** An object whose functions always call the latest ones passed in, so memoised blocks never see stale closures. */
export function useStable<T extends Record<string, (...a: never[]) => unknown>>(fns: T): T {
  const ref = useRef(fns);
  ref.current = fns;
  const out = useRef<T | null>(null);
  if (!out.current) {
    out.current = Object.fromEntries(Object.keys(fns).map((k) => [k, (...a: never[]) => (ref.current[k] as (...x: never[]) => unknown)(...a)])) as T;
  }
  return out.current;
}

/** What blocks call back into the screen with. */
export type Api = {
  onText: (id: string, text: string) => void;
  onFocus: (id: string, at?: { item?: string; row?: number; col?: number }) => void;
  onBlur: () => void;
  mergeUp: (id: string) => void;
  patchBlock: (id: string, p: Partial<Block>) => void;
  toggleItem: (blockId: string, itemId: string) => void;
  editItem: (blockId: string, itemId: string, text: string) => void;
  itemEnter: (blockId: string, itemId: string) => void;
  itemBackspace: (blockId: string, itemId: string) => void;
  moveItem: (blockId: string, from: number, to: number) => void;
  setCell: (blockId: string, r: number, col: number, v: string) => void;
  openAttachment: (a: Attachment) => void;
  askRemoveAttachment: (a: Attachment, blockId: string) => void;
  openSketch: (sketchId: string) => void;
  openLinked: (noteId: string) => void;
  askRemoveLink: (blockId: string) => void;
  layout: (id: string, y: number) => void;
};

type Common = { api: Api; ro: boolean; find: string; active: boolean; focusTick: number };

function textInputStyle(b: TextBlock, ink: string): TextStyle {
  const s = STYLE[b.style];
  const bold = s.w === 700 || b.marks.includes('Bold');
  const deco = [b.marks.includes('Underline') && 'underline', b.marks.includes('Strike') && 'line-through'].filter(Boolean).join(' ');
  return {
    fontFamily: s.mono ? (Platform.OS === 'ios' ? 'Menlo' : 'monospace') : bold ? F.bold : F.regular,
    fontWeight: s.mono && bold ? '700' : undefined,
    fontSize: s.size,
    lineHeight: Math.round(s.size * 1.35),
    fontStyle: b.marks.includes('Italic') ? 'italic' : 'normal',
    textDecorationLine: (deco || 'none') as TextStyle['textDecorationLine'],
    backgroundColor: b.marks.includes('Highlight') ? HIGHLIGHT : 'transparent',
    color: ink,
    padding: 0,
    textAlignVertical: 'top',
  };
}

const has = (hay: string, q: string) => !!q && hay.toLowerCase().includes(q.toLowerCase());

/** Wrap that reports where a block sits, so Find can scroll to it. */
function Spot({ id, api, children, hit, active }: { id: string; api: Api; children: ReactNode; hit?: boolean; active?: boolean }) {
  return (
    <View onLayout={(e: LayoutChangeEvent) => api.layout(id, e.nativeEvent.layout.y)}
      style={{ borderRadius: 10, backgroundColor: active ? ACTIVE : hit ? FOUND : 'transparent', borderWidth: active ? 2 : 0, borderColor: active ? '#c99a00' : 'transparent', marginHorizontal: -2, paddingHorizontal: 2 }}>
      {children}
    </View>
  );
}

/** Puts keyboard focus on an input when `tick` changes to a new non-zero value. */
function useFocusOn(tick: number) {
  const ref = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (tick) ref.current?.focus();
  }, [tick]);
  return ref;
}

/* ---------- text ---------- */

export const TextBlockView = memo(function TextBlockView({ b, num, first, only, api, ro, find, active, focusTick }: { b: TextBlock; num: number; first: boolean; only: boolean } & Common) {
  const { c } = useTheme();
  const ref = useFocusOn(focusTick);
  const sel = useRef({ start: 0, end: 0, seen: false });
  const hit = has(b.text, find);
  const lines = b.text.split('\n');

  if (b.collapsed) {
    return (
      <Spot id={b.id} api={api} hit={hit} active={active}>
        <Pressable onPress={() => api.patchBlock(b.id, { collapsed: false })} accessibilityRole="button" accessibilityLabel="Expand section" disabled={ro}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="go" size={20} color="sub" />
          <T w={600} style={{ flex: 1 }}>{lines[0] || 'Section'}</T>
          {lines.length > 1 ? <T size={14} color="sub">{`${lines.length - 1} more`}</T> : null}
        </Pressable>
      </Spot>
    );
  }

  const marker = b.list === 'Bullets' ? '•' : b.list === 'Numbers' ? `${num}.` : '';
  return (
    <Spot id={b.id} api={api} hit={hit} active={active}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        {marker ? (
          <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ minWidth: 22, alignItems: 'flex-end' }}>
            <T size={STYLE[b.style].size} lh={Math.round(STYLE[b.style].size * 1.35)} color="sub">{marker}</T>
          </View>
        ) : null}
        <View style={[{ flex: 1, minWidth: 0 }, b.list === 'Quote' && { borderLeftWidth: 3, borderLeftColor: c.tint, paddingLeft: 12 }]}>
          <TextInput ref={ref} value={b.text} onChangeText={(t) => api.onText(b.id, t)} multiline scrollEnabled={false} editable={!ro}
            onFocus={() => api.onFocus(b.id)} onBlur={api.onBlur}
            onSelectionChange={(e) => { sel.current = { ...e.nativeEvent.selection, seen: true }; }}
            onKeyPress={(e) => {
              if (e.nativeEvent.key !== 'Backspace' || first) return;
              const s = sel.current;
              if (!b.text || (s.seen && s.start === 0 && s.end === 0)) api.mergeUp(b.id);
            }}
            placeholder={only ? 'Start writing' : undefined} placeholderTextColor={c.sub} accessibilityLabel="Note text"
            style={textInputStyle(b, b.list === 'Quote' ? c.sub : c.ink)} />
        </View>
      </View>
    </Spot>
  );
});

/* ---------- checklist ---------- */

const CheckRow = memo(function CheckRow({ blockId, it, index, count, api, ro, hit, focusTick }: { blockId: string; it: CheckItem; index: number; count: number; hit: boolean; api: Api; ro: boolean; focusTick: number }) {
  const { c } = useTheme();
  const ref = useFocusOn(focusTick);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef(0);
  const delta = (e: { nativeEvent: { pageY: number } }) => e.nativeEvent.pageY - start.current;
  const target = (dy: number) => Math.max(0, Math.min(count - 1, index + Math.round(dy / ROW)));
  return (
    <View style={{ minHeight: ROW, flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: index ? 1 : 0, borderTopColor: c.line, backgroundColor: hit ? FOUND : 'transparent', transform: [{ translateY: drag ?? 0 }], zIndex: drag === null ? 0 : 5, opacity: drag === null ? 1 : 0.85 }}>
      {!ro && count > 1 ? (
        <View accessible accessibilityRole="adjustable" accessibilityLabel="Move item" accessibilityHint="Press and drag, or use the actions to move it up or down"
          accessibilityActions={[{ name: 'moveUp', label: 'Move up' }, { name: 'moveDown', label: 'Move down' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'moveUp') api.moveItem(blockId, index, index - 1);
            if (e.nativeEvent.actionName === 'moveDown') api.moveItem(blockId, index, index + 1);
          }}
          onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => { start.current = e.nativeEvent.pageY; setDrag(0); }}
          onResponderMove={(e) => setDrag(delta(e))}
          onResponderRelease={(e) => { const to = target(delta(e)); setDrag(null); if (to !== index) api.moveItem(blockId, index, to); }}
          onResponderTerminate={() => setDrag(null)}
          style={{ width: 28, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon d='<path d="M9 7h6M9 12h6M9 17h6"/>' size={18} color="sub" />
        </View>
      ) : <View style={{ width: 8 }} />}
      <Pressable onPress={() => api.toggleItem(blockId, it.id)} disabled={ro} accessibilityRole="checkbox" accessibilityState={{ checked: it.done }}
        accessibilityLabel={it.done ? 'Checklist item, ticked' : 'Checklist item, not ticked'} hitSlop={9} style={{ width: 32, height: 44, justifyContent: 'center' }}>
        <Check on={it.done} />
      </Pressable>
      <TextInput ref={ref} value={it.text} onChangeText={(t) => api.editItem(blockId, it.id, t)} editable={!ro} onFocus={() => api.onFocus(blockId, { item: it.id })} onBlur={api.onBlur}
        blurOnSubmit={false} returnKeyType="next" onSubmitEditing={() => api.itemEnter(blockId, it.id)} placeholder="Item" placeholderTextColor={c.sub}
        onKeyPress={(e) => { if (e.nativeEvent.key === 'Backspace' && !it.text) api.itemBackspace(blockId, it.id); }}
        accessibilityLabel="Checklist item"
        style={{ flex: 1, minWidth: 0, minHeight: 44, fontFamily: F.regular, fontSize: 17, color: it.done ? c.sub : c.ink, textDecorationLine: it.done ? 'line-through' : 'none', padding: 0, textAlignVertical: 'center', includeFontPadding: false }} />
    </View>
  );
});

export const CheckBlockView = memo(function CheckBlockView({ b, focusItem, api, ro, find, active, focusTick }: { b: Extract<Block, { type: 'check' }>; focusItem: string | null } & Common) {
  const { c } = useTheme();
  return (
    <Spot id={b.id} api={api} active={active}>
      <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 12, paddingVertical: 2 }}>
        {b.items.map((it, i) => (
          <CheckRow key={it.id} blockId={b.id} it={it} index={i} count={b.items.length} api={api} ro={ro} hit={has(it.text, find)} focusTick={focusItem === it.id ? focusTick : 0} />
        ))}
      </View>
    </Spot>
  );
});

/* ---------- table ---------- */

export const TableBlockView = memo(function TableBlockView({ b, api, ro, find, active }: { b: Extract<Block, { type: 'table' }> } & Common) {
  const { c } = useTheme();
  return (
    <Spot id={b.id} api={api} active={active}>
      <View style={{ borderTopWidth: 1, borderLeftWidth: 1, borderColor: c.line }}>
        {b.rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {row.map((cell, j) => (
              <TextInput key={j} value={cell} onChangeText={(v) => api.setCell(b.id, r, j, v)} onFocus={() => api.onFocus(b.id, { row: r, col: j })} onBlur={api.onBlur} multiline scrollEnabled={false} editable={!ro}
                accessibilityLabel={`Row ${r + 1}, column ${j + 1}`}
                style={{ flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 9, paddingHorizontal: 12, borderRightWidth: 1, borderBottomWidth: 1, borderColor: c.line, fontFamily: r === 0 ? F.semibold : F.regular, fontSize: 15, lineHeight: 20, color: c.ink, backgroundColor: has(cell, find) ? FOUND : 'transparent', textAlignVertical: 'top' }} />
            ))}
          </View>
        ))}
      </View>
    </Spot>
  );
});

/* ---------- attachments, sketches, links ---------- */

/** Card row used for files, recordings and note links. Canvas: radius 22, padding 12 16, gap 12. */
function AttachRow({ icon, label, info, onPress, onLongPress, hint, hit }: { icon: ReactNode; label: string; info?: string; onPress?: () => void; onLongPress?: () => void; hint?: string; hit?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={info ? `${label}, ${info}` : label} accessibilityHint={hint}
      style={({ pressed }) => ({ backgroundColor: hit ? FOUND : c.card, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 16, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
      {icon}
      <T style={{ flex: 1, minWidth: 0 }}>{label}</T>
      {info ? <T size={15} color="sub">{info}</T> : null}
    </Pressable>
  );
}

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`;

function AudioRow({ a, onRemove, hit }: { a: Attachment; onRemove: () => void; hit: boolean }) {
  const { c } = useTheme();
  const player = useAudioPlayer(a.media ? uriOf(a.media) : null);
  const st = useAudioPlayerStatus(player);
  const toggle = () => {
    if (st.playing) player.pause();
    else {
      if (st.didJustFinish || (st.duration > 0 && st.currentTime >= st.duration - 0.1)) player.seekTo(0);
      player.play();
    }
  };
  const secs = st.playing ? st.currentTime : (a.secs ?? 0);
  return (
    <AttachRow hit={hit}
      icon={<View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={st.playing ? '<path d="M9 6v12M15 6v12"/>' : '<path d="M8 5.5l10 6.5-10 6.5z"/>'} size={18} />
      </View>}
      label={st.playing ? 'Playing' : 'Recording'} info={clock(secs)} hint="Long press to remove" onPress={toggle} onLongPress={onRemove} />
  );
}

export const AttachBlockView = memo(function AttachBlockView({ b, a, api, ro, find, active }: { b: Extract<Block, { type: 'attach' }>; a: Attachment | undefined } & Common) {
  const { c } = useTheme();
  if (!a || a.deletedAt !== null) return null;
  const hit = has(`${a.name} ${a.caption}`, find);
  const remove = () => { if (!ro) api.askRemoveAttachment(a, b.id); };
  return (
    <Spot id={b.id} api={api} active={active}>
      {a.kind === 'audio' ? <AudioRow a={a} hit={hit} onRemove={remove} /> : a.kind === 'file' ? (
        <AttachRow icon={<Icon name="doc" size={22} />} label={a.name} info={a.info} hit={hit} hint="Long press to remove" onPress={() => api.openAttachment(a)} onLongPress={remove} />
      ) : (
        <Pressable onPress={() => api.openAttachment(a)} onLongPress={remove} accessibilityRole="image" accessibilityLabel={a.caption || a.name || 'Photo'} accessibilityHint="Long press to remove">
          {a.media || a.legacyUri ? <Image source={{ uri: a.media ? uriOf(a.media) : a.legacyUri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 22, backgroundColor: c.fill }} contentFit="cover" /> : (
            <View style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <T color="sub" center>This photo isn't on this phone.</T>
            </View>
          )}
          {a.caption ? <T size={14} lh={19} color="sub" style={{ marginTop: 6 }}>{a.caption}</T> : null}
        </Pressable>
      )}
    </Spot>
  );
});

export const SketchBlockView = memo(function SketchBlockView({ b, k, api, active }: { b: Extract<Block, { type: 'sketch' }>; k: Sketch | undefined } & Pick<Common, 'api' | 'active'>) {
  return (
    <Spot id={b.id} api={api} active={active}>
      <Pressable onPress={() => api.openSketch(b.sketchId)} accessibilityRole="button" accessibilityLabel="Open sketch"
        style={{ backgroundColor: '#ffffff', borderRadius: 22, overflow: 'hidden', height: 200, alignItems: 'center' }}>
        <SketchView strokes={k?.strokes ?? []} width={128} height={200} />
      </Pressable>
    </Spot>
  );
});

export const LinkBlockView = memo(function LinkBlockView({ b, target, api, ro, label }: { b: Extract<Block, { type: 'link' }>; target: Note | undefined; label: string } & Pick<Common, 'api' | 'ro'>) {
  return (
    <Spot id={b.id} api={api}>
      <AttachRow icon={<Icon d='<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>' size={22} />}
        label={target ? label : 'Deleted note'} info="Note" hint="Long press to remove" onPress={target ? () => api.openLinked(b.noteId) : undefined} onLongPress={ro ? undefined : () => api.askRemoveLink(b.id)} />
    </Spot>
  );
});
