import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { claude, gemini, openai } from '../src/ai/providers';
import { AiError, type AiProvider, type AiRequest } from '../src/ai/types';
import { createApp } from '../src/app';
import { loadConfig } from '../src/config';
import { createMemoryDb } from '../src/memoryDb';
import type { Db } from '../src/repo';

const tools = [{ name: 'add_task', description: 'Add', schema: { type: 'object', properties: {} } }];
const ask: AiRequest = { system: 'be kind', messages: [{ role: 'user', text: 'hi', images: [{ mime: 'image/jpeg', data: 'QUJD' }] }], tools };
const body = { system: 's', messages: [{ role: 'user', text: 'hi' }], tools };

/** A fetch that records the call and answers with `out`. */
function fake(out: unknown, status = 200) {
  const calls: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify(out), { status });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe('AI-S the models', () => {
  it('AI-S01 Claude: photo, tools and the answer map both ways, and its own turn goes back untouched', async () => {
    const content = [{ type: 'thinking', thinking: 'x', signature: 'sig' }, { type: 'text', text: 'Done.' }, { type: 'tool_use', id: 't1', name: 'add_task', input: { title: 'Milk' } }];
    const { f, calls } = fake({ content });
    const p = claude('KEY', 'claude-haiku-5-5', f);
    const out = await p.ask(ask);
    expect(out).toEqual({ text: 'Done.', calls: [{ id: 't1', name: 'add_task', input: { title: 'Milk' } }], raw: content });
    expect(calls[0]!.headers['x-api-key']).toBe('KEY');
    expect(calls[0]!.body).toMatchObject({ model: 'claude-haiku-5-5', system: 'be kind', tools: [{ name: 'add_task', input_schema: { type: 'object' } }] });
    await p.ask({ ...ask, messages: [...ask.messages, { role: 'assistant', raw: out.raw }, { role: 'tool', results: [{ id: 't1', name: 'add_task', output: 'ok' }] }] });
    const sent = calls[1]!.body.messages as { role: string; content: unknown }[];
    expect(sent[1]).toEqual({ role: 'assistant', content });
    expect(sent[2]).toEqual({ role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] });
  });

  it('AI-S02 Gemini: the thought signature survives the round trip and thoughts are not shown', async () => {
    const parts = [{ text: 'hmm', thought: true }, { text: 'Adding it.' }, { functionCall: { name: 'add_task', args: { title: 'Milk' } }, thoughtSignature: 'SIG' }];
    const { f, calls } = fake({ candidates: [{ content: { role: 'model', parts } }] });
    const p = gemini('KEY', 'gemini-3.8-flash', f);
    const out = await p.ask(ask);
    expect(out.text).toBe('Adding it.');
    expect(out.calls).toEqual([{ id: 'local-2', name: 'add_task', input: { title: 'Milk' } }]);
    expect(calls[0]!.url).toContain('/models/gemini-3.8-flash:generateContent');
    expect(calls[0]!.url).not.toContain('KEY');
    await p.ask({ ...ask, messages: [...ask.messages, { role: 'assistant', raw: out.raw }, { role: 'tool', results: [{ id: 'local-2', name: 'add_task', output: 'ok' }] }] });
    const sent = calls[1]!.body.contents as unknown[];
    expect(sent[1]).toEqual({ role: 'model', parts });
    expect(sent[2]).toEqual({ role: 'user', parts: [{ functionResponse: { name: 'add_task', response: { result: 'ok' } } }] });
  });

  it('AI-S03 the OpenAI format: broken arguments become an empty input, and the address is configurable', async () => {
    const message = { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'add_task', arguments: '{bad' } }] };
    const { f, calls } = fake({ choices: [{ message }] });
    const out = await openai('KEY', 'm', 'https://home.test/v1/', f).ask(ask);
    expect(out).toEqual({ text: '', calls: [{ id: 'c1', name: 'add_task', input: {} }], raw: message });
    expect(calls[0]!.url).toBe('https://home.test/v1/chat/completions');
  });

  it('AI-S04 a refusal carries its status', async () => {
    await expect(claude('K', 'm', fake({}, 401).f).ask(ask)).rejects.toMatchObject({ status: 401 });
  });
});

describe('AI-S the route', () => {
  let db: Db;
  const config = { ...loadConfig({ NODE_ENV: 'test' }), aiAllowedEmails: ['ana@example.com'], aiDailyLimit: 2 };
  const provider = (over: Partial<AiProvider> = {}): AiProvider => ({ id: 'claude', model: 'm', ask: vi.fn(async () => ({ text: 'hello', calls: [], raw: [] })), ...over });
  const app = (ai: AiProvider[], c = config) => createApp({ db, config: c, media: null, ai });
  const token = async (a: ReturnType<typeof createApp>, email: string) =>
    ({ Authorization: `Bearer ${(await request(a).post('/auth/signup').send({ email, password: 'hunter2hunter2', name: 'A' })).body.token as string}` });
  beforeEach(() => { db = createMemoryDb(); vi.spyOn(console, 'error').mockImplementation(() => undefined); });

  it('AI-S05 needs a sign-in, and an account on the list', async () => {
    const p = provider();
    const a = app([p]);
    expect((await request(a).post('/ai/chat').send(body)).status).toBe(401);
    const stranger = await token(a, 'eve@example.com');
    expect((await request(a).post('/ai/chat').set(stranger).send(body)).body.error).toBe('not_allowed');
    expect((await request(a).get('/ai/status').set(stranger)).body.allowed).toBe(false);
    expect(p.ask).not.toHaveBeenCalled();
    const ana = await token(a, 'Ana@example.com');
    const res = await request(a).post('/ai/chat').set(ana).send(body);
    expect(res.body).toMatchObject({ text: 'hello', provider: 'claude', model: 'm' });
  });

  it('AI-S06 an empty list means nobody, and no key says so', async () => {
    const a = app([provider()], { ...config, aiAllowedEmails: [] });
    expect((await request(a).post('/ai/chat').set(await token(a, 'ana@example.com')).send(body)).status).toBe(403);
    db = createMemoryDb();
    const b = app([]);
    expect((await request(b).post('/ai/chat').set(await token(b, 'ana@example.com')).send(body)).body.error).toBe('not_configured');
  });

  it('AI-S07 the app picks the model, and the day has a limit', async () => {
    const g = provider({ id: 'gemini' });
    const a = app([provider(), g]);
    const ana = await token(a, 'ana@example.com');
    expect((await request(a).post('/ai/chat').set(ana).send({ ...body, provider: 'gemini' })).body.provider).toBe('gemini');
    expect((await request(a).post('/ai/chat').set(ana).send(body)).body.provider).toBe('claude');
    expect((await request(a).post('/ai/chat').set(ana).send(body)).status).toBe(429);
  });

  it('AI-S08 malformed requests never reach a model', async () => {
    const p = provider();
    const a = app([p], { ...config, aiDailyLimit: 100 });
    const ana = await token(a, 'ana@example.com');
    const img = { mime: 'image/jpeg', data: 'QUJD' };
    for (const bad of [
      {}, { ...body, messages: [] }, { ...body, messages: [{ role: 'system', text: 'x' }] },
      { ...body, messages: [{ role: 'user', text: 'x', images: Array(5).fill(img) }] },
      { ...body, messages: [{ role: 'user', text: 'x', images: [{ mime: 'text/html', data: 'QUJD' }] }] },
      { ...body, tools: [{ name: 'Bad Name', description: '', schema: {} }] },
    ]) expect((await request(a).post('/ai/chat').set(ana).send(bad)).status).toBe(400);
    expect(p.ask).not.toHaveBeenCalled();
  });

  it('AI-S09 a model failure is explained without its details', async () => {
    const a = app([provider({ ask: async () => { throw new AiError(401); } })]);
    const res = await request(a).post('/ai/chat').set(await token(a, 'ana@example.com')).send(body);
    expect([res.status, res.body.error]).toEqual([502, 'bad_key']);
  });

  it('AI-S10 the environment picks the default model', () => {
    const c = loadConfig({ AI_PROVIDER: 'Gemini', GEMINI_API_KEY: 'k', AI_ALLOWED_EMAILS: 'Ana@Example.com, b@x.y', AI_DAILY_LIMIT: 'nope' });
    expect([c.aiProvider, c.aiAllowedEmails, c.aiDailyLimit]).toEqual(['gemini', ['ana@example.com', 'b@x.y'], 300]);
  });
});
