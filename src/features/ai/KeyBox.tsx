import { useState } from 'react';
import { View } from 'react-native';

import { openUrl } from '@/lib/open-url';
import { useTheme } from '@/theme';
import { Btn, Field, Seg, T, toast } from '@/ui';

import { sayKeyError } from './engine';
import { keyProblem, pickKey, removeKey, saveKey, useAiKeys } from './keys';
import { guess, OPENAI_BASE, PROVIDERS, type ProviderId } from './providers';
import { useAi } from './store';

/** Paste your own model key. It is tried once, then kept in this phone's keystore. */
export function KeyBox({ onSaved }: { onSaved?: () => void }) {
  const { c } = useTheme();
  const keys = useAiKeys((s) => s.keys);
  const want = useAi((s) => s.provider);
  const [id, setId] = useState<ProviderId>(() => pickKey(keys, want) ?? 'claude');
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const [base, setBase] = useState('');
  const [help, setHelp] = useState(() => Object.keys(keys).length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = PROVIDERS.find((x) => x.id === id)!;
  const saved = keys[id];

  const pick = (next: ProviderId) => {
    setId(next);
    setError(null);
    // A saved key can be switched to with one tap.
    if (keys[next]) useAi.getState().setPrefs({ provider: next });
  };
  const type = (v: string) => {
    setKey(v);
    setError(null);
    const g = guess(v);
    if (g && g !== id) setId(g);
  };
  const save = async () => {
    const k = { key, model, base };
    const bad = keyProblem(id, k);
    if (bad) { setError(bad); return; }
    setBusy(true);
    setError(null);
    try {
      await saveKey(id, k);
      setKey('');
      toast('Key works. Saved on this phone.');
      onSaved?.();
    } catch (e) {
      setError(sayKeyError(e, p.name === 'Other' ? 'That service' : p.name));
    } finally {
      setBusy(false);
    }
  };
  const box = { minHeight: 48, borderRadius: 16, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.fill, paddingHorizontal: 14, justifyContent: 'center' as const };

  return (
    <View style={{ gap: 10 }}>
      <Seg options={PROVIDERS.map((x) => x.name)} value={p.name} onChange={(v) => pick(PROVIDERS.find((x) => x.name === v)!.id)} />
      {help ? (
        <View testID="key-steps" style={{ gap: 8 }}>
          <T w={600}>{p.name === 'Other' ? 'How to use another service' : `How to get a ${p.name} key`}</T>
          {p.steps.map((t, i) => (
            <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}><T size={13} lh={17} w={700} color={c.onink}>{String(i + 1)}</T></View>
              <T size={15} lh={21} style={{ flex: 1 }}>{t}</T>
            </View>
          ))}
          <Btn kind="s" label="Open the key page" onPress={() => { void openUrl(p.keyUrl); }} />
        </View>
      ) : <Btn kind="s" label="How to get a key" onPress={() => setHelp(true)} />}
      {saved ? <T size={15} lh={21} color="sub">{`Key saved, ending ${saved.key.slice(-4)}. Paste a new one to replace it.`}</T> : null}
      <View style={box}>
        <Field value={key} onChangeText={type} placeholder={p.hint} accessibilityLabel={`${p.name} key`} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" />
      </View>
      {id === 'openai' ? (
        <View style={box}><Field value={base} onChangeText={setBase} placeholder={OPENAI_BASE} accessibilityLabel="Address" autoCapitalize="none" autoCorrect={false} /></View>
      ) : null}
      <View style={box}>
        <Field value={model} onChangeText={setModel} placeholder={p.model ? `Model, usually ${p.model}` : 'Model name'} accessibilityLabel="Model" autoCapitalize="none" autoCorrect={false} />
      </View>
      {error ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{error}</T> : null}
      <Btn label={busy ? 'Checking the key' : 'Save key'} disabled={busy} onPress={() => { void save(); }} />
      {saved ? <Btn kind="s" label="Remove this key" color="danger" onPress={() => { void removeKey(id).then(() => toast('Key removed.')); }} /> : null}
      <T size={13} lh={18} color="sub">Your key stays on this device and goes only to the service you picked. You pay that service for what you use, so set a monthly limit there. Never send your key to anyone.</T>
    </View>
  );
}
