import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View, type GestureResponderEvent } from 'react-native';

import { uriOf, type MediaRef } from '@/lib/media';
import { useTheme } from '@/theme';
import { Btn, Icon, Sheet, T } from '@/ui';
import { clampFocus, DEFAULT_FOCUS, dragFocus, focusLayout, zoomFocus, type Focus } from './focus';

const FRAME = 240;
const ZOOM_STEP = 0.25;

const touchesOf = (e: GestureResponderEvent) => e.nativeEvent.touches ?? [];
const spread = (e: GestureResponderEvent): number => {
  const [a, b] = touchesOf(e);
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
};

/**
 * The Adjust photo sheet: the photo in a circle that you drag and pinch to put the face in the middle.
 * The two zoom buttons do the same for phones and browsers that cannot pinch. Use this hands back the focus.
 */
export function AdjustPhoto({ open, photo, focus, onUse, onClose }: { open: boolean; photo: MediaRef; focus?: Focus; onUse: (f: Focus) => void; onClose: () => void }) {
  const { c } = useTheme();
  const img = { w: photo.w ?? 1, h: photo.h ?? 1 };
  const [f, setF] = useState<Focus>(focus ?? DEFAULT_FOCUS);
  const now = useRef(f);
  now.current = f;
  const grab = useRef<{ x: number; y: number; from: Focus; pinch?: { d: number; zoom: number } } | null>(null);

  useEffect(() => { if (open) setF(clampFocus(img, focus ?? DEFAULT_FOCUS)); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = (e: GestureResponderEvent) => { grab.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, from: now.current }; };
  const move = (e: GestureResponderEvent) => {
    const g = grab.current;
    if (!g) return;
    if (touchesOf(e).length >= 2) {
      const d = spread(e);
      if (!g.pinch) { g.pinch = { d, zoom: g.from.zoom }; return; }
      if (g.pinch.d > 0) setF(zoomFocus(img, g.from, g.pinch.zoom * (d / g.pinch.d)));
      return;
    }
    // Back to one finger after a pinch: carry on from where the picture is now.
    if (g.pinch) { grab.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, from: now.current }; return; }
    setF(dragFocus(img, FRAME, g.from, e.nativeEvent.pageX - g.x, e.nativeEvent.pageY - g.y));
  };
  const zoomBy = (d: number) => setF((v) => zoomFocus(img, v, v.zoom + d));

  const l = focusLayout(img, FRAME, f);
  return (
    <Sheet open={open} onClose={onClose} title="Adjust photo">
      <View style={{ alignItems: 'center', gap: 14, paddingBottom: 8 }}>
        <T color="sub" center>Drag the photo to put the face in the middle. Pinch or use the buttons to zoom.</T>
        <View
          testID="adjust-frame"
          accessible
          accessibilityLabel="Photo frame. Drag to move."
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={begin}
          onResponderMove={move}
          onResponderRelease={() => { grab.current = null; }}
          onResponderTerminate={() => { grab.current = null; }}
          style={{ width: FRAME, height: FRAME, borderRadius: FRAME / 2, overflow: 'hidden', backgroundColor: c.fill, borderWidth: 3, borderColor: c.ink }}
        >
          <Image testID="adjust-image" source={{ uri: uriOf(photo) }} pointerEvents="none"
            style={{ position: 'absolute', top: l.top - 3, left: l.left - 3, width: l.width, height: l.height }} contentFit="cover" accessibilityIgnoresInvertColors />
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <ZoomBtn label="Zoom out" off={f.zoom <= 1} onPress={() => zoomBy(-ZOOM_STEP)}><Icon d='<path d="M5 12h14"/>' size={24} /></ZoomBtn>
          <ZoomBtn label="Zoom in" off={f.zoom >= 4} onPress={() => zoomBy(ZOOM_STEP)}><Icon d='<path d="M12 5v14M5 12h14"/>' size={24} /></ZoomBtn>
        </View>
        <Btn label="Use this" onPress={() => onUse(clampFocus(img, now.current))} style={{ alignSelf: 'stretch' }} />
      </View>
    </Sheet>
  );
}

function ZoomBtn({ label, off, onPress, children }: { label: string; off: boolean; onPress: () => void; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }}
      style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.4 : 1 }}>
      {children}
    </Pressable>
  );
}
