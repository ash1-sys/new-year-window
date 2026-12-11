import { list } from '@vercel/blob';
import { keyOk, headerKey } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!keyOk(headerKey(req))) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const found = [];
    let cursor;
    do {
      const page = await list({ prefix: 'cards/', cursor, limit: 1000 });
      for (const b of page.blobs) {
        const m = /^cards\/([a-z0-9]+)\/card\.json$/.exec(b.pathname);
        if (m) found.push({ id: m[1], url: b.url, lastModified: b.uploadedAt });
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);

    const cards = await Promise.all(found.map(async (c) => {
      let name = '';
      try {
        const r = await fetch(`${c.url}?t=${Date.now()}`, { cache: 'no-store' });
        if (r.ok) name = String((await r.json()).name || '');
      } catch (e) { /* leave the name blank */ }
      return { id: c.id, name, lastModified: c.lastModified };
    }));
    cards.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ cards });
  } catch (e) {
    return res.status(500).json({ error: 'Could not list cards' });
  }
}
