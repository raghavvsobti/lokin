/** A name as the person typed it, cleaned: control characters and line breaks flattened, trimmed. */
export function cleanName(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\r\n\t]+/g, ' ').replace(/[\u0000-\u001f\u007f-\u009f]/g, '').replace(/\s+/g, ' ').trim();
}

/** Why a name cannot be used, or null when it is fine. 1 to 40 characters, an emoji counts as one. */
export function nameError(text: string): string | null {
  const len = Array.from(cleanName(text)).length;
  if (len < 1) return 'Add a name to start.';
  if (len > 40) return 'Keep it to 40 characters.';
  return null;
}
