/** Schemes Betterish ever hands to `Linking.openURL` for a link built from data a person typed or imported. */
const ALLOWED = new Set(['https:', 'http:', 'tel:', 'mailto:']);

/**
 * The url when it is safe to open, else null. Only https, http, tel and mailto pass. No javascript:,
 * intent:, file:, content:, data: or market: links, and no control characters that hide a scheme.
 */
export function safeUrl(url: string): string | null {
  const t = url.trim();
  if (!t || /[\u0000-\u001f\u007f\s]/.test(t.replace(/%20/g, ''))) return null;
  const m = /^([a-z][a-z0-9+.-]*:)/i.exec(t);
  if (!m || !ALLOWED.has(m[1].toLowerCase())) return null;
  return t;
}

/** A `tel:` link from a phone number: digits and a leading plus only. Null when no digit is left. */
export function telUrl(phone: string): string | null {
  const t = phone.trim();
  const digits = t.replace(/\D/g, '');
  if (!digits) return null;
  return `tel:${t.startsWith('+') ? '+' : ''}${digits}`;
}
