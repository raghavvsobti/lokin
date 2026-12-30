/**
 * Who a call or text belongs to. The same rules run in Kotlin (modules/betterish-talk, Talk.kt) while Betterish
 * is closed, so keep the two in step.
 */
export type RosterRow = { id: string; name: string; names: string[]; phones: string[] };

/** Lower case, letters and digits only, single spaces. */
export function norm(s: string | null | undefined): string {
  if (!s) return '';
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export const digits = (s: string | null | undefined): string => (s ?? '').replace(/\D/g, '');
/** The last 9 digits, so "+971 50 123 4567" and "050 123 4567" are the same number. */
export const last9 = (s: string | null | undefined): string => digits(s).slice(-9);
/** A name that is only a phone number, as WhatsApp shows unsaved people. */
export const isNumber = (s: string | null | undefined): boolean => { const t = (s ?? '').replace(/[\s+().-]/g, ''); return t.length >= 7 && /^\d+$/.test(t); };

/** Squad people as the matcher sees them. `contactNames` maps a phone's last 9 digits to the name saved in contacts. */
export function buildRoster(people: { id: string; name: string; callAs?: string; phone?: string; phones?: string[] }[], contactNames: Record<string, string> = {}): RosterRow[] {
  return people.map((p) => {
    const phones = [...new Set([p.phone, ...(p.phones ?? [])].map(last9).filter((x) => x.length >= 7))];
    const names = [p.name, p.callAs, ...phones.map((x) => contactNames[x])].map(norm).filter(Boolean);
    return { id: p.id, name: p.name, names: [...new Set(names)], phones };
  });
}

/** The Squad person a name or number belongs to, or null. A number wins; then an exact name; then one unique first-name match. */
export function match(rows: RosterRow[], name: string | null | undefined, phone?: string | null): RosterRow | null {
  const p = last9(phone ?? (isNumber(name) ? name : null));
  if (p.length >= 7) { const r = rows.find((x) => x.phones.includes(p)); if (r) return r; }
  if (isNumber(name)) return null;
  const n = norm(name);
  if (!n) return null;
  const exact = rows.find((x) => x.names.includes(n));
  if (exact) return exact;
  const near = rows.filter((x) => x.names.some((a) => a && (n.startsWith(`${a} `) || a.startsWith(`${n} `))));
  return near.length === 1 ? near[0] : null;
}

/** One key per contact for "Add to Squad?". Same as `Talk.suggestKey`. */
export const suggestKey = (name: string | null | undefined, phone?: string | null): string => { const p = last9(phone); return p.length >= 7 ? `p:${p}` : `n:${norm(name)}`; };

/** "45 sec", "14 min", "1 h 5 min". */
export function talkLength(sec: number): string {
  if (sec < 60) return `${Math.round(sec)} sec`;
  if (sec < 3600) return `${Math.floor((sec + 30) / 60)} min`;
  const h = Math.floor(sec / 3600);
  const m = Math.floor(((sec % 3600) + 30) / 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}
