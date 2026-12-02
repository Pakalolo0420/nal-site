// POST /api/shortlist-rank {c, ranks: {<optionId>: <rank or null>, ...}} → saves the client's own ranking.
// Used by the #1/#2/#3 buttons on each card and by the "Rank them all" list. Only options on the
// shortlist with that code can be changed; ranks are whole numbers 1-50 and can't repeat.
import { at, json, OPTS, CODE_RE, F } from '../lib/airtable.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400); }
  const code = String(b.c || '');
  const ranks = b && typeof b.ranks === 'object' && b.ranks ? b.ranks : null;
  if (!CODE_RE.test(code) || !ranks) return json({ error: 'not found' }, 404);
  const ids = Object.keys(ranks);
  if (!ids.length || ids.length > 50 || !ids.every((id) => /^rec[A-Za-z0-9]{14}$/.test(id))) return json({ error: 'bad request' }, 400);
  const clean = {};
  const used = new Set();
  for (const id of ids) {
    const v = ranks[id];
    if (v === null || v === '' || v === 0) { clean[id] = null; continue; }
    const n = Math.round(Number(v));
    if (!(n >= 1 && n <= 50) || used.has(n)) return json({ error: 'bad request' }, 400);
    used.add(n); clean[id] = n;
  }
  try {
    // Every id must belong to this client's shortlist.
    const q = new URLSearchParams({ filterByFormula: `FIND('${code}', ARRAYJOIN({Lead Code}))`, returnFieldsByFieldId: 'true', pageSize: '100' });
    q.append('fields[]', F.clientRank);
    const mine = await at(`${OPTS}?${q}`);
    const own = new Set((mine.records || []).map((r) => r.id));
    if (!ids.every((id) => own.has(id))) return json({ error: 'not found' }, 404);
    const recs = ids.map((id) => ({ id, fields: { [F.clientRank]: clean[id] } }));
    for (let i = 0; i < recs.length; i += 10) {
      await at(OPTS, { method: 'PATCH', body: JSON.stringify({ records: recs.slice(i, i + 10) }) });
    }
    return json({ ok: true });
  } catch (e) {
    return json({ error: 'unavailable', detail: String(e && e.message || '') }, 503);
  }
};

export const config = { path: '/api/shortlist-rank' };
