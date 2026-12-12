import { Field, Hero, T } from '@/ui';

/**
 * The name card for titles that can be long ("Take out the laundry"). Same look as the kit's
 * NameCard, but the input grows to fit its text instead of capping at one line.
 */
export function NameBox({ label, value, onChangeText, placeholder, bg, size = 26 }: { label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; bg: string; size?: number }) {
  return (
    <Hero bg={bg} pad={0} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={size} lh={Math.round(size * 1.25)} multiline accessibilityLabel={label} style={{ minHeight: Math.round(size * 1.25) }} />
    </Hero>
  );
}
