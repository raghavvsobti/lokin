import { AiError, type AiCall, type AiMessage, type AiProvider, type AiReply, type AiRequest } from './types';

const TIMEOUT_MS = 90_000;
const MAX_TOKENS = 8000;

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): Json[] => (Array.isArray(v) ? v.map(obj) : []);

async function post(fetcher: typeof fetch, url: string, headers: Record<string, string>, body: unknown): Promise<Json> {
  let res: Response;
  try {
    res = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new AiError(0);
  }
  if (!res.ok) throw new AiError(res.status);
  return obj(await res.json().catch(() => null));
}

/** Claude, through the Messages API. */
export function claude(key: string, model: string, fetcher: typeof fetch = fetch): AiProvider {
  const turn = (m: AiMessage): Json => {
    if (m.role === 'tool') return { role: 'user', content: m.results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: r.output })) };
    if (m.role === 'assistant') return { role: 'assistant', content: 'raw' in m ? m.raw : m.text };
    const images = (m.images ?? []).map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.mime, data: i.data } }));
    return { role: 'user', content: [...images, { type: 'text', text: m.text }] };
  };
  return {
    id: 'claude',
    model,
    async ask(req: AiRequest): Promise<AiReply> {
      const out = await post(fetcher, 'https://api.anthropic.com/v1/messages', { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, {
        model,
        max_tokens: MAX_TOKENS,
        system: req.system,
        tools: req.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema })),
        messages: req.messages.map(turn),
      });
      const blocks = arr(out.content);
      return {
        text: blocks.filter((b) => b.type === 'text').map((b) => String(b.text ?? '')).join('\n').trim(),
        calls: blocks.filter((b) => b.type === 'tool_use').map((b): AiCall => ({ id: String(b.id), name: String(b.name), input: obj(b.input) })),
        raw: out.content ?? [],
      };
    },
  };
}

/** Gemini, through generateContent. */
export function gemini(key: string, model: string, fetcher: typeof fetch = fetch): AiProvider {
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
    async ask(req: AiRequest): Promise<AiReply> {
      const out = await post(fetcher, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': key }, {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map(turn),
        ...(req.tools.length ? { tools: [{ functionDeclarations: req.tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.schema })) }] } : {}),
        generationConfig: { maxOutputTokens: MAX_TOKENS },
      });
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
      };
    },
  };
}

/** Any service that speaks the OpenAI chat completions format: OpenAI, OpenRouter, Groq, a model at home. */
export function openai(key: string, model: string, base: string, fetcher: typeof fetch = fetch): AiProvider {
  const turn = (m: AiMessage): Json[] => {
    if (m.role === 'tool') return m.results.map((r) => ({ role: 'tool', tool_call_id: r.id, content: r.output }));
    if (m.role === 'assistant') return ['raw' in m ? obj(m.raw) : { role: 'assistant', content: m.text }];
    if (!m.images?.length) return [{ role: 'user', content: m.text }];
    return [{ role: 'user', content: [{ type: 'text', text: m.text }, ...m.images.map((i) => ({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.data}` } }))] }];
  };
  return {
    id: 'openai',
    model,
    async ask(req: AiRequest): Promise<AiReply> {
      const out = await post(fetcher, `${base.replace(/\/+$/, '')}/chat/completions`, { Authorization: `Bearer ${key}` }, {
        model,
        messages: [{ role: 'system', content: req.system }, ...req.messages.flatMap(turn)],
        ...(req.tools.length ? { tools: req.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.schema } })) } : {}),
      });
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
      };
    },
  };
}
