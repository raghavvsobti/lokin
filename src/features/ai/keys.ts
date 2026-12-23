import { create } from 'zustand';

import { MODELS, providerOf, PROVIDERS, type AiProvider, type KeyInfo, type ProviderId } from './providers';
import { useAi } from './store';
import { clearKeys, readKeys, writeKeys } from './vault-key';

type Keys = Partial<Record<ProviderId, KeyInfo>>;

/** The person's own model keys while Betterish is open. Saved only in the keystore, never in a store that syncs or exports. */
export const useAiKeys = create<{ loaded: boolean; keys: Keys }>(() => ({ loaded: false, keys: {} }));

let loading: Promise<void> | null = null;
export function loadKeys(): Promise<void> {
  loading ??= readKeys().then((raw) => {
    let keys: Keys = {};
    try { keys = raw ? (JSON.parse(raw) as Keys) : {}; } catch { /* unreadable: ask for the key again */ }
    useAiKeys.setState({ loaded: true, keys });
  }, () => { useAiKeys.setState({ loaded: true }); });
  return loading;
}

const save = async (keys: Keys): Promise<void> => {
  if (Object.keys(keys).length) await writeKeys(JSON.stringify(keys));
  else await clearKeys();
  useAiKeys.setState({ loaded: true, keys });
};

// Consent only goes back to false when the app's data was erased or replaced. Forget the keys held in
// memory then: the erase clears the keystore, and the next open reads whatever is still there.
useAi.subscribe((s, p) => {
  if (!p.consent || s.consent) return;
  loading = null;
  useAiKeys.setState({ loaded: false, keys: {} });
});

/** Which of the saved keys answers: the picked one, else the first there is. */
export function pickKey(keys: Keys, want: string | null): ProviderId | null {
  const have = PROVIDERS.map((p) => p.id).filter((id) => keys[id]);
  return have.find((id) => id === want) ?? have[0] ?? null;
}

export function activeKey(): { id: ProviderId; name: string; provider: AiProvider } | null {
  const { keys } = useAiKeys.getState();
  const id = pickKey(keys, useAi.getState().provider);
  return id ? { id, name: PROVIDERS.find((p) => p.id === id)!.name === 'Other' ? 'Your model' : PROVIDERS.find((p) => p.id === id)!.name, provider: providerOf(id, keys[id]!) } : null;
}

/** What is wrong with a key as typed, or null. */
export function keyProblem(id: ProviderId, k: KeyInfo): string | null {
  if (!k.key.trim()) return 'Paste your key first.';
  if (/\s/.test(k.key.trim())) return 'That key has a space in it. Copy it again.';
  if (id !== 'openai') return null;
  if (!k.model?.trim()) return 'Pick a model first.';
  return !k.base?.trim() || /^https:\/\/[^\s/]+/.test(k.base.trim()) ? null : 'The address must start with https://';
}

/** Try the key with one tiny question, then keep it. Throws `AiError` when the service says no, and saves nothing. */
export async function saveKey(id: ProviderId, k: KeyInfo): Promise<void> {
  const clean: KeyInfo = { key: k.key.trim(), ...(k.model?.trim() ? { model: k.model.trim() } : {}), ...(id === 'openai' && k.base?.trim() ? { base: k.base.trim() } : {}) };
  await providerOf(id, clean).ask({ system: 'Reply with the word ok.', messages: [{ role: 'user', text: 'ok?' }], tools: [] });
  await loadKeys();
  await save({ ...useAiKeys.getState().keys, [id]: clean });
  useAi.getState().setPrefs({ provider: id });
}

/** Use another model with the key already saved. */
export async function setModel(id: ProviderId, model: string): Promise<void> {
  const { keys } = useAiKeys.getState();
  const k = keys[id];
  if (k) await save({ ...keys, [id]: { ...k, model } });
}

/** `Claude Haiku 5.5`: who answers now, for the settings row. Null with no key. */
export function modelName(keys: Keys, want: string | null): string | null {
  const id = pickKey(keys, want);
  if (!id) return null;
  const p = PROVIDERS.find((x) => x.id === id)!;
  const model = keys[id]!.model || p.model;
  const name = MODELS[id].find((m) => m.id === model)?.name;
  return id === 'openai' ? model : name ? `${p.name} ${name}` : model;
}

export async function removeKey(id: ProviderId): Promise<void> {
  const { [id]: _gone, ...rest } = useAiKeys.getState().keys;
  await save(rest);
}

/** Tests only. */
export function __resetKeys(): void {
  loading = null;
  useAiKeys.setState({ loaded: false, keys: {} });
}
