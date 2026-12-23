/**
 * The models Flick can use, called straight from this phone with the person's own key. One shape
 * in, one shape out, whichever answers. Betterish's server is not involved and never sees a key or a word.
 */
import { Platform } from 'react-native';

export type ProviderId = 'claude' | 'gemini' | 'openai';
export type AiTool = { name: string; description: string; /** JSON Schema of the input. */ schema: Record<string, unknown> };
/** `data` is base64 with no `data:` prefix. */
export type AiImage = { mime: string; data: string };
export type AiMessage =
  | { role: 'user'; text: string; images?: AiImage[] }
  | { role: 'assistant'; text: string }
  /** An answer from earlier in this same turn, exactly as the model gave it. Models check their own signatures on it. */
  | { role: 'assistant'; raw: unknown }
  | { role: 'tool'; results: { id: string; name: string; output: string }[] };
export type AiRequest = { system: string; messages: AiMessage[]; tools: AiTool[] };
export type AiCall = { id: string; name: string; input: Record<string, unknown> };
/** `raw` goes back as `{ role: 'assistant', raw }` with the tool results. */
export type AiReply = { text: string; calls: AiCall[]; raw: unknown; /** Tokens this one answer used. */ usage?: { in: number; out: number } };
export type AiProvider = { id: ProviderId; model: string; ask: (req: AiRequest, signal?: AbortSignal) => Promise<AiReply> };

/** Why a model did not answer. `status` is its HTTP status, 0 when it could not be reached. */
export class AiError extends Error {
  constructor(readonly status: number, readonly detail = '') {
    super(`ai ${status}`);
  }
}

/** What one person saved for one service. `model` and `base` are only set when they changed them. */
export type KeyInfo = { key: string; model?: string; base?: string };

export const PROVIDERS: readonly { id: ProviderId; name: string; model: string; keyUrl: string; hint: string; /** How to get a key, one tap at a time. */ steps: readonly string[] }[] = [
  { id: 'claude', name: 'Claude', model: 'claude-haiku-5-5', keyUrl: 'https://platform.claude.com/settings/keys', hint: 'sk-ant-...', steps: [
    'Tap “Open the key page” and sign in, or make an account.',
    'Add a little credit under Billing. Claude needs it before a key works.',
    'On the API keys page, tap “Create key” and name it Betterish.',
    'Copy the key at once. It starts with sk-ant- and is shown only one time.',
    'Come back here, paste it, pick a model and tap “Save key”.',
  ] },
  { id: 'gemini', name: 'Gemini', model: 'gemini-3.8-flash', keyUrl: 'https://aistudio.google.com/apikey', hint: 'Your Gemini key', steps: [
    'Tap “Open the key page” and sign in with your Google account.',
    'Accept the terms if it asks.',
    'Tap “Create API key”. If it asks for a project, pick one or make a new one.',
    'Copy the key.',
    'Come back here, paste it, pick a model and tap “Save key”.',
  ] },
  { id: 'openai', name: 'Other', model: '', keyUrl: 'https://platform.openai.com/api-keys', hint: 'Your key', steps: [
    'This is for OpenAI, OpenRouter, Groq or anything in the OpenAI format.',
    'Make a key on that service’s site and copy it.',
    'Paste it here.',
    'Not OpenAI? Put the service’s address too. It usually ends in /v1.',
    'Tap “Show the models”, pick one, then tap “Save key”.',
  ] },
];
export const OPENAI_BASE = 'https://api.openai.com/v1';

export type ModelOption = { id: string; name: string; line?: string; tag?: string };

/** The ones worth picking from, cheapest first. "See every model" asks the service for the rest. */
export const MODELS: Record<ProviderId, readonly ModelOption[]> = {
  claude: [
    { id: 'claude-haiku-5-5', name: 'Haiku 5.5', line: 'Quick answers, adding and ticking things. Start here.', tag: 'Cheapest' },
    { id: 'claude-sonnet-5-6', name: 'Sonnet 5.6', line: 'Better plans and weekly reviews.', tag: 'Balanced' },
    { id: 'claude-opus-5-6', name: 'Opus 5.6', line: 'Thinks harder about patterns. Slower.', tag: 'Deep' },
    { id: 'claude-fable-5-2', name: 'Fable 5.2', line: 'The strongest one, at the highest price.', tag: 'Priciest' },
  ],
  gemini: [
    { id: 'gemini-3.5-flash-lite', name: '3.5 Flash-Lite', line: 'Quick answers, adding and ticking things.', tag: 'Fastest' },
    { id: 'gemini-3.8-flash', name: '3.8 Flash', line: 'Good at everything Betterish needs. Start here.', tag: 'Balanced' },
    { id: 'gemini-4-argon', name: '4 Argon', line: 'Thinks harder about patterns and plans.', tag: 'Deep' },
  ],
  openai: [],
};

/** Whose key this looks like, when its first letters say so. */
export const guess = (key: string): ProviderId | null => (/^sk-ant-/.test(key.trim()) ? 'claude' : /^AIza/.test(key.trim()) ? 'gemini' : null);

const TIMEOUT_MS = 90_000;
const MAX_TOKENS = 8000;

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : {});
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const arr = (v: unknown): Json[] => (Array.isArray(v) ? v.map(obj) : []);

async function call(url: string, headers: Record<string, string>, body?: unknown, signal?: AbortSignal): Promise<Json> {
  const ctl = new AbortController();
  const quit = () => ctl.abort();
  const timer = setTimeout(quit, TIMEOUT_MS);
  signal?.addEventListener('abort', quit);
  try {
    let res: Response;
    try {
      res = await fetch(url, body === undefined ? { headers, signal: ctl.signal } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctl.signal });
    } catch {
      throw new AiError(0);
    }
    const json = obj(await res.json().catch(() => null));
    if (!res.ok) throw new AiError(res.status, String(obj(json.error).message ?? '').slice(0, 300));
    return json;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', quit);
  }
}

const claudeHeaders = (key: string): Record<string, string> => ({
  'x-api-key': key, 'anthropic-version': '2023-06-01',
  // Claude asks a web page to say it knows the key sits in this browser. It is the person's own key.
  ...(Platform.OS === 'web' ? { 'anthropic-dangerous-direct-browser-access': 'true' } : {}),
});

/** Claude, through the Messages API. */
function claude(key: string, model: string): AiProvider {
  const turn = (m: AiMessage): Json => {
    if (m.role === 'tool') return { role: 'user', content: m.results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: r.output })) };
    if (m.role === 'assistant') return { role: 'assistant', content: 'raw' in m ? m.raw : m.text };
    const images = (m.images ?? []).map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.mime, data: i.data } }));
    return { role: 'user', content: [...images, { type: 'text', text: m.text }] };
  };
  return {
    id: 'claude',
    model,
    async ask(req: AiRequest, signal?: AbortSignal): Promise<AiReply> {
      const out = await call('https://api.anthropic.com/v1/messages', claudeHeaders(key), {
        model,
        max_tokens: MAX_TOKENS,
        system: req.system,
        tools: req.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema })),
        messages: req.messages.map(turn),
      }, signal);
      const blocks = arr(out.content);
      return {
        text: blocks.filter((b) => b.type === 'text').map((b) => String(b.text ?? '')).join('\n').trim(),
        calls: blocks.filter((b) => b.type === 'tool_use').map((b): AiCall => ({ id: String(b.id), name: String(b.name), input: obj(b.input) })),
        raw: out.content ?? [],
        usage: { in: n(obj(out.usage).input_tokens) + n(obj(out.usage).cache_creation_input_tokens) + n(obj(out.usage).cache_read_input_tokens), out: n(obj(out.usage).output_tokens) },
      };
    },
  };
}

/** Gemini, through generateContent. */
function gemini(key: string, model: string): AiProvider {
  const turn = (m: AiMessage): Json => {
    if (m.role === 'tool') {
      return { role: 'user', parts: m.results.map((r) => ({ functionResponse: { ...(r.id.startsWith('local-') ? {} : { id: r.id }), name: r.name, response: { result: r.output } } })) };
    }
    if (m.role === 'assistant') return 'raw' in m ? obj(m.raw) : { role: 'model', parts: [{ text: m.text }] };
    return { role: 'user', parts: [...(m.images ?? []).map((i) => ({ inlineData: { mimeType: i.mime, data: i.data } })), { text: m.text }] };
  };
  return {
    id: 'gemini',
    model,
    async ask(req: AiRequest, signal?: AbortSignal): Promise<AiReply> {
      const out = await call(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': key }, {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map(turn),
        ...(req.tools.length ? { tools: [{ functionDeclarations: req.tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.schema })) }] } : {}),
        generationConfig: { maxOutputTokens: MAX_TOKENS },
      }, signal);
      const content = obj(arr(out.candidates)[0]?.content);
      const parts = arr(content.parts);
      return {
        // Parts marked `thought` are the model thinking out loud, not its answer.
        text: parts.filter((p) => typeof p.text === 'string' && p.thought !== true).map((p) => String(p.text)).join('').trim(),
        calls: parts.flatMap((p, i): AiCall[] => {
          if (!p.functionCall) return [];
          const f = obj(p.functionCall);
          return [{ id: f.id ? String(f.id) : `local-${i}`, name: String(f.name), input: obj(f.args) }];
        }),
        // The whole turn goes back untouched: Gemini refuses a function call that lost its signature.
        raw: { role: 'model', ...content },
        usage: { in: n(obj(out.usageMetadata).promptTokenCount), out: n(obj(out.usageMetadata).candidatesTokenCount) + n(obj(out.usageMetadata).thoughtsTokenCount) },
      };
    },
  };
}

/** Any service that speaks the OpenAI chat completions format: OpenAI, OpenRouter, Groq, a model at home. */
function openai(key: string, model: string, base: string): AiProvider {
  const turn = (m: AiMessage): Json[] => {
    if (m.role === 'tool') return m.results.map((r) => ({ role: 'tool', tool_call_id: r.id, content: r.output }));
    if (m.role === 'assistant') return ['raw' in m ? obj(m.raw) : { role: 'assistant', content: m.text }];
    if (!m.images?.length) return [{ role: 'user', content: m.text }];
    return [{ role: 'user', content: [{ type: 'text', text: m.text }, ...m.images.map((i) => ({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.data}` } }))] }];
  };
  return {
    id: 'openai',
    model,
    async ask(req: AiRequest, signal?: AbortSignal): Promise<AiReply> {
      const out = await call(`${base.replace(/\/+$/, '')}/chat/completions`, { Authorization: `Bearer ${key}` }, {
        model,
        messages: [{ role: 'system', content: req.system }, ...req.messages.flatMap(turn)],
        ...(req.tools.length ? { tools: req.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.schema } })) } : {}),
      }, signal);
      const msg = obj(arr(out.choices)[0]?.message);
      return {
        text: typeof msg.content === 'string' ? msg.content.trim() : '',
        calls: arr(msg.tool_calls).map((t): AiCall => {
          const f = obj(t.function);
          let input: unknown = {};
          try { input = JSON.parse(String(f.arguments ?? '{}')); } catch { /* the app says what is missing */ }
          return { id: String(t.id), name: String(f.name), input: obj(input) };
        }),
        raw: msg,
        usage: { in: n(obj(out.usage).prompt_tokens), out: n(obj(out.usage).completion_tokens) },
      };
    },
  };
}

/** A model ready to ask, from what the person saved. */
export function providerOf(id: ProviderId, k: KeyInfo): AiProvider {
  const model = k.model?.trim() || PROVIDERS.find((p) => p.id === id)!.model;
  if (id === 'claude') return claude(k.key, model);
  if (id === 'gemini') return gemini(k.key, model);
  return openai(k.key, model, k.base?.trim() || OPENAI_BASE);
}

/** Gemini models that do not chat: pictures, voices, vectors, robots. */
const NOT_CHAT = /image|tts|live|embed|audio|robot|computer|transcribe|translate|imagen|veo|lyria|aqa/i;

/** Every chat model this key may use, as the service lists them. Throws `AiError` like `ask`. */
export async function listModels(id: ProviderId, k: KeyInfo): Promise<ModelOption[]> {
  const key = k.key.trim();
  if (id === 'claude') {
    const out = await call('https://api.anthropic.com/v1/models?limit=100', claudeHeaders(key));
    return arr(out.data).map((m) => ({ id: String(m.id), name: String(m.display_name ?? m.id) }));
  }
  if (id === 'gemini') {
    const out = await call('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { 'x-goog-api-key': key });
    return arr(out.models)
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => ({ id: String(m.name).replace(/^models\//, ''), name: String(m.displayName ?? m.name) }))
      .filter((m) => m.id.startsWith('gemini') && !NOT_CHAT.test(m.id));
  }
  const out = await call(`${(k.base?.trim() || OPENAI_BASE).replace(/\/+$/, '')}/models`, { Authorization: `Bearer ${key}` });
  return arr(out.data).map((m) => ({ id: String(m.id), name: String(m.id) })).filter((m) => !NOT_CHAT.test(m.id)).sort((a, b) => a.id.localeCompare(b.id));
}
