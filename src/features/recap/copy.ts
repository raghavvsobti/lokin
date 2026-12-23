import type { RecapSnapshot } from './store';

/** A ready prompt for any AI agent. First names are replaced when `hideNames` is true. */
export function copyText(s: RecapSnapshot, names: readonly string[], hideNames: boolean): string {
  const unit = s.period === 'Week' ? 'week' : 'month';
  const lines = [
    `Here is my ${unit}ly recap from Betterish (${s.range}).`,
    `${s.big} ${s.sub}`,
    ...(s.tiles.length ? [`Key numbers: ${s.tiles.map((x) => `${x.n} ${x.t}`).join(', ')}.`] : []),
    ...(s.moves?.length ? [`Versus last ${unit}:`, ...s.moves.map((x) => `- ${x.t} ${x.n}. ${x.s}`)] : []),
    ...(s.wins?.length ? ['Went well:', ...s.wins.map((x) => `- ${x.t}: ${x.s}`)] : []),
    'Take care:', ...s.care.map((x) => `- ${x.t}: ${x.s}`),
    'Focus next:', ...s.focus.map((x) => `- ${x.t}: ${x.s}`),
    `Give me a short pep talk and a simple plan for the next ${unit}.`,
  ];
  let text = lines.join('\n');
  if (hideNames) for (const n of names) if (n) text = text.split(n).join('a friend');
  return text;
}
