import { v2 as cloudinary } from 'cloudinary';

/** Where a photo's bytes actually live. Lets tests swap in a fake with no network. */
export interface MediaStore {
  /** Uploads bytes as `publicId`, overwriting whatever was there. Returns the CDN URL. */
  upload(bytes: Buffer, publicId: string, mime: string): Promise<{ url: string }>;
  /** Removes the asset. Missing is fine. */
  destroy(publicId: string): Promise<void>;
}

/** A Cloudinary-backed store. `url` is the `CLOUDINARY_URL` connection string from the Cloudinary dashboard. */
export function createCloudinaryStore(url: string): MediaStore {
  // The SDK reads this one env var on `config()` with no arguments; there is no other way to hand
  // it a connection string directly.
  process.env.CLOUDINARY_URL = url;
  cloudinary.config({ secure: true });
  return {
    async upload(bytes, publicId, mime) {
      const res = await cloudinary.uploader.upload(`data:${mime};base64,${bytes.toString('base64')}`, {
        public_id: publicId,
        resource_type: 'image',
        overwrite: true,
        unique_filename: false,
        invalidate: true,
      });
      return { url: res.secure_url };
    },
    async destroy(publicId) {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    },
  };
}
