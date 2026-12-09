import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { GadgetTile } from '@/features/gadgets/art';
import { useGadget, useGadgets } from '@/features/gadgets/store';
import { addMonths, fmtFull, fmtMonYear, rupees } from '@/features/home/dates';
import { cancel, pickBill, pickPhoto, scheduleOn, unlock } from '@/features/home/device';
import { Strong } from '@/features/home/form';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Group, Header, NavBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/GadgetItem.dc.html */

export default function GadgetItem() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const g = useGadget(id);
  const update = useGadgets((s) => s.update);
  const [showSerial, setShowSerial] = useState(false);

  if (!g) return <Screen header={<Header title="Gadget" back={{ label: 'Tech flex', to: 'Gadgets' }} />}><T color="sub">This gadget is gone.</T></Screen>;

  const extra = g.photos.length - 2;
  const addPhoto = async () => {
    const uri = await pickPhoto();
    if (uri) update(g.id, { photos: [...g.photos, uri] });
  };
  const addBill = async () => {
    const bill = await pickBill();
    if (bill) update(g.id, { bill });
  };
  const reveal = async () => {
    if (showSerial) return setShowSerial(false);
    if (await unlock('Show serial number')) setShowSerial(true);
  };
  const toggleRemind = async () => {
    if (!g.warrantyUntil) return go('GadgetAdd', { id: g.id });
    if (g.warrantyRemind) {
      await cancel(g.remindId);
      update(g.id, { warrantyRemind: false, remindId: null });
    } else {
      const rid = await scheduleOn('refill', `${g.name} warranty ends soon`, `Ends ${fmtFull(g.warrantyUntil)}. Get anything fixed before then.`, addMonths(g.warrantyUntil, -1), 'GadgetItem');
      update(g.id, { warrantyRemind: true, remindId: rid });
    }
  };
  const visits = g.services.length;

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title={g.name} sub={g.note} back={{ label: 'Tech flex', to: 'Gadgets' }} right={<NavBtn label="Edit" onPress={() => go('GadgetAdd', { id: g.id })} />} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 2, minWidth: 0 }}>
          <GadgetTile type={g.type} photo={g.photos[0]} h={200} art={180} radius={24} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <GadgetTile type={g.type} photo={g.photos[1]} h={121} art={70} radius={18} bg="#e6e0f6" />
          <Pressable onPress={addPhoto} accessibilityRole="button" accessibilityLabel="Add photo"
            style={({ pressed }) => ({ height: 71, borderRadius: 18, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
            <T size={15} color="sub" center>{extra > 0 ? `+${extra} photos` : 'Add photo'}</T>
          </Pressable>
        </View>
      </View>
      <Group rows={[
        { title: 'Got it on', trail: fmtFull(g.boughtOn) },
        { title: 'Paid', trail: rupees(g.price) },
        { title: 'Bought from', trail: g.store || 'Add', onPress: g.store ? undefined : () => go('GadgetAdd', { id: g.id }) },
        { title: 'Model', trail: g.model || 'Add', onPress: g.model ? undefined : () => go('GadgetAdd', { id: g.id }) },
        { title: 'Serial number', trail: g.serial ? (showSerial ? g.serial : 'Tap to show') : 'Add', onPress: g.serial ? reveal : () => go('GadgetAdd', { id: g.id }) },
      ]} />
      <Group rows={[
        g.bill
          ? { lead: 'doc', title: 'Bill', sub: `Scanned, ${g.bill.pages ?? 1} ${(g.bill.pages ?? 1) === 1 ? 'page' : 'pages'}`, to: 'Vault' }
          : { lead: 'doc', title: 'Bill', sub: 'Not added yet', trail: 'Add', onPress: addBill },
        { lead: 'lock', title: 'Warranty', sub: g.warrantyUntil ? (g.warrantyRemind ? 'Remind me a month before' : 'No reminder') : 'Not added', trail: g.warrantyUntil ? <Strong>{fmtMonYear(g.warrantyUntil)}</Strong> : 'Add', onPress: toggleRemind },
        { lead: 'house', title: 'Service log', trail: `${visits} ${visits === 1 ? 'visit' : 'visits'}`, to: 'Home' },
      ]} />
    </Screen>
  );
}
