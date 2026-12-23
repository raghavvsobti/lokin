/** Where a photo's bytes actually live: Cloudflare R2 today, swappable behind this interface. */
export interface MediaStore {
  upload(bytes: Buffer, publicId: string, mime: string): Promise<{ url: string }>;
  /** A fresh URL to read this photo right now. Called on every GET, since a signed URL expires. */
  urlFor(publicId: string): Promise<string>;
  /** The photo's bytes, or null when nothing is stored under that name. */
  read(publicId: string): Promise<Uint8Array | null>;
  destroy(publicId: string): Promise<void>;
}

/** `media/squad/<id>.jpg` to a storage object key, namespaced by user and kept extension-free. */
export function publicIdOf(userId: string, path: string): string {
  return `lokin/${userId}/${path.replace(/^media\//, '').replace(/\.[A-Za-z0-9]+$/, '')}`;
}
