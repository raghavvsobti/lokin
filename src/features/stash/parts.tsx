/** Small building blocks shared by the Stash screens (wardrobe, lists, vault). */
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { type ReactNode } from 'react';
import { Alert, Platform, Pressable, Share, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { Card, Check, Field, Icon, T, type IconName } from '@/ui';

/* ---------- device helpers ---------- */

export function tick() {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function say(title: string, body: string) {
  if (Platform.OS === 'web') globalThis.alert?.(`${title}\n${body}`);
  else Alert.alert(title, body);
}

/** Opens the camera. Returns the photo uri, or null when cancelled or not allowed. */
export async function takePhoto(): Promise<string | null> {
  if (Platform.OS !== 'web') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      say('Camera is off', 'Allow camera access for lokin in your phone settings.');
      return null;
    }
  }
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
  return r.canceled ? null : r.assets[0]?.uri ?? null;
}

/** Opens the photo library. Returns the picked uris (empty when cancelled). */
export async function pickPhotos(limit = 1): Promise<string[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: limit > 1, selectionLimit: limit });
  return r.canceled ? [] : r.assets.map((a) => a.uri);
}

/** System share sheet with plain text. Falls back to a message where sharing is missing (some browsers). */
export async function shareText(title: string, message: string) {
  try {
    await Share.share({ title, message });
    return true;
  } catch {
    say('Could not share', 'Sharing is not available here.');
    return false;
  }
}

/* ---------- rows ---------- */

const rowStyle = (first: boolean, line: string): ViewStyle => ({ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: line });

/**
 * A settings-like row inside a `RowsCard`: title left, grey value right.
 * Tap runs `onPress` (cycle a value, open a picker). `chevron` adds the arrow.
 */
export function ValueRow({ title, value, onPress, icon, first, chevron, bold, children }: { title: string; value?: string; onPress?: () => void; icon?: IconName; first?: boolean; chevron?: boolean; bold?: boolean; children?: ReactNode }) {
  const { c } = useTheme();
  const inner = (
    <>
      {icon ? <Icon name={icon} size={22} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}><T lh={22}>{title}</T></View>
      {children ?? (value ? <View style={{ maxWidth: '55%' }}><T size={15} lh={20} w={bold ? 600 : 400} color={bold ? 'ink' : 'sub'} style={{ textAlign: 'right' }}>{value}</T></View> : null)}
      {chevron ? <Icon name="go" size={18} color="sub" /> : null}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={value ? `${title}, ${value}` : title} style={({ pressed }) => [rowStyle(!!first, c.line), pressed && { opacity: 0.6 }]}>{inner}</Pressable>
  ) : (
    <View style={rowStyle(!!first, c.line)}>{inner}</View>
  );
}

/** Row with an inline text input on the right (Brand, Note, Link). */
export function InputRow({ title, value, onChangeText, placeholder, first }: { title: string; value: string; onChangeText: (s: string) => void; placeholder: string; first?: boolean }) {
  return (
    <ValueRow title={title} first={first}>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={15} lh={20} accessibilityLabel={title}
        style={{ maxWidth: '55%', minWidth: 90, textAlign: 'right', paddingVertical: 12, marginVertical: -4 }} />
    </ValueRow>
  );
}

/** Card for rows: canvas `group()` padding 2 16. */
export function RowsCard({ children }: { children: ReactNode }) {
  return <Card padH={16} padV={2}>{children}</Card>;
}

/** Next value in a list, wrapping round. */
export function cycle<V>(list: readonly V[], v: V): V {
  return list[(list.indexOf(v) + 1) % list.length];
}

/* ---------- inputs ---------- */

/** Card with a label over a big text input. Canvas `namec()` with its exact size and line height. */
export function NameField({ label, value, onChangeText, placeholder, size = 22, lh = 32, lines = 1 }: { label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; size?: number; lh?: number; lines?: number }) {
  return (
    <Card padH={20} padV={16}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={size} lh={lh} multiline accessibilityLabel={label} style={{ minHeight: lh * lines }} />
    </Card>
  );
}

/* ---------- checks ---------- */

export type CheckRow = { key: string; title: string; sub?: string; extra?: string; on: boolean; onPress: () => void; onLongPress?: () => void };

/** Canvas `checks()` with long press support (remove an item). */
export function CheckList({ rows, minH = 52 }: { rows: CheckRow[]; minH?: number }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2}>
      {rows.map((r, i) => (
        <Pressable key={r.key} onPress={r.onPress} onLongPress={r.onLongPress} accessibilityRole="checkbox" accessibilityState={{ checked: r.on }}
          style={{ minHeight: minH, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
          <Check on={r.on} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22}>{r.title}</T>
            {r.sub ? <T size={14} lh={19} color="sub">{r.sub}</T> : null}
          </View>
          {r.extra ? <T size={15} color="sub">{r.extra}</T> : null}
        </Pressable>
      ))}
    </Card>
  );
}

/* ---------- photo tiles ---------- */

/**
 * Square selectable tile with the canvas check badge (26 round, tint fill)
 * and a 3px tint ring when picked.
 */
export function PickTile({ on, onPress, label, bg, children, style }: { on: boolean; onPress: () => void; label: string; bg: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }}
      style={[{ aspectRatio: 1, borderRadius: 16, backgroundColor: bg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {children}
      {on ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 16, borderWidth: 3, borderColor: c.tint }} /> : null}
      {on ? (
        <View style={{ position: 'absolute', right: 6, top: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={18} color={dark ? '#1d1d1f' : '#ffffff'} sw={2.4} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** Two buttons side by side, as the canvas draws them (flex 1 each, gap 8). */
export function BtnRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 8 }}>{children}</View>;
}
