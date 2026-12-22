/** What the app sends and gets back, the same whichever model answers. */

export interface AiTool {
  name: string;
  description: string;
  /** JSON Schema of the input object. */
  schema: Record<string, unknown>;
}

export interface AiImage {
  mime: string;
  /** Base64, no data: prefix. */
  data: string;
}

export type AiMessage =
  | { role: 'user'; text: string; images?: AiImage[] }
  | { role: 'assistant'; text: string }
  /** An answer from earlier in this same turn, exactly as the model gave it. Models check their own signatures on it. */
  | { role: 'assistant'; raw: unknown }
  | { role: 'tool'; results: { id: string; name: string; output: string }[] };

export interface AiRequest {
  system: string;
  messages: AiMessage[];
  tools: AiTool[];
}

export interface AiCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface AiReply {
  text: string;
  calls: AiCall[];
  /** To send back as `{ role: 'assistant', raw }` with the tool results. */
  raw: unknown;
}

export interface AiProvider {
  id: 'claude' | 'gemini' | 'openai';
  model: string;
  ask(req: AiRequest): Promise<AiReply>;
}

/** The model's service refused or failed. `status` is its HTTP status, 0 when it could not be reached. */
export class AiError extends Error {
  constructor(readonly status: number) {
    super(`ai ${status}`);
  }
}
