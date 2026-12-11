import { list } from '@vercel/blob';
import { ID_RE, findCard, keyOk, headerKey } from '../lib/auth.js';

/* Day key -> calendar date, matching the seven windows (7 = 25 Dec ... 1 = 31 Dec, 0 = the finale). */
const DAY_DATES = {
  7: [2026, 12, 25], 6: [2026, 12, 26], 5: [2026, 12, 27], 4: [2026, 12, 28],
  3: [2026, 12, 29], 2: [2026, 12, 30], 1: [2026, 12, 31], 0: [2027, 1, 1],
};
const pad = (n) => String(n).padStart(2, '0');

/* The recipient's timezone offset, in minutes, as sent by the client's Date.getTimezoneOffset().
   SIGN CONVENTION: that value is UTC minus local, so it is NEGATIVE east of Greenwich.
   UTC+5:30 sends -330; UTC-5 sends +300; UTC+14 sends -840; UTC-12 sends +720.
   Clamped to the real range. Missing or unparseable falls back to -840 (UTC+14), the most
   permissive value, so an unusual client is never wrongly locked out. Only the offset is
   taken from the client, never a date or timestamp. */
function parseOffset(v) {
  if (typeof v !== 'string' || !/^[+-]?\d{1,4}(\.\d+)?$/.test(v.trim())) return -840;
  return Math.min(720, Math.max(-840, Math.round(Number(v))));
}

/* Strip everything not yet unlocked down to its date and a locked flag. A day is unlocked once the
   recipient's local calendar date, worked out from the server's own clock and the offset, has
   reached the day's date. */
function filterDays(card, nowMs, offsetMinutes) {
  const localNow = new Date(nowMs - offsetMinutes * 60000);
  const today = Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate());
  const stored = card && card.days && typeof card.days === 'object' ? card.days : {};
  const days = {};
  for (const k of Object.keys(DAY_DATES)) {
    const [y, m, d] = DAY_DATES[k];
    if (today >= Date.UTC(y, m - 1, d)) {
      if (stored[k]) days[k] = stored[k];
    } else {
      days[k] = { date: `${y}-${pad(m)}-${pad(d)}`, locked: true };
    }
  }
  return { ...card, days };
}

/* Public read for the viewer. The blob store's own host isn't known to the browser, so this
   looks the card up by id and returns its JSON. Without a valid editor key, days that haven't
   unlocked yet in the recipient's timezone (?tz=) are returned as metadata only. */
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const id = String(req.query.id || '');
  if (!ID_RE.test(id)) return res.status(400).json({ error: 'Bad id' });
  const editor = keyOk(headerKey(req));
  try {
    const hit = await findCard(list, id);
    if (!hit) return res.status(404).json({ error: 'Not found' });
    const r = await fetch(`${hit.url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return res.status(502).json({ error: 'Could not read card' });
    const card = await r.json();
    res.setHeader('Vary', 'x-edit-key');
    if (editor) {
      res.setHeader('Cache-Control', 'private, no-store');
      return res.status(200).json(card);
    }
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
    return res.status(200).json(filterDays(card, Date.now(), parseOffset(String(req.query.tz ?? ''))));
  } catch (e) {
    return res.status(500).json({ error: 'Could not read card' });
  }
}
