import { Image, View } from 'react-native';

import { Art } from '@/ui';
import type { GadgetType } from './store';

/** Drawings from the Tech flex artboards, one per gadget type, with their tile color. */
export const GADGET_ART: Record<GadgetType, { xml: string; bg: string }> = {
  Laptop: {
    bg: '#dfeefa',
    xml: '<rect x="22" y="26" width="76" height="52" rx="5" fill="#2b2b30"/><rect x="27" y="31" width="66" height="42" rx="2" fill="#9fd3ff"/><path d="M10 82h100l-7 10H17z" fill="#c9c9cf"/>',
  },
  Phone: {
    bg: '#e6dcc6',
    xml: '<rect x="40" y="12" width="40" height="96" rx="9" fill="#17140f"/><rect x="44" y="20" width="32" height="80" rx="4" fill="#cf3a1c"/><rect x="54" y="15" width="12" height="3" rx="1.500" fill="#3a3a40"/>',
  },
  Audio: {
    bg: '#ffe7d6',
    xml: '<path d="M28 72v-10a32 32 0 0164 0v10" fill="none" stroke="#17140f" stroke-width="7" stroke-linecap="round"/><rect x="18" y="62" width="22" height="34" rx="9" fill="#ff6a13"/><rect x="80" y="62" width="22" height="34" rx="9" fill="#ff6a13"/>',
  },
  Watch: {
    bg: '#ddf1e6',
    xml: '<rect x="48" y="10" width="24" height="100" rx="9" fill="#34435a"/><rect x="38" y="34" width="44" height="52" rx="13" fill="#17140f"/><rect x="43" y="39" width="34" height="42" rx="9" fill="#ff5c39"/>',
  },
  Other: {
    bg: '#fff1bd',
    xml: '<rect x="30" y="18" width="60" height="84" rx="12" fill="#17140f"/><circle cx="60" cy="72" r="18" fill="#ffcf3d"/><circle cx="60" cy="72" r="7" fill="#17140f"/><circle cx="60" cy="38" r="8" fill="#ffcf3d"/>',
  },
};

/** The gadget's own photo when it has one, else its drawing on a tinted tile. */
export function GadgetTile({ type, photo, h, art, radius, bg }: { type: GadgetType; photo?: string; h?: number; art: number; radius: number; bg?: string }) {
  const a = GADGET_ART[type];
  return (
    <View style={{ height: h, flex: h ? undefined : 1, borderRadius: radius, backgroundColor: bg ?? a.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors /> : <Art xml={a.xml} size={art} />}
    </View>
  );
}
