import { put } from '@vercel/blob';
import { keyOk, headerKey, ID_RE } from '../lib/auth.js';

const DAY_KEYS = ['0', '1', '2', '3', '4', '5', '6', '7'];
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const httpsOnly = (v) => (typeof v === 'string' && /^https:\/\//i.test(v) && v.length <= 600 ? v : '');

/* Rebuild the card from known fields only, so nothing unexpected is ever stored. */
function clean(data) {
  const out = { v: 1, name: str(data.name, 80), days: {} };
  const days = data.days && typeof data.days === 'object' ? data.days : {};
  for (const k of DAY_KEYS) {
    const r = days[k];
    if (!r || typeof r !== 'object') continue;
    const rec = {
      note: str(r.note, 600),
      track: str(r.track, 120),
      artist: str(r.artist, 120),
      url: httpsOnly(r.url),
      photo: httpsOnly(r.photo),
    };
    for (const f of Object.keys(rec)) if (!rec[f]) delete rec[f];
    out.days[k] = rec;
  }
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!keyOk(headerKey(req))) return res.status(401).json({ error: 'Unauthorized' });
  const body = req.body;
  if (!body || typeof body !== 'object' || typeof body.id !== 'string' || !ID_RE.test(body.id)
      || !body.data || typeof body.data !== 'object') {
    return res.status(400).json({ error: 'Bad request' });
  }
  try {
    /* A filtered (locked) copy must never be saved back over the real card. */
    const sent = body.data.days && typeof body.data.days === 'object' ? Object.values(body.data.days) : [];
    if (sent.some((r) => r && r.locked)) return res.status(400).json({ error: 'Bad request' });
    const card = clean(body.data);
    await put(`cards/${body.id}/card.json`, JSON.stringify(card), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Could not save' });
  }
}
