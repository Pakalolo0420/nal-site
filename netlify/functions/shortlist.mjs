// GET /api/shortlist?c=<code>  → the client's first name, summary and the apartments marked Show.
import { at, json, F, LEADS, OPTS, CODE_RE, LEAD_NAME, LEAD_SUMMARY, LEAD_ASOF, LEAD_ANCHOR, LEAD_ANCHOR_LABEL, LEAD_WORK, LEAD_BUDGET, OPT_LIST } from '../lib/airtable.mjs';

const att = (a) => (Array.isArray(a) ? a : []).filter((x) => /^image\//.test(x.type || 'image/')).map((x) => ({
  src: x.thumbnails?.large?.url || x.url,
  full: x.thumbnails?.full?.url || x.url,
}));

export default async (req) => {
  const sp = new URL(req.url).searchParams;
  const code = sp.get('c') || '';
  const list = Math.max(1, Math.min(9, parseInt(sp.get('list') || '1', 10) || 1));
  if (!CODE_RE.test(code)) return json({ error: 'not found' }, 404);
  try {
    const lq = new URLSearchParams({ filterByFormula: `{Shortlist Code}='${code}'`, maxRecords: '1', returnFieldsByFieldId: 'true' });
    [LEAD_NAME, LEAD_SUMMARY, LEAD_ASOF, LEAD_ANCHOR, LEAD_ANCHOR_LABEL, LEAD_WORK, LEAD_BUDGET].forEach((f) => lq.append('fields[]', f));
    const leads = await at(`${LEADS}?${lq}`);
    const lead = leads.records?.[0];
    if (!lead) return json({ error: 'not found' }, 404);

    const oq = new URLSearchParams({
      filterByFormula: `AND({Show}, FIND('${code}', ARRAYJOIN({Lead Code})))`,
      returnFieldsByFieldId: 'true',
      'sort[0][field]': 'Rank',
      'sort[0][direction]': 'asc',
      pageSize: '50',
    });
    Object.values(F).forEach((f) => oq.append('fields[]', f));
    oq.append('fields[]', OPT_LIST);
    const all = await at(`${OPTS}?${oq}`);
    // Every list this client has (List blank = 1), with counts, so the page can show tabs between them.
    const ln = (r) => Number(r.fields[OPT_LIST]) || 1;
    const counts = {};
    (all.records || []).forEach((r) => { counts[ln(r)] = (counts[ln(r)] || 0) + 1; });
    const lists = Object.keys(counts).map(Number).sort((a, b) => a - b).map((n) => ({ n, count: counts[n] }));
    const opts = { records: (all.records || []).filter((r) => ln(r) === list) };

    const first = String(lead.fields[LEAD_NAME] || '').trim().split(/\s+/)[0] || '';
    const options = (opts.records || []).map((r) => {
      const g = (k) => r.fields[F[k]] ?? null;
      return {
        id: r.id,
        community: g('community') || 'Apartment', unit: g('unit'), plan: g('plan'),
        beds: g('beds'), baths: g('baths'), sqft: g('sqft'), rent: g('rent'), term: g('term') || 12,
        monthsFree: g('monthsFree') || 0, dollarsOff: g('dollarsOff') || 0, special: g('special'),
        fees: g('fees'), feeText: g('feeText'), appFee: g('appFee'), adminFee: g('adminFee'), deposit: g('deposit'),
        pets: g('pets'), available: g('available'), area: g('area'), address: g('address'),
        lat: g('lat'), lng: g('lng'), photos: att(g('photos')), plans: att(g('planImg')),
        features: g('features'), amenities: g('amenities'), website: g('website'),
        myNotes: g('myNotes'), rating: g('rating') || 0, clientNotes: g('clientNotes') || '', clientRank: g('clientRank') || null,
        utils: g('utils'), utilDetail: g('utilDetail'), fitsYou: g('fitsYou'),
      };
    });
    // Directions starting point: the Anchor Address if set, otherwise the client's workplace.
    const lf = lead.fields;
    const aAddr = String(lf[LEAD_ANCHOR] || '').trim();
    const work = String(lf[LEAD_WORK] || '').trim();
    const anchor = aAddr
      ? { label: String(lf[LEAD_ANCHOR_LABEL] || '').trim() || 'Your anchor', address: aAddr }
      : work && !/remote/i.test(work) ? { label: work, address: `${work}, Nashville, TN` } : null;
    const budget = Number(lf[LEAD_BUDGET]) || null;
    return json({ list, lists, anchor, budget, client: first, summary: lead.fields[LEAD_SUMMARY] || '', asOf: lead.fields[LEAD_ASOF] || '', options });
  } catch (e) {
    return json({ error: 'unavailable', detail: String(e && e.message || '') }, 503);
  }
};

export const config = { path: '/api/shortlist' };
