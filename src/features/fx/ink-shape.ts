/** An SVG path for a hand-drawn underline `w` wide. `pass` 1 sits lower and wobbles the other way. */
export function scribble(w: number, pass: 0 | 1): string {
  const y = pass ? 10 : 6;
  const up = pass ? 2.5 : -2.5;
  const steps = Math.max(3, Math.round(w / 30));
  let d = `M 2 ${y}`;
  for (let i = 1; i <= steps; i++) {
    const x = 2 + ((w - 4) * i) / steps;
    const px = 2 + ((w - 4) * (i - 0.5)) / steps;
    d += ` Q ${px.toFixed(1)} ${y + (i % 2 ? up : -up)} ${x.toFixed(1)} ${y}`;
  }
  return d;
}
