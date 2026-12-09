import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { BigBtn, Footer } from '@/features/auth/parts';
import { loadPhrase } from '@/features/auth/phrase';
import { useAuth } from '@/features/auth/store';
import { back, go } from '@/lib/routes';
import { Btn, Card, Header, Screen, T } from '@/ui';

/** Artboard: design/screens/Passphrase.dc.html. Opened from Setup, or from Settings with `?from=Settings`. */
export default function Passphrase() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const setAuth = useAuth((s) => s.set);
  const [words, setWords] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadPhrase().then(setWords).catch(() => setWords([]));
  }, []);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    await Clipboard.setStringAsync(words.join(' '));
    setCopied(true);
  };

  const saved = () => {
    setAuth({ phraseSaved: true });
    if (from) back(from);
    else go('First');
  };

  return (
    <Screen header={<Header title="Save your recovery phrase" sub="It brings your data back on a new phone." back={{ label: 'Back', to: from ?? 'Setup' }} />}
      footer={<Footer><BigBtn label="I saved it" onPress={saved} disabled={!words.length} /></Footer>}>
      <Card pad={20}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 12 }} accessibilityLabel={`Recovery phrase: ${words.join(' ')}`}>
          {words.map((w, i) => (
            <View key={i} style={{ width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'baseline' }}>
              <T size={15} lh={26} color="sub" style={{ width: 26 }}>{String(i + 1)}</T>
              <T size={20} lh={26} w={600} style={{ flexShrink: 1 }}>{w}</T>
            </View>
          ))}
        </View>
      </Card>
      <Btn kind="s" label={copied ? 'Copied' : 'Copy'} onPress={copy} disabled={!words.length} />
      <T lh={24} style={{ marginHorizontal: 4 }}>Write it on paper and keep it at home. Nobody else has a copy. Lose your phone and this phrase, and your data is gone.</T>
    </Screen>
  );
}
