/** Mix a hex color toward white (amount > 0) or black (amount < 0). Returns #rrggbb. */
export function shade(hex: string, amount: number): string {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h.slice(0, 6), 16);
  const to = amount >= 0 ? 255 : 0;
  const k = Math.min(1, Math.abs(amount));
  const ch = (shift: number) => {
    const v = (n >> shift) & 255;
    return Math.round(v + (to - v) * k).toString(16).padStart(2, '0');
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}
