import * as LocalAuthentication from 'expo-local-authentication';
import { type ReactNode } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { go } from '@/lib/routes';
import { F, HERO, ON_HERO, useTheme } from '@/theme';
import { Icon, T, type RowSpec } from '@/ui';
import { isSketchOnly, subOf, titleOf, whenLabel } from './format';
import type { FolderColor, Note } from './store';

export const FOLDER_BG: Record<FolderColor, string> = { lime: HERO.lime, lav: HERO.lav, pink: HERO.pink, yellow: HERO.yellow };
const TILE_ORDER = [HERO.lime, HERO.lav, HERO.pink, HERO.yellow];
export const tileBg = (i: number) => TILE_ORDER[i % TILE_ORDER.length];

/** Locked notes opened since the app started. Cleared when the app restarts. */
export const unlocked = new Set<string>();

/** Fingerprint, face or phone PIN. Phones with no lock set up open straight away. */
export async function unlock(reason = 'Open locked note') {
  if (Platform.OS === 'web') return true;
  const enrolled = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (!enrolled && level === LocalAuthentication.SecurityLevel.NONE) return true;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason });
  return r.success;
}

/** Open a note: sketches open on the canvas, locked notes ask for a fingerprint first. */
export async function openNote(n: Note) {
  if (n.locked && !unlocked.has(n.id)) {
    if (!(await unlock())) return;
    unlocked.add(n.id);
  }
  go(isSketchOnly(n) ? 'NoteDraw' : 'NoteEdit', { id: n.id });
}

/** A list row for a note, as on NoteList. */
export function noteRow(n: Note, onPress?: () => void): RowSpec {
  const lead = n.pinned ? 'pin' : n.locked ? 'lock' : isSketchOnly(n) ? 'draw' : undefined;
  return { key: n.id, lead, title: titleOf(n), sub: subOf(n), trail: whenLabel(n.updatedAt), to: 'NoteEdit', onPress: onPress ?? (() => openNote(n)) };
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
        <Pressable onPress={() => onChange('')} accessibilityLabel="Clear search" style={{ width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' }}>
          <Icon d='<path d="M7 7l10 10M17 7L7 17"/>' size={20} color="sub" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Folder tile on Notes. Canvas: 100 high, radius 24, padding 14 16. */
export function FolderTile({ name, count, bg, onPress }: { name: string; count: number; bg: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}, ${count} notes`}
      style={({ pressed }) => ({ backgroundColor: bg, borderRadius: 24, height: 100, paddingVertical: 14, paddingHorizontal: 16, justifyContent: 'space-between', opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Icon name="folder" color={ON_HERO} />
        <T color={ON_HERO}>{String(count)}</T>
      </View>
      <T size={19} lh={24} w={700} color={ON_HERO}>{name}</T>
    </Pressable>
  );
}

/** Gallery tile on NoteList. Canvas: 138 high, radius 24, padding 16. */
export function NoteTile({ n, bg, onPress }: { n: Note; bg: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress ?? (() => openNote(n))} accessibilityRole="button"
      style={({ pressed }) => ({ backgroundColor: bg, borderRadius: 24, height: 138, padding: 16, overflow: 'hidden', opacity: pressed ? 0.8 : 1 })}>
      <T size={19} lh={23} w={700} color={ON_HERO}>{titleOf(n)}</T>
      <T size={15} lh={20} color={ON_HERO} style={{ marginTop: 6 }}>{subOf(n, true)}</T>
    </Pressable>
  );
}

/** Floating sheet over the editor. Canvas: left/right 12, radius 28, padding 18, heavy shadow. */
export function Sheet({ title, children, bottom = 92 }: { title: string; children: ReactNode; bottom?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ position: 'absolute', left: 12, right: 12, bottom, backgroundColor: c.card, borderRadius: 28, padding: 18, shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 16 }}>
      <T size={19} lh={24} w={700} style={{ marginBottom: 12 }}>{title}</T>
      {children}
    </View>
  );
}

/** Tappable chip inside a sheet. `on` shows a toggled mark. */
export function SheetChip({ label, onPress, on }: { label: string; onPress: () => void; on?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={on != null ? { selected: on } : undefined}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? c.ink : c.fill, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T size={15} w={600} color={on ? c.onink : c.ink}>{label}</T>
    </Pressable>
  );
}

export function ChipWrap({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}
