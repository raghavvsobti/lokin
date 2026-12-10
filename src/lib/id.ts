import * as Crypto from 'expo-crypto';

/** A record id. UUID v4 for user data, `seed:<store>:<slug>` for sample data. */
export type Id = string;

/** A new lower case UUID v4. */
export function newId(): Id {
  return Crypto.randomUUID().toLowerCase();
}

/** The stable id of a sample record, for example `seed:account:mira`. */
export function seedId(store: string, slug: string): Id {
  return `seed:${store}:${slug}`;
}
