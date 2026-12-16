import { useLockCover } from '@/lib/lock';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Modal, Pressable, View } from 'react-native';

import { openFile, unlock } from '@/features/care/auth';
import { Gone, MoneyTrail, readMoney, Strong } from '@/features/care/form';
import { failLine, fileLine, refUri } from '@/features/care/media';
import { explainGate, pingGate } from '@/features/care/pings';
import { dayDistance, fullDay, span } from '@/features/care/util';
import { GadgetTile } from '@/features/gadgets/art';
import { gadgetTitle, servicesOf, useGadget, useGadgets } from '@/features/gadgets/store';
import { formatMoney, localePrefs, plural } from '@/lib/format';
import { pickFile, pickPhotos, removeMedia, type MediaRef } from '@/lib/media';
import { back, go } from '@/lib/routes';
import { diffDays, useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, DateField, Field, Group, Header, Hero, NavBtn, Screen, Sheet, T, toast, Icon, Switch, type RowSpec } from '@/ui';

/** Artboard: design/screens/GadgetItem.dc.html */

export default function GadgetItem() {
  const lockCover = useLockCover();
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const g = useGadget(id);
  const today = useDayKey();
  const store = useGadgets.getState();
  const allServices = useGadgets((s) => s.services);
  const services = g ? servicesOf(allServices, g.id) : [];
  const [showSerial, setShowSerial] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [asking, setAsking] = useState<'gadget' | 'photo' | null>(null);
  const [log, setLog] = useState<'closed' | 'list' | 'add'>('closed');
  const [what, setWhat] = useState('');
  const [paid, setPaid] = useState('');
  const [when, setWhen] = useState<string | null>(null);
  const [problem, setProblem] = useState('');

  // No id: the layout is already sending us to the list, so show nothing instead of flashing an error.
  if (!g && !id) return <Screen tab="stuff">{null}</Screen>;
  if (!g) return <Gone title="Gadget" line="This gadget is gone." back={{ label: 'Tech flex', to: 'Gadgets' }} />;
  const title = gadgetTitle(g);
  const edit = () => go('GadgetAdd', { id: g.id });
  const extra = g.photos.length - 2;
  const currency = g.price?.currency ?? localePrefs().currency;

  const addPhoto = async () => {
    const r = await pickPhotos({ feature: 'gadgets' });
    if (!r.ok) return void (failLine(r.reason) && toast(failLine(r.reason) as string));
    store.update(g.id, { photos: [...g.photos, ...r.value] });
  };
  const addBill = async () => {
    const r = await pickFile({ feature: 'gadgets', types: ['application/pdf', 'image/*'] });
    if (!r.ok) return void (failLine(r.reason, 'file') && toast(failLine(r.reason, 'file') as string));
    store.update(g.id, { bill: r.value });
  };
  const openBill = async (bill: MediaRef) => {
    if (!(await openFile(bill))) toast('Could not open the bill. Try again when you are online');
  };
  const reveal = async () => {
    if (showSerial) return setShowSerial(false);
    if (await unlock('Show serial number')) setShowSerial(true);
  };
  const removePhoto = async () => {
    const ref = viewer !== null ? g.photos[viewer] : undefined;
    setAsking(null);
    if (!ref) return;
    store.update(g.id, { photos: g.photos.filter((p) => p.id !== ref.id) });
    await removeMedia(ref);
    setViewer(g.photos.length > 1 ? Math.max(0, (viewer ?? 0) - 1) : null);
  };
  const doDelete = () => {
    setAsking(null);
    store.remove(g.id);
    toast(`${title} deleted`, { ms: 6000, action: { label: 'Undo', onPress: () => useGadgets.getState().restore(g.id) } });
    back('Gadgets');
  };

  const left = g.warrantyUntil ? diffDays(today, g.warrantyUntil) : null;
  const ended = left !== null && left < 0;
  const canRemind = left !== null && left >= 0;
  const toggleRemind = async () => {
    if (g.warrantyRemind) {
      store.setRemind(g.id, false);
      return;
    }
    if (!canRemind) return;
    if (!explainGate(await pingGate('gadget'), 'gadget')) return;
    const day = store.setRemind(g.id, true);
    if (day && g.warrantyUntil && diffDays(today, day) <= 1 && left !== null && left < 31) {
      toast(`Warranty ends ${dayDistance(g.warrantyUntil, today)}. Too late for a month before, we'll ping you ${day === today ? 'today' : 'tomorrow'} at 9 am.`);
    }
  };

  const saveService = () => {
    const money = readMoney(paid, currency);
    if (!what.trim()) return setProblem('Say what was done');
    if (money.state === 'bad') return setProblem('That is not an amount');
    store.addService({ gadgetId: g.id, date: when ?? today, what: what.trim(), ...(money.state === 'ok' ? { price: money.money } : {}) });
    setWhat(''); setPaid(''); setWhen(null); setProblem(''); setLog('list');
  };

  const bill = g.bill;
  const rows: RowSpec[] = [
    { title: 'Got it on', trail: fullDay(g.boughtOn, 'long') },
    { title: 'Paid', trail: g.price ? formatMoney(g.price) : 'Add', onPress: g.price ? undefined : edit },
    { title: 'Bought from', trail: g.store || 'Add', onPress: g.store ? undefined : edit },
    { title: 'Model', trail: g.model || 'Add', onPress: g.model ? undefined : edit },
    { title: 'Serial number', trail: g.serial ? (showSerial ? g.serial : 'Tap to show') : 'Add', onPress: g.serial ? reveal : edit },
  ];

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title={title} sub={g.note} back={{ label: 'Tech flex', to: 'Gadgets' }}
        right={<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><NavBtn label="Edit" onPress={edit} />
          <Pressable onPress={() => setMenu(true)} accessibilityRole="button" accessibilityLabel="More" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon d='<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>' size={22} />
          </Pressable></View>} />}>
      {g.warrantyUntil && left !== null ? (
        <Hero bg={ended ? HERO.rose : left <= 90 ? HERO.butter : HERO.mint}>
          <T size={14} lh={19} w={600}>Warranty</T>
          <T title size={30} lh={36} w={700}>{ended ? `Ended ${span(-left)} ago` : left === 0 ? 'Ends today' : `${span(left)} left`}</T>
          <T size={14} lh={19}>{ended ? `It ran out on ${fullDay(g.warrantyUntil, 'long')}` : `Until ${fullDay(g.warrantyUntil, 'long')}`}</T>
        </Hero>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => (g.photos[0] ? setViewer(0) : void addPhoto())} accessibilityRole="button" accessibilityLabel={g.photos.length ? `Photo 1 of ${g.photos.length}` : 'Add photo'}
          style={{ flex: 2, minWidth: 0 }}>
          <GadgetTile type={g.type} photo={g.photos[0] ? refUri(g.photos[0]) : undefined} h={200} art={180} radius={24} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          {g.photos[1] ? (
            <Pressable onPress={() => setViewer(1)} accessibilityRole="button" accessibilityLabel={`Photo 2 of ${g.photos.length}`}>
              <GadgetTile type={g.type} photo={refUri(g.photos[1])} h={121} art={70} radius={18} />
            </Pressable>
          ) : (
            <Pressable onPress={addPhoto} accessibilityRole="button" accessibilityLabel="Add photo"
              style={({ pressed }) => ({ height: g.photos.length ? 121 : 200, borderRadius: 18, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
              <T size={15} color="sub" center>Add photo</T>
            </Pressable>
          )}
          {g.photos[1] ? (
            <Pressable onPress={extra > 0 ? () => setViewer(2) : addPhoto} accessibilityRole="button" accessibilityLabel={extra > 0 ? `${extra} more photos` : 'Add photo'}
              style={({ pressed }) => ({ height: 71, borderRadius: 18, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
              <T size={15} color="sub" center>{extra > 0 ? `+${extra} photos` : 'Add photo'}</T>
            </Pressable>
          ) : null}
        </View>
      </View>
      <Group rows={rows} />
      <Group rows={[
        bill
          ? { lead: 'doc', title: 'Bill', sub: bill.name ?? fileLine(bill), trail: 'Open', onPress: () => void openBill(bill) }
          : { lead: 'doc', title: 'Bill', sub: 'Not added yet', trail: 'Add', onPress: () => void addBill() },
        { lead: 'lock', title: 'Warranty', sub: g.warrantyUntil ? (ended ? 'Ended' : `Until ${fullDay(g.warrantyUntil, 'long')}`) : 'No date yet', trail: <Strong color="sub">{g.warrantyUntil ? 'Change' : 'Add'}</Strong>, onPress: edit },
      ]} />
      <Pressable onPress={() => void toggleRemind()} disabled={!g.warrantyRemind && !canRemind} accessibilityRole="switch" accessibilityLabel="Remind me a month before"
        accessibilityState={{ checked: g.warrantyRemind, disabled: !g.warrantyRemind && !canRemind }} accessibilityHint={!canRemind && !g.warrantyRemind ? (ended ? 'The warranty has ended' : 'Add a warranty date first') : undefined}>
        <Card padH={16} padV={8} style={{ opacity: !g.warrantyRemind && !canRemind ? 0.5 : 1 }}>
          <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22}>Remind me a month before</T>
              <T size={14} lh={19} color="sub">{g.warrantyRemind ? 'We will ping you' : ended ? 'The warranty has ended' : g.warrantyUntil ? 'Off' : 'Add a warranty date first'}</T>
            </View>
            <Switch on={g.warrantyRemind} />
          </View>
        </Card>
      </Pressable>
      <Group rows={[{ lead: 'house', title: 'Service log', trail: plural(services.length, 'visit'), onPress: () => setLog('list') }]} />

      <Sheet open={log !== 'closed'} onClose={() => setLog('closed')} title="Service log">
        {log === 'list' ? (
          <>
            {services.length === 0 ? <T color="sub">No service yet.</T> : services.map((s) => (
              <View key={s.id} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T w={600}>{s.what}</T>
                <T size={14} lh={19} color="sub">{[fullDay(s.date), s.price ? formatMoney(s.price) : ''].filter(Boolean).join('. ')}</T>
              </View>
            ))}
            <Btn label="Add service" onPress={() => setLog('add')} />
          </>
        ) : (
          <>
            <DateField label="Date" value={when ?? today} onChange={setWhen} max={today} />
            <Card padH={16} padV={8}><Field value={what} onChangeText={setWhat} placeholder="What was done" accessibilityLabel="What was done" style={{ minHeight: 44 }} /></Card>
            <Card padH={16} padV={2}><View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52 }}><T style={{ flex: 1 }}>Paid</T><MoneyTrail label="Paid for service" value={paid} onChangeText={setPaid} currency={currency} /></View></Card>
            {problem ? <T size={14} lh={19} color="danger">{problem}</T> : null}
            <Btn label="Save" onPress={saveService} />
          </>
        )}
      </Sheet>

      <Sheet open={menu} onClose={() => setMenu(false)} title={title}>
        <Btn label="Edit" kind="s" onPress={() => { setMenu(false); edit(); }} />
        <Btn label="Delete" kind="s" onPress={() => { setMenu(false); setAsking('gadget'); }} />
      </Sheet>
      <ConfirmSheet open={asking === 'gadget'} title={`Delete ${title}?`} body="Its photos and bill go too." confirmLabel="Delete" danger onConfirm={doDelete} onCancel={() => setAsking(null)} />

      <Modal visible={viewer !== null && !lockCover} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <View style={{ flex: 1, backgroundColor: '#000', padding: 12, justifyContent: 'center', gap: 12 }}>
          {viewer !== null && g.photos[viewer] ? <Image source={{ uri: refUri(g.photos[viewer]) }} resizeMode="contain" accessibilityLabel={`Photo ${viewer + 1} of ${g.photos.length}`} style={{ width: '100%', height: '70%' }} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Previous" kind="s" disabled={!viewer} onPress={() => setViewer((v) => Math.max(0, (v ?? 0) - 1))} style={{ flex: 1 }} />
            <Btn label="Next" kind="s" disabled={viewer === null || viewer >= g.photos.length - 1} onPress={() => setViewer((v) => Math.min(g.photos.length - 1, (v ?? 0) + 1))} style={{ flex: 1 }} />
          </View>
          <Btn label="Delete photo" kind="s" onPress={() => setAsking('photo')} />
          <Btn label="Close" onPress={() => setViewer(null)} />
          <ConfirmSheet open={asking === 'photo'} title="Delete this photo?" confirmLabel="Delete" danger onConfirm={() => void removePhoto()} onCancel={() => setAsking(null)} />
        </View>
      </Modal>
    </Screen>
  );
}
