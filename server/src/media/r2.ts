import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { MediaStore } from './store';

/** How long a signed download URL stays good for. One GET uses it right away; no reason for longer. */
const SIGNED_URL_SECONDS = 300;

/**
 * Backed by a private Cloudflare R2 bucket (R2 speaks the S3 API), so a photo's URL only works for
 * the five minutes after someone actually asks for it, instead of being guessable and permanent
 * like Cloudinary's.
 */
export function createR2Store(accountId: string, accessKeyId: string, secretAccessKey: string, bucket: string): MediaStore {
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  async function urlFor(publicId: string): Promise<string> {
    return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: publicId }), { expiresIn: SIGNED_URL_SECONDS });
  }

  return {
    async upload(bytes, publicId, mime) {
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: publicId, Body: bytes, ContentType: mime }));
      return { url: await urlFor(publicId) };
    },
    urlFor,
    async read(publicId) {
      try {
        const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: publicId }));
        return out.Body ? await out.Body.transformToByteArray() : null;
      } catch (e) {
        const name = (e as { name?: string }).name;
        if (name === 'NoSuchKey' || name === 'NotFound') return null;
        throw e;
      }
    },
    async destroy(publicId) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: publicId }));
    },
  };
}
