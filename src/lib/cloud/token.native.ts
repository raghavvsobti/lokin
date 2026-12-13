import * as SecureStore from 'expo-secure-store';

const KEY = 'lokin.cloud.token';

/** The session token lives in the Android Keystore, never in plain storage. */
export const readToken = (): Promise<string | null> => SecureStore.getItemAsync(KEY, { keychainService: 'lokin.cloud' });
export const writeToken = (t: string): Promise<void> => SecureStore.setItemAsync(KEY, t, { keychainService: 'lokin.cloud' });
export const clearToken = (): Promise<void> => SecureStore.deleteItemAsync(KEY, { keychainService: 'lokin.cloud' });
