import { Image } from 'expo-image';
import { useEffect, useReducer, useState } from 'react';
import { Linking, Modal, Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { agoText, clock, weekdayDayMonth } from '@/features/stash/dates';
import { BtnRow, shareText, tick } from '@/features/stash/parts';
import { isOpen, useVaultLock } from '@/features/vault/lock';
import { CITY, expiryText, isSoon, nextTicket, useVault, vaultText, type VaultDoc } from '@/features/vault/store';
import { useTheme } from '@/theme';
import { Btn, Card, Group, H2, Header, Icon, IconBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/Vault.dc.html */

function Ticket({ d, onPress }: { d: VaultDoc; onPress: () => void }) {
  const { c } = useTheme();
  const r = d.route!;
  const end = (code: string, right?: boolean) => (
    <View style={{ alignItems: right ? 'flex-end' : 'flex-start' }}>
      <T size={38} lh={42} w={700} title em={-0.02} color="#ffffff">{code}</T>
      {CITY[code] ? <T size={14} lh={19} color="#c7c7cc">{CITY[code]}</T> : null}
    </View>
  );
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Flight ${r.from} to ${r.to}`} style={{ backgroundColor: c.pass, borderRadius: 22, padding: 20 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        {end(r.from)}
        <Svg width={110} height={20} viewBox="0 0 110 20">
          <Path d="M6 10h98" stroke="#8e8e93" strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" />
          <Circle cx={6} cy={10} r={4} fill="#ffffff" />
          <Circle cx={104} cy={10} r={4} fill={c.tint} />
        </Svg>
        {end(r.to, true)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#48484a' }}>
        <T size={15} lh={20} color="#ffffff" style={{ flexShrink: 1 }}>{weekdayDayMonth(d.expires!)}</T>
        <T size={15} lh={20} w={600} color="#ffffff">{clock(d.expires!)}</T>
      </View>
    </Pressable>
  );
}

/** Full view of one document, inside the unlocked vault. */
function Viewer({ d, onClose }: { d: VaultDoc; onClose: () => void }) {
  const { c } = useTheme();
  const remove = useVault((s) => s.remove);
  const [sure, setSure] = useState(false);
  const isImage = !!d.file && (!d.file.mime || d.file.mime.startsWith('image/'));
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 16 }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: c.paper, borderRadius: 22, padding: 16, gap: 12 }}>
          <H2 title={d.name} right={expiryText(d)} />
          {d.file && isImage ? (
            <Image source={{ uri: d.file.uri }} style={{ width: '100%', height: 320, borderRadius: 16 }} contentFit="contain" accessibilityLabel={d.name} />
          ) : (
            <Card style={{ alignItems: 'center', gap: 6 }}>
              <Icon name="doc" size={40} />
              <T color="sub" center>{d.file ? d.file.name : 'No file yet. Add one with Scan or Pick file.'}</T>
            </Card>
          )}
          {d.file && !isImage ? <Btn label="Open file" onPress={() => Linking.openURL(d.file!.uri).catch(() => {})} /> : null}
          <BtnRow>
            <Btn label="Close" kind="s" onPress={onClose} style={{ flex: 1 }} />
            <Btn label={sure ? 'Tap to delete' : 'Delete'} kind="s" onPress={() => { if (!sure) return setSure(true); tick(); remove(d.id); onClose(); }} style={{ flex: 1 }} />
          </BtnRow>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Locked({ method, onUnlock }: { method: string; onUnlock: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: 10 }} pad={20}>
      <Icon name={method === 'Fingerprint' ? 'finger' : 'lock'} size={40} />
      <T w={600} center>The vault is locked</T>
      <T size={15} lh={20} color="sub" center>{method === 'None' ? 'Tap to open.' : `Open it with your ${method.toLowerCase()}.`}</T>
      <Btn label="Unlock" onPress={onUnlock} style={{ alignSelf: 'stretch' }} />
    </Card>
  );
}

export default function Vault() {
  const docs = useVault((s) => s.docs);
  const lastBackup = useVault((s) => s.lastBackup);
  const markBackup = useVault((s) => s.markBackup);
  const { until, method, unlock, detect } = useVaultLock();
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [viewing, setViewing] = useState<string | null>(null);
  const open = isOpen(until);

  useEffect(() => {
    detect().catch(() => {});
    if (!isOpen(useVaultLock.getState().until)) unlock().catch(() => {});
  }, [detect, unlock]);

  // Lock again on screen when the open window runs out.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(rerender, until - Date.now() + 50);
    return () => clearTimeout(t);
  }, [open, until]);

  const ticket = nextTicket(docs);
  const rows = docs.filter((d) => d.id !== ticket?.id);
  const doc = docs.find((d) => d.id === viewing);

  const exportNow = async () => {
    // The export lists every document, so it needs the same unlock as the list.
    if (!isOpen(useVaultLock.getState().until) && !(await unlock())) return;
    if (await shareText('lokin vault', vaultText(docs))) markBackup();
  };

  return (
    <Screen tab="stuff" header={<Header title="The vault" back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add document" to="DocAdd" />} />}>
      {!open ? (
        <Locked method={method} onUnlock={() => unlock().catch(() => {})} />
      ) : (
        <>
          {ticket ? <Ticket d={ticket} onPress={() => setViewing(ticket.id)} /> : null}
          {rows.length ? (
            <Group
              rows={rows.map((d) => ({
                key: d.id,
                lead: <Icon name={d.car ? 'car' : 'doc'} size={22} />,
                title: d.name,
                trail: <T size={15} lh={20} w={isSoon(d) ? 600 : 400} color="sub" style={{ textAlign: 'right' }}>{expiryText(d)}</T>,
                onPress: () => setViewing(d.id),
              }))}
            />
          ) : null}
        </>
      )}
      <Card>
        <H2 title="Backup" right={agoText(lastBackup)} />
        <T size={15} lh={20} color="sub" style={{ marginTop: 4, marginBottom: 14 }}>Photos and documents live only on this phone.</T>
        <Btn label="Export now" kind="s" onPress={exportNow} />
      </Card>
      {doc && open ? <Viewer d={doc} onClose={() => setViewing(null)} /> : null}
    </Screen>
  );
}
