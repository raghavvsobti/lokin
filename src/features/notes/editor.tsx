import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Alert, Linking, Platform, Pressable, TextInput, View, type TextStyle } from 'react-native';

import { F, useTheme } from '@/theme';
import { Check, Icon, T } from '@/ui';
import { titleOf } from './format';
import { openNote } from './parts';
import { SketchView } from './sketch';
import { useNotes, type Block, type CheckItem, type Mark, type Note, type TextBlock, type TextStyleName } from './store';

/** Text styles from the NoteEdit artboard: size and weight. Line height is 1.35. */
export const STYLE: Record<TextStyleName, { size: number; w: 400 | 700; mono?: boolean }> = {
  Title: { size: 26, w: 700 },
  Heading: { size: 21, w: 700 },
  Body: { size: 17, w: 400 },
  Mono: { size: 16, w: 400, mono: true },
};

const HIGHLIGHT = 'rgba(255,228,92,0.45)';
const FOUND = 'rgba(255,228,92,0.35)';

export const BULLET = '• ';
const numPrefix = /^\d+\.\s/;

export function haptic() {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Put list markers on every line, or take them off. */
export function applyList(text: string, list: TextBlock['list'] | undefined) {
  const lines = text.split('\n').map((l) => l.replace(numPrefix, '').replace(/^•\s/, ''));
  if (list === 'Bullets') return lines.map((l) => BULLET + l).join('\n');
  if (list === 'Numbers') return lines.map((l, i) => `${i + 1}. ${l}`).join('\n');
  return lines.join('\n');
}

export type BlockProps = {
  note: Note;
  /** Find in note query. Matching blocks get a soft highlight. */
  find: string;
  focus: string | null;
  autoFocus: string | null;
  onFocus: (blockId: string, itemId?: string) => void;
  onItemSubmit: (blockId: string, itemId: string) => void;
};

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

function TextBlockView({ b, note, find, autoFocus, onFocus }: { b: TextBlock } & BlockProps) {
  const { c } = useTheme();
  const updateBlock = useNotes((s) => s.updateBlock);
  const hit = !!find && b.text.toLowerCase().includes(find.toLowerCase());
  const lines = b.text.split('\n');

  if (b.collapsed) {
    return (
      <Pressable onPress={() => updateBlock(note.id, b.id, { collapsed: false })} accessibilityRole="button" accessibilityLabel="Expand section"
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: hit ? FOUND : 'transparent', borderRadius: 8 }}>
        <Icon name="go" size={20} color="sub" />
        <T w={600} style={{ flex: 1 }}>{lines[0] || 'Section'}</T>
        {lines.length > 1 ? <T size={14} color="sub">{`${lines.length - 1} more`}</T> : null}
      </Pressable>
    );
  }

  const onChange = (text: string) => {
    let next = text;
    // A new line in a list starts with the next marker.
    if (b.list && text.length > b.text.length && text.endsWith('\n')) {
      const count = text.split('\n').length;
      next = text + (b.list === 'Bullets' ? BULLET : b.list === 'Numbers' ? `${count}. ` : '');
    }
    updateBlock(note.id, b.id, { text: next });
  };

  const quote = b.list === 'Quote';
  return (
    <View style={[{ backgroundColor: hit ? FOUND : 'transparent', borderRadius: 8 }, quote && { borderLeftWidth: 3, borderLeftColor: c.tint, paddingLeft: 12 }]}>
      <TextInput value={b.text} onChangeText={onChange} multiline scrollEnabled={false} autoFocus={autoFocus === b.id}
        onFocus={() => onFocus(b.id)} placeholder={note.blocks.length === 1 ? 'Start writing' : undefined} placeholderTextColor={c.sub}
        accessibilityLabel="Note text" style={textInputStyle(b, quote ? c.sub : c.ink)} />
    </View>
  );
}

function CheckRow({ note, blockId, it, first, hit, autoFocus, onFocus, onItemSubmit }: { blockId: string; it: CheckItem; first: boolean; hit: boolean } & Omit<BlockProps, 'find' | 'focus'>) {
  const { c } = useTheme();
  const toggleItem = useNotes((s) => s.toggleItem);
  const setBlocks = useNotes((s) => s.setBlocks);
  const editItem = (patch: Partial<CheckItem> | null) =>
    setBlocks(note.id, (bs) => bs.flatMap((b) => {
      if (b.id !== blockId || b.type !== 'check') return [b];
      const items = patch ? b.items.map((i) => (i.id === it.id ? { ...i, ...patch } : i)) : b.items.filter((i) => i.id !== it.id);
      return items.length ? [{ ...b, items }] : [];
    }));
  return (
    <View style={{ minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line, backgroundColor: hit ? FOUND : 'transparent' }}>
      <Pressable onPress={() => { haptic(); toggleItem(note.id, blockId, it.id); }} accessibilityRole="checkbox" accessibilityState={{ checked: it.done }} accessibilityLabel={it.text || 'Item'}
        hitSlop={9} style={{ width: 26, height: 44, justifyContent: 'center' }}>
        <Check on={it.done} />
      </Pressable>
      <TextInput value={it.text} onChangeText={(text) => editItem({ text })} autoFocus={autoFocus === it.id} onFocus={() => onFocus(blockId, it.id)}
        blurOnSubmit={false} returnKeyType="next" onSubmitEditing={() => onItemSubmit(blockId, it.id)} placeholder="Item" placeholderTextColor={c.sub}
        onKeyPress={(e) => { if (e.nativeEvent.key === 'Backspace' && !it.text) editItem(null); }}
        accessibilityLabel="Checklist item" multiline={false}
        style={{ flex: 1, minWidth: 0, fontFamily: F.regular, fontSize: 17, lineHeight: 22, color: c.ink, padding: 0 }} />
    </View>
  );
}

function CheckBlockView({ b, find, ...p }: { b: Extract<Block, { type: 'check' }> } & BlockProps) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 2 }}>
      {b.items.map((it, i) => (
        <CheckRow key={it.id} blockId={b.id} it={it} first={i === 0} hit={!!find && it.text.toLowerCase().includes(find.toLowerCase())} {...p} />
      ))}
    </View>
  );
}

function TableBlockView({ b, note, find, focus, onFocus }: { b: Extract<Block, { type: 'table' }> } & BlockProps) {
  const { c } = useTheme();
  const updateBlock = useNotes((s) => s.updateBlock);
  const setBlocks = useNotes((s) => s.setBlocks);
  const setCell = (r: number, col: number, v: string) => updateBlock(note.id, b.id, { rows: b.rows.map((row, i) => (i === r ? row.map((x, j) => (j === col ? v : x)) : row)) });
  const cols = b.rows[0]?.length ?? 0;
  const tools: [string, () => void][] = [
    ['Add row', () => updateBlock(note.id, b.id, { rows: [...b.rows, Array(cols).fill('')] })],
    ['Add column', () => updateBlock(note.id, b.id, { rows: b.rows.map((r) => [...r, '']) })],
    ['Remove table', () => setBlocks(note.id, (bs) => bs.filter((x) => x.id !== b.id))],
  ];
  return (
    <View>
      <View style={{ borderTopWidth: 1, borderLeftWidth: 1, borderColor: c.line }}>
        {b.rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {row.map((cell, j) => {
              const hit = !!find && cell.toLowerCase().includes(find.toLowerCase());
              return (
                <TextInput key={j} value={cell} onChangeText={(v) => setCell(r, j, v)} onFocus={() => onFocus(b.id)} multiline scrollEnabled={false}
                  accessibilityLabel={`Row ${r + 1}, column ${j + 1}`}
                  style={{ flex: 1, minWidth: 0, minHeight: 40, paddingVertical: 9, paddingHorizontal: 12, borderRightWidth: 1, borderBottomWidth: 1, borderColor: c.line, fontFamily: r === 0 ? F.semibold : F.regular, fontSize: 15, lineHeight: 20, color: c.ink, backgroundColor: hit ? FOUND : 'transparent', textAlignVertical: 'top' }} />
              );
            })}
          </View>
        ))}
      </View>
      {focus === b.id ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {tools.map(([label, fn]) => (
            <Pressable key={label} onPress={fn} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.fill, justifyContent: 'center' }}>
              <T size={15} w={600}>{label}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Card row used for files, recordings and note links. Canvas: radius 22, padding 12 16, gap 12. */
function AttachRow({ icon, label, info, onPress, onLongPress, hit }: { icon: React.ReactNode; label: string; info?: string; onPress?: () => void; onLongPress?: () => void; hit?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityHint="Long press to remove"
      style={({ pressed }) => ({ backgroundColor: hit ? FOUND : c.card, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 16, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
      {icon}
      <T style={{ flex: 1 }}>{label}</T>
      {info ? <T size={15} color="sub">{info}</T> : null}
    </Pressable>
  );
}

function askRemove(note: Note, blockId: string, what: string) {
  const remove = () => useNotes.getState().setBlocks(note.id, (bs) => bs.filter((b) => b.id !== blockId));
  if (Platform.OS === 'web') { remove(); return; }
  Alert.alert(`Remove ${what}?`, undefined, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: remove }]);
}

function AudioBlockView({ b, note }: { b: Extract<Block, { type: 'audio' }>; note: Note }) {
  const { c } = useTheme();
  const player = useAudioPlayer(b.uri);
  const st = useAudioPlayerStatus(player);
  const toggle = () => {
    if (st.playing) player.pause();
    else {
      if (st.didJustFinish || (st.duration > 0 && st.currentTime >= st.duration - 0.1)) player.seekTo(0);
      player.play();
    }
  };
  const secs = Math.round(st.playing ? st.currentTime : b.secs);
  return (
    <AttachRow
      icon={<View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={st.playing ? '<path d="M9 6v12M15 6v12"/>' : '<path d="M8 5.5l10 6.5-10 6.5z"/>'} size={18} />
      </View>}
      label={st.playing ? 'Playing' : 'Recording'} info={`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}
      onPress={toggle} onLongPress={() => askRemove(note, b.id, 'this recording')} />
  );
}

export function BlockView(p: BlockProps & { b: Block }) {
  const { b, note, find } = p;
  const notes = useNotes((s) => s.notes);
  const hit = (s: string) => !!find && s.toLowerCase().includes(find.toLowerCase());
  switch (b.type) {
    case 'text': return <TextBlockView {...p} b={b} />;
    case 'check': return <CheckBlockView {...p} b={b} />;
    case 'table': return <TableBlockView {...p} b={b} />;
    case 'file':
      return (
        <AttachRow icon={<Icon name="doc" size={22} />} label={b.name} info={b.info} hit={hit(b.name)}
          onPress={b.uri ? () => Linking.openURL(b.uri).catch(() => Alert.alert('Open it from your Files app', 'This phone has no app set to open this file here.')) : undefined}
          onLongPress={() => askRemove(note, b.id, 'this file')} />
      );
    case 'image':
      return (
        <Pressable onLongPress={() => askRemove(note, b.id, 'this photo')} accessibilityRole="image" accessibilityLabel={b.caption || 'Photo'} accessibilityHint="Long press to remove">
          <Image source={{ uri: b.uri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 22 }} contentFit="cover" />
          {b.caption ? <T size={14} lh={19} color="sub" style={{ marginTop: 6, backgroundColor: hit(b.caption) ? FOUND : 'transparent' }}>{b.caption}</T> : null}
        </Pressable>
      );
    case 'audio': return <AudioBlockView b={b} note={note} />;
    case 'link': {
      const target = notes.find((n) => n.id === b.noteId && !n.deletedAt);
      return (
        <AttachRow icon={<Icon d='<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>' size={22} />}
          label={target ? titleOf(target) : 'Deleted note'} info="Note" onPress={target ? () => openNote(target) : undefined}
          onLongPress={() => askRemove(note, b.id, 'this link')} />
      );
    }
  }
}

/** Sketch preview inside a note. Opens the canvas. */
export function SketchBlock({ note, onPress }: { note: Note; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Open sketch"
      style={{ backgroundColor: '#ffffff', borderRadius: 22, overflow: 'hidden', height: 200, alignItems: 'center' }}>
      <SketchView strokes={note.sketch ?? []} width={128} height={200} />
    </Pressable>
  );
}

export const MARKS: Mark[] = ['Bold', 'Italic', 'Underline', 'Strike', 'Highlight'];
