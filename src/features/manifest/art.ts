/** Placeholder drawings from the artboards (viewBox 0 0 120 120). The user's own photos replace them. */
export const ART = {
  shoe: '<path d="M14 64c10 5 18 1 23-9l8-5 25 21c9 6 34 4 37 17v5H14z" fill="#fafafa" stroke="#c4c4c9" stroke-width="1.500"/><path d="M12 91h96v5a4 4 0 01-4 4H16a4 4 0 01-4-4z" fill="#d8d3c8"/><path d="M47 62l7-5M54 68l7-5M61 74l7-5" stroke="#8a8a90" stroke-width="2"/><path d="M14 66v22h17c2-9 0-16-6-21z" fill="#b9773f"/>',
  mountain: '<circle cx="86" cy="34" r="14" fill="#ff6a13"/><path d="M-4 124L58 44l64 80z" fill="#6b4eff"/><path d="M58 44l-15 19 9-3 6 7 7-7 8 3z" fill="#ffffff"/>',
  house: '<path d="M24 64l36-30 36 30v44H24z" fill="#ff9fd0"/><path d="M18 66l42-36 42 36" fill="none" stroke="#1d1d1f" stroke-width="6" stroke-linejoin="round"/><rect x="50" y="78" width="20" height="30" fill="#1d1d1f"/><rect x="74" y="72" width="14" height="14" fill="#9adcff"/>',
  family: '<circle cx="44" cy="46" r="14" fill="#34435a"/><circle cx="76" cy="46" r="14" fill="#b9773f"/><path d="M22 104c0-22 10-34 22-34s22 12 22 34zM54 104c0-22 10-34 22-34s22 12 22 34z" fill="#c8371e"/>',
  laptop: '<rect x="22" y="26" width="76" height="52" rx="5" fill="#2b2b30"/><rect x="27" y="31" width="66" height="42" rx="2" fill="#9fd3ff"/><path d="M10 82h100l-7 10H17z" fill="#c9c9cf"/>',
  plant: '<path d="M40 80h40l-6 30H46z" fill="#b9773f"/><path d="M60 80c0-20-14-32-26-34M60 80c0-24 8-40 22-46M60 80V40" stroke="#2f8f4e" stroke-width="6" fill="none" stroke-linecap="round"/>',
} as const;

export type ArtKey = keyof typeof ART;

/** Tile backgrounds behind pictures, in artboard order. */
export const TILE_BG = ['#ffd6e7', '#e2f0e8', '#fff1bd', '#dfeefa', '#ffe7d6', '#ddf1e6'] as const;
