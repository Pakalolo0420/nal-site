// POST /api/shortlist-rate {c, id, rating, notes} → saves the client's stars + note on that apartment.
// Only works when the apartment belongs to the shortlist with that code.
import { at, json, OPTS, CODE_RE, F, OPT_LEADCODE, OPT_RATED_AT } from '../lib/airtable.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400); }
  const code = String(b.c || '');
  const id = String(b.id || '');
  const rating = Math.max(0, Math.min(5, Math.round(Number(b.rating) || 0)));
  const notes = String(b.notes ?? '').slice(0, 2000);
  if (!CODE_RE.test(code) || !/^rec[A-Za-z0-9]{14}$/.test(id)) return json({ error: 'not found' }, 404);
  try {
    const rec = await at(`${OPTS}/${id}?returnFieldsByFieldId=true`); // single-record GET takes no fields[] filter
    const codes = rec.fields?.[OPT_LEADCODE] || [];
    if (!codes.includes(code)) return json({ error: 'not found' }, 404);
    await at(`${OPTS}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ fields: { [F.rating]: rating || null, [F.clientNotes]: notes, [OPT_RATED_AT]: new Date().toISOString() } }),
    });
    return json({ ok: true });
  } catch (e) {
    return json({ error: 'unavailable', detail: String(e && e.message || '') }, 503);
  }
};

export const config = { path: '/api/shortlist-rate' };
