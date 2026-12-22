const NAME = 'lokin.ai.keys';

/** The browser has no keystore. The keys sit in localStorage for this site only, like the session token. */
const ls = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export const readKeys = async (): Promise<string | null> => ls()?.getItem(NAME) ?? null;
export const writeKeys = async (json: string): Promise<void> => { ls()?.setItem(NAME, json); };
export const clearKeys = async (): Promise<void> => { ls()?.removeItem(NAME); };
