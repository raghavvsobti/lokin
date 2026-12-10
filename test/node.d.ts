/**
 * The few Node APIs that test files use. @types/node is not a dependency, so they are declared here.
 * Delete this file when @types/node is installed.
 */
declare const __dirname: string;
declare const global: typeof globalThis;

declare module 'node:path' {
  export function join(...parts: string[]): string;
  export function resolve(...parts: string[]): string;
  export function dirname(p: string): string;
  const path: { join: typeof join; resolve: typeof resolve; dirname: typeof dirname };
  export default path;
}

declare module 'node:fs' {
  export function mkdtempSync(prefix: string): string;
  export function mkdirSync(p: string, o?: { recursive?: boolean }): void;
  export function writeFileSync(p: string, text: string): void;
  export function readFileSync(p: string, encoding: 'utf8'): string;
  export function existsSync(p: string): boolean;
  export function readdirSync(p: string): string[];
  const fs: { mkdtempSync: typeof mkdtempSync; mkdirSync: typeof mkdirSync; writeFileSync: typeof writeFileSync; readFileSync: typeof readFileSync; existsSync: typeof existsSync; readdirSync: typeof readdirSync };
  export default fs;
}

declare module 'node:os' {
  export function tmpdir(): string;
  const os: { tmpdir: typeof tmpdir };
  export default os;
}

declare module 'node:child_process' {
  export function execFileSync(file: string, args: string[], o: { encoding: 'utf8' }): string;
  export function spawnSync(file: string, args: string[], o: { encoding: 'utf8'; env?: Record<string, string> }): { status: number | null; stdout: string; stderr: string };
}

declare module 'node:buffer' {
  /** The subset of Node's Buffer the e2e fixtures use. */
  export class Buffer extends Uint8Array {
    static alloc(size: number, fill?: number): Buffer;
    static from(data: string, encoding: 'base64' | 'utf8'): Buffer;
    writeUInt32LE(value: number, offset: number): number;
    writeUInt16LE(value: number, offset: number): number;
    write(text: string, offset: number): number;
  }
}
