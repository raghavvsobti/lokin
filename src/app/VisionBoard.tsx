import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TILE_BG } from '@/features/manifest/art';
import { PictureFill } from '@/features/manifest/parts';
import { AREAS, useManifest, type Area, type Picture } from '@/features/manifest/store';
import { Btn, Card, Field, Header, IconBtn, Pills, Screen, T } from '@/ui';

/** Artboard: design/screens/VisionBoard.dc.html */

const FILTERS = ['All', ...AREAS] as const;
type Filter = (typeof FILTERS)[number];
const SLIDE_MS = 4000;

function Tile({ p, onLong }: { p: Picture; onLong: () => void }) {
  return (
    <Pressable onLongPress={onLong} accessibilityLabel={p.title} accessibilityHint="Long press to remove"
      style={{ height: p.tall ? 200 : 150, borderRadius: 22, backgroundColor: p.bg, overflow: 'hidden' }}>
      <PictureFill p={p} art={p.tall ? 140 : 130} />
      <View style={{ position: 'absolute', left: 10, right: 10, bottom: 10, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,.85)' }}>
        <T size={14} lh={19} w={600} color="#1d1d1f">{p.title}</T>
      </View>
    </Pressable>
  );
}

function Slideshow({ pics, onClose }: { pics: Picture[]; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % pics.length), SLIDE_MS);
    return () => clearInterval(id);
  }, [pics.length]);
  const p = pics[i % pics.length];
  return (
    <Modal visible animationType={reduce ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} accessibilityLabel="Close slideshow"
        style={{ flex: 1, backgroundColor: p.uri ? '#000000' : p.bg, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {pics.map((x, j) => <View key={x.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: j <= i ? '#1d1d1f' : 'rgba(0,0,0,.2)' }} />)}
        </View>
        <View style={{ flex: 1, marginVertical: 20, borderRadius: 28, overflow: 'hidden' }}>
          <PictureFill p={p} art={280} />
        </View>
        <View style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,.85)' }}>
          <T size={26} lh={32} w={800} title color="#1d1d1f">{p.title}</T>
        </View>
      </Pressable>
    </Modal>
  );
}

export default function VisionBoard() {
  const params = useLocalSearchParams<{ for?: string }>();
  const pictures = useManifest((s) => s.pictures);
  const addPictures = useManifest((s) => s.addPictures);
  const removePicture = useManifest((s) => s.removePicture);
  const [filter, setFilter] = useState<Filter>('All');
  const [draft, setDraft] = useState<{ uris: string[]; title: string; area: Area } | null>(null);
  const [show, setShow] = useState(false);

  const shown = filter === 'All' ? pictures : pictures.filter((p) => p.area === filter);
  const left = shown.filter((_, i) => i % 2 === 0);
  const right = shown.filter((_, i) => i % 2 === 1);

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8 });
    if (res.canceled || !res.assets.length) return;
    setDraft({ uris: res.assets.map((a) => a.uri), title: '', area: filter === 'All' ? 'Body' : filter });
  }

  function saveDraft() {
    if (!draft) return;
    const title = draft.title.trim() || 'My dream';
    addPictures(draft.uris.map((uri, i) => ({
      title, area: draft.area, uri, bg: TILE_BG[(pictures.length + i) % TILE_BG.length], tall: (pictures.length + i) % 3 === 0, for: params.for ? [params.for] : [],
    })));
    setDraft(null);
  }

  function confirmRemove(p: Picture) {
    if (Platform.OS === 'web') { removePicture(p.id); return; }
    Alert.alert('Remove picture?', p.title, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removePicture(p.id) }]);
  }

  function wallpaper() {
    if (Platform.OS === 'web') { if (pictures.length) setShow(true); return; }
    Alert.alert('Set as wallpaper', 'Android does not let apps change your wallpaper directly. Play the slideshow, take a screenshot, then set it from your gallery.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Play slideshow', onPress: () => pictures.length && setShow(true) },
    ]);
  }

  return (
    <Screen tab="learn" gap={12} header={<Header title="Vision board" sub={`${pictures.length} dreams. Look at it every morning`} back={{ label: 'Manifest it', to: 'Manifest' }} right={<IconBtn icon="plus" label="Add a picture" onPress={pick} />} />}>
      <Pills options={FILTERS} value={filter} onChange={setFilter} />

      {draft ? (
        <Card>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{draft.uris.length === 1 ? 'New picture' : `${draft.uris.length} new pictures`}</T>
          <Field value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} placeholder="What is this dream?" size={22} lh={28} accessibilityLabel="What is this dream?" />
          <View style={{ height: 12 }} />
          <Pills options={AREAS} value={draft.area} onChange={(a) => setDraft({ ...draft, area: a })} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Btn kind="s" label="Cancel" style={{ flex: 1 }} onPress={() => setDraft(null)} />
            <Btn label="Add" style={{ flex: 1 }} onPress={saveDraft} />
          </View>
        </Card>
      ) : null}

      {shown.length ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 10 }}>{left.map((p) => <Tile key={p.id} p={p} onLong={() => confirmRemove(p)} />)}</View>
          <View style={{ flex: 1, gap: 10 }}>{right.map((p) => <Tile key={p.id} p={p} onLong={() => confirmRemove(p)} />)}</View>
        </View>
      ) : (
        <Card><T color="sub">{filter === 'All' ? 'No pictures yet. Tap + to add from your photos.' : `No ${filter.toLowerCase()} pictures yet.`}</T></Card>
      )}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Play slideshow" style={{ flex: 1 }} disabled={!shown.length} onPress={() => setShow(true)} />
        <Btn kind="s" label="Set as wallpaper" style={{ flex: 1 }} onPress={wallpaper} />
      </View>

      {show && shown.length ? <Slideshow pics={shown} onClose={() => setShow(false)} /> : null}
    </Screen>
  );
}
