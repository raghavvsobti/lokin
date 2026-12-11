/** A small, stable crooked angle per note so the cards look pinned by hand. */
export function tiltOf(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const steps = [-1.5, -1, -0.5, 0.5, 1, 1.5];
  return `${steps[Math.abs(h) % steps.length]}deg`;
}
