// Shared Airtable helpers for the client shortlist functions.
// The token lives only in Netlify's environment (AIRTABLE_TOKEN). Never in the repo, never sent to the browser.
export const BASE = 'apptje1j6eTAYuPos';
export const LEADS = 'tbl9TFoNevljjFNSA';
export const OPTS = 'tblVWvvyWM698bcL7'; // Shortlist Options
export const CODE_RE = /^[A-Za-z0-9]{14}$/;

// Shortlist Options fields the page may see (whitelist). Anything not listed here never leaves the function.
export const F = {
  community: 'fldo7imzdL5f2k3Xh', unit: 'fldLNRJ46Fp1zNy9d', plan: 'fldFY3cwslJh5yT5N',
  beds: 'fldWsMhBr76SGqaDi', baths: 'fldlFJERgFfe7A5oL', sqft: 'fldZBI7bts67dNTRv',
  rent: 'fldSgKJ9rCCGfyDUt', term: 'fldnhqPxadmEeoemU', monthsFree: 'fldiATyms74ZqUdoU',
  dollarsOff: 'fldN7wvyeUDQ62hsT', special: 'fld2mMjSJzGAFCbkI', fees: 'fld6k3QMTXDlCHD7F',
  feeText: 'fldMjQmEMJ46UkKoh', appFee: 'fldb3ky8VoqZYQCCa', adminFee: 'fldaAQUP0obNumE3S',
  deposit: 'fld83XFMcaWdFaEiW', pets: 'fldaLvkqkztnsA51D', available: 'fldKXRDhIfdKx2CL2',
  area: 'fldnOGinedz0OXf1s', address: 'fldpZeEzMYGVE7nyZ', lat: 'fldq7QsPEH6Rv1NaV',
  lng: 'fldGHKjIwsgbRnt2F', photos: 'fld5MNjSxlbvwDoET', planImg: 'fldIesFhLBKAznL2g',
  features: 'fldte4RtPGNtHEfxZ', amenities: 'fldopgL80IkKNX68D', website: 'fldUrKNbK6ixfVnKs',
  myNotes: 'fldV3AQHNVPaf17MJ', rating: 'fld8MvMLmx1dTEbBF', clientNotes: 'fldeWgraZ2VS5B5kQ',
  clientRank: 'fldbFFPor6pp2s4Y9',
  utils: 'fldHulNZBLx8q5ouA', utilDetail: 'fldfTyvz8d2X0u2If', fitsYou: 'fldDPgZH5yG5X8e3K',
};
export const LEAD_NAME = 'fld8u0JKJLcMhderA';
export const LEAD_SUMMARY = 'fldHhUB2avEigfD5M';
export const LEAD_ASOF = 'fldL2rKLe5NWXu5mC';
export const LEAD_ANCHOR = 'fld9g7ug6bSRyGqx1'; // Anchor Address
export const LEAD_ANCHOR_LABEL = 'fld0Gdg1Ly8keBW6k'; // Anchor Label
export const LEAD_BUDGET = 'fldpI0P4GxnR52Kqx'; // Budget (all-in monthly the client wants to stay under)
export const LEAD_WORK = 'fldLdn9Onhs4Tl9gO'; // Work (employer); fallback starting point
export const OPT_LEADCODE = 'fld8N6JTEmLpnffos';
export const OPT_LIST = 'fldRC0s6tuoLeGYDd'; // List: blank/1 = main page, 2 = second page
export const OPT_RATED_AT = 'fldibcywupvDNEu4t';

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}

export async function at(path, init = {}) {
  const token = process.env.AIRTABLE_TOKEN;
  if (!token) throw new Error('missing token');
  const r = await fetch(`https://api.airtable.com/v0/${BASE}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`airtable ${r.status}`);
  return r.json();
}
