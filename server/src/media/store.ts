/** Where a photo's bytes actually live: Supabase Storage today, swappable behind this interface. */
export interface MediaStore {
  upload(bytes: Buffer, publicId: string, mime: string): Promise<{ url: string }>;
  /** A fresh URL to read this photo right now. Called on every GET, since a signed URL expires. */
  urlFor(publicId: string): Promise<string>;
  destroy(publicId: string): Promise<void>;
}

/** `media/squad/<id>.jpg` to a storage object key, namespaced by user and kept extension-free. */
export function publicIdOf(userId: string, path: string): string {
  return `lokin/${userId}/${path.replace(/^media\//, '').replace(/\.[A-Za-z0-9]+$/, '')}`;
}
