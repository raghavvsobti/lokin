import { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import type { Config } from '../config';
import { fail } from '../http';
import { createLimiter } from '../limiter';
import type { Db } from '../repo';
import { claude, gemini, openai } from './providers';
import { AiError, type AiImage, type AiMessage, type AiProvider, type AiRequest, type AiTool } from './types';

const DAY = 24 * 60 * 60 * 1000;
const MAX_MESSAGES = 80;
const MAX_TOOLS = 60;
const MAX_IMAGES = 4;
const MAX_TEXT = 200_000;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** The models this server has a key for, the default one first. */
export function providersOf(c: Config): AiProvider[] {
  const all: AiProvider[] = [
    ...(c.anthropicApiKey ? [claude(c.anthropicApiKey, c.anthropicModel)] : []),
    ...(c.geminiApiKey ? [gemini(c.geminiApiKey, c.geminiModel)] : []),
    ...(c.openaiApiKey ? [openai(c.openaiApiKey, c.openaiModel, c.openaiBaseUrl)] : []),
  ];
  return all.sort((a, b) => Number(b.id === c.aiProvider) - Number(a.id === c.aiProvider));
}

const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function messageOf(m: unknown): AiMessage | null {
  if (!rec(m)) return null;
  if (m.role === 'user') {
    if (!str(m.text, MAX_TEXT)) return null;
    const images = m.images === undefined ? [] : m.images;
    if (!Array.isArray(images) || images.length > MAX_IMAGES) return null;
    if (!images.every((i) => rec(i) && IMAGE_TYPES.includes(String(i.mime)) && typeof i.data === 'string' && /^[A-Za-z0-9+/=]+$/.test(i.data))) return null;
    return { role: 'user', text: m.text, images: images as AiImage[] };
  }
  if (m.role === 'assistant') {
    if (m.raw !== undefined) return rec(m.raw) || Array.isArray(m.raw) ? { role: 'assistant', raw: m.raw } : null;
    return str(m.text, MAX_TEXT) && m.text ? { role: 'assistant', text: m.text } : null;
  }
  if (m.role === 'tool' && Array.isArray(m.results) && m.results.length > 0) {
    const ok = m.results.every((r) => rec(r) && str(r.id, 200) && str(r.name, 100) && str(r.output, MAX_TEXT));
    return ok ? { role: 'tool', results: m.results as { id: string; name: string; output: string }[] } : null;
  }
  return null;
}

/** The request with only the fields we know, or null when any part is wrong. */
export function requestOf(body: unknown): AiRequest | null {
  if (!rec(body) || !str(body.system, MAX_TEXT)) return null;
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) return null;
  const messages = body.messages.map(messageOf);
  if (messages.some((m) => m === null)) return null;
  const tools = body.tools ?? [];
  if (!Array.isArray(tools) || tools.length > MAX_TOOLS) return null;
  if (!tools.every((t) => rec(t) && str(t.name, 64) && /^[a-z_]+$/.test(t.name) && str(t.description, 4000) && rec(t.schema))) return null;
  return {
    system: body.system,
    messages: messages as AiMessage[],
    tools: (tools as AiTool[]).map((t) => ({ name: t.name, description: t.description, schema: t.schema })),
  };
}

/**
 * lokinAi. The keys live here and never reach a phone. The app keeps the chat and runs the tools:
 * this only passes one step to a model and hands the answer back. Nothing is stored or logged.
 *
 * Every answer costs the owner money and anyone may make an account, so it is off until
 * AI_ALLOWED_EMAILS names who may use it, and each day has a cap.
 */
export function aiRouter(db: Db, config: Config, providers: AiProvider[] = providersOf(config)): Router {
  const r = Router();
  const mine = createLimiter(config.aiDailyLimit, DAY);
  const everyone = createLimiter(config.aiDailyLimit * 5, DAY);
  r.use('/ai', requireAuth(db));

  const allowed = async (userId: string): Promise<boolean> => {
    if (config.aiAllowedEmails.includes('*')) return true;
    const user = await db.users.findById(userId);
    return !!user && config.aiAllowedEmails.includes(user.email.toLowerCase());
  };

  r.get('/ai/status', async (_req, res) => {
    const { userId } = res.locals.auth as { userId: string };
    res.json({ ready: providers.length > 0, allowed: await allowed(userId), providers: providers.map((p) => ({ id: p.id, model: p.model })) });
  });

  r.post('/ai/chat', async (req, res) => {
    const { userId } = res.locals.auth as { userId: string };
    if (!providers.length) return fail(res, 503, 'not_configured', 'lokinAi has no model key on this server yet.');
    if (!(await allowed(userId))) return fail(res, 403, 'not_allowed', 'This account is not on the lokinAi list of this server.');
    const ask = requestOf(req.body);
    if (!ask) return fail(res, 400, 'bad_request', 'That message could not be read.');
    if (!mine.hit(userId) || !everyone.hit('all')) return fail(res, 429, 'slow_down', 'lokinAi has hit its limit for today. It resets within a day.');
    const want = (req.body as { provider?: unknown }).provider;
    const p = providers.find((x) => x.id === want) ?? providers[0]!;
    try {
      const reply = await p.ask(ask);
      res.json({ ...reply, provider: p.id, model: p.model });
    } catch (e) {
      const status = e instanceof AiError ? e.status : -1;
      // The status only: a prompt holds someone's life.
      console.error('ai failed:', p.id, status);
      if (status === 401 || status === 403) return fail(res, 502, 'bad_key', `The ${p.id} key on the server was refused.`);
      if (status === 429 || status === 529) return fail(res, 503, 'busy', 'The model is busy or out of credit. Try again in a minute.');
      if (status === 404) return fail(res, 502, 'bad_model', `The server is set to a ${p.id} model that does not exist: ${p.model}.`);
      return fail(res, 502, 'ai_failed', 'The model did not answer. Try again.');
    }
  });

  return r;
}
