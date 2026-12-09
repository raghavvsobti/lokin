import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { back } from '@/lib/routes';
import { MONTHS, dayMonth } from '@/features/stash/dates';
import { BtnRow, NameField, RowsCard, ValueRow, cycle, takePhoto } from '@/features/stash/parts';
import { useVaultLock } from '@/features/vault/lock';
import { DOC_TYPES, REMIND, parseRoute, useVault, type DocType, type VaultDoc } from '@/features/vault/store';
import { useTheme } from '@/theme';
import { Btn, Card, Header, Icon, Labeled, NavBtn, Pills, Screen, T } from '@/ui';

/** Artboard: design/screens/DocAdd.dc.html */

type File = NonNullable<VaultDoc['file']>;

function Stepper({ label, value, onStep }: { label: string; value: string; onStep: (d: -1 | 1) => void }) {
  const { c } = useTheme();
  const b = (d: -1 | 1) => (
    <Pressable onPress={() => onStep(d)} accessibilityRole="button" accessibilityLabel={`${d < 0 ? 'Earlier' : 'Later'} ${label}`}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Icon d={d < 0 ? '<path d="M5 12h14"/>' : '<path d="M12 5v14M5 12h14"/>'} size={20} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <T size={15} color="sub" style={{ width: 56 }}>{label}</T>
      {b(-1)}
      <T w={600} center style={{ flex: 1 }}>{value}</T>
      {b(1)}
    </View>
  );
}

const fmtExpiry = (d: Date, type: DocType) => (type === 'Ticket' ? `${dayMonth(d.toISOString())} ${d.getFullYear()}` : `${MONTHS[d.getMonth()]} ${d.getFullYear()}`);

export default function DocAdd() {
  const { c } = useTheme();
  const add = useVault((s) => s.add);
  const { method, detect } = useVaultLock();
  const [file, setFile] = useState<File>();
  const [name, setName] = useState('');
  const [type, setType] = useState<DocType>('ID');
  const [expires, setExpires] = useState<Date>();
  const [picking, setPicking] = useState(false);
  const [remind, setRemind] = useState<number>(REMIND[2].months);

  useEffect(() => { detect().catch(() => {}); }, [detect]);

  const scan = async () => {
    const uri = await takePhoto();
    if (uri) setFile({ uri, name: 'Scan', mime: 'image/jpeg' });
  };
  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      setFile({ uri: a.uri, name: a.name, mime: a.mimeType });
      if (!name) setName(a.name.replace(/\.[^.]+$/, ''));
    }
  };

  const step = (part: 'day' | 'month' | 'year', d: -1 | 1) => {
    const x = new Date(expires ?? new Date());
    if (part === 'day') x.setDate(x.getDate() + d);
    if (part === 'month') x.setMonth(x.getMonth() + d);
    if (part === 'year') x.setFullYear(x.getFullYear() + d);
    setExpires(x);
  };

  const openPicker = () => {
    if (!expires) {
      const d = new Date();
      d.setFullYear(d.getFullYear() + (type === 'Ticket' ? 0 : 1));
      d.setHours(type === 'Ticket' ? 9 : 0, 0, 0, 0);
      setExpires(d);
    }
    setPicking(!picking);
  };

  const save = async () => {
    const n = name.trim() || (type === 'ID' ? 'Passport' : type);
    await add({ name: n, type, expires: expires?.toISOString(), remindMonths: remind, file, route: type === 'Ticket' ? parseRoute(n) : undefined, car: /\b(car|puc|rc|vehicle)\b/i.test(n) });
    back('Vault');
  };

  const isImage = !!file && (!file.mime || file.mime.startsWith('image/'));
  const remindLabel = REMIND.find((r) => r.months === remind)!.label;

  return (
    <Screen gap={12} header={<Header title="Add to the vault" back={{ label: 'Cancel', to: 'Vault' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <Card pad={12}>
        <View style={{ height: 154, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: c.line, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          {file && isImage ? (
            <Image source={{ uri: file.uri }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} contentFit="cover" accessibilityLabel={file.name} />
          ) : (
            <>
              <Icon name="doc" size={40} />
              <T color="sub" center style={{ paddingHorizontal: 12 }}>{file ? file.name : 'Scan it or pick a file'}</T>
            </>
          )}
        </View>
        <View style={{ marginTop: 12 }}>
          <BtnRow>
            <Btn label="Scan" onPress={scan} style={{ flex: 1 }} />
            <Btn label="Pick file" kind="s" onPress={pick} style={{ flex: 1 }} />
          </BtnRow>
        </View>
      </Card>
      <NameField label="Name" value={name} onChangeText={setName} placeholder="Passport" />
      <Labeled label="Type">
        <Pills options={DOC_TYPES} value={type} onChange={setType} />
      </Labeled>
      <RowsCard>
        <ValueRow first title={type === 'Ticket' ? 'Date' : 'Expires'} value={expires ? fmtExpiry(expires, type) : 'Add'} onPress={openPicker} />
        {picking && expires ? (
          <View style={{ paddingVertical: 10, gap: 8 }}>
            {type === 'Ticket' ? <Stepper label="Day" value={String(expires.getDate())} onStep={(d) => step('day', d)} /> : null}
            <Stepper label="Month" value={MONTHS[expires.getMonth()]} onStep={(d) => step('month', d)} />
            <Stepper label="Year" value={String(expires.getFullYear())} onStep={(d) => step('year', d)} />
          </View>
        ) : null}
        <ValueRow icon="bell" title="Remind me" value={remindLabel} onPress={() => setRemind(cycle(REMIND.map((r): number => r.months), remind))} />
        <ValueRow icon="lock" title="Lock" value={method === 'None' ? 'App lock' : method} />
      </RowsCard>
    </Screen>
  );
}
