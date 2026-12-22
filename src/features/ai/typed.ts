/** How much of an answer is on screen `ticks` steps in. Whole words, faster for long answers, done in about four seconds at most. */
export function typedSoFar(text: string, ticks: number): string {
  const step = Math.max(2, Math.ceil(text.length / 130));
  const end = ticks * step;
  if (end >= text.length) return text;
  const space = text.indexOf(' ', end);
  return space < 0 ? text : text.slice(0, space);
}
