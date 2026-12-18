import { createClient } from '@supabase/supabase-js';
import type { MediaStore } from './store';

/** How long a signed download URL stays good for. One GET uses it right away; no reason for longer. */
const SIGNED_URL_SECONDS = 300;

/**
 * Backed by a private Supabase Storage bucket, so a photo's URL only works for the five minutes
 * after someone actually asks for it, instead of being guessable and permanent like Cloudinary's.
 */
export function createSupabaseStore(url: string, serviceRoleKey: string, bucket: string): MediaStore {
  const client = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
  const files = client.storage.from(bucket);

  async function urlFor(publicId: string): Promise<string> {
    const { data, error } = await files.createSignedUrl(publicId, SIGNED_URL_SECONDS);
    if (error || !data) throw error ?? new Error('could not sign a URL for that photo');
    return data.signedUrl;
  }

  return {
    async upload(bytes, publicId, mime) {
      const { error } = await files.upload(publicId, bytes, { contentType: mime, upsert: true });
      if (error) throw error;
      return { url: await urlFor(publicId) };
    },
    urlFor,
    async destroy(publicId) {
      const { error } = await files.remove([publicId]);
      if (error) throw error;
    },
  };
}
