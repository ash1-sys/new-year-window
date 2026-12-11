import { handleUpload } from '@vercel/blob/client';
import { keyOk } from '../lib/auth.js';

const PATH_RE = /^cards\/[a-z0-9]{6,40}\/[A-Za-z0-9._-]{1,80}\.(jpe?g|png|webp)$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const json = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!keyOk(clientPayload)) throw new Error('Unauthorized');
        if (!PATH_RE.test(pathname)) throw new Error('Bad path');
        return {
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
          addRandomSuffix: true,
          maximumSizeInBytes: 5 * 1024 * 1024,
        };
      },
      /* Deliberately a no-op: this callback never fires on localhost, so nothing depends on it.
         The client reads the blob URL from upload()'s return value instead. */
      onUploadCompleted: async () => {},
    });
    return res.status(200).json(json);
  } catch (e) {
    const status = e.message === 'Unauthorized' ? 401 : 400;
    return res.status(status).json({ error: e.message });
  }
}
