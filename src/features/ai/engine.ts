/**
 * One turn of the chat: send, run what the model asks for, send the results, until it answers.
 * The model never touches the app. It names a tool, and `tools.ts` does it here on the phone.
 */
import { create } from 'zustand';

import { api, ApiError } from '@/lib/cloud';
import { deepEqual } from '@/lib/deep';
import { readMediaBytes, type MediaRef } from '@/lib/media';
import { reconcile } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import type { StoreName } from '@/lib/store';
import { now } from '@/lib/time';

import { systemPrompt } from './prompt';
import { useAi, type ChatMsg } from './store';
import { runTool, toolsFor, writesOf } from './tools';

type Call = { id: string; name: string; input: Record<string, unknown> };
type Reply = { text: string; calls: Call[]; raw: unknown; provider: string; model: string };
type Wire =
  | { role: 'user'; text: string; images?: { mime: string; data: string }[] }
  | { role: 'assistant'; text: string }
  | { role: 'assistant'; raw: unknown }
  | { role: 'tool'; results: { id: string; name: string; output: string }[] };

export type AiStatus = { ready: boolean; allowed: boolean; providers: { id: string; model: string }[] };

const STEPS = 8;
const HISTORY = 16;
const TIMEOUT_MS = 100_000;
export const MAX_PHOTOS = 4;

type Undo = { msgId: string; before: Map<StoreName, unknown>; after: Map<StoreName, unknown> };
type Live = {
  busy: boolean;
  /** What it is doing now, in words. */
  doing: string;
  /** A question waiting for a tap. */
  ask: { question: string; answer: (yes: boolean) => void } | null;
  undo: Undo | null;
};
/** What the chat screen shows while a turn runs. Not saved. */
export const useAiLive = create<Live>(() => ({ busy: false, doing: '', ask: null, undo: null }));

let turn = 0;

const DOING: Record<string, string> = { look: 'Looking', open_screen: 'Opening it', remember: 'Remembering' };

/** What went wrong, in words for a person. */
export function sayError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'not_configured' && e.status === 0) return 'This build has no lokin server set, so I cannot think here.';
    if (e.status === 401) return 'Sign in to your lokin account first. Settings, then Account.';
    if (e.code === 'offline') return 'I cannot reach the lokin server. It naps when nobody uses it, so try again in a minute.';
    if (e.status === 404) return 'The lokin server is older than this app. Give it a few minutes to update.';
    return e.message;
  }
  return 'Something broke on my side. Try again.';
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64(bytes: Uint8Array): string {
  const out: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out.push(B64[a >> 2]! + B64[((a & 3) << 4) | ((b ?? 0) >> 4)]! + (b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)]!) + (c === undefined ? '=' : B64[c & 63]!));
  }
  return out.join('');
}

async function imagesOf(photos: readonly MediaRef[]): Promise<{ mime: string; data: string }[]> {
  const out: { mime: string; data: string }[] = [];
  for (const p of photos) {
    const bytes = await readMediaBytes(p.path).catch(() => null);
    if (bytes) out.push({ mime: p.mime, data: base64(bytes) });
  }
  return out;
}

/** Earlier messages as plain text: old photos and tool steps are named, not sent again. */
export function history(msgs: readonly ChatMsg[]): Wire[] {
  const out: Wire[] = [];
  for (const m of msgs.filter((x) => !x.failed && x.deletedAt === null).slice(-HISTORY)) {
    if (m.role === 'user') out.push({ role: 'user', text: `${m.text}${m.photos?.length ? `\n(${m.photos.length} photo${m.photos.length > 1 ? 's' : ''} sent then)` : ''}`.trim() || '(photo)' });
    else {
      const text = [m.text, m.did?.length ? `(Changed then: ${m.did.join('; ')})` : ''].filter(Boolean).join('\n');
      if (text) out.push({ role: 'assistant', text });
    }
  }
  // A chat has to open with the person.
  while (out[0] && out[0].role !== 'user') out.shift();
  return out;
}

const askPerson = (question: string): Promise<boolean> =>
  new Promise((resolve) => {
    useAiLive.setState({ ask: { question, answer: (yes) => { useAiLive.setState({ ask: null }); resolve(yes); } } });
  });

/** Stop waiting for this turn. What was already changed stays, and can be undone. */
export function stop(): void {
  turn += 1;
  useAiLive.getState().ask?.answer(false);
  useAiLive.setState({ busy: false, doing: '', ask: null });
}

/** Send one message and see it through. */
export async function send(text: string, photos: readonly MediaRef[] = []): Promise<void> {
  if (useAiLive.getState().busy || (!text.trim() && !photos.length)) return;
  const mine = ++turn;
  const current = () => mine === turn;
  const ai = useAi.getState();
  const before = history(ai.msgs);
  const sent = photos.slice(0, MAX_PHOTOS);
  const asked = ai.push({ role: 'user', text: text.trim(), ...(sent.length ? { photos: [...sent] } : {}) });
  useAiLive.setState({ busy: true, doing: 'Thinking', undo: null });

  const did: string[] = [];
  const copies = new Map<StoreName, unknown>();
  let said = '';
  let error = '';
  try {
    const names = Object.fromEntries(sent.map((p, i) => [`P${i + 1}`, p]));
    const images = await imagesOf(sent);
    const label = sent.length ? `\n(Photos attached: ${Object.keys(names).join(', ')})` : '';
    const wire: Wire[] = [...before, { role: 'user', text: `${asked.text || 'What is this? File it where it belongs.'}${label}`, ...(images.length ? { images } : {}) }];
    for (let step = 0; step < STEPS; step++) {
      // Read fresh each step: an area may have been switched off, and the digest moves with each change.
      const s = useAi.getState();
      const reply = await api<Reply>('POST', '/ai/chat', {
        ...(s.provider ? { provider: s.provider } : {}),
        system: systemPrompt({ at: now(), name: useSettings.getState().name, ai: s }), messages: wire, tools: toolsFor(s.hide),
      }, undefined, TIMEOUT_MS);
      if (!current()) break;
      if (reply.text) said = reply.text;
      if (!reply.calls.length) break;
      const results: { id: string; name: string; output: string }[] = [];
      for (const c of reply.calls) {
        if (!current()) break;
        useAiLive.setState({ doing: DOING[c.name] ?? 'Doing it' });
        for (const name of writesOf(c.name, c.input)) {
          const store = name as StoreName;
          if (!copies.has(store)) copies.set(store, registry.get(store)?.snapshot());
        }
        const r = await runTool(c.name, c.input, { photos: names, hide: s.hide, confirm: askPerson });
        if (r.did) did.push(r.did);
        results.push({ id: c.id, name: c.name, output: r.out });
      }
      if (!current()) break;
      wire.push({ role: 'assistant', raw: reply.raw }, { role: 'tool', results });
      useAiLive.setState({ doing: 'Thinking' });
      if (step === STEPS - 1 && !said) said = 'That took too many steps. Ask me for one part at a time.';
    }
  } catch (e) {
    error = sayError(e);
  }

  if (did.length) void reconcile('lokinai').catch(() => undefined);
  const stopped = !current();
  if (stopped && !did.length) return;
  const words = [said, error].filter(Boolean).join('\n\n') || (stopped ? 'Stopped.' : did.length ? 'Done.' : 'I have nothing to add.');
  const row = useAi.getState().push({ role: 'ai', text: words, ...(did.length ? { did } : {}), ...(error && !said && !did.length ? { failed: true } : {}) });
  const changed = [...copies].filter(([k, v]) => !deepEqual(v, registry.get(k)?.snapshot()));
  const undo = changed.length ? { msgId: row.id, before: new Map(changed), after: new Map(changed.map(([k]) => [k, registry.get(k)?.snapshot()] as const)) } : null;
  useAiLive.setState(stopped ? { undo } : { busy: false, doing: '', undo });
}

/** Take back everything the last turn changed. False when something else has changed there since. */
export function undoLast(): boolean {
  const u = useAiLive.getState().undo;
  if (!u) return false;
  useAiLive.setState({ undo: null });
  for (const [k, v] of u.after) if (!deepEqual(v, registry.get(k)?.snapshot())) return false;
  for (const [k, v] of u.before) registry.get(k)?.restore(v);
  void reconcile('lokinai-undo').catch(() => undefined);
  return true;
}

/** Whether the server can answer, and with which models. Throws like `api`. */
export const aiStatus = (): Promise<AiStatus> => api<AiStatus>('GET', '/ai/status');
