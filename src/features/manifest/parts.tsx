import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { mediaExists, uriOf } from '@/lib/media';
import { back as goBack } from '@/lib/routes';
import { openNotifySettings, useNotifyStatus } from '@/lib/notify';
import { useTheme } from '@/theme';
import { Art, Btn, Card, Icon, T } from '@/ui';
import { ART } from './art';
import type { Picture } from './logic';

/** The picture file as a URI, or null while it loads, or false when the file is gone. */
export function usePictureUri(p: Pick<Picture, 'media'>): string | null | false {
  const path = p.media?.path ?? null;
  const [uri, setUri] = useState<string | null | false>(null);
  useEffect(() => {
    if (!p.media) { setUri(false); return undefined; }
    let live = true;
    const ref = p.media;
    mediaExists(ref).then((ok) => { if (live) setUri(ok ? uriOf(ref) : false); }).catch(() => { if (live) setUri(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return uri;
}

/**
 * A vision board picture: the user's photo, or the sample drawing in demo. A photo whose file is
 * gone shows a neutral tile with the title and "Photo missing", never a blank.
 */
export function PictureFill({ p, art, showTitle = true, fit = 'cover' }: { p: Picture; art: number; showTitle?: boolean; /** `contain` shows the whole photo, over a soft blurred copy of itself. */ fit?: 'cover' | 'contain' }) {
  const { c } = useTheme();
  const uri = usePictureUri(p);
  if (p.art && !p.media) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Art xml={ART[p.art]} size={art} />
      </View>
    );
  }
  if (uri && fit === 'contain') {
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000000' }}>
        <Image source={{ uri }} contentFit="cover" blurRadius={28} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.55 }} accessible={false} />
        <Image source={{ uri }} contentFit="contain" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} accessibilityLabel={p.title} testID="picture-whole" />
      </View>
    );
  }
  if (uri) {
    return <Image source={{ uri }} contentFit="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} accessibilityLabel={p.title} />;
  }
  if (uri === null) return <View style={{ flex: 1, backgroundColor: c.fill }} />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, backgroundColor: c.fill }}>
      <Icon name="grow" size={26} color={c.sub} />
      {showTitle ? <T size={14} lh={19} w={600} center>{p.title}</T> : null}
      <T size={14} lh={19} color="sub" center>Photo missing</T>
    </View>
  );
}

/** One line shown when notifications are off, so nobody thinks reminders exist. */
export function RemindersOff() {
  const status = useNotifyStatus();
  if (status.permission !== 'denied' && status.permission !== 'blocked') return null;
  return (
    <Card padH={16} padV={12}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="bell" size={22} />
        <T style={{ flex: 1 }} accessibilityRole="alert">Reminders are off. Turn them on in Settings</T>
      </View>
      <Btn kind="s" label="Open settings" style={{ marginTop: 10 }} onPress={() => void openNotifySettings()} />
    </Card>
  );
}

/** A screen for something that was removed. Says so plainly and offers Back (F14). */
export function NotHere({ heading, to }: { heading?: string; to: string }) {
  return (
    <View style={{ padding: 20, gap: 12 }}>
      {heading ? <T size={20} lh={26} w={600} title accessibilityRole="header">{heading}</T> : null}
      <T color="sub">This isn't here anymore.</T>
      <Btn label="Back" onPress={() => goBack(to)} />
    </View>
  );
}
