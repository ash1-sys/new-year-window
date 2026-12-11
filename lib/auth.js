import { createHash, timingSafeEqual } from 'node:crypto';

/* Constant-time check against EDIT_KEY. Fails closed if EDIT_KEY is unset. */
export function keyOk(provided) {
  const expected = process.env.EDIT_KEY;
  if (!expected || typeof provided !== 'string' || !provided) return false;
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

export const ID_RE = /^[a-z0-9]{6,40}$/;

export function headerKey(req) {
  const v = req.headers['x-edit-key'];
  return Array.isArray(v) ? v[0] : v;
}

/* Find card.json for an id. Returns the list entry or null. */
export async function findCard(list, id) {
  const path = `cards/${id}/card.json`;
  const { blobs } = await list({ prefix: path, limit: 5 });
  return blobs.find((b) => b.pathname === path) || null;
}
