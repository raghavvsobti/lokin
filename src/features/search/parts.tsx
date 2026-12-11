import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, Press, T } from '@/ui';
import type { IconName } from '@/ui/icon';
import { highlight } from './logic';

/** A title with the part that matched in bold. Wraps, never cuts. */
export function Marked({ text, q, size = 17, lh = 22 }: { text: string; q: string; size?: number; lh?: number }) {
  const parts = highlight(text, q);
  return (
    <T size={size} lh={lh} accessibilityLabel={text}>
      {parts.map((p, i) => (p.hit ? <T key={i} size={size} lh={lh} w={800}>{p.text}</T> : p.text))}
    </T>
  );
}

/** One result row: icon, title, one line under it, and a chevron. At least 50 high, grows with a big font. */
export function ResultRow({ icon, title, sub, q, first, onPress, label }: { icon: IconName; title: string; sub: string; q: string; first: boolean; onPress: () => void; label: string }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="link" accessibilityLabel={label} to={0.98}
      style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {q ? <Marked text={title} q={q} /> : <T lh={22}>{title}</T>}
        {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
      </View>
      <Icon name="go" size={18} color="sub" />
    </Press>
  );
}

/** The "Show all N" row at the foot of a group. */
export function MoreRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="button" to={0.98} style={{ minHeight: 50, paddingVertical: 8, justifyContent: 'center', borderTopWidth: 1, borderTopColor: c.line }}>
      <T w={600}>{label}</T>
    </Press>
  );
}

/** A tappable pill for the quick screens under an empty search. */
export function QuickChip({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="link" accessibilityLabel={`Open ${label}`} to={0.94}
      style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 22, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line, justifyContent: 'center' }}>
      <T size={15} w={600}>{label}</T>
    </Press>
  );
}

export function Pad({ children }: { children: ReactNode }) {
  return <View style={{ gap: 12 }}>{children}</View>;
}
