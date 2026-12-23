/** Parts of the Vault screen: the boarding pass, the in-screen viewer and the locked card. */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { formatDay, formatTime } from '@/lib/format';
import { useTheme } from '@/theme';
import { Btn, Card, H2, Icon, T } from '@/ui';
import { BtnRow } from '@/features/stash/parts';
import { deleteDoc, imageUri, openElsewhere } from './actions';
import { CITY, expiryText } from './logic';
import { vaultKey } from './lock';
import type { VaultDoc } from './types';

/** The boarding pass for the next ticket. */
export function TicketCard({ d, onPress }: { d: VaultDoc; onPress: () => void }) {
  const { c } = useTheme();
  const r = d.route!;
  const when = d.expires ? formatDay(d.expires, 'long') : '';
  const time = d.time === null ? '' : formatTime(d.time);
  const end = (code: string, right?: boolean) => (
    <View style={{ alignItems: right ? 'flex-end' : 'flex-start' }}>
      <T size={38} lh={42} w={700} title em={-0.02} color="#ffffff">{code}</T>
      {CITY[code] ? <T size={14} lh={19} color="#c7c7cc">{CITY[code]}</T> : null}
    </View>
  );
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Flight ${r.from} to ${r.to}, ${when}${time ? `, ${time}` : ''}`} style={{ backgroundColor: c.pass, borderRadius: 22, padding: 20, minHeight: 44 }}>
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
        <T size={15} lh={20} color="#ffffff" style={{ flexShrink: 1 }}>{when}</T>
        {time ? <T size={15} lh={20} w={600} color="#ffffff">{time}</T> : null}
      </View>
    </Pressable>
  );
}

type Step = 'view' | 'delete' | 'elsewhere';

/**
 * Full view of one document. It is a plain View laid over the Vault screen, never a Modal, so the
 * screen's FLAG_SECURE covers it. Background content is hidden from the screen reader while it is up.
 */
export function Viewer({ doc, today, onClose, onEdit }: { doc: VaultDoc; today: string; onClose: () => void; onEdit: () => void }) {
  const { c } = useTheme();
  const [step, setStep] = useState<Step>('view');
  const [image, setImage] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const isImage = !!doc.file && doc.file.mime.startsWith('image/');

  useEffect(() => {
    let alive = true;
    setImage(null);
    setBroken(false);
    const key = vaultKey();
    if (!doc.file || !isImage || !key) return undefined;
    imageUri(doc, key).then((u) => alive && setImage(u)).catch(() => alive && setBroken(true));
    return () => {
      alive = false;
      setImage(null); // the data uri is dropped with the viewer
    };
  }, [doc, isImage]);

  const elsewhere = async () => {
    const key = vaultKey();
    setStep('view');
    if (!key) return;
    try {
      await openElsewhere(doc, key);
    } catch {
      setBroken(true);
    }
  };
  const remove = async () => {
    if (await deleteDoc(doc.id, vaultKey())) onClose();
  };

  return (
    <View accessibilityViewIsModal importantForAccessibility="yes" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 16 }}>
      <View style={{ backgroundColor: c.paper, borderRadius: 22, padding: 16, gap: 12, maxHeight: '92%' }}>
        {step === 'delete' ? (
          <>
            <T size={20} lh={25} w={600} title accessibilityRole="header">{`Delete ${doc.name}?`}</T>
            <T size={15} lh={20} color="sub">This cannot be undone.</T>
            <BtnRow>
              <Btn label="Cancel" kind="s" onPress={() => setStep('view')} style={{ flex: 1 }} />
              <Btn label="Delete" onPress={remove} bg={c.danger} color={c.ondanger} style={{ flex: 1 }} />
            </BtnRow>
          </>
        ) : step === 'elsewhere' ? (
          <>
            <T size={20} lh={25} w={600} title accessibilityRole="header">Open in another app?</T>
            <T size={15} lh={20} color="sub">This opens the file in another app. Betterish can't block screenshots there.</T>
            <BtnRow>
              <Btn label="Cancel" kind="s" onPress={() => setStep('view')} style={{ flex: 1 }} />
              <Btn label="Open" onPress={elsewhere} style={{ flex: 1 }} />
            </BtnRow>
          </>
        ) : (
          <>
            <H2 title={doc.name} right={expiryText(doc, today)} />
            {broken ? (
              <Card style={{ alignItems: 'center', gap: 6 }}>
                <Icon name="doc" size={40} />
                <T color="sub" center>This file can't be opened. It may be damaged.</T>
              </Card>
            ) : doc.file && isImage ? (
              image ? <Image source={{ uri: image }} style={{ width: '100%', height: 320, borderRadius: 16 }} contentFit="contain" accessibilityLabel={doc.name} /> : <Card style={{ height: 320 }}><T color="sub" center>Opening…</T></Card>
            ) : (
              <Card style={{ alignItems: 'center', gap: 6 }}>
                <Icon name="doc" size={40} />
                <T color="sub" center>{doc.file ? doc.file.name : doc.fileMissing ? 'File missing. Add it again.' : 'No file yet. Edit it to add a scan or a file.'}</T>
              </Card>
            )}
            {doc.file && !isImage && !broken ? <Btn label="Open file" onPress={() => setStep('elsewhere')} /> : null}
            <BtnRow>
              <Btn label="Close" kind="s" onPress={onClose} style={{ flex: 1 }} />
              <Btn label="Edit" kind="s" onPress={onEdit} style={{ flex: 1 }} />
              <Btn label="Delete" kind="s" onPress={() => setStep('delete')} style={{ flex: 1 }} />
            </BtnRow>
          </>
        )}
      </View>
    </View>
  );
}
