/**
 * One small drawing per town for the postcard shelf. All original: flat shapes on a 120 by 80 card,
 * no copied art and no real logos. A town is a sky, a sun or moon, some ground and one landmark.
 */

type Look = { sky: [string, string]; sun: string | null; ground: string; mark: Mark; accent: string; ink?: string };
type Mark = 'towers' | 'dhow' | 'gate' | 'palms' | 'lighthouse' | 'temple' | 'garden' | 'roofs' | 'bridge' | 'tower' | 'sails' | 'peaks' | 'crater' | 'blocks' | 'peak' | 'flat' | 'minaret' | 'tram' | 'arches' | 'domes' | 'stupa' | 'terraces' | 'lake';

const LOOKS: Record<string, Look> = {
  dubai: { sky: ['#ffd9a0', '#fff1d6'], sun: '#ffb347', ground: '#e8c58a', mark: 'towers', accent: '#5b8fb9' },
  muscat: { sky: ['#f9d7b5', '#fdeedb'], sun: '#f08a4b', ground: '#c9a27a', mark: 'dhow', accent: '#2f6f8f' },
  mumbai: { sky: ['#bfe0f5', '#e7f3fb'], sun: '#ffd447', ground: '#7fb7c9', mark: 'gate', accent: '#c98b4b' },
  goa: { sky: ['#9bd8ff', '#ffe9b8'], sun: '#ff9f43', ground: '#f3d9a0', mark: 'palms', accent: '#3e8e5a' },
  colombo: { sky: ['#a7dcf0', '#e1f4fa'], sun: '#ffd447', ground: '#4e9fb3', mark: 'lighthouse', accent: '#d9483b' },
  bali: { sky: ['#cdeed1', '#f4fbe6'], sun: '#ffd447', ground: '#6fb36b', mark: 'terraces', accent: '#8a6a4a' },
  singapore: { sky: ['#b9e3f7', '#eaf7fc'], sun: '#ffd447', ground: '#79c18a', mark: 'garden', accent: '#3d7f9a' },
  bangkok: { sky: ['#ffd1b3', '#fff0dd'], sun: '#ff7f50', ground: '#c9b27a', mark: 'temple', accent: '#e0a526' },
  hanoi: { sky: ['#d8e8d0', '#f3f6e8'], sun: '#fff3b0', ground: '#7fa77f', mark: 'lake', accent: '#c9492f' },
  tokyo: { sky: ['#f6c4d4', '#fde9ef'], sun: '#ff6b6b', ground: '#9fb1c4', mark: 'tower', accent: '#e4572e' },
  seoul: { sky: ['#bfe4d6', '#eaf7f0'], sun: '#ffd447', ground: '#5f9e78', mark: 'roofs', accent: '#8f5a3c' },
  sydney: { sky: ['#8fd0f5', '#e3f4fd'], sun: '#ffd447', ground: '#2f8fb8', mark: 'sails', accent: '#fbf8f1' },
  queenstown: { sky: ['#a9c9ee', '#e5eefa'], sun: '#fff3b0', ground: '#3f79a8', mark: 'peaks', accent: '#ffffff' },
  honolulu: { sky: ['#8fdcf0', '#e4f8fb'], sun: '#ffb347', ground: '#f0d596', mark: 'crater', accent: '#4a9d5b' },
  sanfrancisco: { sky: ['#cfd6e0', '#eef0f4'], sun: null, ground: '#6e8fb0', mark: 'bridge', accent: '#d9553b' },
  newyork: { sky: ['#c3c9f2', '#eceefb'], sun: '#ffe08a', ground: '#7a7f9a', mark: 'blocks', accent: '#ffd447' },
  rio: { sky: ['#8fe0d2', '#e1f8f2'], sun: '#ffd447', ground: '#f3d08a', mark: 'peak', accent: '#3d9a63' },
  capetown: { sky: ['#9ed0f2', '#e6f3fc'], sun: '#ffd447', ground: '#4e8f6a', mark: 'flat', accent: '#ffffff' },
  marrakech: { sky: ['#fbd2b4', '#fde9d8'], sun: '#f08a4b', ground: '#d98f6e', mark: 'minaret', accent: '#b5533c' },
  lisbon: { sky: ['#f9e3a8', '#fdf3d3'], sun: '#ff9f43', ground: '#c8a27a', mark: 'tram', accent: '#f2b632' },
  paris: { sky: ['#d3d6e8', '#f0f1f8'], sun: null, ground: '#9fa3b8', mark: 'tower', accent: '#5a5f7a' },
  rome: { sky: ['#f9d8b0', '#fdeed9'], sun: '#ff9f43', ground: '#d2a97e', mark: 'arches', accent: '#a86f48' },
  istanbul: { sky: ['#bcd9f0', '#e8f2fa'], sun: '#ffd447', ground: '#3f86b0', mark: 'domes', accent: '#c8895a' },
  kathmandu: { sky: ['#b5d6f2', '#e8f2fb'], sun: '#fff3b0', ground: '#8aa86a', mark: 'stupa', accent: '#ffffff' },
};

const INK = '#17140f';
const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const poly = (pts: string, fill: string) => `<polygon points="${pts}" fill="${fill}"/>`;
const circ = (cx: number, cy: number, r: number, fill: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const arc = (x: number, y: number, w: number, h: number, fill: string) => `<path d="M${x} ${y}a${w / 2} ${h} 0 0 1 ${w} 0z" fill="${fill}"/>`;

/** The landmark, drawn on the ground line at y = 56. Dark body, accent trim. */
function mark(kind: Mark, a: string): string {
  const d = '#2c3446';
  switch (kind) {
    case 'towers': return rect(30, 22, 8, 34, d) + rect(40, 34, 10, 22, '#3b4560') + poly('62,56 66,14 70,56', d) + rect(74, 30, 12, 26, '#3b4560') + rect(88, 40, 10, 16, d) + rect(63, 16, 6, 4, a);
    case 'dhow': return poly('26,52 94,52 84,60 36,60', '#7a4a2a') + rect(58, 20, 3, 32, d) + poly('61,22 61,48 88,48', '#fbf8f1') + poly('58,26 58,48 36,48', a);
    case 'gate': return rect(34, 30, 8, 26, '#b98c5a') + rect(78, 30, 8, 26, '#b98c5a') + rect(34, 24, 52, 8, '#c9a06a') + arc(46, 56, 28, 26, '#e9d3a8') + rect(56, 18, 8, 8, a) + circ(60, 16, 4, a);
    case 'palms': return `<path d="M40 56 Q42 38 46 26" stroke="#7a4a2a" stroke-width="3" fill="none"/>` + poly('46,26 30,30 38,24', a) + poly('46,26 62,30 54,23', a) + poly('46,26 40,14 48,20', a) + `<path d="M84 56 Q82 42 80 32" stroke="#7a4a2a" stroke-width="3" fill="none"/>` + poly('80,32 68,36 74,30', a) + poly('80,32 94,35 88,29', a) + rect(58, 50, 20, 6, '#e5573f', 3);
    case 'lighthouse': return poly('52,56 56,22 64,22 68,56', '#fbf8f1') + rect(54, 34, 12, 5, a) + rect(55, 46, 10, 5, a) + rect(53, 16, 14, 7, d) + poly('53,16 60,8 67,16', a);
    case 'temple': return rect(40, 40, 40, 16, '#b88a3e') + poly('34,40 60,24 86,40', a) + poly('44,26 60,10 76,26', '#e0a526') + rect(57, 44, 6, 12, d) + rect(59, 4, 2, 8, a);
    case 'garden': return rect(36, 26, 3, 30, '#6b7a8f') + rect(60, 22, 3, 34, '#6b7a8f') + rect(84, 26, 3, 30, '#6b7a8f') + arc(28, 28, 20, 14, a) + arc(52, 24, 20, 14, '#58a86f') + arc(76, 28, 20, 14, a) + rect(44, 36, 36, 4, '#fbf8f1');
    case 'roofs': return rect(40, 38, 40, 18, '#e9d3a8') + `<path d="M32 38Q60 26 88 38Q60 32 32 38z" fill="${d}"/>` + rect(46, 44, 6, 12, a) + rect(68, 44, 6, 12, a) + `<path d="M44 30Q60 18 76 30Q60 24 44 30z" fill="${d}"/>`;
    case 'bridge': return rect(22, 46, 76, 5, a) + rect(36, 18, 4, 38, a) + rect(80, 18, 4, 38, a) + `<path d="M22 46Q38 24 38 20M38 20Q60 44 82 20M82 20Q82 24 98 46" stroke="${a}" stroke-width="2" fill="none"/>` + rect(46, 29, 1.5, 17, a) + rect(58, 36, 1.5, 10, a) + rect(70, 29, 1.5, 17, a);
    case 'tower': return poly('50,56 58,26 62,26 70,56', a) + poly('56,26 60,8 64,26', a) + rect(50, 36, 20, 3, '#fbf8f1') + rect(54, 24, 12, 3, '#fbf8f1');
    case 'sails': return arc(32, 52, 24, 26, '#fbf8f1') + arc(52, 52, 26, 34, '#f1ece0') + arc(74, 52, 22, 22, '#fbf8f1') + rect(28, 52, 70, 5, '#8a6a4a');
    case 'peaks': return poly('22,56 46,18 70,56', '#6f8fb5') + poly('46,18 38,32 46,28 54,34', '#ffffff') + poly('54,56 78,26 102,56', '#8aa6c5') + poly('78,26 72,36 78,33 84,37', '#ffffff');
    case 'crater': return poly('24,56 52,24 66,24 96,56', '#5f8a5a') + poly('52,24 59,32 66,24', '#3f6a40') + `<path d="M26 56Q40 42 56 56" fill="none"/>` + rect(86, 36, 2.5, 20, '#7a4a2a') + poly('87,36 76,40 82,34', a) + poly('87,36 98,40 92,34', a);
    case 'blocks': return rect(28, 28, 14, 28, '#4a4f72') + rect(44, 14, 14, 42, '#3b4060') + poly('58,56 58,24 70,18 70,56', '#555b84') + rect(72, 32, 14, 24, '#4a4f72') + rect(88, 40, 10, 16, '#3b4060') + [32, 48, 76, 62].map((x, i) => rect(x, 22 + (i % 2) * 14, 3, 3, a)).join('') + rect(47, 20, 3, 3, a) + rect(52, 28, 3, 3, a);
    case 'peak': return poly('44,56 56,14 68,56', '#4a8f5b') + rect(55, 10, 2, 8, '#fbf8f1') + poly('20,56 34,38 48,56', '#6aa874') + poly('72,56 88,36 104,56', '#6aa874') + rect(26, 52, 68, 4, a);
    case 'flat': return poly('20,56 28,22 94,22 100,56', '#6d7f93') + rect(28, 18, 66, 5, '#fbf8f1') + `<path d="M28 18Q40 12 54 16Q70 11 94 18z" fill="#ffffff" opacity=".9"/>`;
    case 'minaret': return rect(54, 14, 12, 42, a) + rect(52, 12, 16, 4, d) + rect(56, 8, 8, 5, d) + rect(58, 3, 4, 6, '#e0a526') + rect(24, 40, 22, 16, '#d98f6e') + rect(76, 38, 22, 18, '#c9795a') + arc(30, 40, 10, 8, d);
    case 'tram': return rect(38, 34, 44, 18, a, 4) + rect(42, 38, 8, 7, '#fbf8f1') + rect(54, 38, 8, 7, '#fbf8f1') + rect(66, 38, 8, 7, '#fbf8f1') + rect(36, 52, 48, 3, d) + circ(46, 55, 3, d) + circ(74, 55, 3, d) + `<path d="M34 28L88 28" stroke="${d}" stroke-width="1.5"/>` + rect(58, 28, 2, 6, d);
    case 'arches': return rect(26, 26, 68, 30, '#d9b88a') + [0, 1, 2, 3].map((i) => arc(32 + i * 15, 52, 10, 14, '#8a5f3a')).join('') + [0, 1, 2, 3].map((i) => arc(32 + i * 15, 38, 10, 10, '#8a5f3a')).join('') + rect(26, 22, 68, 5, a);
    case 'domes': return arc(36, 38, 36, 24, '#e6d6b8') + rect(34, 38, 40, 18, '#d9c5a0') + rect(80, 14, 6, 42, '#e6d6b8') + poly('80,14 83,6 86,14', a) + rect(90, 24, 5, 32, '#d9c5a0') + poly('90,24 92.5,18 95,24', a) + rect(50, 46, 8, 10, '#8a6a4a');
    case 'stupa': return rect(34, 48, 52, 8, '#e9e2d0') + arc(40, 48, 40, 26, '#ffffff') + rect(54, 24, 12, 8, '#e9e2d0') + poly('54,24 60,8 66,24', '#e0a526') + circ(57, 28, 1.5, d) + circ(63, 28, 1.5, d) + `<path d="M26 18L94 18" stroke="${a}" stroke-width="1.5" stroke-dasharray="3 3"/>`;
    case 'terraces': return `<path d="M10 56Q30 30 60 28Q90 30 110 56z" fill="#5f9e5a"/><path d="M24 50Q44 38 60 38Q80 38 96 50" stroke="#8fd08a" stroke-width="2" fill="none"/><path d="M34 44Q50 34 60 34Q74 34 86 44" stroke="#8fd08a" stroke-width="2" fill="none"/>` + rect(86, 24, 10, 24, '#8a6a4a') + poly('84,24 91,14 98,24', '#6b4a34');
    case 'lake': return `<ellipse cx="60" cy="52" rx="42" ry="7" fill="#7fb8c9"/>` + `<path d="M34 50Q60 38 86 50" stroke="${a}" stroke-width="3" fill="none"/>` + rect(32, 46, 3, 8, '#7a4a2a') + rect(85, 46, 3, 8, '#7a4a2a') + poly('94,30 98,18 102,30', a) + circ(98, 34, 4, a);
  }
}

/** The inner SVG of a town's postcard, for a 120 by 80 box. Unknown towns get a plain card. */
export function postcardXml(townId: string): string {
  const l = LOOKS[townId] ?? LOOKS.dubai!;
  const sky = `<defs><linearGradient id="pc-${townId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.sky[0]}"/><stop offset="1" stop-color="${l.sky[1]}"/></linearGradient></defs>`;
  return [
    sky,
    `<rect x="1.5" y="1.5" width="117" height="77" rx="8" fill="url(#pc-${townId})" stroke="${INK}" stroke-width="2"/>`,
    l.sun ? circ(98, 16, 8, l.sun) : `<path d="M20 14q6-6 14 0q8-5 14 1z" fill="#ffffff" opacity=".8"/>`,
    `<path d="M3 56H117V70a8 8 0 0 1-8 8H11a8 8 0 0 1-8-8z" fill="${l.ground}"/>`,
    mark(l.mark, l.accent),
    `<rect x="1.5" y="1.5" width="117" height="77" rx="8" fill="none" stroke="${INK}" stroke-width="2"/>`,
  ].join('');
}

/** Every town has a drawing. */
export const POSTCARD_IDS: readonly string[] = Object.keys(LOOKS);
