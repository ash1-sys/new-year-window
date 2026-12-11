import { list } from '@vercel/blob';
import { ID_RE, findCard } from '../lib/auth.js';

/* Public read for the viewer. The blob store's own host isn't known to the browser, so this
   looks the card up by id and returns its JSON. */
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const id = String(req.query.id || '');
  if (!ID_RE.test(id)) return res.status(400).json({ error: 'Bad id' });
  try {
    const hit = await findCard(list, id);
    if (!hit) return res.status(404).json({ error: 'Not found' });
    const r = await fetch(`${hit.url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return res.status(502).json({ error: 'Could not read card' });
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
    return res.status(200).json(await r.json());
  } catch (e) {
    return res.status(500).json({ error: 'Could not read card' });
  }
}
