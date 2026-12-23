import { live } from '@/lib/record';
import type { ShopItem } from './store';

/** A link the user typed. Empty is fine. `https://` alone or anything without a host is refused. */
export function cleanLink(text: string): { link: string; error: string | null } {
  const t = text.trim().split('\n')[0].trim();
  if (!t) return { link: '', error: null };
  const withScheme = /^https?:\/\//i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(t) ? `https://${t}` : t;
  try {
    const u = new URL(withScheme);
    if ((u.protocol === 'http:' || u.protocol === 'https:') && /^[^.]+\.[^.]+/.test(u.hostname)) return { link: u.toString(), error: null };
  } catch {
    // falls through
  }
  return { link: '', error: 'That link does not look right.' };
}

/** Only the first line of a paste. */
export const firstLine = (s: string): string => s.split(/\r?\n/)[0] ?? '';

/** The shopping list as text, ticked items left out. */
export function shopText(items: readonly ShopItem[]): string {
  const open = live(items).filter((i) => !i.done);
  const lines = open.map((i) => `- ${i.name}${i.qty > 1 ? ` x${i.qty}` : ''}${i.note ? ` (${i.note})` : ''}`);
  return ['Betterish shopping list', ...lines].join('\n');
}

/** Earlier names that start with what is typed, newest first, at most 3. */
export function nameSuggestions(typed: string, names: readonly string[]): string[] {
  const q = typed.trim().toLowerCase();
  if (!q) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of names) {
    const k = n.toLowerCase();
    if (k.startsWith(q) && k !== q && !seen.has(k)) {
      seen.add(k);
      out.push(n);
      if (out.length === 3) break;
    }
  }
  return out;
}
