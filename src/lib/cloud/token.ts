const KEY = 'lokin.cloud.token';

/** The browser has no keystore. The token sits in localStorage for this site only and goes on sign out. */
const ls = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export const readToken = async (): Promise<string | null> => ls()?.getItem(KEY) ?? null;
export const writeToken = async (t: string): Promise<void> => { ls()?.setItem(KEY, t); };
export const clearToken = async (): Promise<void> => { ls()?.removeItem(KEY); };
