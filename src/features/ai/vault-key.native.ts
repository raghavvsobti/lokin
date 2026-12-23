import * as SecureStore from 'expo-secure-store';

const NAME = 'lokin.ai.keys';

/** Model keys live in the phone's keystore: not in the app's data, so never in sync, exports or backups made by Betterish. */
export const readKeys = (): Promise<string | null> => SecureStore.getItemAsync(NAME);
export const writeKeys = (json: string): Promise<void> => SecureStore.setItemAsync(NAME, json);
export const clearKeys = (): Promise<void> => SecureStore.deleteItemAsync(NAME);
