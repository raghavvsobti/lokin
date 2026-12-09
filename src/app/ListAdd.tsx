import { useState } from 'react';

import { back } from '@/lib/routes';
import { InputRow, NameField, RowsCard, ValueRow, cycle, pickPhotos } from '@/features/stash/parts';
import { AISLES, PRIORITIES, useLists, type ListSeg } from '@/features/lists/store';
import { Header, NavBtn, Screen, Seg } from '@/ui';

/** Artboard: design/screens/ListAdd.dc.html */

const SEGS: readonly ListSeg[] = ['Shopping', 'Wishlist'];
const QTY = [1, 2, 3, 4, 5, 6, 8, 10, 12] as const;

export default function ListAdd() {
  const current = useLists((s) => s.seg);
  const setSeg = useLists((s) => s.setSeg);
  const addShop = useLists((s) => s.addShop);
  const addWish = useLists((s) => s.addWish);

  const [seg, setLocalSeg] = useState<ListSeg>(current);
  const [name, setName] = useState('');
  const [qty, setQty] = useState<number>(1);
  const [aisle, setAisle] = useState<string>(AISLES[0]);
  const [link, setLink] = useState('');
  const [priority, setPriority] = useState<string>(PRIORITIES[0]);
  const [photo, setPhoto] = useState<string>();
  const [note, setNote] = useState('');
  const w = seg === 'Wishlist';

  const save = () => {
    const n = name.trim();
    if (!n) return;
    if (w) addWish({ name: n, link: link.trim(), priority, note: note.trim(), photo });
    else addShop({ name: n, qty, aisle, note: note.trim(), photo });
    setSeg(seg);
    back('Lists');
  };

  const addPhoto = async () => {
    const [u] = await pickPhotos(1);
    if (u) setPhoto(u);
  };

  return (
    <Screen tab="stuff" gap={12} header={<Header title="Add to list" back={{ label: 'Cancel', to: 'Lists' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <Seg options={SEGS} value={seg} onChange={setLocalSeg} />
      <NameField label="Item" value={name} onChangeText={setName} placeholder={w ? 'Running shoes' : 'Milk'} size={26} lh={32} lines={2} />
      <RowsCard>
        {w ? (
          <InputRow first title="Link" value={link} onChangeText={setLink} placeholder="Paste" />
        ) : (
          <ValueRow first title="How many" value={String(qty)} onPress={() => setQty(cycle(QTY, qty as (typeof QTY)[number]))} />
        )}
        {w ? (
          <ValueRow title="Priority" value={priority} onPress={() => setPriority(cycle(PRIORITIES, priority as (typeof PRIORITIES)[number]))} />
        ) : (
          <ValueRow title="Aisle" value={aisle} onPress={() => setAisle(cycle(AISLES, aisle as (typeof AISLES)[number]))} />
        )}
        <ValueRow title="Photo" value={photo ? 'Added' : 'Add'} onPress={addPhoto} />
        <InputRow title="Note" value={note} onChangeText={setNote} placeholder={w ? 'Size 9' : 'Full cream'} />
      </RowsCard>
    </Screen>
  );
}
