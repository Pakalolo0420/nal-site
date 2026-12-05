// NashApts Dashboard app (nashapts.com/app): one router for /api/app/*.
// Sign-in: Google ID token (andres@nashapts.com only) → our own signed session cookie (90 days).
// Data: Airtable stays the only store. These functions read and write through the AIRTABLE_TOKEN that already lives in
// Netlify's environment; nothing is cached or copied. Only whitelisted fields leave the function.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { at, json, BASE } from '../lib/airtable.mjs';
import { DEV, okEndpoint, publicKey, devices, send } from '../lib/push.mjs';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '57667287146-hcb6chqpes323s3rmpv0pb66sr76lmpf.apps.googleusercontent.com';
const ALLOWED = ['andres@nashapts.com'];
const COOKIE = 'nal_app';
const MAX_AGE = 90 * 86400;

const T = { matches: 'tbl13JRaU0dXFKt1Y', leads: 'tbl9TFoNevljjFNSA', tours: 'tblCNr19fp1fayXLY', texts: 'tbl1oD9cEbo6Roynr', posts: 'tblPIFwsSaZuvu7bn', runs: 'tblfgU9H3loaYXO0F' };
const L = {
  name: 'fld8u0JKJLcMhderA', number: 'fldtRo2SjPbIibgGk', stage: 'fldKXV3q24rzwO6x3', lostReason: 'fldN6AKcN3hlAl1um',
  lostNote: 'fldqVdtENeZex3vrv', leasedElsewhere: 'fldEUQtyGqyIcuDja', meeting: 'fld4YXz1PJHGYbZ0M', followUp: 'fld5gQLuiJ9wiPNzY',
  touches: 'fld5qHPaeLb5jOpVP', lastTouch: 'fldzMGX6bOq9oecxG', lastCall: 'fldx3rnWFjQvKBdSr', doneToday: 'flde06dMVdWIIC32m',
  sparkStatus: 'fldjHeLPeF3yr5xDT', daysInStage: 'fldTnqN9XTNu5vnOD', log: 'fldBR7XEnlJwRKED2', lastReply: 'fld66KLH4ypgbANnx',
  lastReplyAt: 'fldHUld77bTYtQAWY', reason: 'fldkEi08GZ4Hx8Uqt', searchSummary: 'fldySKvLGRd5JQXRZ', textMessage: 'fldzcYnweT9V7YIdn',
  searchReview: 'fld6ydEpUrn113Nad', source: 'fldP39bWeIU44nLpE', created: 'fldvIJQneIopCybh4', fromPost: 'fldzqCj2mVST66NPN',
  fitIssue: 'fldtFRcHBORgU1gSU', tours: 'fld8uWRgDTI5tLQff', sendList: 'fldfNd3jjno7F02oS', applyingUnit: 'flda2rToWgDFKwGvt', appLink: 'fldKFCUShzZJWWxcL', leasedUnit: 'fldLNC9rM1OG1SPTY',
};
const TO = { reply: 'fldx1jn6IftVexWRX', name: 'fldVeQVvrSnykcFkd', lead: 'fldfDfGFk8c2KuEPN', community: 'fld2CAQt7g9XWrdpH', units: 'fld3qqlX67T2jka7b', time: 'fldqa2mfYZ2vrEn1d', status: 'fld2nmmkFKeylfwgq', reaction: 'fldtwF8j7bwgPWzUM', why: 'flduDIQBUDodfY4bA', email: 'fld3H8yby0igBoNM7', isToday: 'fld5nM274GJo2Z8k3', reqEmail: 'fld7ygGV9ewf7oonZ' };
const XT = { client: 'fldlCRPlcGAiNHtiz', title: 'fldhLc6XiNFewvO30', kind: 'fldGFhdJp0acj7i3D', message: 'fldfTL89xYGcYK5on', phone: 'fld2Nb585oUJ8i8tZ', status: 'fld9LGOIdTbDIXCpA', drafted: 'fldure2Tl6xaMJ5QL' };
const CLI = { table: 'tblV7vsvI9px99po8', name: 'fldUIQNsdpg07HQX8', unit: 'fldg3vNvc4FVcHnav', rate: 'fldwUXwNpTlarhHhQ', term: 'fldgUU6VECR6DawA1', moveIn: 'fld8ShckmJ7FtOPFI', signed: 'fldkgB4ZsUvhnDY38', ambivo: 'fldffpeJZHVnyh76q', created: 'fldhWzU5ImsDs2NNC', nonPay: 'fldgbj5EBWh0Tgl0i', prop: 'fldzuG3kjazFFqApw', lUnit: 'flduY2Od1vLZpd8r4', lRent: 'fld53fIL3ChU9NLGK', lComm: 'fldcBNiziZZFd3bRH', waiting: 'fldrBi1ruGJy8ti5I', done: 'fldrD9NLl8euOj9rw', stage: 'fldOK2yRLLri2lNed', end: 'fldNaEPTesknTe61F', notice: 'fldAkxbrM70Eu5eam', renew: 'fldcyHdjK2I5K6Awp' };
const ME = { table: 'tbl8LWI09zUXBjIY8', file: 'fldFTm1jFrH3NHv4z', link: 'fldYyQ5nrRT4aXS8j', taken: 'fldeD5vm7iCY7DjDv', property: 'fldRlYnDRG8h5GZuT', note: 'fldmK2h92tl80feh3' };
const CO = { table: 'tbl7otAeGnN4AN0LY', entry: 'fldXkfhmZaYXhakOn', type: 'fldS1PV1PUOac7k2K', amount: 'fldzRkQmf6nMkU88E', clients: 'fldff1KgeEPppGZ5q', clientName: 'fldIJgozDhrQVvz4a', community: 'fldl2j7CUwqOtfGkf' };
const PROPS = { table: 'tbl2bUzKCNZjJOssd', name: 'fldjc93udqKVZKHum' };
const SET = { table: 'tblU3r8KZqHSGGAZe', key: 'fldF283ewnjwL1zsP', value: 'flddw7GLqdhxcjYJr' };
// Search Matches. Commission is shown to Andres only (signed-in app); Netlify is inside the client-data boundary (Andres, Dec 4).
const M = { lead: 'fld2PdN7hzYqUtkDr', community: 'fldafi1CFErrbbe8y', unit: 'fldhAvZ9NDPkFusDT', status: 'fldTvEsHsqGhStYMJ', draftTour: 'fld3yiWhKPho708ZY', tours: 'fldv3hUONoz4Iv68j', rent: 'fldWCP1DDmBke2pz4', include: 'fld9hagl3t98tKrqC', sqft: 'fldClWKVjHKDjhf0I', avail: 'fldjoNbDG5eRmHChy', plan: 'fldIz3X4P4ucspF45', notes: 'fldbXBE2X7XOXM3KK', area: 'fldXBi8clvFst7NlY', link: 'fldBpcbbT0I3HUQTE', commission: 'fldLiyjStD6HtsOag' };
const X = { kind: 'fldGFhdJp0acj7i3D', status: 'fld9LGOIdTbDIXCpA' };
const PQ = { status: 'fld5Ut4f76OSTkt3w', drafted: 'fld2DBN4QcYu9eyNk' };
const MR = { date: 'fldyvJqNBAHcxF3qA', doneAt: 'fld42jilFfVHQwFmU' };

const EARLY = ['New', 'Reaching Out', 'Call Scheduled', 'Re-engaged', 'Nurture'];
const LOST = ['Disqualified', 'Resource List Only', 'Leased Private Rental', 'Leased Non-Paying Apt', 'Ghosted', 'Denied', 'Spam', 'Duplicate', 'No Longer Searching', 'Other'];
const FIT = ['Recent eviction', 'Felony', 'Sex offense', 'Bankruptcy', 'Budget too low', 'Too many pets', 'Section 8 / voucher', 'Veteran', 'Outside area'];
const REC = /^rec[A-Za-z0-9]{14}$/;

// ---------- session ----------
function key() {
  const t = process.env.AIRTABLE_TOKEN || '';
  if (!t) throw new Error('missing token');
  return createHmac('sha256', t).update('nal-app-session-v1').digest();
}
const b64 = (s) => Buffer.from(s).toString('base64url');
function sign(email) {
  const body = b64(JSON.stringify({ e: email, x: Math.floor(Date.now() / 1000) + MAX_AGE }));
  return body + '.' + createHmac('sha256', key()).update(body).digest('base64url');
}
function who(req) {
  const m = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [body, sig] = m[1].split('.');
  if (!body || !sig) return null;
  const want = createHmac('sha256', key()).update(body).digest();
  const got = Buffer.from(sig, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!ALLOWED.includes(p.e) || p.x < Date.now() / 1000) return null;
    return p.e;
  } catch { return null; }
}
const cookie = (v, age) => `${COOKIE}=${v}; Path=/api/app; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

// ---------- helpers ----------
function ctDate(offsetDays = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offsetDays * 86400000));
}
function stamp() {
  return new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(',', '');
}
const sel = (v) => (v && typeof v === 'object' ? v.name || '' : v || '');
async function all(table, fields, formula) {
  const out = [];
  let offset = '';
  do {
    const q = new URLSearchParams({ returnFieldsByFieldId: 'true', pageSize: '100' });
    fields.forEach((f) => q.append('fields[]', f));
    if (formula) q.set('filterByFormula', formula);
    if (offset) q.set('offset', offset);
    const r = await at(`${table}?${q}`);
    out.push(...r.records);
    offset = r.offset || '';
  } while (offset && out.length < 2000);
  return out;
}
const LEAD_FORMULA = "OR({My Day Reason}!='', AND({Stage}!='Lost',{Stage}!='Leased'), {Next Follow-Up}!='', IS_AFTER({Last Reply At},DATEADD(NOW(),-90,'days')), IS_AFTER({Last Touch},DATEADD(NOW(),-90,'days')), IS_AFTER({Original Lead Date},DATEADD(NOW(),-90,'days')))";
const LIST_FIELDS = [L.name, L.stage, L.reason, L.daysInStage, L.followUp, L.lastReplyAt, L.sparkStatus, L.source, L.created, L.fromPost];
function row(r) {
  const f = r.fields;
  return { id: r.id, name: f[L.name] || 'Unnamed', stage: sel(f[L.stage]), reason: f[L.reason] || '', days: Number(f[L.daysInStage]) || 0, followUp: f[L.followUp] || '', spark: sel(f[L.sparkStatus]) };
}

// ---------- endpoints ----------
async function login(req) {
  const b = await req.json().catch(() => ({}));
  const cred = String(b.credential || '');
  if (!cred || GOOGLE_CLIENT_ID.startsWith('__')) return json({ error: 'sign-in not set up' }, 400);
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(cred));
  if (!r.ok) return json({ error: 'Google did not accept that sign-in' }, 401);
  const c = await r.json();
  const email = String(c.email || '').toLowerCase();
  if (c.aud !== GOOGLE_CLIENT_ID || String(c.email_verified) !== 'true' || !ALLOWED.includes(email) || Number(c.exp) < Date.now() / 1000) {
    return json({ error: 'This account can’t open the NashApts app.' }, 403);
  }
  return new Response(JSON.stringify({ ok: true, email }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'set-cookie': cookie(sign(email), MAX_AGE) } });
}

async function day() {
  const [leads, tours, texts, posts, runs] = await Promise.all([
    all(T.leads, LIST_FIELDS.concat([L.lastReply]), LEAD_FORMULA),
    all(T.tours, [TO.status, TO.time, TO.isToday, TO.community], "AND({Status}!='Cancelled',{Status}!='Toured')"),
    all(T.texts, [X.kind, X.status], "{Status}='Pending'"),
    all(T.posts, [PQ.status, PQ.drafted], "OR({Status}='Suggested',{Status}='Ready')"),
    all(T.runs, [MR.date, MR.doneAt], "IS_AFTER({Date},DATEADD(TODAY(),-60,'days'))"),
  ]);
  const reason = (r) => r.fields[L.reason] || '';
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const now = Date.now();
  const PRI = [/Lost check back/, /Tour today/, /Texted back|Re-engaged/, /Call today/, /Needs a tour time/, /Log tour reaction/, /New today/, /Follow-up/, /SparkAPT/];
  const pri = (r) => { const i = PRI.findIndex((re) => re.test(r)); return i < 0 ? 99 : i; };
  const waiting = leads.filter((r) => reason(r)).sort((a, b) => pri(reason(a)) - pri(reason(b)) || String(a.fields[L.name] || '').localeCompare(String(b.fields[L.name] || '')));
  const top = waiting[0];
  const todayTours = tours.filter((t) => Number(t.fields[TO.isToday]) === 1).sort((a, b) => String(a.fields[TO.time] || '').localeCompare(String(b.fields[TO.time] || '')));
  return json({
    next: top ? { id: top.id, name: top.fields[L.name] || '', reason: reason(top), lastReply: String(top.fields[L.lastReply] || '').slice(0, 140) } : null,
    tourList: todayTours.slice(0, 4).map((t) => ({ community: t.fields[TO.community] || '', time: t.fields[TO.time] || '' })),
    today: ctDate(0),
    reply: leads.filter((r) => /New today|Texted back|Re-engaged/.test(reason(r))).length,
    follow: leads.filter((r) => reason(r) && !/New today|Texted back|Re-engaged|SparkAPT/.test(reason(r))).length,
    tag: leads.filter((r) => sel(r.fields[L.source]) === 'Facebook Marketplace' && String(r.fields[L.created] || '') >= week && !(r.fields[L.fromPost] || []).length).length,
    lists: leads.filter((r) => sel(r.fields[L.sparkStatus]) === 'Matches Ready').length,
    toursToday: tours.filter((t) => Number(t.fields[TO.isToday]) === 1).length,
    tourSends: tours.filter((t) => sel(t.fields[TO.status]) === 'Draft Ready' && t.fields[TO.time] && new Date(t.fields[TO.time]).getTime() > now - 3600000).length,
    postTour: texts.filter((x) => sel(x.fields[X.kind]) === 'Post-tour').length,
    clientTexts: texts.filter((x) => sel(x.fields[X.kind]) !== 'Post-tour').length,
    applied: leads.filter((r) => sel(r.fields[L.stage]) === 'Applied').length,
    review: posts.filter((p) => sel(p.fields[PQ.status]) === 'Suggested').length,
    publish: posts.filter((p) => sel(p.fields[PQ.status]) === 'Ready' && p.fields[PQ.drafted]).length,
    runs: runs.map((r) => ({ date: String(r.fields[MR.date] || '').slice(0, 10), doneAt: r.fields[MR.doneAt] || '' })),
  });
}

async function leadsList() {
  const leads = await all(T.leads, LIST_FIELDS, LEAD_FORMULA);
  return json({ leads: leads.map(row) });
}

// Client shortlist page for a lead (nashapts.com/s/<code>): link + how many apartments show and how many the client rated.
const SLX = { link: 'fldASGKaCRzSCDEl5', code: 'fldieLLuDUhh7P8nh', options: 'fldW9HwlIfVwVaWDt', asOf: 'fldL2rKLe5NWXu5mC', optShow: 'fldw1Sds3lfcvNxSM', optList: 'fldRC0s6tuoLeGYDd', optRated: 'fldibcywupvDNEu4t', optClientRank: 'fldbFFPor6pp2s4Y9' };
const shortlistUrl = (f) => (typeof f[SLX.link] === 'string' && /^https:\/\//.test(f[SLX.link]) ? f[SLX.link] : f[SLX.code] ? `https://nashapts.com/s/${f[SLX.code]}` : '');
async function shortlistOf(f) {
  const optIds = (f[SLX.options] || []).filter((x) => REC.test(x));
  const url = shortlistUrl(f); if (!url || !optIds.length) return null;
  const opts = [];
  for (let i = 0; i < optIds.length; i += 80) opts.push(...(await all(OPTS_T, [SLX.optShow, SLX.optList, SLX.optRated, SLX.optClientRank], byIds(optIds.slice(i, i + 80))).catch(() => [])));
  const shown = opts.filter((o) => o.fields[SLX.optShow]);
  if (!shown.length) return null;
  const lists = [...new Set(shown.map((o) => Number(o.fields[SLX.optList]) || 1))].sort((a, b) => a - b);
  const rated = shown.filter((o) => o.fields[SLX.optRated] || o.fields[SLX.optClientRank]).length;
  return { url, count: shown.length, rated, lists, asOf: f[SLX.asOf] || '' };
}
const OPTS_T = 'tblVWvvyWM698bcL7';
async function lead(id) {
  if (!REC.test(id)) return json({ error: 'not found' }, 404);
  const r = await at(`${T.leads}/${id}?returnFieldsByFieldId=true`);
  const f = r.fields;
  const tourIds = (f[L.tours] || []).filter((x) => REC.test(x)).slice(0, 20);
  let tours = [];
  if (tourIds.length) {
    const tr = await all(T.tours, [TO.community, TO.time, TO.status, TO.reply], `OR(${tourIds.map((t) => `RECORD_ID()='${t}'`).join(',')})`);
    tours = tr.map((t) => ({ community: t.fields[TO.community] || '', time: t.fields[TO.time] || '', status: sel(t.fields[TO.status]), reply: String(t.fields[TO.reply] || '').split('\n')[0] }))
      .filter((t) => t.status !== 'Cancelled').sort((a, b) => String(a.time).localeCompare(String(b.time)));
  }
  return json({
    ...row(r),
    number: f[L.number] || '', searchSummary: f[L.searchSummary] || '', lastReply: f[L.lastReply] || '', lastReplyAt: f[L.lastReplyAt] || '',
    textMessage: f[L.textMessage] || '', meeting: f[L.meeting] || '', searchReview: f[L.searchReview] || '', log: String(f[L.log] || '').split('\n').slice(0, 12).join('\n'),
    fit: (f[L.fitIssue] || []).map(sel), doneToday: !!f[L.doneToday], tours, shortlist: await shortlistOf(f).catch(() => null),
  });
}

async function act(req, id) {
  if (!REC.test(id)) return json({ error: 'not found' }, 404);
  const b = await req.json().catch(() => ({}));
  const cur = await at(`${T.leads}/${id}?returnFieldsByFieldId=true`);
  const f0 = cur.fields;
  const stage = sel(f0[L.stage]);
  const fields = {};
  let text = '';
  let touch = false;
  const days = (n) => Math.max(0, Math.min(365, Math.round(Number(n) || 0)));
  switch (b.action) {
    case 'log': {
      const what = String(b.what || '');
      if (!['Texted', 'Called', 'No answer'].includes(what)) return json({ error: 'bad action' }, 400);
      text = what; touch = true;
      if (what === 'Called') fields[L.lastCall] = new Date().toISOString();
      break;
    }
    case 'texted': {
      const p = String(b.preview || '').trim();
      text = p ? `Texted from the app: "${p.slice(0, 60)}${p.length > 60 ? '…' : ''}"` : 'Texted'; touch = true;
      break;
    }
    case 'reviewSent':
      text = 'Texted search review link'; touch = true; fields[L.followUp] = ctDate(3);
      break;
    case 'callBooked': {
      const iso = String(b.iso || '');
      if (Number.isNaN(Date.parse(iso))) return json({ error: 'bad time' }, 400);
      fields[L.meeting] = new Date(iso).toISOString();
      if (EARLY.includes(stage)) fields[L.stage] = 'Call Scheduled';
      text = `Call booked for ${new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`; touch = true;
      break;
    }
    case 'stage': {
      const s = String(b.stage || '');
      if (!['Searching', 'Nurture'].includes(s)) return json({ error: 'bad stage' }, 400);
      fields[L.stage] = s; text = `Stage → ${s}`;
      break;
    }
    case 'followUp': {
      const n = days(b.days);
      fields[L.followUp] = ctDate(n); text = `Follow-up set for ${b.label || n + ' days'}`;
      break;
    }
    case 'note': {
      const n = String(b.text || '').trim().slice(0, 2000);
      if (!n) return json({ error: 'empty note' }, 400);
      text = `Note · ${n}`;
      break;
    }
    case 'done':
      fields[L.doneToday] = true; text = 'Done for today';
      break;
    case 'leased': {
      const u = ids(f0[L.applyingUnit]);
      fields[L.stage] = 'Leased';
      if (u.length) fields[L.leasedUnit] = u;
      let nm = '';
      if (u.length) { const m = await at(`${T.matches}/${u[0]}?returnFieldsByFieldId=true`).catch(() => null); if (m) nm = `${m.fields[M.community] || ''} #${m.fields[M.unit] || ''}`; }
      text = `Stage → Leased${nm ? ' · ' + nm : ''}`;
      break;
    }
    case 'notApproved':
      fields[L.stage] = 'Searching'; text = 'Not approved · back to Searching';
      break;
    case 'applied': {
      const mid = String(b.matchId || '');
      if (!REC.test(mid)) return json({ error: 'pick a unit' }, 400);
      const m = await at(`${T.matches}/${mid}?returnFieldsByFieldId=true`);
      const what = `${m.fields[M.community] || ''} #${m.fields[M.unit] || ''}`;
      fields[L.applyingUnit] = [mid];
      const link = String(b.link || '').trim().slice(0, 500);
      if (/^https?:\/\//.test(link)) fields[L.appLink] = link; else fields[L.stage] = 'Applied';
      text = `Applied: ${what}`;
      break;
    }
    case 'fromPost': {
      const pid = String(b.postId || ''); if (!REC.test(pid)) return json({ error: 'pick a post' }, 400);
      const curIds = ids(f0[L.fromPost]); if (!curIds.includes(pid)) curIds.push(pid);
      fields[L.fromPost] = curIds; text = 'Tagged to a Marketplace post';
      break;
    }
    case 'sendList': {
      const n = Math.max(1, Math.min(200, Math.round(Number(b.n) || 0)));
      fields[L.sendList] = true; text = `Send list approved (${n} unit${n === 1 ? '' : 's'}) · sending now`;
      break;
    }
    case 'lost': {
      const reason = String(b.reason || '');
      if (!LOST.includes(reason)) return json({ error: 'bad reason' }, 400);
      const note = String(b.note || '').trim().slice(0, 1000);
      if (reason === 'Other' && !note) return json({ error: 'Other needs a note' }, 400);
      fields[L.stage] = 'Lost'; fields[L.lostReason] = reason;
      if (note) fields[L.lostNote] = note;
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(b.checkBack || ''))) fields[L.followUp] = b.checkBack;
      if (/^Leased/.test(reason) && String(b.where || '').trim()) fields[L.leasedElsewhere] = String(b.where).trim().slice(0, 200);
      if (['Disqualified', 'Resource List Only'].includes(reason) && Array.isArray(b.fit)) fields[L.fitIssue] = b.fit.filter((x) => FIT.includes(x));
      const bits = [note, fields[L.followUp] ? 'check back ' + fields[L.followUp] : ''].filter(Boolean);
      text = `Stage → Lost · ${reason}${bits.length ? ' (' + bits.join('; ') + ')' : ''}`;
      break;
    }
    default:
      return json({ error: 'bad action' }, 400);
  }
  const log = String(f0[L.log] || '');
  fields[L.log] = `${stamp()} · ${text}` + (log ? `\n${log}` : '');
  if (touch) { fields[L.touches] = (Number(f0[L.touches]) || 0) + 1; fields[L.lastTouch] = new Date().toISOString(); }
  await at(`${T.leads}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  return json({ ok: true, said: text });
}

// ---------- Searching (stage 2) ----------
async function searching() {
  const [leads, matches, tours] = await Promise.all([
    all(T.leads, [L.name, L.number, L.searchSummary, L.sparkStatus, L.followUp, L.stage, SLX.link, SLX.code, SLX.options], "OR({Stage}='Searching',{SparkAPT Status}='Matches Ready')"),
    all(T.matches, [M.lead, M.community, M.unit, M.status, M.draftTour, M.tours, M.rent, M.include, M.sqft, M.avail, M.plan, M.notes, M.area, M.link, M.commission], "AND(OR({Status}='Found',{Status}='Skipped',{Status}='Loved',{Status}='Liked'),OR({Found On}='',IS_AFTER({Found On},DATEADD(TODAY(),-150,'days'))))"),
    all(T.tours, [TO.lead, TO.community, TO.status], "{Status}!='Cancelled'"),
  ]);
  const ids = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : x.id)) : []);
  const ready = (r) => sel(r.fields[L.sparkStatus]) === 'Matches Ready';
  const out = leads.map((r) => {
    const lm = matches.filter((m) => ids(m.fields[M.lead]).includes(r.id));
    const lt = tours.filter((t) => ids(t.fields[TO.lead]).includes(r.id));
    const openComm = new Set(lt.map((t) => String(t.fields[TO.community] || '').toLowerCase()));
    const tourable = new Map();
    lm.forEach((m) => {
      const st = sel(m.fields[M.status]); const c = String(m.fields[M.community] || '');
      if (['Loved', 'Liked'].includes(st) && !ids(m.fields[M.tours]).length && !m.fields[M.draftTour] && !openComm.has(c.toLowerCase()) && !tourable.has(c)) tourable.set(c, { id: m.id, community: c, status: st });
    });
    const units = lm.filter((m) => ['Found', 'Skipped'].includes(sel(m.fields[M.status]))).map((m) => {
      const f = m.fields;
      return { id: m.id, community: f[M.community] || '', unit: f[M.unit] || '', rent: Number(f[M.rent]) || 0, sqft: Number(f[M.sqft]) || 0, plan: f[M.plan] || '', avail: f[M.avail] || '', area: f[M.area] || '', skipped: sel(f[M.status]) === 'Skipped', include: !!f[M.include], link: f[M.link] || '', commission: String(f[M.commission] || ''), notes: String(f[M.notes] || '').slice(0, 600) };
    });
    const f = r.fields;
    return { id: r.id, name: f[L.name] || 'Unnamed', number: f[L.number] || '', summary: f[L.searchSummary] || '', shortlist: (f[SLX.options] || []).length ? shortlistUrl(f) : '', spark: sel(f[L.sparkStatus]), ready: ready(r), followUp: f[L.followUp] || '', units, tourable: [...tourable.values()], tours: lt.map((t) => t.fields[TO.community] || '').filter(Boolean) };
  }).sort((a, b) => Number(b.ready) - Number(a.ready) || a.name.localeCompare(b.name));
  return json({ leads: out });
}
async function matchAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const cur = await at(`${T.matches}/${id}?returnFieldsByFieldId=true`);
  const label = `${cur.fields[M.community] || 'Unit'}${cur.fields[M.unit] ? ' #' + cur.fields[M.unit] : ''}`;
  let fields; let said;
  if (b.action === 'include') { fields = { [M.include]: !!b.on }; said = `${label} ${b.on ? 'added to' : 'taken off'} the list`; }
  else if (b.action === 'tour') { fields = { [M.draftTour]: true }; said = `Tour started: ${cur.fields[M.community] || ''}`; }
  else return json({ error: 'bad action' }, 400);
  await at(`${T.matches}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields }) });
  return json({ ok: true, said });
}

// ---------- Tours (stage 3) ----------
let settingsCache = null;
async function setting(k) {
  if (!settingsCache || settingsCache.t < Date.now() - 60000) {
    const r = await at(`${SET.table}?returnFieldsByFieldId=true&pageSize=50`);
    settingsCache = { t: Date.now(), v: Object.fromEntries(r.records.map((x) => [x.fields[SET.key], x.fields[SET.value]])) };
  }
  const v = settingsCache.v[k];
  if (!v) throw new Error(`App Settings is missing ${k}`);
  return v;
}
const EARLY_T = EARLY.concat(['Searching']);
const commName = (t) => String(t.fields[TO.community] || '').replace(/\s*\(.*\)\s*$/, '').trim() || 'Community';
const clock = (iso) => (iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }) : '');
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const ids = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : x.id)) : []);
async function toursPage() {
  const [tours, leads, matches, texts] = await Promise.all([
    all(T.tours, [TO.name, TO.lead, TO.community, TO.units, TO.time, TO.status, TO.reaction, TO.why, TO.email, TO.isToday, TO.reqEmail, TO.reply], "AND({Status}!='Cancelled',OR({Status}!='Toured',{Tour Time}='',IS_AFTER({Tour Time},DATEADD(TODAY(),-60,'days'))))"),
    all(T.leads, [L.name, L.stage, L.number, L.searchSummary], "AND({Stage}!='Lost',{Stage}!='Leased')"),
    all(T.matches, [M.lead, M.community, M.unit, M.status, M.tours], "OR({Status}='Loved',{Status}='Liked',{Tours}!='')"),
    all(T.texts, [XT.title, XT.kind, XT.message, XT.phone, XT.status, XT.drafted], "AND({Status}='Pending',{Kind}='Post-tour')"),
  ]);
  const name = Object.fromEntries(leads.map((r) => [r.id, r.fields[L.name] || '']));
  const who = (t) => name[ids(t.fields[TO.lead])[0]] || '';
  const st = (t) => sel(t.fields[TO.status]);
  const byTime = (a, b) => String(a.fields[TO.time] || '9').localeCompare(String(b.fields[TO.time] || '9'));
  const today = tours.filter((t) => Number(t.fields[TO.isToday]) === 1 && !['Toured', 'Cancelled'].includes(st(t))).sort(byTime)
    .map((t) => ({ id: t.id, community: commName(t), time: clock(t.fields[TO.time]), who: who(t), hasEmail: !!String(t.fields[TO.email] || '').trim() }));
  const sends = tours.filter((t) => st(t) === 'Draft Ready' && t.fields[TO.time] && Date.parse(t.fields[TO.time]) > Date.now() - 3600000).sort(byTime)
    .map((t) => ({ id: t.id, community: commName(t), who: who(t), when: when(t.fields[TO.time]), email: String(t.fields[TO.email] || ''), preview: String(t.fields[TO.reqEmail] || '') }));
  const open = (t) => !['Cancelled', 'Toured'].includes(st(t));
  const touring = leads.filter((r) => {
    const s = sel(r.fields[L.stage]);
    return s === 'Touring' || (s !== 'Applied' && tours.some((t) => ids(t.fields[TO.lead]).includes(r.id) && open(t)));
  }).sort((a, b) => String(a.fields[L.name] || '').localeCompare(String(b.fields[L.name] || ''))).map((r) => {
    const lt = tours.filter((t) => ids(t.fields[TO.lead]).includes(r.id)).sort(byTime);
    const lm = matches.filter((m) => ids(m.fields[M.lead]).includes(r.id));
    const toured = lm.filter((m) => ids(m.fields[M.tours]).length);
    const choices = (toured.length ? toured : lm.filter((m) => ['Loved', 'Liked'].includes(sel(m.fields[M.status])))).map((m) => ({ id: m.id, label: `${m.fields[M.community] || ''} #${m.fields[M.unit] || ''}` }));
    return {
      id: r.id, name: r.fields[L.name] || 'Unnamed', stage: sel(r.fields[L.stage]), number: r.fields[L.number] || '', summary: r.fields[L.searchSummary] || '', choices,
      tours: lt.map((t) => ({ id: t.id, community: String(t.fields[TO.community] || ''), status: st(t), reply: String(t.fields[TO.reply] || '').split('\n')[0], time: t.fields[TO.time] || '', when: when(t.fields[TO.time]), past: t.fields[TO.time] ? Date.parse(t.fields[TO.time]) < Date.now() : false, reaction: sel(t.fields[TO.reaction]), why: t.fields[TO.why] || '', units: (Array.isArray(t.fields[TO.units]) ? t.fields[TO.units].length : 0) })),
    };
  });
  const post = texts.sort((a, b) => String(a.fields[XT.drafted] || '').localeCompare(String(b.fields[XT.drafted] || '')))
    .map((x) => ({ id: x.id, title: x.fields[XT.title] || '', kind: sel(x.fields[XT.kind]), drafted: String(x.fields[XT.drafted] || '').slice(0, 10), phone: x.fields[XT.phone] || '', message: x.fields[XT.message] || '' }));
  return json({ today, sends, touring, post });
}
async function leadLog(leadId, text, extra = {}) {
  if (!leadId) return;
  const cur = await at(`${T.leads}/${leadId}?returnFieldsByFieldId=true`);
  const log = String(cur.fields[L.log] || '');
  const f = { [L.log]: `${stamp()} · ${text}` + (log ? `\n${log}` : ''), ...(typeof extra === 'function' ? extra(cur.fields) : extra) };
  await at(`${T.leads}/${leadId}`, { method: 'PATCH', body: JSON.stringify({ fields: f, typecast: true }) });
}
async function tourHook(body) {
  const r = await fetch(await setting('tour_hook'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: await setting('tour_token'), ...body }) });
  const t = await r.text();
  try { return !!JSON.parse(t).ok; } catch { return false; }
}
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>');
async function tourAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const t = await at(`${T.tours}/${id}?returnFieldsByFieldId=true`);
  const f = t.fields; const comm = commName(t); const leadId = ids(f[TO.lead])[0];
  const patch = (fields) => at(`${T.tours}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  switch (b.action) {
    case 'time': {
      const iso = String(b.iso || '');
      if (Number.isNaN(Date.parse(iso))) return json({ error: 'bad time' }, 400);
      await patch({ [TO.time]: new Date(iso).toISOString() });
      await leadLog(leadId, `Tour set: ${f[TO.community] || comm} ${when(iso)}`, (lf) => (EARLY_T.includes(sel(lf[L.stage])) ? { [L.stage]: 'Touring' } : {}));
      return json({ ok: true, said: `Tour set: ${comm} · drafting the request email` });
    }
    case 'react': {
      const r = String(b.r || '');
      if (!['Loved it', 'Maybe', 'Not for me'].includes(r)) return json({ error: 'bad reaction' }, 400);
      await patch({ [TO.reaction]: r, [TO.status]: 'Toured' });
      await leadLog(leadId, `Toured ${f[TO.community] || comm}: ${r}`);
      return json({ ok: true, said: `${comm}: ${r}` });
    }
    case 'why':
      await patch({ [TO.why]: String(b.text || '').slice(0, 300) });
      return json({ ok: true, said: `Why saved for ${comm}` });
    case 'send': {
      const ok = await tourHook({ action: 'send', subject: 'Tour Request: ' + (f[TO.name] || '') }).catch(() => false);
      if (!ok) return json({ error: `Not sent: couldn't send the ${comm} tour request. Check nashapartments Drafts and Sent before trying again.` }, 502);
      await patch({ [TO.status]: 'Request Sent' });
      await leadLog(leadId, `Tour request sent to ${comm} for ${when(f[TO.time])}`);
      return json({ ok: true, said: `Tour request sent to ${comm}` });
    }
    case 'confirmed':
      await patch({ [TO.status]: 'Confirmed' });
      await leadLog(leadId, `Tour confirmed: ${comm} ${when(f[TO.time])}`);
      return json({ ok: true, said: `${comm} confirmed` });
    case 'alreadySent':
      await patch({ [TO.status]: 'Request Sent' });
      return json({ ok: true, said: `${comm} marked sent` });
    case 'late': {
      const mins = [5, 10, 15, 20].includes(Number(b.mins)) ? Number(b.mins) : 0;
      const to = String(f[TO.email] || '').trim();
      if (!mins || !to) return json({ error: 'No community email on file.' }, 400);
      const lead = leadId ? await at(`${T.leads}/${leadId}?returnFieldsByFieldId=true`) : null;
      const firstN = String(lead?.fields[L.name] || '').trim().split(/\s+/)[0] || 'my client';
      const at12 = clock(f[TO.time]).replace(/\s?[AP]M$/i, '');
      const html = esc(`Hi ${comm.replace(/^the\s+/i, '')} team,\n\nQuick heads-up: ${firstN} and I are running about ${mins} minutes behind for our ${at12} tour, but we're on our way. Thanks for your patience!`);
      const ok = await tourHook({ action: 'late', subject: 'Tour Request: ' + (f[TO.name] || ''), lateSubject: `Running about ${mins} minutes late: ${firstN}'s ${at12} tour`, to, html }).catch(() => false);
      if (!ok) return json({ error: `The running-late email to ${comm} didn't go out. Try again, or call them.` }, 502);
      await leadLog(leadId, `Running ${mins} min late email sent to ${comm}`);
      return json({ ok: true, said: `Sent: running ${mins} min late → ${comm}` });
    }
    default:
      return json({ error: 'bad action' }, 400);
  }
}
async function textAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const x = await at(`${T.texts}/${id}?returnFieldsByFieldId=true`);
  const who = String(x.fields[XT.title] || '').split(' · ')[0];
  if (b.action === 'skip') {
    await at(`${T.texts}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [XT.status]: 'Skipped' }, typecast: true }) });
    return json({ ok: true, said: `Skipped ${x.fields[XT.title] || 'text'}` });
  }
  if (b.action !== 'send') return json({ error: 'bad action' }, 400);
  const body = String(b.message || '').trim().slice(0, 1500);
  const ten = String(x.fields[XT.phone] || '').replace(/\D/g, '').slice(-10);
  if (ten.length !== 10) return json({ error: `${who} has no 10-digit phone number.` }, 400);
  if (!body) return json({ error: 'The message is empty.' }, 400);
  const r = await fetch(await setting('text_hook'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: '+1' + ten, message: body, name: who, kind: 'Client ' + sel(x.fields[XT.kind]) }) });
  if (!r.ok) return json({ error: `The text didn't go out (texting service answered ${r.status}). Nothing was marked sent.` }, 502);
  const fields = { [XT.status]: 'Sent' };
  if (body !== String(x.fields[XT.message] || '').trim()) fields[XT.message] = body;
  await at(`${T.texts}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  return json({ ok: true, said: `Texted ${who}` });
}

// ---------- Leased (stage 4) ----------
const byIds = (list) => `OR(${list.map((id) => `RECORD_ID()='${id}'`).join(',')})`;
const txtv = (v) => (Array.isArray(v) ? v.map((x) => (x && typeof x === 'object' ? x.name || '' : x)).filter(Boolean).join(', ') : String(v ?? ''));
async function leasedPage() {
  const [leads, clients, comms] = await Promise.all([
    all(T.leads, [L.name, L.number, L.applyingUnit, L.appLink], "{Stage}='Applied'"),
    all(CLI.table, [CLI.name, CLI.unit, CLI.rate, CLI.term, CLI.moveIn, CLI.signed, CLI.ambivo, CLI.created, CLI.nonPay, CLI.prop, CLI.lUnit, CLI.lRent, CLI.lComm], ''),
    all(CO.table, [CO.entry, CO.type, CO.amount, CO.clients, CO.clientName, CO.community], "{Clients}=''"),
  ]);
  const unitIds = [...new Set(leads.flatMap((r) => ids(r.fields[L.applyingUnit])))].slice(0, 90);
  const units = unitIds.length ? await all(T.matches, [M.community, M.unit], byIds(unitIds)) : [];
  const uName = Object.fromEntries(units.map((m) => [m.id, `${m.fields[M.community] || ''} #${m.fields[M.unit] || ''}`]));
  const cutoff = new Date(Date.now() - 120 * 86400000).toISOString();
  const gaps = (f) => [!f[CLI.signed] && 'Lease Signed', !f[CLI.moveIn] && 'Move-In', !f[CLI.unit] && 'Unit #', !f[CLI.term] && 'Term', !f[CLI.rate] && 'Lease Rate'].filter(Boolean);
  const fill = clients.filter((c) => String(c.fields[CLI.created] || '') >= cutoff && !Number(c.fields[CLI.nonPay]) && c.fields[CLI.nonPay] !== true && (gaps(c.fields).length || !c.fields[CLI.ambivo]))
    .sort((a, b) => String(b.fields[CLI.created]).localeCompare(String(a.fields[CLI.created])));
  const propIds = [...new Set(fill.flatMap((c) => ids(c.fields[CLI.prop])))].slice(0, 90);
  const props = propIds.length ? await all(PROPS.table, [PROPS.name], byIds(propIds)) : [];
  const pName = Object.fromEntries(props.map((p) => [p.id, p.fields[PROPS.name] || '']));
  return json({
    applied: leads.sort((a, b) => String(a.fields[L.name] || '').localeCompare(String(b.fields[L.name] || ''))).map((r) => ({ id: r.id, name: r.fields[L.name] || 'Unnamed', number: r.fields[L.number] || '', link: r.fields[L.appLink] || '', units: ids(r.fields[L.applyingUnit]).map((id) => ({ id, name: uName[id] || 'Unit' })) })),
    fill: fill.map((c) => {
      const f = c.fields;
      return { id: c.id, name: f[CLI.name] || 'Client', community: ids(f[CLI.prop]).map((id) => pName[id]).filter(Boolean).join(', ') || txtv(f[CLI.lComm]), gaps: gaps(f), ambivo: !!f[CLI.ambivo],
        signed: f[CLI.signed] || '', moveIn: f[CLI.moveIn] || '', unit: f[CLI.unit] || txtv(f[CLI.lUnit]).split(',')[0].trim(), unitSaved: f[CLI.unit] || '',
        rate: f[CLI.rate] ?? (txtv(f[CLI.lRent]).split(',')[0].replace(/[^0-9.]/g, '') || ''), rateSaved: f[CLI.rate] ?? '', term: f[CLI.term] ?? '' };
    }),
    comms: comms.map((x) => ({ id: x.id, title: `${sel(x.fields[CO.type])} ${x.fields[CO.amount] != null ? '$' + Number(x.fields[CO.amount]).toLocaleString('en-US') : ''}`.trim() || String(x.fields[CO.entry] || ''), sub: [x.fields[CO.clientName] && `Email says: ${x.fields[CO.clientName]}`, x.fields[CO.community], x.fields[CO.entry]].filter(Boolean).join(' · ') })),
    clients: clients.map((c) => ({ id: c.id, name: c.fields[CLI.name] || '' })).filter((c) => c.name).sort((a, b) => a.name.localeCompare(b.name)),
  });
}
async function clientAct(req, id) {
  const b = await req.json().catch(() => ({}));
  if (b.action === 'renew' || b.action === 'done') return await clientsMore(req, id, b);
  if (b.action === 'set') return await clientSet(id, b);
  const cur = await at(`${CLI.table}/${id}?returnFieldsByFieldId=true`);
  const who = cur.fields[CLI.name] || 'Client';
  const fields = {};
  if (b.action === 'lease') {
    const d = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null);
    if (d(b.signed)) fields[CLI.signed] = b.signed;
    if (d(b.moveIn)) fields[CLI.moveIn] = b.moveIn;
    if (String(b.unit || '').trim()) fields[CLI.unit] = String(b.unit).trim().slice(0, 40);
    if (Number(b.rate) > 0) fields[CLI.rate] = Number(b.rate);
    if (Number(b.term) > 0 && Number(b.term) <= 36) fields[CLI.term] = Math.round(Number(b.term));
    if (!Object.keys(fields).length) return json({ error: 'Nothing to save.' }, 400);
    await at(`${CLI.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields }) });
    return json({ ok: true, said: `${who}: lease details saved` });
  }
  if (b.action === 'ambivo') {
    await at(`${CLI.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [CLI.ambivo]: true } }) });
    return json({ ok: true, said: `${who}: entered in Ambivo` });
  }
  return json({ error: 'bad action' }, 400);
}
async function commAct(req, id) {
  const b = await req.json().catch(() => ({}));
  if (!REC.test(String(b.clientId || ''))) return json({ error: 'pick a client' }, 400);
  const c = await at(`${CLI.table}/${b.clientId}?returnFieldsByFieldId=true`);
  await at(`${CO.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [CO.clients]: [b.clientId] } }) });
  return json({ ok: true, said: `Linked ${c.fields[CLI.name] || 'client'}` });
}

// ---------- Clients (stage 5) ----------
const RENEW = ['Renewing', 'Search Again', 'Leaving Nashville', 'Realtor'];
const fmtDay = (v) => { const s0 = String(Array.isArray(v) ? v[0] || '' : v || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s0)) return ''; const [y, mo, d] = s0.split('-').map(Number); return new Date(Date.UTC(y, mo - 1, d, 12)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }); };
async function clientsPage() {
  const [clients, texts, media] = await Promise.all([
    all(CLI.table, [CLI.name, CLI.waiting, CLI.done, CLI.stage, CLI.end, CLI.notice, CLI.renew, CLI.prop, CLI.lComm, CLI.lUnit, CLI.moveIn, CLI.unit], "OR(AND({Waiting On Me}!='',NOT({Done Today})),AND(LEFT({Lifecycle Stage}&'',1)='5',{Renewing?}=''))"),
    all(T.texts, [XT.title, XT.kind, XT.message, XT.phone, XT.status, XT.drafted, XT.client], "AND({Status}='Pending',{Kind}!='Post-tour')"),
    all(ME.table, [ME.file, ME.link, ME.taken, ME.note], "{Status}='Needs Property'"),
  ]);
  const extra = [...new Set(texts.flatMap((x) => ids(x.fields[XT.client])))].filter((id) => !clients.some((c) => c.id === id)).slice(0, 80);
  const more = extra.length ? await all(CLI.table, [CLI.name, CLI.prop, CLI.lComm, CLI.lUnit, CLI.moveIn, CLI.unit, CLI.end], byIds(extra)) : [];
  const allC = clients.concat(more);
  const propIds = [...new Set(allC.flatMap((c) => ids(c.fields[CLI.prop])))].slice(0, 90);
  const props = propIds.length ? await all(PROPS.table, [PROPS.name], byIds(propIds)) : [];
  const pName = Object.fromEntries(props.map((p) => [p.id, p.fields[PROPS.name] || '']));
  const comm = (f) => ids(f[CLI.prop]).map((id) => pName[id]).filter(Boolean).join(', ') || txtv(f[CLI.lComm]);
  const info = (c) => { const f = c.fields; return { id: c.id, name: f[CLI.name] || 'Client', community: comm(f), unit: f[CLI.unit] || txtv(f[CLI.lUnit]), moveIn: fmtDay(f[CLI.moveIn]), end: fmtDay(f[CLI.end]) }; };
  const byId = Object.fromEntries(allC.map((c) => [c.id, info(c)]));
  return json({
    texts: texts.sort((a, b) => String(a.fields[XT.drafted] || '').localeCompare(String(b.fields[XT.drafted] || ''))).map((x) => ({ id: x.id, title: x.fields[XT.title] || '', kind: sel(x.fields[XT.kind]), drafted: String(x.fields[XT.drafted] || '').slice(0, 10), phone: x.fields[XT.phone] || '', message: x.fields[XT.message] || '', client: byId[ids(x.fields[XT.client])[0]] || null })),
    renew: clients.filter((c) => String(txtv(c.fields[CLI.stage])).startsWith('5') && !sel(c.fields[CLI.renew])).map((c) => ({ ...info(c), notice: fmtDay(c.fields[CLI.notice]) })),
    waiting: clients.filter((c) => c.fields[CLI.waiting] && !c.fields[CLI.done]).map((c) => ({ ...info(c), waiting: txtv(c.fields[CLI.waiting]) })),
    media: media.slice(0, 40).map((m) => ({ id: m.id, file: m.fields[ME.file] || 'Photo', link: m.fields[ME.link] || '', sub: [m.fields[ME.taken] ? new Date(m.fields[ME.taken]).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '', m.fields[ME.note]].filter(Boolean).join(' · ') })),
    mediaTotal: media.length,
  });
}
async function propSearch(q) {
  const t = String(q || '').trim().toLowerCase().replace(/["\\]/g, '').slice(0, 40);
  if (t.length < 2) return json({ props: [] });
  const r = await all(PROPS.table, [PROPS.name], `FIND("${t}",LOWER({Property}&''))`).catch(() => []);
  return json({ props: r.slice(0, 8).map((p) => ({ id: p.id, name: p.fields[PROPS.name] || '' })) });
}
async function clientsMore(req, id, b) {
  const cur = await at(`${CLI.table}/${id}?returnFieldsByFieldId=true`);
  const who = cur.fields[CLI.name] || 'Client';
  if (b.action === 'renew') {
    if (!RENEW.includes(b.value)) return json({ error: 'bad choice' }, 400);
    await at(`${CLI.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [CLI.renew]: b.value }, typecast: true }) });
    return json({ ok: true, said: `${who}: ${b.value}` });
  }
  if (b.action === 'done') {
    await at(`${CLI.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [CLI.done]: true } }) });
    return json({ ok: true, said: `${who}: done today` });
  }
  return null;
}
async function mediaAct(req, id) {
  const b = await req.json().catch(() => ({}));
  if (!REC.test(String(b.propId || ''))) return json({ error: 'pick a community' }, 400);
  const p = await at(`${PROPS.table}/${b.propId}?returnFieldsByFieldId=true`);
  await at(`${ME.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [ME.property]: [b.propId] } }) });
  return json({ ok: true, said: `Filed to ${p.fields[PROPS.name] || 'community'}` });
}

// ---------- Client records (all clients) ----------
const CF = [
  { title: 'Contact', f: [['fldf5e6ANtfW8FScS', 'Phone', 'phone'], ['fldoNlkEOuI45vMZl', 'Email', 'email'], ['fldLmJR9E7wuC17zs', 'Birthday', 'date'], ['fldB5sPUgxVS85iWr', 'Pet names', 'text'], ['fldFb1XPx5RRMpyGg', 'Letter names', 'text'], ['fldBhZfEImYiURnVc', 'Source', 'select', ['Craigslist', 'Facebook Marketplace', 'Gofer', 'Instagram', 'On-site Referral', 'Past Client Referral', 'Real Estate Agent Referral', 'Reddit', 'Referral', 'Renewal', 'Rent Linx', 'Tik Tok', 'Website', 'Zumper', 'Facebook Group', 'Networking', 'BNA']]] },
  { title: 'Lease', f: [['fldzuG3kjazFFqApw', 'Community', 'prop'], ['fldg3vNvc4FVcHnav', 'Unit #', 'text'], ['fldljIlG0C58xK2dd', 'Unit type', 'text'], ['fldgxo2OO02o7dDqc', 'Sq ft', 'number'], ['fldwUXwNpTlarhHhQ', 'Lease rate', 'currency'], ['fldgUU6VECR6DawA1', 'Term (months)', 'number'], ['fldkgB4ZsUvhnDY38', 'Lease signed', 'date'], ['fld8ShckmJ7FtOPFI', 'Move-in', 'date'], ['fldNaEPTesknTe61F', 'Lease end', 'ro'], ['fldAkxbrM70Eu5eam', 'Notice deadline', 'ro'], ['fldFyO7wCAABhnLHM', 'Move-out', 'date'], ['fldcyHdjK2I5K6Awp', 'Renewing?', 'select', ['Renewing', 'Search Again', 'Leaving Nashville', 'Realtor']], ['fldJK5AH7tOmnO41R', 'Leasing agent', 'text'], ['fldffpeJZHVnyh76q', 'Entered in Ambivo', 'checkbox']] },
  { title: 'Money', f: [['fldLT76zYnTm8L39E', 'Invoice status', 'select', ['Pending', 'Invoiced', 'Paid', 'Deposited', 'Not Paying']], ['fldc5oIhhXU7q8n9x', 'Invoiced', 'currency'], ['fldNJqPrbiynVFlZd', 'Commission', 'currency'], ['fldcBJmNCL59EFcES', 'Invoice sent', 'date'], ['fldwjtx4GYqRhPyS0', 'Invoice paid', 'date'], ['fldk1xKHv2yU31ICd', 'Days to pay', 'ro'], ['fldBHE1JhiI6DVhBT', 'Expected split', 'ro'], ['fldvHFUgwaCeN7lHp', 'My share', 'ro']] },
  { title: 'Staying in touch', f: [['fldOK2yRLLri2lNed', 'Lifecycle stage', 'ro'], ['fldPux7eqWDRCXggT', 'Next touchpoint', 'ro'], ['fldcgYOQBv5QKFsl2', 'Touchpoint date', 'ro'], ['fldHdumhVQ3Ygpk9e', 'Last contact', 'date'], ['fldU9PymNhq1WeiQR', '30-day check-in', 'checkbox'], ['fldg7wh9SatOQ298m', '⅓ check-in', 'checkbox'], ['fld2zC3umzeKfbeAi', 'Midway check-in', 'checkbox'], ['fldGg20cuseJ29llP', '¾ check-in', 'checkbox'], ['fld8opBNv4wRDCYho', 'Renewal call', 'checkbox'], ['fld2DPl4jTknYyxEE', 'Review status', 'ro'], ['fldqqAtXIK8xlmEEv', 'Welcome card', 'select', ['Waiting for Approval', 'Approved', 'In Basket', 'Sent To Client', 'Sent To Office', 'Skipped']]] },
  { title: 'Notes', f: [['fldSHjb0bWG7biGI9', 'Notes', 'long']] },
];
const CF_ALL = CF.flatMap((s) => s.f);
async function clientList() {
  const rows = await all(CLI.table, [CLI.name, CLI.lComm, CLI.moveIn, CLI.stage, CLI.created], '');
  return json({ clients: rows.map((c) => ({ id: c.id, name: c.fields[CLI.name] || '', community: txtv(c.fields[CLI.lComm]), moveIn: String(c.fields[CLI.moveIn] || ''), stage: txtv(c.fields[CLI.stage]), created: c.fields[CLI.created] || '' })).filter((c) => c.name).sort((a, b) => String(b.created).localeCompare(String(a.created))) });
}
// Generic record page: a spec of sections → editable fields, read through the same pass-through.
async function recordJson(table, spec, id, nameField) {
  const r = await at(`${table}/${id}?returnFieldsByFieldId=true`);
  const f = r.fields;
  const propField = spec.flatMap((s) => s.f).find((x) => x[2] === 'prop');
  const pids = propField ? ids(f[propField[0]]) : [];
  const props = pids.length ? await all(PROPS.table, [PROPS.name], byIds(pids.slice(0, 5))) : [];
  const val = (fid, type) => {
    const v = f[fid];
    if (type === 'prop') return props.map((p) => p.fields[PROPS.name]).join(', ');
    if (type === 'select') return sel(v);
    if (type === 'checkbox') return !!v;
    if (type === 'long') return typeof v === 'string' ? v : '';
    if (type === 'percent') return v == null ? '' : Math.round(Number(v) * 10000) / 100;
    if (type === 'ro' || type === 'romoney' || type === 'multi') return Array.isArray(v) ? v.map((x) => (x && typeof x === 'object' ? x.name || '' : x)).filter((x) => x !== '' && x != null).join(', ') : (v && typeof v === 'object' ? v.url || v.name || '' : v ?? '');
    return v ?? '';
  };
  return { f, out: { id, name: f[nameField] || 'Record', sections: spec.map((s) => ({ title: s.title, fields: s.f.map(([fid, label, type, choices]) => ({ id: fid, label, type, choices: choices || null, value: val(fid, type) })) })) } };
}
async function recordSet(table, spec, id, b) {
  const sp = spec.flatMap((s) => s.f).find((x) => x[0] === b.field);
  if (!sp || ['ro', 'romoney', 'prop', 'multi'].includes(sp[2])) return json({ error: 'That field can’t be edited here.' }, 400);
  const [fid, label, type, choices] = sp;
  let v = b.value;
  if (type === 'checkbox') v = !!v;
  else if (['number', 'currency', 'percent'].includes(type)) { v = v === '' || v == null ? null : Number(String(v).replace(/[^0-9.\-]/g, '')); if (type === 'percent' && v != null) v = v / 100; }
  else if (type === 'date') v = /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null;
  else if (type === 'select') { v = String(v || ''); if (v && !choices.includes(v)) return json({ error: 'bad choice' }, 400); v = v || null; }
  else if (type === 'url') { v = String(v || '').trim(); if (v && !/^https?:\/\//.test(v)) v = 'https://' + v; v = v.slice(0, 500) || null; }
  else v = String(v ?? '').slice(0, type === 'long' ? 20000 : 500);
  if (typeof v === 'number' && Number.isNaN(v)) return json({ error: 'Not a number' }, 400);
  await at(`${table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [fid]: v }, typecast: true }) });
  return json({ ok: true, said: `${label} saved` });
}
async function clientRecord(id) { return json((await recordJson(CLI.table, CF, id, CLI.name)).out); }
async function clientSet(id, b) { return recordSet(CLI.table, CF, id, b); }

// ---------- Communities ----------
const PF = [
  { title: 'Overview', f: [['fldIpfMc3Hdr5dQ34', 'Neighborhood', 'select', ['Downtown', 'The Gulch', 'SoBro', 'Midtown', 'Music Row', 'West End', 'Germantown', 'North Nashville', 'East Nashville', '12 South', '8th Ave / Wedgewood-Houston', 'Berry Hill', 'Green Hills', 'The Nations', 'Sylvan Park / West Nashville', 'Bellevue', 'MetroCenter', 'Antioch / Cane Ridge', 'Hermitage / Donelson', 'Madison / Rivergate', 'Brentwood', 'Franklin / Cool Springs', 'Mt. Juliet', 'Murfreesboro / Smyrna', 'Hendersonville / Gallatin', 'Edge Hill', 'West Nashville', 'Madison', 'Hillsboro Village', 'Cool Springs', 'Metrocenter', 'Murfreesboro', 'Goodlettsville', 'Hermitage', 'Antioch', 'South Nashville', 'Hendersonville', 'Donelson', 'Brentioch', 'Watkins Park', 'Spring Hill', 'Hadley Park', 'Smyrna', 'Bordeaux', 'Franklin', "Talbot's Corner", 'Gallatin', 'Haynes', 'Whites Creek', 'Lenox Village', 'Parkwood', 'Old Hickory', 'TSU', 'Buena Vista', 'Cumberland Heights', 'Penington Bend']],
    ['fldVy2axd8CyUuoa2', 'Address', 'address'], ['fldvIbVwY0pJryhYP', 'Rent range', 'text'], ['flddpqaMdR1Hhpcxz', 'Unit types', 'multi'], ['fldIlG8uIaO9H7EC7', 'Class', 'select', ['A', 'B', 'C']], ['fldroC1KQ8XrQk0F0', 'Building type', 'select', ['Garden', 'Mid-rise', 'High-rise', 'Townhome']], ['fldKCMmyCL9iKnrSN', 'Stories', 'number'], ['fldonH1b3cLTkSgDS', 'Management', 'text'], ['fldPtb7bve5Am4zeQ', 'Website', 'url'], ['fldj07hmW1JbwWFFt', 'Last visited', 'date'], ['fld8YTXGLqJIBokcp', 'Notice days', 'number']] },
  { title: 'Leasing office', f: [['fldFoRrCgD1tt9zAD', 'Phone', 'phone'], ['fldn16abYExj6v4IG', 'Email (default)', 'email'], ['fldHtpY7KBz5uypjO', 'Backup email', 'email']] },
  { title: 'Specials', f: [['fldmERa7n9ce0dnho', 'Current specials', 'long'], ['fldOvs8OrCHgSqeL2', 'Updated', 'date'], ['fldUJ2nUSH0tj1tdu', 'Stale?', 'ro']] },
  { title: 'Deal', f: [['fldiE5cNAAM6aOn84', 'Contract status', 'select', ['Contracted', 'Pays - No Contract', 'Pays - Realtor Fee', 'Pending', 'Does Not Pay', 'Unknown']], ['fld0fJ6Hl5ssgViL6', 'Fee type', 'select', ['% of Rent', 'Flat Fee']], ['fldsOwUAjrDE4EqBP', 'Fee %', 'percent'], ['fldXINHSzIrLLm7Ie', 'Flat fee', 'currency'], ['fldElNfbxy9aSmO66', 'Fee notes', 'long'], ['fldWvHzHezEmfu4ym', '# leases', 'ro'], ['fld98v030ZpTBg2cm', 'Total commission', 'romoney'], ['fld3nidQ8c3o0SvHx', 'Last lease', 'ro'], ['fldI8jYosqhSRU0ac', 'Avg days to pay', 'ro'], ['fldZnjOmutMi5Zyni', 'Sign-up status', 'select', ['Email drafted', 'Email sent', 'Talking', 'Agreement sent', 'Signed', 'Not interested']], ['fldr9bbzAn0jgN9Bo', 'Sign-up follow-up', 'date']] },
  { title: 'Costs and screening', f: [['fldhOesgeVCuaKoyH', 'Monthly fees', 'currency'], ['fldtukFHjmVg10Sb8', 'Application', 'currency'], ['fld6WYzlqr1yy2WiW', 'Admin fee', 'currency'], ['fldaBoyXW23ns6MBI', 'Deposit', 'currency'], ['fld44hx2NXzlZXDAT', 'Itemized fees', 'long'], ['fld6c5AD3kmoKNev0', 'Income requirement', 'select', ['3X', '2.5X']], ['flddbQqrzydhhvhWi', 'Income restriction', 'select', ['Not Restricted', 'Restricted']], ['fldMUw7psVPqTnIQJ', 'Credit / background', 'select', ['Accepts Anyone', 'Accepts Bankruptcies', 'Accepts Evictions', 'Accepts Felonies', 'Accepts Unpaid Bills', 'Strict AF']], ['fldN7oIXKSjwMGPht', 'Guarantor company', 'select', ['LEAP', 'Liberty Rent', 'Both', 'Not Accepted']], ['fldUtGftJ2WVmmk0f', 'Screening company', 'text'], ['fldfnNZyBZEIWxB17', 'Pet restrictions', 'select', ['No Restrictions', 'Pet Interviews', 'Breed Restrictions', 'Weight Restrictions', 'Not Allowed']], ['fldLw1xQq60NgRlEB', 'Pet friendly', 'checkbox'], ['fldn6L9iUOCxzKKLP', 'Second-chance friendly', 'checkbox']] },
  { title: 'Amenities and features', f: [['flduZzJdr1aVUEg52', 'Amenities', 'multi'], ['fldXfqpY6nDtLSNU3', 'Unit features', 'long']] },
  { title: 'Notes', f: [['fldNGPbzZHh9Ti9lX', 'Notes', 'long']] },
];
const P2 = { name: 'fldjc93udqKVZKHum', hood: 'fldIpfMc3Hdr5dQ34', rent: 'fldvIbVwY0pJryhYP', status: 'fldiE5cNAAM6aOn84', specials: 'fldmERa7n9ce0dnho', pet: 'fldLw1xQq60NgRlEB', second: 'fldn6L9iUOCxzKKLP', plans: 'fld3LRQDewPQcqz6G', drive: 'fldtCyX4BgOuqbveT', map: 'fldKB0U8Zm5YFK0NY', photos: 'fldteG6t7KQibRhyH', leases: 'fldWvHzHezEmfu4ym' };
const FP = { table: 'tblVZwCDe4tuXdR3A', plan: 'fldm9Az8o7QsfJ41k', name: 'fldqIr1Cf7JAOfr3R', beds: 'fldDqSNBmFgcTC7R7', baths: 'fldEvVIaH1A3wdQVh', sqft: 'fldtD9kRxLXupyZLk', sqftMax: 'fld9qVjo3u8ocs8jr', rent: 'fldMwDwRUazgVwh1O', checked: 'flddxGjlJmlmn1gU2', active: 'fldiLXNtcJA6t0F3X', img: 'fldrCLJOoKMAzMPjU', folder: 'fldiPXp5jBVObR0ei' };
async function communityList() {
  const rows = await all(PROPS.table, [P2.name, P2.hood, P2.rent, P2.status, P2.specials, P2.pet, P2.second, P2.leases], '');
  return json({ communities: rows.map((r) => { const f = r.fields; return { id: r.id, name: f[P2.name] || '', hood: sel(f[P2.hood]), rent: f[P2.rent] || '', status: sel(f[P2.status]), special: String(f[P2.specials] || '').replace(/\s+/g, ' ').slice(0, 90), pet: !!f[P2.pet], second: !!f[P2.second], leases: Number(f[P2.leases]) || 0 }; }).filter((c) => c.name).sort((a, b) => a.name.localeCompare(b.name)) });
}
async function communityRecord(id) {
  const { f, out } = await recordJson(PROPS.table, PF, id, P2.name);
  const pids = ids(f[P2.plans]).slice(0, 60);
  const plans = pids.length ? await all(FP.table, [FP.plan, FP.name, FP.beds, FP.baths, FP.sqft, FP.sqftMax, FP.rent, FP.checked, FP.active, FP.img, FP.folder], byIds(pids)) : [];
  out.plans = plans.map((p) => { const g = p.fields; return { id: p.id, name: g[FP.name] || g[FP.plan] || 'Plan', beds: sel(g[FP.beds]), baths: g[FP.baths] ?? '', sqft: g[FP.sqft] ?? '', sqftMax: g[FP.sqftMax] ?? '', rent: g[FP.rent] ?? '', checked: g[FP.checked] || '', active: g[FP.active] !== false, img: g[FP.img] || '', folder: g[FP.folder] || '' }; })
    .sort((a, b) => String(a.beds).localeCompare(String(b.beds)) || (Number(a.rent) || 9e9) - (Number(b.rent) || 9e9));
  out.links = { drive: typeof f[P2.drive] === 'string' ? f[P2.drive] : '', map: typeof f[P2.map] === 'string' ? f[P2.map] : '' };
  out.photos = (Array.isArray(f[P2.photos]) ? f[P2.photos] : []).slice(0, 12).map((a) => ({ thumb: a.thumbnails?.large?.url || a.url, url: a.url }));
  return json(out);
}

// ---------- Post Queue (FB Marketplace + Craigslist) ----------
const PO = { table: 'tblPIFwsSaZuvu7bn', title: 'fldcuSZUB3mJyVYi4', property: 'fld63nuIwtwXxwVQB', status: 'fld5Ut4f76OSTkt3w', platform: 'fldYd2LQqkFYjEVBG', brand: 'fld0DbPSQCKGUokkx', unit: 'fldRfNNZNtX3A8W3n', rentalType: 'fldVUHO9Z8etGTZoK', beds: 'fldHXKkH0HtN9EOxQ', baths: 'fldBz2JLx4nrzV1pC', sqft: 'fldiw1wgjILbmmajy', rent: 'flduhWONdB1hfjIYW', available: 'fldta0c1d4fZpi9Wf', special: 'fldptzBAuM3n6TZ7J', unitFeatures: 'fldJ8o6pukntZlmsA', laundry: 'fldxr8Dcnjw2AjgNq', parking: 'fldzfDVOOnsMhRmO9', ac: 'fldgnYcjIbjgwKpwo', heat: 'fld6rQbgvINCaLcbG', pets: 'fldoA5c5l5mfH6U40', photos: 'fldDIYscqgdN0QOfP', photoFolder: 'fldswJQUFZqRfR32x', datePosted: 'fldS3q0Zh4uLOpH5P', notes: 'fldpqGjcdVobS7Smt', description: 'fld4T7WLa7EXY22GO', renewBy: 'fldKCP8IN5OrAsA1W', draftedOn: 'fld2DBN4QcYu9eyNk', postTo: 'fldDSZR6oVTXoCKlL', floorPlan: 'fldvOuc6ytn8nZl0L', lastRenewed: 'fld2eEdWhPaloT2Yl', retiredOn: 'fldSrp1VCUOzMbf1N', leadCount: 'fldR4M8uWGt8pC3S8', pricedOn: 'fldYh9rGxNUnTqwP3', denyReason: 'fld8lDdEnRnxQcTCP', neighborhood: 'fldBVH26pze7nWgV8' };
const FPP = { table: 'tblVZwCDe4tuXdR3A', plan: 'fldm9Az8o7QsfJ41k', planName: 'fldqIr1Cf7JAOfr3R', photos: 'fldTFH1ckNvaY7237', folder: 'fldiPXp5jBVObR0ei', layout: 'fld4YCxeTk6k1oSrd', layoutStatus: 'fldavpBatJajVn42N' };
const PRP = { driveFolder: 'fldtCyX4BgOuqbveT', skip: 'fldpaCYzWU0NyWcsz' };
const LDP = { fromPost: 'fldzqCj2mVST66NPN', source: 'fldP39bWeIU44nLpE' };
const FBM = 'Facebook Marketplace'; const CLX = 'Craigslist';
const ctToday = () => ctDate(0);
const dayDiff = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
const fmtNum = (n) => { const x = Math.round(Number(n)); return Number.isFinite(x) && x > 0 ? x.toLocaleString('en-US') : ''; };
const WORDNUM = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12' };
function specialShort(s0) {
  const t = String(s0 || '').trim(); if (!t) return '';
  let m = t.match(/\$\s?([\d,]+)\s*off/i); if (m) return `$${m[1]} Off`;
  m = t.match(/(up to\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(weeks?|months?)\s+(free|off)/i);
  if (m) { const n = WORDNUM[m[2].toLowerCase()] || m[2]; const u = m[3].toLowerCase().startsWith('week') ? (n === '1' ? 'Week' : 'Weeks') : n === '1' ? 'Month' : 'Months'; return `${n} ${u} Free`; }
  m = t.match(/(\d+)\s*%\s*off/i); if (m) return `${m[1]}% Off`;
  return '';
}
const nbShort = (nb) => { const p = String(nb || '').split(',')[0].split('/'); return p[p.length - 1].trim(); };
const inNb = (nb) => (!nb ? '' : nb === 'Downtown' ? 'Downtown' : 'in ' + nb);
const bedLabel = (b) => (b === 'Studio' ? 'Studio' : b ? b + 'BR' : '');
const bedWord = (b) => (b === 'Studio' ? 'Studio' : b ? b + ' Bed' : '');
function fbmTitle(t) { const nb = nbShort(t.nb); return [[bedLabel(t.beds), inNb(nb)].filter(Boolean).join(' '), specialShort(t.special), fmtNum(t.rent) ? `$${fmtNum(t.rent)}/mo` : ''].filter(Boolean).join(' • '); }
function clTitle(t, v) {
  const nb = nbShort(t.nb); const bw = bedWord(t.beds); const baths = Number(t.baths) ? `${Number(t.baths)} Bath` : ''; const rent = fmtNum(t.rent) ? `$${fmtNum(t.rent)}` : '';
  if (v === 2) return [[nb, bw].filter(Boolean).join(' '), fmtNum(t.sqft) ? `${fmtNum(t.sqft)} sq ft` : '', 'W/D in unit'].filter(Boolean).join(', ');
  if (v === 3) return `Free apartment locating, ${[bw, inNb(nb)].filter(Boolean).join(' ')}${rent ? ' from ' + rent : ''}`;
  return [[bw, baths, inNb(nb)].filter(Boolean).join(' '), specialShort(t.special), rent].filter(Boolean).join(', ');
}
const clVariantOf = (title) => (/^Free apartment locating/i.test(title) ? 3 : /W\/D in unit$/i.test(title) ? 2 : 1);
const nextClVariant = (cur, laundry) => { let n = (cur % 3) + 1; if (n === 2 && laundry !== 'In-unit') n = 3; return n; };
const titleFor = (pf, t, v = 1) => (pf === CLX ? clTitle(t, v) : fbmTitle(t));
const bitsOf = (f, over = {}) => ({ beds: sel(f[PO.beds]), baths: f[PO.baths], nb: txtv(f[PO.neighborhood]), special: over.special != null ? over.special : f[PO.special] || '', rent: over.rent != null ? over.rent : f[PO.rent], sqft: f[PO.sqft], laundry: sel(f[PO.laundry]) });
function stageOf(f, today) {
  const st = sel(f[PO.status]);
  if (st === 'Retired') return 'retired'; if (st === 'Suggested') return 'suggested';
  if (st === 'Posted' || st === 'Renew Due') {
    if (sel(f[PO.platform]) === CLX) { const rb = f[PO.renewBy] ? String(f[PO.renewBy]).slice(0, 10) : ''; if (st === 'Renew Due' || (rb && dayDiff(today, rb) <= 0)) return 'renew'; }
    else if (st === 'Renew Due') return 'renew';
    return 'live';
  }
  if (st === 'Ready') return f[PO.draftedOn] ? 'drafted' : 'ready';
  if (st === 'Draft') return 'ready';
  return 'other';
}
const att = (a) => ({ key: a.id || a.url, thumb: a.thumbnails?.large?.url || a.url, full: a.thumbnails?.full?.url || a.url, video: typeof a.type === 'string' && a.type.startsWith('video') });
function planMedia(pf) { if (!pf) return []; const photos = Array.isArray(pf[FPP.photos]) ? pf[FPP.photos] : []; const lay = sel(pf[FPP.layoutStatus]) === 'Approved' && Array.isArray(pf[FPP.layout]) ? pf[FPP.layout] : []; return lay.length ? [...photos.slice(0, 19), lay[0]] : photos.slice(0, 20); }
const POST_FIELDS = [PO.title, PO.property, PO.status, PO.platform, PO.unit, PO.beds, PO.baths, PO.sqft, PO.rent, PO.special, PO.laundry, PO.photos, PO.photoFolder, PO.datePosted, PO.description, PO.renewBy, PO.draftedOn, PO.floorPlan, PO.leadCount, PO.pricedOn, PO.neighborhood];
async function postQueue() {
  const today = ctToday();
  const posts = await all(PO.table, POST_FIELDS, "{Status}!='Retired'");
  const sug = posts.filter((p) => sel(p.fields[PO.status]) === 'Suggested');
  const planIds = [...new Set(sug.flatMap((p) => ids(p.fields[PO.floorPlan])))];
  const plans = [];
  for (let i = 0; i < planIds.length; i += 80) plans.push(...(await all(FPP.table, [FPP.plan, FPP.planName, FPP.photos, FPP.layout, FPP.layoutStatus], byIds(planIds.slice(i, i + 80)))));
  const planBy = Object.fromEntries(plans.map((p) => [p.id, p.fields]));
  const propIds = [...new Set(posts.flatMap((p) => ids(p.fields[PO.property])))];
  const props = [];
  for (let i = 0; i < propIds.length; i += 80) props.push(...(await all(PROPS.table, [PROPS.name, PRP.driveFolder], byIds(propIds.slice(i, i + 80)))));
  const propBy = Object.fromEntries(props.map((p) => [p.id, p.fields]));
  const out = posts.map((r) => {
    const f = r.fields; const pid = ids(f[PO.property])[0]; const pl = planBy[ids(f[PO.floorPlan])[0]];
    const stage = stageOf(f, today);
    const rb = f[PO.renewBy] ? String(f[PO.renewBy]).slice(0, 10) : ''; const posted = f[PO.datePosted] ? String(f[PO.datePosted]).slice(0, 10) : '';
    let meta = '';
    if (stage === 'live' || stage === 'renew') { if (sel(f[PO.platform]) === CLX && rb) { const d = dayDiff(today, rb); meta = d > 0 ? `Renew in ${d} day${d === 1 ? '' : 's'}` : d === 0 ? 'Renew today' : `Renewal ${-d} day${d === -1 ? '' : 's'} overdue`; } else if (posted) { const d = dayDiff(posted, today); meta = `Live ${d} day${d === 1 ? '' : 's'}`; } }
    else if (stage === 'drafted') meta = `Drafted ${String(f[PO.draftedOn]).slice(0, 10)}`;
    const folder = (typeof f[PO.photoFolder] === 'string' && f[PO.photoFolder]) || (pid && typeof propBy[pid]?.[PRP.driveFolder] === 'string' ? propBy[pid][PRP.driveFolder] : '');
    return {
      id: r.id, stage, title: f[PO.title] || '', platform: sel(f[PO.platform]), community: pid ? propBy[pid]?.[PROPS.name] || '' : '', hood: txtv(f[PO.neighborhood]),
      rent: f[PO.rent] ?? '', special: f[PO.special] || '', unit: f[PO.unit] || '', beds: sel(f[PO.beds]), baths: f[PO.baths] ?? '', sqft: f[PO.sqft] ?? '', pricedOn: f[PO.pricedOn] || '',
      description: f[PO.description] || '', leads: Number(f[PO.leadCount]) || 0, meta, folder,
      photos: (Array.isArray(f[PO.photos]) ? f[PO.photos] : []).map(att),
      plan: stage === 'suggested' && pl ? { name: pl[FPP.planName] || pl[FPP.plan] || '', media: planMedia(pl).map(att), layoutStatus: sel(pl[FPP.layoutStatus]) } : null,
    };
  });
  return json({ posts: out.filter((p) => p.stage !== 'suggested' || (p.plan && p.plan.media.length)), hiddenNoMedia: out.filter((p) => p.stage === 'suggested' && !(p.plan && p.plan.media.length)).length, airtable: 'https://airtable.com/apptje1j6eTAYuPos/pag998hHpSM4yE4jw' });
}
// Post code search (WN146): one exact lookup, read-only. Letters never use O or I.
const PCODE = /^[A-HJ-NP-Z]{2}\d{3}$/;
const PCX = { code: 'fldSpXaqUMKz8BV7I', listing: 'fldKpt58WnsaTE420', leads: 'fldneK13FApoOOB6m' };
async function postByCode(raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!PCODE.test(code)) return json({ error: 'bad code' }, 400);
  const rows = await all(PO.table, [PCX.code, PO.title, PO.property, PO.status, PO.platform, PO.unit, PO.rent, PO.special, PO.beds, PO.datePosted, PCX.listing, PCX.leads, PO.neighborhood], `{Post Code}='${code}'`);
  if (!rows.length) return json({ code, post: null });
  const f = rows[0].fields; const pid = ids(f[PO.property])[0];
  const prop = pid ? (await at(`${PROPS.table}/${pid}?returnFieldsByFieldId=true`).catch(() => ({ fields: {} }))).fields : {};
  const lids = ids(f[PCX.leads]);
  const leads = lids.length ? await all(T.leads, [L.name, L.stage, L.lastReply, L.lastReplyAt], byIds(lids.slice(0, 80))) : [];
  return json({ code, post: {
    id: rows[0].id, title: f[PO.title] || '', community: prop[PROPS.name] || '', communityId: pid || '', hood: txtv(f[PO.neighborhood]),
    unit: f[PO.unit] || '', rent: f[PO.rent] ?? '', special: f[PO.special] || '', beds: sel(f[PO.beds]), status: sel(f[PO.status]), platform: sel(f[PO.platform]),
    posted: f[PO.datePosted] ? String(f[PO.datePosted]).slice(0, 10) : '', listing: typeof f[PCX.listing] === 'string' ? f[PCX.listing] : '',
    leads: leads.map((r) => ({ id: r.id, name: r.fields[L.name] || '', stage: sel(r.fields[L.stage]), lastReply: String(r.fields[L.lastReply] || '').slice(0, 160), lastReplyAt: r.fields[L.lastReplyAt] || '' }))
      .sort((a, b) => String(b.lastReplyAt).localeCompare(String(a.lastReplyAt))),
  } });
}
async function acceptFields(f, skip) {
  const today = ctToday();
  const plId = ids(f[PO.floorPlan])[0];
  const pl = plId ? (await at(`${FPP.table}/${plId}?returnFieldsByFieldId=true`)).fields : null;
  const ph = planMedia(pl).filter((a) => !skip.includes(a.id || a.url));
  const out = { [PO.status]: 'Ready', [PO.available]: today };
  if (ph.length) out[PO.photos] = ph.slice(0, 20).map((a) => ({ url: a.url, filename: a.filename }));
  let folder = pl && typeof pl[FPP.folder] === 'string' ? pl[FPP.folder] : '';
  if (!folder) { const pid = ids(f[PO.property])[0]; if (pid) { const pr = await at(`${PROPS.table}/${pid}?returnFieldsByFieldId=true`); folder = typeof pr.fields[PRP.driveFolder] === 'string' ? pr.fields[PRP.driveFolder] : ''; } }
  if (folder) out[PO.photoFolder] = folder;
  return out;
}
function denyFields(f, reason, note) {
  const out = { [PO.status]: 'Retired', [PO.retiredOn]: ctToday() };
  if (reason) out[PO.denyReason] = reason;
  if (String(note || '').trim()) out[PO.notes] = [f[PO.notes] || '', `Denied ${ctToday()}: ${String(note).trim().slice(0, 500)}`].filter(Boolean).join('\n');
  return out;
}
const DENY = ['Wrong price', 'Unit gone', "Don't post this community", 'Other'];
async function skipCommunity(f) { const pid = ids(f[PO.property])[0]; if (pid) await at(`${PROPS.table}/${pid}`, { method: 'PATCH', body: JSON.stringify({ fields: { [PRP.skip]: true } }) }); }
async function postAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const cur = await at(`${PO.table}/${id}?returnFieldsByFieldId=true`);
  const f = cur.fields; const today = ctToday(); const pf = sel(f[PO.platform]);
  const patch = (fields) => at(`${PO.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  switch (b.action) {
    case 'edit': {
      const k = b.k; const v = String(b.v ?? '').trim(); const out = {};
      if (k === 'rent') { const n = Number(v.replace(/[^0-9.]/g, '')); out[PO.rent] = n > 0 ? n : null; out[PO.pricedOn] = today; }
      else if (k === 'special') out[PO.special] = v.slice(0, 300);
      else if (k === 'unit') out[PO.unit] = v.slice(0, 40);
      else if (k === 'title') out[PO.title] = v.slice(0, 200);
      else return json({ error: 'bad field' }, 400);
      if ((k === 'rent' || k === 'special') && !b.keepTitle) { const t = titleFor(pf, bitsOf(f, k === 'rent' ? { rent: out[PO.rent] } : { special: v }), pf === CLX ? clVariantOf(f[PO.title] || '') : 1); if (t) out[PO.title] = t; }
      await patch(out); return json({ ok: true, said: 'Saved', title: out[PO.title] || f[PO.title] || '' });
    }
    case 'accept': await patch(await acceptFields(f, Array.isArray(b.skip) ? b.skip : [])); return json({ ok: true, said: 'Accepted — moved to Ready' });
    case 'deny': {
      const reason = DENY.includes(b.reason) ? b.reason : '';
      await patch(denyFields(f, reason, b.note)); if (reason === "Don't post this community") await skipCommunity(f);
      return json({ ok: true, said: 'Denied' });
    }
    case 'live': { const out = { [PO.status]: 'Posted' }; if (!f[PO.datePosted]) out[PO.datePosted] = today; await patch(out); return json({ ok: true, said: b.still ? 'Still live' : 'Marked live' }); }
    case 'renewed': { const out = { [PO.lastRenewed]: today, [PO.status]: 'Posted' }; if (pf === CLX) { const t = clTitle(bitsOf(f), nextClVariant(clVariantOf(f[PO.title] || ''), sel(f[PO.laundry]))); if (t) out[PO.title] = t; } await patch(out); return json({ ok: true, said: 'Renewed — next renewal in 7 days' }); }
    case 'retire': await patch({ [PO.status]: 'Retired', [PO.retiredOn]: today }); return json({ ok: true, said: 'Retired' });
    case 'clone': {
      const full = (await at(`${PO.table}/${id}?returnFieldsByFieldId=true`)).fields; const copy = {};
      [PO.title, PO.unit, PO.baths, PO.sqft, PO.rent, PO.special, PO.unitFeatures, PO.photoFolder].forEach((k) => { if (full[k] != null && full[k] !== '') copy[k] = full[k]; });
      [PO.brand, PO.rentalType, PO.beds, PO.laundry, PO.parking, PO.ac, PO.heat, PO.platform].forEach((k) => { const n = sel(full[k]); if (n) copy[k] = n; });
      if (Array.isArray(full[PO.pets]) && full[PO.pets].length) copy[PO.pets] = full[PO.pets].map((x) => sel(x) || x);
      if (pf) copy[PO.postTo] = [pf];
      if (ids(full[PO.property]).length) copy[PO.property] = ids(full[PO.property]);
      if (ids(full[PO.floorPlan]).length) copy[PO.floorPlan] = ids(full[PO.floorPlan]);
      if (Array.isArray(full[PO.photos]) && full[PO.photos].length) copy[PO.photos] = full[PO.photos].map((a) => ({ url: a.url, filename: a.filename }));
      copy[PO.status] = 'Ready'; copy[PO.available] = today;
      copy[PO.notes] = `Cloned ${today} from "${full[PO.title] || ''}" (${Number(full[PO.leadCount]) || 0} leads)`;
      await at(PO.table, { method: 'POST', body: JSON.stringify({ records: [{ fields: copy }], typecast: true }) });
      return json({ ok: true, said: 'Cloned into Ready' });
    }
    case 'tagLead': {
      const lid = String(b.leadId || ''); if (!REC.test(lid)) return json({ error: 'pick a lead' }, 400);
      const l = await at(`${T.leads}/${lid}?returnFieldsByFieldId=true`); const curIds = ids(l.fields[LDP.fromPost]);
      if (!curIds.includes(id)) curIds.push(id);
      await at(`${T.leads}/${lid}`, { method: 'PATCH', body: JSON.stringify({ fields: { [LDP.fromPost]: curIds } }) });
      return json({ ok: true, said: 'Lead tagged to post' });
    }
    default: return json({ error: 'bad action' }, 400);
  }
}
async function postBulk(req) {
  const b = await req.json().catch(() => ({}));
  const list = (Array.isArray(b.ids) ? b.ids : []).filter((x) => REC.test(x)).slice(0, 60);
  const mode = b.mode; const reason = DENY.includes(b.reason) ? b.reason : '';
  if (!list.length || !['accept', 'deny'].includes(mode)) return json({ error: 'nothing to do' }, 400);
  const recs = await all(PO.table, [PO.floorPlan, PO.property, PO.notes, PO.status], byIds(list));
  const upd = [];
  for (const r of recs) { if (sel(r.fields[PO.status]) !== 'Suggested') continue; upd.push({ id: r.id, fields: mode === 'accept' ? await acceptFields(r.fields, []) : denyFields(r.fields, reason, '') }); }
  for (let i = 0; i < upd.length; i += 10) await at(PO.table, { method: 'PATCH', body: JSON.stringify({ records: upd.slice(i, i + 10), typecast: true }) });
  if (mode === 'deny' && reason === "Don't post this community") for (const r of recs) await skipCommunity(r.fields);
  return json({ ok: true, said: `${mode === 'accept' ? 'Accepted' : 'Denied'} ${upd.length} post${upd.length === 1 ? '' : 's'}` });
}
async function postLeads(q) {
  const t = String(q || '').trim().toLowerCase().replace(/["\\]/g, '').slice(0, 40);
  const formula = t ? `FIND("${t}",LOWER({Name}&''))` : `AND(OR({Source}='${FBM}',{Source}='${CLX}'),IS_AFTER(CREATED_TIME(),DATEADD(NOW(),-45,'days')),{From Post}='')`;
  const rows = await all(T.leads, [L.name], formula).catch(() => []);
  return json({ leads: rows.slice(0, 12).map((r) => ({ id: r.id, name: r.fields[L.name] || '' })) });
}

// ---------- Post Queue: floor plan drawings, new post, winners (ported from the Airtable Post Queue) ----------
const FPD = { table: 'tblVZwCDe4tuXdR3A', plan: 'fldm9Az8o7QsfJ41k', planName: 'fldqIr1Cf7JAOfr3R', property: 'fldf561hyWQXJ3YT9', beds: 'fldDqSNBmFgcTC7R7', baths: 'fldEvVIaH1A3wdQVh', sqft: 'fldtD9kRxLXupyZLk', rentFrom: 'fldMwDwRUazgVwh1O', features: 'fldMnYCqc64YpohPy', folder: 'fldiPXp5jBVObR0ei', photos: 'fldTFH1ckNvaY7237', planImage: 'fld4jDvcr8rH8CSaY', active: 'fldiLXNtcJA6t0F3X', layout: 'fld4YCxeTk6k1oSrd', layoutDraft: 'fld5t9wrRlm7nb38O', layoutStatus: 'fldavpBatJajVn42N', layoutFix: 'fldq52IVb7DrLeCoD', drawnOn: 'fld4XbdERuekH8Zne' };
const PRC = { name: 'fldjc93udqKVZKHum', hood: 'fldIpfMc3Hdr5dQ34', contract: 'fldiE5cNAAM6aOn84', petFriendly: 'fldLw1xQq60NgRlEB', petRestr: 'fldfnNZyBZEIWxB17', fbRent: 'fld54FvEJQVX0f3LR', fbSpecial: 'fldQic3qZsAoaEFNA', currentSpecials: 'fldmERa7n9ce0dnho', unitFeatures: 'fldXfqpY6nDtLSNU3', plans: 'fld3LRQDewPQcqz6G', folder: 'fldtCyX4BgOuqbveT', dLaundry: 'fldoMv9NXp6n9BJpH', dParking: 'fldz91GBsDZbzdVtO', dAc: 'fldtufOyCBzrzToLB', dHeat: 'fldtB1yvGDRfIQG14', specials: 'fldMoVKOwEi8EqvhD', skip: 'fldpaCYzWU0NyWcsz' };
const SPX = { table: 'tbly51vzrbHQ58XoJ', summary: 'fldBlz1xFqBrXnLPR', special: 'fldjpOmHIIiXcW5wo', live: 'fldaTlm0ckedjSHVN' };
const PAYING = ['Contracted', 'Pays - No Contract', 'Pays - Realtor Fee'];
const firstLine = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean)[0] || '';
const bedsFromPlan = (b) => (b === 'Studio' ? 'Studio' : (String(b || '').match(/\d/) || [''])[0]);
const BATHS_FOR = { Studio: 1, 1: 1, 2: 2, 3: 2, 4: 3 };
const attLite = (a) => ({ url: a.url, filename: a.filename });
async function propNames(pids) {
  const out = {}; const list = [...new Set(pids)];
  for (let i = 0; i < list.length; i += 80) (await all(PROPS.table, [PROPS.name], byIds(list.slice(i, i + 80)))).forEach((p) => (out[p.id] = p.fields[PROPS.name] || ''));
  return out;
}
async function drawings() {
  const st = await all(FPD.table, [FPD.layoutStatus], `OR({Layout Status}='Drafted',{Layout Status}='Fix requested',{Layout Status}="Can't draw")`);
  const want = st.map((r) => r.id);
  const recs = [];
  for (let i = 0; i < want.length; i += 80) recs.push(...(await all(FPD.table, [FPD.plan, FPD.planName, FPD.property, FPD.beds, FPD.baths, FPD.sqft, FPD.planImage, FPD.layout, FPD.layoutDraft, FPD.layoutStatus, FPD.layoutFix, FPD.drawnOn], byIds(want.slice(i, i + 80)))));
  const names = await propNames(recs.flatMap((r) => ids(r.fields[FPD.property])));
  const out = recs.map((r) => {
    const f = r.fields; const status = sel(f[FPD.layoutStatus]);
    const comm = (f[FPD.planImage] || [])[0]; const draw = (status === 'Approved' ? (f[FPD.layout] || [])[0] : null) || (f[FPD.layoutDraft] || [])[0];
    return { id: r.id, community: names[ids(f[FPD.property])[0]] || '', name: f[FPD.planName] || f[FPD.plan] || '', beds: sel(f[FPD.beds]), baths: f[FPD.baths] ?? '', sqft: f[FPD.sqft] ?? '', status, fix: f[FPD.layoutFix] || '', drawnOn: f[FPD.drawnOn] || '', comm: comm ? att(comm) : null, draw: draw ? att(draw) : null };
  }).sort((a, b) => String(b.drawnOn).localeCompare(String(a.drawnOn)) || a.community.localeCompare(b.community));
  return json({ plans: out });
}
async function planAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const f = (await at(`${FPD.table}/${id}?returnFieldsByFieldId=true`)).fields; const today = ctToday();
  const patch = (fields) => at(`${FPD.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  if (b.action === 'approve') {
    const draft = f[FPD.layoutDraft] || []; if (!draft.length) return json({ error: 'No drawing on this plan yet.' }, 400);
    await patch({ [FPD.layout]: draft.map(attLite), [FPD.layoutStatus]: 'Approved' });
    // Catch up: Ready posts for this plan that aren't drafted yet get the drawing as the last photo.
    const lay = draft[0];
    const ready = await all(PO.table, [PO.floorPlan, PO.photos, PO.draftedOn], "{Status}='Ready'").catch(() => []);
    const upd = ready.filter((p) => ids(p.fields[PO.floorPlan]).includes(id) && !p.fields[PO.draftedOn])
      .map((p) => ({ id: p.id, ph: p.fields[PO.photos] || [] }))
      .filter(({ ph }) => ph.length < 20 && !ph.some((a) => a.filename === lay.filename))
      .map(({ id: pid, ph }) => ({ id: pid, fields: { [PO.photos]: [...ph.map((a) => ({ id: a.id })), attLite(lay)] } }));
    for (let i = 0; i < upd.length; i += 10) await at(PO.table, { method: 'PATCH', body: JSON.stringify({ records: upd.slice(i, i + 10) }) });
    return json({ ok: true, said: upd.length ? `Floor plan approved · added to ${upd.length} waiting post${upd.length === 1 ? '' : 's'}` : 'Floor plan approved · used as the last photo' });
  }
  if (b.action === 'fix') {
    const text = String(b.text || '').trim().slice(0, 500); if (!text) return json({ error: "Say what's wrong first." }, 400);
    if (sel(f[FPD.layoutStatus]) === 'Fix requested') await patch({ [FPD.layoutStatus]: 'Drafted' });
    await patch({ [FPD.layoutFix]: text }); await patch({ [FPD.layoutStatus]: 'Fix requested' });
    return json({ ok: true, said: 'Fixing… new drawing back in about 5 minutes' });
  }
  if (b.action === 'deny') { const why = String(b.why || '').trim().slice(0, 300); await patch({ [FPD.layoutStatus]: "Can't draw", [FPD.layoutFix]: `Denied by Andres ${today}${why ? ': ' + why : ''}`, [FPD.layout]: [] }); return json({ ok: true, said: 'No floor plan drawing for this plan' }); }
  if (b.action === 'redraw') { await patch({ [FPD.layoutStatus]: 'Needs drawing', [FPD.layoutFix]: '' }); return json({ ok: true, said: 'Back on the list · drawn tonight' }); }
  return json({ error: 'bad action' }, 400);
}
async function newPostProps(q) {
  const t = String(q || '').trim().toLowerCase().replace(/["\\]/g, '').slice(0, 40);
  if (t.length < 2) return json({ props: [] });
  const r = await all(PROPS.table, [PRC.name, PRC.hood, PRC.contract, PRC.plans, PRC.skip], `FIND("${t}",LOWER({Property}&''))`).catch(() => []);
  const list = r.filter((p) => !p.fields[PRC.skip]).sort((a, b) => Number(PAYING.includes(sel(b.fields[PRC.contract]))) - Number(PAYING.includes(sel(a.fields[PRC.contract]))) || String(a.fields[PRC.name] || '').localeCompare(String(b.fields[PRC.name] || '')));
  return json({ props: list.slice(0, 8).map((p) => ({ id: p.id, name: p.fields[PRC.name] || '', hood: txtv(p.fields[PRC.hood]), contract: sel(p.fields[PRC.contract]) || 'unknown', plans: ids(p.fields[PRC.plans]).length })) });
}
async function newPostProp(id) {
  const f = (await at(`${PROPS.table}/${id}?returnFieldsByFieldId=true`)).fields;
  const planIds = ids(f[PRC.plans]); const plans = [];
  for (let i = 0; i < planIds.length; i += 80) plans.push(...(await all(FPD.table, [FPD.plan, FPD.planName, FPD.beds, FPD.baths, FPD.sqft, FPD.rentFrom, FPD.photos, FPD.layout, FPD.layoutStatus, FPD.active, FPD.folder], byIds(planIds.slice(i, i + 80)))));
  const spIds = ids(f[PRC.specials]); let liveSpecial = '';
  if (spIds.length) { const sp = (await all(SPX.table, [SPX.summary, SPX.special, SPX.live], byIds(spIds.slice(0, 80))).catch(() => [])).filter((s) => Number(s.fields[SPX.live]) === 1); if (sp.length) liveSpecial = firstLine(sp[0].fields[SPX.summary] || sp[0].fields[SPX.special]); }
  if (!liveSpecial) liveSpecial = f[PRC.fbSpecial] || firstLine(f[PRC.currentSpecials]);
  const d = { laundry: sel(f[PRC.dLaundry]), parking: sel(f[PRC.dParking]), ac: sel(f[PRC.dAc]), heat: sel(f[PRC.dHeat]) };
  return json({
    id, name: f[PRC.name] || '', hood: txtv(f[PRC.hood]), contract: sel(f[PRC.contract]) || 'unknown contract', folder: typeof f[PRC.folder] === 'string' ? f[PRC.folder] : '',
    rent: f[PRC.fbRent] ? String(Math.round(f[PRC.fbRent])) : '', liveSpecial, defaults: d, pets: !!f[PRC.petFriendly] && sel(f[PRC.petRestr]) !== 'Not Allowed', hasDefaults: !!(d.laundry && d.parking && d.ac && d.heat),
    plans: plans.filter((p) => p.fields[FPD.active] !== false && p.fields[FPD.active] !== 0).map((p) => { const pf = p.fields; const media = planMedia({ [FPP.photos]: pf[FPD.photos], [FPP.layout]: pf[FPD.layout], [FPP.layoutStatus]: pf[FPD.layoutStatus] });
      return { id: p.id, name: pf[FPD.planName] || pf[FPD.plan] || '', bedsLabel: sel(pf[FPD.beds]), beds: bedsFromPlan(sel(pf[FPD.beds])), baths: pf[FPD.baths] ?? '', sqft: pf[FPD.sqft] ?? '', rent: pf[FPD.rentFrom] ? String(Math.round(pf[FPD.rentFrom])) : '', photos: media.length, folder: typeof pf[FPD.folder] === 'string' ? pf[FPD.folder] : '' }; })
      .sort((a, b) => a.beds.localeCompare(b.beds) || Number(a.rent || 0) - Number(b.rent || 0)),
  });
}
const OPT = { laundry: ['In-unit', 'In-building', 'Available', 'None'], parking: ['Garage', 'Covered', 'Off-street', 'Street', 'Available', 'None'], ac: ['Central AC', 'AC available', 'None'], heat: ['Central', 'Electric', 'Gas', 'Available', 'None'], beds: ['Studio', '1', '2', '3', '4'] };
async function newPostCreate(req) {
  const b = await req.json().catch(() => ({})); const today = ctToday();
  if (!REC.test(String(b.prop || ''))) return json({ error: 'Pick a community first.' }, 400);
  if (!OPT.beds.includes(b.beds)) return json({ error: 'Pick a floor plan or beds first.' }, 400);
  if (!b.toFbm && !b.toCl) return json({ error: 'Pick Marketplace, Craigslist or both.' }, 400);
  const prop = (await at(`${PROPS.table}/${b.prop}?returnFieldsByFieldId=true`)).fields;
  const plan = REC.test(String(b.plan || '')) ? (await at(`${FPD.table}/${b.plan}?returnFieldsByFieldId=true`)).fields : null;
  const pick = (k) => (OPT[k].includes(b[k]) ? b[k] : '');
  const laundry = pick('laundry'), parking = pick('parking'), ac = pick('ac'), heat = pick('heat');
  const rent = Number(String(b.rent || '').replace(/[^0-9]/g, '')) || 0; const special = String(b.special || '').trim().slice(0, 300); const unit = String(b.unit || '').trim().slice(0, 40);
  const baths = plan && plan[FPD.baths] ? Number(plan[FPD.baths]) : BATHS_FOR[b.beds];
  const bits = { beds: b.beds, baths, nb: txtv(prop[PRC.hood]), special, rent, sqft: plan ? plan[FPD.sqft] : null, laundry };
  const f = { [PO.property]: [b.prop], [PO.status]: 'Ready', [PO.brand]: 'Nashville Apartment Locator', [PO.rentalType]: 'Apartment', [PO.beds]: b.beds, [PO.available]: today, [PO.pricedOn]: today };
  if (baths) f[PO.baths] = baths;
  if (plan) { f[PO.floorPlan] = [b.plan]; if (plan[FPD.sqft]) f[PO.sqft] = Number(plan[FPD.sqft]); if (plan[FPD.features]) f[PO.unitFeatures] = plan[FPD.features]; }
  if (!f[PO.unitFeatures] && prop[PRC.unitFeatures]) f[PO.unitFeatures] = prop[PRC.unitFeatures];
  if (unit) f[PO.unit] = unit; if (rent > 0) f[PO.rent] = rent; if (special) f[PO.special] = special;
  if (laundry) f[PO.laundry] = laundry; if (parking) f[PO.parking] = parking; if (ac) f[PO.ac] = ac; if (heat) f[PO.heat] = heat;
  if (b.pets) f[PO.pets] = ['Cat friendly', 'Dog friendly'];
  const media = plan ? planMedia({ [FPP.photos]: plan[FPD.photos], [FPP.layout]: plan[FPD.layout], [FPP.layoutStatus]: plan[FPD.layoutStatus] }) : [];
  if (media.length) f[PO.photos] = media.slice(0, 20).map(attLite);
  const folder = (plan && typeof plan[FPD.folder] === 'string' && plan[FPD.folder]) || (typeof prop[PRC.folder] === 'string' ? prop[PRC.folder] : '');
  if (folder) f[PO.photoFolder] = folder;
  const rows = [];
  if (b.toFbm) rows.push({ fields: { ...f, [PO.title]: fbmTitle(bits), [PO.platform]: FBM, [PO.postTo]: [FBM] } });
  if (b.toCl) rows.push({ fields: { ...f, [PO.title]: clTitle(bits, 1), [PO.platform]: CLX, [PO.postTo]: [CLX] } });
  await at(PO.table, { method: 'POST', body: JSON.stringify({ records: rows, typecast: true }) });
  if (b.saveDefaults) {
    const d = {};
    if (laundry && !sel(prop[PRC.dLaundry])) d[PRC.dLaundry] = laundry; if (parking && !sel(prop[PRC.dParking])) d[PRC.dParking] = parking;
    if (ac && !sel(prop[PRC.dAc])) d[PRC.dAc] = ac; if (heat && !sel(prop[PRC.dHeat])) d[PRC.dHeat] = heat; if (b.pets && !prop[PRC.petFriendly]) d[PRC.petFriendly] = true;
    if (Object.keys(d).length) await at(`${PROPS.table}/${b.prop}`, { method: 'PATCH', body: JSON.stringify({ fields: d, typecast: true }) });
  }
  return json({ ok: true, said: `Added ${rows.length} post${rows.length === 1 ? '' : 's'} to Ready` });
}
async function winners() {
  const today = ctToday();
  const posts = (await all(PO.table, POST_FIELDS, '{Lead Count}>0')).filter((r) => Number(r.fields[PO.leadCount]) > 0).sort((a, b) => Number(b.fields[PO.leadCount]) - Number(a.fields[PO.leadCount])).slice(0, 20);
  const names = await propNames(posts.flatMap((r) => ids(r.fields[PO.property])));
  return json({ posts: posts.map((r) => { const f = r.fields; return { id: r.id, stage: stageOf(f, today), title: f[PO.title] || '', platform: sel(f[PO.platform]), community: names[ids(f[PO.property])[0]] || '', rent: f[PO.rent] ?? '', special: f[PO.special] || '', leads: Number(f[PO.leadCount]) || 0, meta: sel(f[PO.status]), folder: typeof f[PO.photoFolder] === 'string' ? f[PO.photoFolder] : '', description: f[PO.description] || '', photos: (Array.isArray(f[PO.photos]) ? f[PO.photos] : []).map(att) }; }) });
}

// ---------- Quick Add: apartment deal (ported from the Airtable Quick Add, Dec 5) ----------
const LIX = { table: 'tblNsiiWWOUKuuvZq', headline: 'fld1aoaZdqTcZuJRp', hood: 'fldLPe90oGTRIuwht', beds: 'fldZ7p9wS4wSijN05', baths: 'fldxfbtpRHQhrhmcd', sqft: 'fldUQPqvtHnAW4G7q', rent: 'fldFsEvHA17utgIGF', term: 'fldGkfMQuOJXWcgnK', special: 'fldDyXlgJNM8THuyK', monthsFree: 'fldycMmupDC7OgdOj', dollarsOff: 'fldWUHpzsI4lkZrEo', fees: 'fldtjaj2A65TBojKM', feesCover: 'fldOGZAF8wfL5GlM7', appFee: 'fldUdzMTDM4bKIA5M', adminFee: 'fldw3UATEl0EdCQb6', deposit: 'fldvbqOXXaLUdtpBq', available: 'fldkHMgu4yIexqCS0', description: 'flda4NGUUkSsq2nnm', highlights: 'flddYftBx2YaJVVJF', photos: 'fldEAH70tFX2LmOGY', propName: 'fldxNfcGxvjOWbOaT', address: 'fldd2AclgTL74pLNd', unit: 'fldNiwsiVeV70Ofy6', privateNotes: 'fldkpWDq4HIBXeWHs', verified: 'flde20Z0cvnTkWNPh', status: 'fldWyf5kZVjB4bEgG', featured: 'fld8FHzK0VHPV5Dv7' };
const NBX = { table: 'tblgIot3V3EH4wSJ2', name: 'fldLAub1PsUUgquNR', includes: 'fldmME3LsibGe2WK0', props: 'fldLmthVVpOweezif' };
const PRADDR = 'fldVy2axd8CyUuoa2';
const DEAL_BEDS = ['Studio', '1 bed', '2 beds', '3 beds'];
const HIGHLIGHTS = ['Pool', 'Rooftop', 'Gym', 'In-unit W/D', 'Garage parking', 'Free parking', 'Pet friendly', 'Dog park', 'Coworking', 'Balcony', 'Skyline views', 'EV charging', 'Package lockers', 'Gated'];
const cleanSpecial = (s) => { const t = String(s || '').replace(/up to\s+/gi, '').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; };
const postLine = (summary) => { const parts = String(summary || '').split(' - '); return cleanSpecial(parts.length > 1 && parts[0].length < 50 ? parts.slice(1).join(' - ') : summary); };
const dealBeds = (b) => { if (/studio/i.test(b || '')) return 'Studio'; const m = String(b || '').match(/(\d)/); return !m ? '' : m[1] === '1' ? '1 bed' : `${m[1]} beds`; };
async function dealHoods() {
  const rows = await all(NBX.table, [NBX.name, NBX.includes, NBX.props]);
  return rows.map((h) => ({ id: h.id, name: h.fields[NBX.name] || '', includes: String(h.fields[NBX.includes] || '').split(',').map((x) => x.trim()).filter(Boolean), props: ids(h.fields[NBX.props]) })).filter((h) => h.name).sort((a, b) => a.name.localeCompare(b.name));
}
async function dealProps(q) {
  const t = String(q || '').trim().toLowerCase().replace(/["\\]/g, '').slice(0, 40);
  if (t.length < 2) return json({ props: [] });
  const r = await all(PROPS.table, [PRC.name, PRC.contract, PRC.hood], `FIND("${t}",LOWER({Property}&''))`).catch(() => []);
  r.sort((a, b) => Number(PAYING.includes(sel(b.fields[PRC.contract]))) - Number(PAYING.includes(sel(a.fields[PRC.contract]))) || String(a.fields[PRC.name] || '').localeCompare(String(b.fields[PRC.name] || '')));
  return json({ props: r.slice(0, 8).map((p) => ({ id: p.id, name: p.fields[PRC.name] || '', hood: txtv(p.fields[PRC.hood]) })) });
}
async function dealProp(id) {
  const f = (await at(`${PROPS.table}/${id}?returnFieldsByFieldId=true`)).fields;
  const hoods = await dealHoods();
  const nb = sel(f[PRC.hood]);
  const area = hoods.find((h) => nb && h.includes.includes(nb)) || hoods.find((h) => h.props.includes(id)) || null;
  const planIds = ids(f[PRC.plans]); const plans = [];
  for (let i = 0; i < planIds.length; i += 80) plans.push(...(await all(FPD.table, [FPD.plan, FPD.planName, FPD.beds, FPD.baths, FPD.sqft, FPD.rentFrom, FPD.photos, FPD.active], byIds(planIds.slice(i, i + 80)))));
  const spIds = ids(f[PRC.specials]); let special = '';
  if (spIds.length) { const sp = (await all(SPX.table, [SPX.summary, SPX.live], byIds(spIds.slice(0, 80))).catch(() => [])).filter((x) => Number(x.fields[SPX.live]) === 1); if (sp.length) special = postLine(sp[0].fields[SPX.summary]); }
  return json({
    id, name: f[PRC.name] || '', special, pets: !!f[PRC.petFriendly], areaId: area ? area.id : '', hoods: hoods.map((h) => ({ id: h.id, name: h.name })),
    plans: plans.filter((p) => p.fields[FPD.active] !== false).map((p) => { const pf = p.fields; const ph = Array.isArray(pf[FPD.photos]) ? pf[FPD.photos] : [];
      return { id: p.id, name: pf[FPD.planName] || pf[FPD.plan] || '', bedsLabel: sel(pf[FPD.beds]), beds: dealBeds(sel(pf[FPD.beds])), baths: pf[FPD.baths] ?? '', sqft: pf[FPD.sqft] ?? '', rent: pf[FPD.rentFrom] ? String(Math.round(pf[FPD.rentFrom])) : '', photos: ph.length, thumb: ph[0] ? att(ph[0]).thumb : '' }; })
      .sort((a, b) => b.photos - a.photos || Number(a.rent || 0) - Number(b.rent || 0)),
  });
}
async function dealCreate(req) {
  const b = await req.json().catch(() => ({})); const today = ctToday();
  const head = String(b.headline || '').trim().slice(0, 120);
  if (!REC.test(String(b.prop || ''))) return json({ error: 'Pick a community first.' }, 400);
  const prop = (await at(`${PROPS.table}/${b.prop}?returnFieldsByFieldId=true`)).fields; const pname = String(prop[PRC.name] || '');
  if (!head) return json({ error: 'Add a headline (no property name).' }, 400);
  if (pname && head.toLowerCase().includes(pname.toLowerCase())) return json({ error: 'Keep the property name out of the headline.' }, 400);
  if (!REC.test(String(b.hood || ''))) return json({ error: 'Pick the area.' }, 400);
  if (!DEAL_BEDS.includes(b.beds)) return json({ error: 'Pick bedrooms.' }, 400);
  const rent = Number(b.rent); if (!(rent > 0)) return json({ error: 'Add the base rent.' }, 400);
  const status = b.status === 'Draft' ? 'Draft' : 'Live';
  const num = (x) => (String(x ?? '').trim() !== '' && Number.isFinite(Number(x)) ? Number(x) : null);
  const txt = (x, n) => String(x || '').trim().slice(0, n);
  const verified = /^\d{4}-\d{2}-\d{2}$/.test(String(b.verified || '')) ? b.verified : today;
  const f = { [LIX.headline]: head, [LIX.hood]: [b.hood], [LIX.beds]: b.beds, [LIX.rent]: rent, [LIX.verified]: verified, [LIX.status]: status, [LIX.featured]: !!b.featured, [LIX.available]: txt(b.available, 60) || 'Now', [LIX.propName]: pname };
  [[LIX.baths, b.baths], [LIX.sqft, b.sqft], [LIX.term, b.term], [LIX.monthsFree, b.months], [LIX.dollarsOff, b.off], [LIX.fees, b.fees], [LIX.appFee, b.app], [LIX.adminFee, b.admin]].forEach(([k, v]) => { const n = num(v); if (n !== null) f[k] = n; });
  if (txt(b.special, 200)) f[LIX.special] = cleanSpecial(txt(b.special, 200));
  if (txt(b.feesCover, 300)) f[LIX.feesCover] = txt(b.feesCover, 300);
  if (txt(b.deposit, 200)) f[LIX.deposit] = txt(b.deposit, 200);
  if (txt(b.description, 2000)) f[LIX.description] = txt(b.description, 2000);
  const hi = (Array.isArray(b.highlights) ? b.highlights : []).filter((x) => HIGHLIGHTS.includes(x)); if (hi.length) f[LIX.highlights] = hi;
  if (typeof prop[PRADDR] === 'string' && prop[PRADDR]) f[LIX.address] = prop[PRADDR];
  if (txt(b.unit, 40)) f[LIX.unit] = txt(b.unit, 40);
  if (txt(b.privateNotes, 2000)) f[LIX.privateNotes] = txt(b.privateNotes, 2000);
  if (b.usePhotos && REC.test(String(b.plan || ''))) { const pl = (await at(`${FPD.table}/${b.plan}?returnFieldsByFieldId=true`)).fields; const ph = (Array.isArray(pl[FPD.photos]) ? pl[FPD.photos] : []).slice(0, 10); if (ph.length) f[LIX.photos] = ph.map(attLite); }
  await at(LIX.table, { method: 'POST', body: JSON.stringify({ records: [{ fields: f }], typecast: true }) });
  return json({ ok: true, said: status === 'Live' ? 'Deal is live on /nashville-apartment-deals for 14 days' : 'Deal saved as a draft' });
}

// ---------- Shoots: shoot list, booking a shoot, website photo approvals (ported from the Airtable Shoots page, Dec 5) ----------
const SH = { table: 'tblupQSY9MV0eMuUo', shot: 'fldOxUGq8SjdRvVbO', shoot: 'fldekIzaoZBVQ3ZKJ', group: 'fldN4IYIgcWqJ1zml', goesOn: 'fldgoxSLwonRZrrP1', size: 'flde7G901i07WBFx0', what: 'fldY733giNIda7Con', best: 'fldwckf7MziPmupeA', who: 'fld9GWLFPENcgKxaZ', priority: 'fldu29GnADYU2nDun', rank: 'fldbTMSJDxv9brNqd', status: 'fldXEZV48Jor5Z7CD', rules: 'fldKl3Z51lPkBIj55', replaces: 'fldU01YCaN1I2kAh2', photo: 'fldqqHJrOht4u23XS', shotOn: 'fldfpn1sYxNhn6RSQ', area: 'fldjNHfCZLEffWseP', property: 'fldPXVlLbx0BjDZDn', request: 'fldEsP5mOHPL0nzLV' };
const FRQ = { table: 'tblenMWXpCiiJC9fo', name: 'fldI4gcqB04gUqSM1', property: 'fld9l2iaKaAFGlvxP', type: 'fldxotNUKVYP4Zf8P', area: 'fldMPIfhjMDXTlAX5', minutes: 'fldk8hvKAAWCBxCiX', earliest: 'fld2uIC8BLT3GNCpf', latest: 'fldplSKA9nNNQEryE', priority: 'fldssUjjzjSrZq70l', status: 'fldQ9NHoQqYRUm8Yl', start: 'fldjP0VaYjlV1YsWH', notes: 'fldjhlMghM6VERUcm', shots: 'fldutQJHkRTATtoQ8' };
const PKX = { table: 'tblEO4CowMIBEDCcg', photo: 'fldiZinlJ7y7gVsVY', property: 'fldyehrmWVIzyIOb6', area: 'fldjIWSQOATYvqzWO', room: 'fldBdvSAePONsoFJy', useFor: 'fldIW8uiylgalnRoB', status: 'fldS5WdqtTP7yEVzb', why: 'fldomXcoZiviRzkLS', spot: 'fldcv0XL2JdADYp58', alt: 'fld9bzDq3bkzTvZh8', proposal: 'fldYuorjZ3je6G63p', ok: 'fldykhOas24qCONIF', page: 'fld1UspKUGOTlumQt', placedOn: 'fldtyLdCjcuqLtSD9', fills: 'fldTM5Pid3abdK1bl' };
const SHOT_STATUS = ['To shoot', 'Shot', 'Edited', 'Live', 'Skipped'];
const WEB_SPOTS = ['Guide interior', 'Guide area photo', 'Guide banner', 'Deals listing'];
const SPOT_NOT = 'Not for the website';
const SHOOT_REGION = {
  'Midtown / West Nashville': ['Downtown', 'The Gulch', 'Germantown', 'North Nashville', 'Midtown', 'The Nations', 'Sylvan Park', 'Hillsboro Village', '12South', 'Wedgewood-Houston', 'Bellevue', 'Music Row', 'SoBro', 'West Nashville', 'MetroCenter'],
  'Green Hills / Belle Meade': ['Green Hills', 'Berry Hill', 'Belle Meade'],
  'East Nashville': ['East Nashville', 'Donelson', 'Hermitage', 'Madison'],
  'Rutherford / South Nashville': ['Antioch', 'Smyrna', 'Murfreesboro', 'South Nashville'],
  'Williamson Co': ['Franklin', 'Brentwood', 'Spring Hill'],
  'Sumner / Wilson': ['Hendersonville', 'Mt. Juliet', 'Gallatin'],
};
const selNames = (v) => (Array.isArray(v) ? v.map((x) => sel(x)).filter(Boolean) : []);
function pickGroup(f) {
  const uses = selNames(f[PKX.useFor]); const isWeb = uses.includes('Website'); const st = sel(f[PKX.status]); const spot = sel(f[PKX.spot]); const ok = !!f[PKX.ok];
  if (st === 'On website') return 'live';
  if (isWeb && st === 'Suggested' && ok) return 'waiting';
  if (isWeb && st === 'Suggested' && spot && spot !== SPOT_NOT) return 'approve';
  if (st === 'Suggested' && uses.some((u) => u !== 'Website') && (!isWeb || spot === SPOT_NOT)) return 'other';
  return '';
}
async function shootsData() {
  const [shots, frs, hoods, picks] = await Promise.all([
    all(SH.table, Object.values(SH).filter((x) => x !== SH.table)),
    all(FRQ.table, [FRQ.name, FRQ.status, FRQ.earliest, FRQ.latest, FRQ.start]),
    all(NBX.table, [NBX.name]),
    all(PKX.table, Object.values(PKX).filter((x) => x !== PKX.table)),
  ]);
  const hoodName = Object.fromEntries(hoods.map((h) => [h.id, h.fields[NBX.name] || '']));
  const shotName = Object.fromEntries(shots.map((r) => [r.id, r.fields[SH.shot] || '']));
  const livePicks = picks.filter((r) => pickGroup(r.fields));
  const names = await propNames([...shots.flatMap((r) => ids(r.fields[SH.property])), ...livePicks.flatMap((r) => ids(r.fields[PKX.property]))]);
  const reqs = frs.filter((r) => ['Open', 'Scheduled'].includes(sel(r.fields[FRQ.status]))).map((r) => ({ id: r.id, name: r.fields[FRQ.name] || '', status: sel(r.fields[FRQ.status]), earliest: r.fields[FRQ.earliest] || '', latest: r.fields[FRQ.latest] || '', start: r.fields[FRQ.start] || '' }));
  return json({
    shots: shots.map((r) => { const f = r.fields; const m = String(f[SH.shot] || '').match(/S(\d+)/);
      return { id: r.id, num: m ? Number(m[1]) : 999, shot: f[SH.shot] || '', shoot: sel(f[SH.shoot]), group: sel(f[SH.group]), size: txtv(f[SH.size]), what: f[SH.what] || '', best: sel(f[SH.best]), who: sel(f[SH.who]), priority: sel(f[SH.priority]), rank: Number(f[SH.rank]) || 0,
        status: sel(f[SH.status]) || 'To shoot', rules: txtv(f[SH.rules]), replaces: txtv(f[SH.replaces]), photos: (Array.isArray(f[SH.photo]) ? f[SH.photo] : []).map(att), shotOn: f[SH.shotOn] || '',
        areas: ids(f[SH.area]).map((x) => hoodName[x]).filter(Boolean), props: ids(f[SH.property]).map((x) => ({ id: x, name: names[x] || '' })), reqs: ids(f[SH.request]) }; }),
    reqs,
    picks: livePicks.map((r) => { const f = r.fields; const ph = Array.isArray(f[PKX.photo]) ? f[PKX.photo][0] : null;
      return { id: r.id, group: pickGroup(f), uses: selNames(f[PKX.useFor]).filter((u) => u !== 'Website').join(' · '), photo: ph ? att(ph) : null, area: ids(f[PKX.area]).map((x) => hoodName[x]).filter(Boolean).join(', '), room: sel(f[PKX.room]),
        prop: ids(f[PKX.property]).map((x) => names[x]).filter(Boolean).join(', '), spot: sel(f[PKX.spot]), alt: txtv(f[PKX.alt]), proposal: txtv(f[PKX.proposal]), why: txtv(f[PKX.why]), shots: ids(f[PKX.fills]).map((x) => shotName[x]).filter(Boolean).join(', '),
        page: txtv(f[PKX.page]), placedOn: f[PKX.placedOn] || '', ok: !!f[PKX.ok], status: sel(f[PKX.status]) }; }),
  });
}
async function shotAct(req, id) {
  const b = await req.json().catch(() => ({}));
  if (!SHOT_STATUS.includes(b.status)) return json({ error: 'bad status' }, 400);
  const fields = { [SH.status]: b.status };
  if ('shotOn' in b) fields[SH.shotOn] = /^\d{4}-\d{2}-\d{2}$/.test(String(b.shotOn || '')) ? b.shotOn : null;
  else if (b.status === 'Shot') fields[SH.shotOn] = ctToday();
  await at(`${SH.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  return json({ ok: true });
}
// Photo upload straight into an attachment field (Airtable content API, ≤5 MB; the phone shrinks photos first).
async function uploadPhoto(req, table, recId, fieldId) {
  const b = await req.json().catch(() => ({}));
  const type = String(b.type || ''); const file = String(b.b64 || '');
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(type)) return json({ error: 'Photos only (JPG, PNG, WebP or HEIC).' }, 400);
  if (!file || file.length > 6_900_000) return json({ error: 'That photo is too big (5 MB max).' }, 400);
  const filename = String(b.filename || 'photo.jpg').replace(/[^\w.\- ]/g, '').slice(0, 80) || 'photo.jpg';
  const r = await fetch(`https://content.airtable.com/v0/${BASE}/${recId}/${fieldId}/uploadAttachment`, { method: 'POST', headers: { authorization: `Bearer ${process.env.AIRTABLE_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ contentType: type, file, filename }) });
  if (!r.ok) return json({ error: `Upload failed (${r.status}).` }, 502);
  return json({ ok: true, said: 'Photo added' });
}
async function bookShoot(req) {
  const b = await req.json().catch(() => ({}));
  const list = (Array.isArray(b.shots) ? b.shots : []).filter((x) => REC.test(x)).slice(0, 80);
  const d = /^\d{4}-\d{2}-\d{2}$/;
  if (!list.length || !d.test(String(b.early || '')) || !d.test(String(b.late || '')) || b.late < b.early) return json({ error: 'Pick the earliest and latest day.' }, 400);
  const mins = Math.max(15, Math.min(600, Number(b.mins) || 60));
  const recs = await all(SH.table, [SH.shot, SH.shoot, SH.best, SH.who, SH.size, SH.what, SH.priority, SH.area, SH.property, SH.status], byIds(list));
  const shots = recs.filter((r) => sel(r.fields[SH.status]) === 'To shoot');
  if (!shots.length) return json({ error: 'Nothing left to shoot here.' }, 400);
  const shootName = sel(shots[0].fields[SH.shoot]); const photos = /^6 · /.test(shootName); const label = shootName.replace(/^\d+ · /, '');
  const hoods = await all(NBX.table, [NBX.name]); const hoodName = Object.fromEntries(hoods.map((h) => [h.id, h.fields[NBX.name] || '']));
  const propIds = [...new Set(shots.flatMap((r) => ids(r.fields[SH.property])))]; const names = await propNames(propIds);
  const tally = {};
  shots.forEach((r) => ids(r.fields[SH.area]).forEach((x) => { const n = String(hoodName[x] || '').toLowerCase(); const reg = Object.keys(SHOOT_REGION).find((k) => SHOOT_REGION[k].some((a) => a.toLowerCase() === n)) || 'Other'; tally[reg] = (tally[reg] || 0) + 1; }));
  const region = Object.keys(tally).sort((a, c) => tally[c] - tally[a])[0] || 'Other';
  const title = photos ? (propIds.length === 1 ? `Unit + guide photos – ${names[propIds[0]] || ''}` : `Apartment photos – ${propIds.length} communities`) : `Content shoot – ${label} (${shots.length} shot${shots.length === 1 ? '' : 's'})`;
  const notes = `From the Shoots page (Shoot List). ${shots.length} shot${shots.length === 1 ? '' : 's'}:\n` + shots.map((r) => { const f = r.fields; const pn = ids(f[SH.property]).map((x) => names[x]).filter(Boolean);
    return `• ${f[SH.shot] || ''}${sel(f[SH.best]) ? ' — ' + sel(f[SH.best]) : ''}${sel(f[SH.who]) ? ' · ' + sel(f[SH.who]) : ''}${txtv(f[SH.size]) ? ' · ' + txtv(f[SH.size]) : ''}${pn.length ? ' · ' + pn.join(', ') : ''}\n  ${String(f[SH.what] || '').replace(/\s+/g, ' ').slice(0, 160)}`; }).join('\n')
    + "\nRules: no community names/logos/signage, nobody recognizable without their OK, Fair Housing (places, not people). Each shot's OKs + rules are in the Shoots page. Attach the pick to its Shoot List row (📷 Add photo).";
  const f = { [FRQ.name]: title, [FRQ.type]: photos ? 'Photos / video' : 'Content shoot', [FRQ.status]: 'Open', [FRQ.earliest]: b.early, [FRQ.latest]: b.late, [FRQ.minutes]: mins,
    [FRQ.priority]: shots.some((r) => ['Top 5', 'High'].includes(sel(r.fields[SH.priority]))) ? 'High' : 'Normal', [FRQ.area]: region, [FRQ.notes]: notes, [FRQ.shots]: shots.map((r) => r.id) };
  if (propIds.length) f[FRQ.property] = propIds;
  await at(FRQ.table, { method: 'POST', body: JSON.stringify({ records: [{ fields: f }], typecast: true }) });
  return json({ ok: true, said: `Requested: ${label}. The Field Scheduler books it` });
}
async function pickAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const patch = (fields) => at(`${PKX.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  switch (b.action) {
    case 'spot': if (!WEB_SPOTS.includes(b.spot)) return json({ error: 'bad spot' }, 400); await patch({ [PKX.spot]: b.spot }); return json({ ok: true, said: `Spot: ${b.spot}` });
    case 'alt': await patch({ [PKX.alt]: String(b.alt || '').trim().slice(0, 500) }); return json({ ok: true, said: 'Alt text saved' });
    case 'ok': await patch({ [PKX.ok]: !!b.on }); return json({ ok: true, said: b.on ? 'Approved · goes on the website at the next run' : 'Approval taken back' });
    case 'notForWeb': await patch({ [PKX.spot]: SPOT_NOT, [PKX.ok]: false }); return json({ ok: true, said: 'Not for the website' });
    case 'reject': await patch({ [PKX.status]: 'Rejected', [PKX.ok]: false }); return json({ ok: true, said: 'Photo rejected' });
    case 'restore': { const out = { [PKX.ok]: !!b.ok }; out[PKX.spot] = b.spot && (WEB_SPOTS.includes(b.spot) || b.spot === SPOT_NOT) ? b.spot : null; if (['Suggested', 'In a post', 'On website'].includes(b.status)) out[PKX.status] = b.status; await patch(out); return json({ ok: true, said: 'Undone' }); }
    default: return json({ error: 'bad action' }, 400);
  }
}

// ---------- Business to-dos ----------
const WDX = { table: 'tbltKnlgH35ab7jmP', diff: 'fldfthAR7kswSaH0b', prop: 'fldDCKlQsmNerW4UN', status: 'fldbCepxY7BbGjamX', draftId: 'fldpYh7k7reLMG2xV', to: 'fldChDBdcASLkDHgo', subject: 'fld0yHn1AQdp56E2I', sent: 'fldfQCclOnEyrjmR0', email: 'fldwh6LmGOs0k5PXs', emailSubject: 'fldOieIprbsd08H2F' };
const PSX = { status: 'fldZnjOmutMi5Zyni', followUp: 'fldr9bbzAn0jgN9Bo', log: 'fldcfvFNGK0lVJQeG', phone: 'fldFoRrCgD1tt9zAD', email: 'fldn16abYExj6v4IG', area: 'fldIpfMc3Hdr5dQ34', manager: 'fldonH1b3cLTkSgDS' };
const PVX = { status: 'fld3jt0C2ebfKoOez', asked: 'fld7CXQYrlmHExSwT', draftId: 'fldQ6evK26ucVNxqP', subject: 'fld6UxEdLDYwahCDB', email: 'fldwVPIiZfqvC5By2', plans: 'fldvgPMe6tyB54qhB', sent: 'fldMjpCHtJEFPrMgD', log: 'fldg6H7meYj7Y1YrV' };
const FRX = { table: 'tblenMWXpCiiJC9fo', name: 'fldI4gcqB04gUqSM1', status: 'fldQ9NHoQqYRUm8Yl', start: 'fldjP0VaYjlV1YsWH', type: 'fldxotNUKVYP4Zf8P' };
const PPX = { table: 'tblEO4CowMIBEDCcg', useFor: 'fldIW8uiylgalnRoB', status: 'fldS5WdqtTP7yEVzb', spot: 'fldcv0XL2JdADYp58', ok: 'fldykhOas24qCONIF' };
const FLAG = 'fldoNQSvRtL3LY7Qm';
async function todos() {
  const today = ctToday();
  const [errands, picks, flags, signups, visits, diffs] = await Promise.all([
    all(FRX.table, [FRX.name, FRX.status, FRX.start, FRX.type], `AND({Status}='Scheduled',{Scheduled Start}!='',IS_BEFORE({Scheduled Start},TODAY()))`),
    all(PPX.table, [PPX.useFor, PPX.status, PPX.spot, PPX.ok], `AND({Status}='Suggested',{Website Spot}!='',{Website Spot}!='Not for the website',NOT({Website OK}),FIND('Website',ARRAYJOIN({Use For})))`).catch(() => []),
    all(PO.table, [PO.title, PO.status, PO.property, FLAG, PO.datePosted, 'fldKpt58WnsaTE420'], `AND({Live Check Flag}!='',{Status}!='Retired')`),
    all(PROPS.table, [PROPS.name, PSX.status, PSX.followUp, PSX.log, PSX.phone, PSX.email, PSX.area, PSX.manager], `AND({Sign-up Follow-up}!='',NOT(IS_AFTER({Sign-up Follow-up},TODAY())),{Sign-up Status}!='Signed',{Sign-up Status}!='Not interested')`),
    all(PROPS.table, [PROPS.name, PSX.email, PVX.status, PVX.asked, PVX.draftId, PVX.subject, PVX.email, PVX.plans], `AND(OR({Photo Visit Status}='Drafted',{Photo Visit Status}='Needs email'),{Photo Visit Draft ID}!='')`),
    all(WDX.table, [WDX.diff, WDX.prop, WDX.status, WDX.draftId, WDX.to, WDX.subject, WDX.sent, WDX.email, WDX.emailSubject], `AND({Status}='Open',{Gmail Draft ID}!='',{Leasing Sent}='')`),
  ]);
  const flagProps = [...new Set(flags.flatMap((p) => ids(p.fields[PO.property])).concat(diffs.flatMap((d) => ids(d.fields[WDX.prop]))))];
  const pn = {};
  for (let i = 0; i < flagProps.length; i += 80) (await all(PROPS.table, [PROPS.name], byIds(flagProps.slice(i, i + 80)))).forEach((p) => { pn[p.id] = p.fields[PROPS.name] || ''; });
  const groups = new Map();
  diffs.forEach((d) => { const k = d.fields[WDX.draftId]; groups.set(k, (groups.get(k) || []).concat(d)); });
  const leasing = [...groups.values()].map((rows) => { const f = rows[0].fields; return { id: rows[0].id, ids: rows.map((r) => r.id), community: pn[ids(f[WDX.prop])[0]] || txtv(f[WDX.subject]), to: txtv(f[WDX.to]), subject: f[WDX.emailSubject] || txtv(f[WDX.subject]), body: f[WDX.email] || '', qs: rows.map((r) => { const t = String(r.fields[WDX.diff] || ''); return t.split(' · ').slice(1).join(' · ') || t; }).filter(Boolean) }; })
    .sort((a, b) => Number(!a.to) - Number(!b.to) || a.subject.localeCompare(b.subject));
  return json({
    web: picks.length, shoots: '/app/shoots?p=web',
    errands: errands.sort((a, b) => String(a.fields[FRX.start]).localeCompare(String(b.fields[FRX.start]))).map((f) => ({ id: f.id, name: f.fields[FRX.name] || '', type: sel(f.fields[FRX.type]), when: when(f.fields[FRX.start]) })),
    flags: flags.map((p) => ({ id: p.id, title: p.fields[PO.title] || '', community: pn[ids(p.fields[PO.property])[0]] || '', status: sel(p.fields[PO.status]), flag: p.fields[FLAG] || '', url: p.fields['fldKpt58WnsaTE420'] || '' })),
    signups: signups.sort((a, b) => String(a.fields[PSX.followUp]).localeCompare(String(b.fields[PSX.followUp]))).map((p) => ({ id: p.id, name: p.fields[PROPS.name] || '', status: sel(p.fields[PSX.status]), due: p.fields[PSX.followUp] || '', last: String(p.fields[PSX.log] || '').split('\n')[0], phone: p.fields[PSX.phone] || '', email: p.fields[PSX.email] || '', area: sel(p.fields[PSX.area]), manager: p.fields[PSX.manager] || '' })),
    visits: visits.map((p) => ({ id: p.id, name: p.fields[PROPS.name] || '', to: p.fields[PSX.email] || '', subject: p.fields[PVX.subject] || '', body: p.fields[PVX.email] || '', plans: p.fields[PVX.plans] || '', asked: p.fields[PVX.asked] || '' })),
    leasing,
  });
}
async function gmailSend(draftId, to, subject, body) {
  const r = await fetch(await setting('leasing_hook'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: await setting('leasing_token'), draftId, to, subject, html: esc(body) }) });
  const t = await r.text(); try { return !!JSON.parse(t).ok; } catch { return false; }
}
const SIGNUP = { emailSent: ['Locator email sent', { s: 'Email sent', d: 3 }], called: ['Called', { d: 3 }], talking: ['Talking with them', { s: 'Talking', d: 7 }], agreement: ['Agreement sent', { s: 'Agreement sent', d: 5 }], week: ['Follow-up in 1 week', { d: 7 }], signed: ['Signed up', { s: 'Signed', d: null }], no: ['Not interested', { s: 'Not interested', d: null }] };
async function todoAct(req) {
  const b = await req.json().catch(() => ({})); const today = ctToday();
  const id = String(b.id || ''); if (!REC.test(id)) return json({ error: 'bad record' }, 400);
  const pPatch = (fields) => at(`${PROPS.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
  switch (b.kind) {
    case 'errand': {
      const done = b.done === true;
      const r = await at(`${FRX.table}/${id}?returnFieldsByFieldId=true`);
      await at(`${FRX.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [FRX.status]: done ? 'Done' : 'Open' }, typecast: true }) });
      return json({ ok: true, said: `${done ? 'Done' : 'Back to Open'}: ${r.fields[FRX.name] || ''}` });
    }
    case 'flag': {
      const r = await at(`${PO.table}/${id}?returnFieldsByFieldId=true`); const t = r.fields[PO.title] || '';
      const fields = { [FLAG]: '' }; let said = '';
      if (b.do === 'retire') { fields[PO.status] = 'Retired'; fields[PO.retiredOn] = today; said = `Retired: ${t}`; }
      else if (b.do === 'live') { fields[PO.status] = 'Posted'; fields[PO.datePosted] = today; said = `Marked live: ${t}`; }
      else said = b.do === 'still' ? `Still live: ${t}` : `Not this one: ${t}`;
      await at(`${PO.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
      return json({ ok: true, said });
    }
    case 'signup': {
      const a = SIGNUP[b.do]; if (!a) return json({ error: 'bad action' }, 400);
      const r = await at(`${PROPS.table}/${id}?returnFieldsByFieldId=true`); const cur = String(r.fields[PSX.log] || '');
      const fields = { [PSX.log]: `${stamp()} · ${a[0]}` + (cur ? `\n${cur}` : '') };
      if (a[1].s) fields[PSX.status] = a[1].s;
      fields[PSX.followUp] = a[1].d == null ? null : ctDate(a[1].d);
      await pPatch(fields); return json({ ok: true, said: `${r.fields[PROPS.name] || ''}: ${a[0]}` });
    }
    case 'visit': {
      const r = await at(`${PROPS.table}/${id}?returnFieldsByFieldId=true`); const f = r.fields; const name = f[PROPS.name] || '';
      const logLine = (t) => `${today} · ${t}` + (f[PVX.log] ? `\n${f[PVX.log]}` : '');
      if (b.do === 'skip') { await pPatch({ [PVX.status]: 'Not now', [PVX.log]: logLine('Photo visit request skipped') }); return json({ ok: true, said: `${name}: skipped` }); }
      if (b.do === 'marked') { await pPatch({ [PVX.status]: 'Sent', [PVX.sent]: today, [PVX.log]: logLine('Photo visit request marked sent') }); return json({ ok: true, said: `${name}: marked sent` }); }
      if (b.do === 'send') {
        const to = String(b.to || '').trim(); const subject = String(b.subject || '').trim(); const body = String(b.body || '').trim();
        if (!to.includes('@')) return json({ error: "Add the community's email first." }, 400); if (!body) return json({ error: 'The email is empty.' }, 400);
        const ok = await gmailSend(f[PVX.draftId], to, subject, body).catch(() => false);
        if (!ok) return json({ error: 'Not sent. Check nashapartments Sent before trying again.' }, 502);
        const fields = { [PVX.status]: 'Sent', [PVX.sent]: today, [PVX.log]: logLine(`Photo visit request sent to ${to}`) };
        if (!f[PSX.email]) fields[PSX.email] = to; if (body !== String(f[PVX.email] || '').trim()) fields[PVX.email] = body; if (subject !== String(f[PVX.subject] || '').trim()) fields[PVX.subject] = subject;
        await pPatch(fields); return json({ ok: true, said: `Photo visit request sent to ${name}` });
      }
      return json({ error: 'bad action' }, 400);
    }
    case 'leasing': {
      const list = (Array.isArray(b.ids) ? b.ids : [id]).filter((x) => REC.test(x)).slice(0, 30);
      const first0 = await at(`${WDX.table}/${list[0]}?returnFieldsByFieldId=true`); const f = first0.fields;
      if (b.do === 'send') {
        const to = String(b.to || '').trim(); const subject = String(b.subject || '').trim(); const body = String(b.body || '').trim();
        if (!to.includes('@')) return json({ error: "Add the community's email first." }, 400); if (!body) return json({ error: 'The email is empty.' }, 400);
        const ok = await gmailSend(f[WDX.draftId], to, subject, body).catch(() => false);
        if (!ok) return json({ error: 'Not sent. Check nashapartments Sent before trying again.' }, 502);
        const pid = ids(f[WDX.prop])[0];
        if (pid && !txtv(f[WDX.to])) await at(`${PROPS.table}/${pid}`, { method: 'PATCH', body: JSON.stringify({ fields: { [PSX.email]: to } }) }).catch(() => {});
      } else if (b.do !== 'marked') return json({ error: 'bad action' }, 400);
      for (let i = 0; i < list.length; i += 10) await at(WDX.table, { method: 'PATCH', body: JSON.stringify({ records: list.slice(i, i + 10).map((x) => ({ id: x, fields: { [WDX.sent]: today } })) }) });
      return json({ ok: true, said: b.do === 'send' ? 'Leasing email sent' : 'Marked sent' });
    }
    default: return json({ error: 'bad kind' }, 400);
  }
}

// ---------- Quick Add ----------
const QL = { name: 'fld8u0JKJLcMhderA', phone: 'fldtRo2SjPbIibgGk', email: 'fldCzvgWkQEQf1atN', source: 'fldP39bWeIU44nLpE', sourceDetail: 'fldMjd7zhZgT4GGyS', brand: 'fldgBsiIAgGtaCQaZ', stage: 'fldKXV3q24rzwO6x3', budget: 'fldpI0P4GxnR52Kqx', beds: 'fldpScpv9R8EnJUBb', areas: 'fldFwY81PiYQdkzrt', from: 'fldMiQI05pPW2v6xG', by: 'fldqBLNGxd65QMwjY', dogs: 'fldXLO2mHle5ZlOe4', cats: 'fldn9xF4h0zT59m5t', employer: 'fldLdn9Onhs4Tl9gO', occupation: 'fldVryM1YPGw1iNQa', notes: 'fld6tt7iHiCTlO4cB', skipWelcome: 'fld0kuvrgh4Z4pxU1', log: 'fldBR7XEnlJwRKED2', nextFollow: 'fld5gQLuiJ9wiPNzY', created: 'fldvIJQneIopCybh4' };
const QT = { client: 'fldfDfGFk8c2KuEPN', units: 'fld3qqlX67T2jka7b', community: 'fld6mQV45iIiFrslP', communityName: 'fld2CAQt7g9XWrdpH', otherUnits: 'fldSXlUzYV2ZwC69m', time: 'fldqa2mfYZ2vrEn1d', backup: 'fldg2IjIk6KPKfqhQ', type: 'fldI2HiG9r26NyYp3', notes: 'fldxWjtuoYqtIrOTu', email: 'fld3H8yby0igBoNM7' };
const QU = { lead: 'fld2PdN7hzYqUtkDr', propName: 'fldafi1CFErrbbe8y', unit: 'fldhAvZ9NDPkFusDT', plan: 'fldIz3X4P4ucspF45', rent: 'fldWCP1DDmBke2pz4', status: 'fldTvEsHsqGhStYMJ', prop: 'fldDDNySh6kX7F5ZY' };
const QA_SOURCES = ['Facebook Marketplace', 'Craigslist', 'Website', 'Instagram', 'Recruiter Referral', 'Past Client Referral', 'Referral', 'Corporate / Relocation', 'Facebook Group', 'Google Maps', 'BNA', 'Networking', 'Reddit', 'Tik Tok'];
const QA_BRANDS = ['Nashville Apartment Locator', 'Best Nashville Apartments'];
const QA_STAGES = ['New', 'Reaching Out', 'Call Scheduled', 'Searching', 'Touring', 'Applied', 'Nurture'];
const QA_BEDS = ['Studio', '1 Bedroom', '2 Bedrooms', '3 Bedrooms'];
const QA_TOUR = ['With Andres', 'Client tours alone', 'Andres tours for client', 'Virtual'];
async function qaLead(req) {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || '').trim().slice(0, 120); const phone = String(b.phone || '').trim().slice(0, 40); const email = String(b.email || '').trim().slice(0, 200);
  if (!name || (!phone && !email)) return json({ error: 'Name plus a phone or email, please.' }, 400);
  const hello = ['Hello text', 'Hello + search review link'].includes(b.hello) ? b.hello : '';
  const ten = phone.replace(/\D/g, '').slice(-10); const message = String(b.message || '').trim().slice(0, 1200);
  if (hello && ten.length !== 10) return json({ error: 'The hello text needs a 10-digit phone number.' }, 400);
  if (hello && !message) return json({ error: 'The hello text is empty.' }, 400);
  const f = { [QL.name]: name, [QL.source]: QA_SOURCES.includes(b.source) ? b.source : 'Facebook Marketplace', [QL.brand]: QA_BRANDS.includes(b.brand) ? b.brand : QA_BRANDS[0], [QL.stage]: QA_STAGES.includes(b.stage) ? b.stage : 'New' };
  if (phone) f[QL.phone] = phone; if (email) f[QL.email] = email;
  if (String(b.detail || '').trim()) f[QL.sourceDetail] = String(b.detail).trim().slice(0, 300);
  if (!b.welcome || hello) f[QL.skipWelcome] = true;
  if (Number(b.budget) > 0) f[QL.budget] = Number(b.budget);
  if (QA_BEDS.includes(b.beds)) f[QL.beds] = b.beds;
  if (/^\d{4}-\d{2}-\d{2}$/.test(b.from || '')) f[QL.from] = b.from; if (/^\d{4}-\d{2}-\d{2}$/.test(b.by || '')) f[QL.by] = b.by;
  if (Array.isArray(b.areas) && b.areas.length) f[QL.areas] = b.areas.map(String).slice(0, 25);
  if (b.dogs !== '' && b.dogs != null) f[QL.dogs] = Number(b.dogs) || 0; if (b.cats !== '' && b.cats != null) f[QL.cats] = Number(b.cats) || 0;
  if (String(b.employer || '').trim()) f[QL.employer] = String(b.employer).trim().slice(0, 200);
  if (String(b.job || '').trim()) f[QL.occupation] = String(b.job).trim().slice(0, 200);
  if (String(b.notes || '').trim()) f[QL.notes] = String(b.notes).trim().slice(0, 5000);
  if (hello === 'Hello + search review link') f[QL.nextFollow] = ctDate(3);
  const cr = await at(T.leads, { method: 'POST', body: JSON.stringify({ records: [{ fields: f }], typecast: true }) });
  const id = cr.records[0].id; let note = '';
  if (hello) {
    let ok = false;
    try { const r = await fetch(await setting('text_hook'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: '+1' + ten, message, name, kind: hello === 'Hello + search review link' ? 'Quick Add hello + search review link' : 'Quick Add hello' }) }); ok = r.ok; } catch { ok = false; }
    const line = ok ? `${stamp()} · Texted from Quick Add (${hello}): "${message.slice(0, 80)}${message.length > 80 ? '…' : ''}"` : `${stamp()} · Quick Add hello text did NOT go out — text them yourself`;
    await at(`${T.leads}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [QL.log]: line } }) }).catch(() => {});
    if (!ok) note = ' · the text did not go out, text them from your phone';
  }
  return json({ ok: true, id, said: (hello ? `${name} added — texting them now` : b.welcome ? `${name} added — welcome text goes out in texting hours` : `${name} added (no text)`) + note });
}
async function qaLeads(q) {
  const t = String(q || '').trim().toLowerCase().replace(/["\\]/g, '').slice(0, 40); const dg = t.replace(/\D/g, '');
  const formula = t ? `OR(FIND("${t}",LOWER({Name}&'')),${dg.length >= 3 ? `FIND("${dg}",{Phone Digits}&'')` : 'FALSE()'})` : `OR({Stage}='Touring',{Stage}='Searching',{Stage}='Applied',{Stage}='Call Scheduled')`;
  const rows = await all(T.leads, [QL.name, QL.stage, QL.created], formula).catch(() => []);
  const rank = (s0) => { const i = ['Touring', 'Searching', 'Applied', 'Call Scheduled', 'Reaching Out', 'New', 'Re-engaged', 'Nurture'].indexOf(s0); return i < 0 ? 99 : i; };
  return json({ leads: rows.sort((a, b) => rank(sel(a.fields[QL.stage])) - rank(sel(b.fields[QL.stage])) || String(b.fields[QL.created] || '').localeCompare(String(a.fields[QL.created] || ''))).slice(0, t ? 10 : 8).map((r) => ({ id: r.id, name: r.fields[QL.name] || '', stage: sel(r.fields[QL.stage]) })) });
}
async function qaUnits(leadId) {
  if (!REC.test(String(leadId || ''))) return json({ groups: [] });
  const l = await at(`${T.leads}/${leadId}?returnFieldsByFieldId=true`);
  const mids = ids(l.fields['fld0c1mCwKNnltqUt']).slice(0, 150);
  const rows = [];
  for (let i = 0; i < mids.length; i += 80) rows.push(...(await all(T.matches, [QU.propName, QU.unit, QU.plan, QU.rent, QU.status, QU.prop], byIds(mids.slice(i, i + 80)))));
  const order = ['Loved', 'Liked', 'Sent', 'Found', '', 'Not for me', 'Skipped'];
  const g = {};
  rows.forEach((u) => { const f = u.fields; const name = f[QU.propName] || 'Unknown'; const k = name.toLowerCase(); (g[k] = g[k] || { name, propId: ids(f[QU.prop])[0] || '', items: [] }).items.push({ id: u.id, unit: f[QU.unit] || '', plan: f[QU.plan] || '', rent: f[QU.rent] || '', status: sel(f[QU.status]) }); });
  const best = (x) => Math.min(...x.items.map((u) => order.indexOf(u.status)));
  return json({ groups: Object.values(g).map((x) => ({ ...x, items: x.items.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status)) })).sort((a, b) => best(a) - best(b) || a.name.localeCompare(b.name)) });
}
async function qaTour(req) {
  const b = await req.json().catch(() => ({}));
  if (!REC.test(String(b.leadId || ''))) return json({ error: 'Pick the lead first.' }, 400);
  const units = (Array.isArray(b.units) ? b.units : []).filter((x) => REC.test(x)).slice(0, 20);
  const propId = REC.test(String(b.propId || '')) ? b.propId : ''; const cname = String(b.name || '').trim().slice(0, 120);
  if (!units.length && !propId && !cname) return json({ error: 'Pick units, a community, or type the community name.' }, 400);
  if (Number.isNaN(Date.parse(String(b.iso || '')))) return json({ error: 'Add the ideal tour time.' }, 400);
  const f = { [QT.client]: [b.leadId], [QT.time]: new Date(b.iso).toISOString(), [QT.type]: QA_TOUR.includes(b.type) ? b.type : 'With Andres' };
  if (units.length) f[QT.units] = units; else if (propId) f[QT.community] = [propId];
  if (!units.length && !propId && cname) f[QT.communityName] = cname;
  if (String(b.other || '').trim()) f[QT.otherUnits] = String(b.other).trim().slice(0, 200);
  if (String(b.backup || '').trim()) f[QT.backup] = String(b.backup).trim().slice(0, 200);
  if (String(b.notes || '').trim()) f[QT.notes] = String(b.notes).trim().slice(0, 2000);
  if (String(b.email || '').includes('@')) f[QT.email] = String(b.email).trim().slice(0, 200);
  await at(T.tours, { method: 'POST', body: JSON.stringify({ records: [{ fields: f }], typecast: true }) });
  return json({ ok: true, said: `Tour added — the request gets drafted in Gmail` });
}

// ---------- Leads extras: tag Marketplace leads, blocked website messages ----------
const BLK = { table: 'tblFJOjvYfAldfYTS', name: 'fldzQSWdPpOvx5a82', email: 'fldzgmeQkMlJ4A3Nm', phone: 'fld7Nni6ayd4QsdAo', msg: 'fldud1L1bs1nAHs7S', why: 'fldtMz54Ez6zNMd9E', got: 'fldg10BDJJ72YReHE', rev: 'fld5ZE1CRv9flFF9I' };
async function leadExtras() {
  const [untagged, posts, blocked] = await Promise.all([
    all(T.leads, [L.name, L.created], `AND({Source}='Facebook Marketplace',IS_AFTER(CREATED_TIME(),DATEADD(NOW(),-7,'days')),{From Post}='')`),
    all(PO.table, [PO.title, PO.status, PO.platform, PO.property], `AND({Platform}='Facebook Marketplace',OR({Status}='Posted',{Status}='Renew Due',{Status}='Ready'))`),
    all(BLK.table, [BLK.name, BLK.email, BLK.phone, BLK.msg, BLK.why, BLK.got], `{Reviewed}=''`),
  ]);
  return json({
    untagged: untagged.sort((a, b) => String(b.fields[L.created] || '').localeCompare(String(a.fields[L.created] || ''))).map((r) => ({ id: r.id, name: r.fields[L.name] || '', created: String(r.fields[L.created] || '').slice(0, 10) })),
    posts: posts.map((p) => ({ id: p.id, title: p.fields[PO.title] || '', status: sel(p.fields[PO.status]) })),
    blocked: blocked.sort((a, b) => String(b.fields[BLK.got] || '').localeCompare(String(a.fields[BLK.got] || ''))).map((b) => ({ id: b.id, name: b.fields[BLK.name] || '', email: b.fields[BLK.email] || '', phone: b.fields[BLK.phone] || '', msg: b.fields[BLK.msg] || '', why: b.fields[BLK.why] || '', got: when(b.fields[BLK.got]) })),
  });
}
async function blockedAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const r = await at(`${BLK.table}/${id}?returnFieldsByFieldId=true`); const f = r.fields; const name = f[BLK.name] || 'Website lead';
  if (b.do === 'real') {
    const why = f[BLK.why] || '';
    const nf = { [L.name]: name, 'fldP39bWeIU44nLpE': 'Website', 'fldMjd7zhZgT4GGyS': `Website form (was blocked${why ? ': ' + why : ''})`, [L.stage]: 'New' };
    if (f[BLK.phone]) nf[L.number] = f[BLK.phone]; if (f[BLK.email]) nf['fldCzvgWkQEQf1atN'] = f[BLK.email]; if (f[BLK.msg]) nf['fldKH9EeLUv770Uf7'] = f[BLK.msg];
    const cr = await at(T.leads, { method: 'POST', body: JSON.stringify({ records: [{ fields: nf }], typecast: true }) });
    await at(`${BLK.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [BLK.rev]: 'Real lead' }, typecast: true }) });
    return json({ ok: true, said: `${name} added to Leads`, id: cr.records[0].id });
  }
  if (b.do === 'not') { await at(`${BLK.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [BLK.rev]: 'Not a lead' }, typecast: true }) }); return json({ ok: true, said: `Not a lead: ${name}` }); }
  return json({ error: 'bad action' }, 400);
}

// ---------- Call script (intro call) ----------
const CL2 = { name: 'fld8u0JKJLcMhderA', phone: 'fldtRo2SjPbIibgGk', email: 'fldCzvgWkQEQf1atN', source: 'fldP39bWeIU44nLpE', sourceDetail: 'fldMjd7zhZgT4GGyS', meeting: 'fld4YXz1PJHGYbZ0M', meetingNotes: 'fldjpnAcMEgFso6dg', log: 'fldBR7XEnlJwRKED2', stage: 'fldKXV3q24rzwO6x3', lastCall: 'fldx3rnWFjQvKBdSr', outcome: 'fld4LvsX0EmJbYQbc', outcomeAt: 'fldXoMGVi3UXTwnkj', searchReview: 'fld6ydEpUrn113Nad', nextFollow: 'fld5gQLuiJ9wiPNzY', musts: 'flduPyih9IgU7dYb2', breakers: 'fld0GFcEyZN4XeSmo' };
// Fields the script can write, with their kind (same list as the Airtable Call page).
const CALL_F = { fldpScpv9R8EnJUBb: 'select', fldZjSk4qwVajeUyB: 'select', fldpI0P4GxnR52Kqx: 'num', fldMiQI05pPW2v6xG: 'date', fldqBLNGxd65QMwjY: 'date', fldFwY81PiYQdkzrt: 'multi', fldQ05dVcBSOlJJk3: 'text', fldwKulbEvA0BouBo: 'date', fldA7LIWVbnVQ4iCs: 'text', fldJW6PKqAORLEcJ9: 'text', fldXLO2mHle5ZlOe4: 'num', fldSDDZcGzDGm3oNK: 'text', fldn9xF4h0zT59m5t: 'num', fldDk71brxVRAkJdE: 'text', fldLdn9Onhs4Tl9gO: 'text', fldVryM1YPGw1iNQa: 'text', fldWL4cfIq48hLH0y: 'select', fldtBfdJOg62uk6fw: 'long', fldlYa0jbv4Tyiidi: 'text', fldHmCr91Ds6kaWBL: 'text', fldN5JnoNmR7klOcZ: 'select', fldi1C8acDm8Cab26: 'text', fld0GFcEyZN4XeSmo: 'long', flduPyih9IgU7dYb2: 'long', fldvf6bVWeecyj5yY: 'long', fldIzkgVofTapgyla: 'select', fldhivvd4rSTXA72t: 'select' };
const MOVE_TO_SEARCHING = ['', 'New', 'Reaching Out', 'Call Scheduled', 'Re-engaged', 'Nurture'];
async function callLeads(q) {
  const t = String(q || '').trim().toLowerCase().replace(/["\\]/g, '').slice(0, 40); const dg = t.replace(/\D/g, '');
  const formula = t ? `OR(FIND("${t}",LOWER({Name}&'')),${dg.length >= 3 ? `FIND("${dg}",{Phone Digits}&'')` : 'FALSE()'})` : `AND(OR({Stage}='Call Scheduled',{Stage}='New',{Stage}='Reaching Out',{Stage}='Re-engaged'),{Meeting}!='')`;
  const rows = await all(T.leads, [CL2.name, CL2.stage, CL2.meeting], formula).catch(() => []);
  const today = ctDate(0); const ms = (r) => (r.fields[CL2.meeting] ? Date.parse(r.fields[CL2.meeting]) : 0);
  const isToday = (r) => (r.fields[CL2.meeting] ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(r.fields[CL2.meeting])) === today : false);
  const list = t ? rows.slice(0, 12) : rows.sort((a, b) => Number(isToday(b)) - Number(isToday(a)) || Math.abs(ms(a) - Date.now()) - Math.abs(ms(b) - Date.now())).slice(0, 10);
  return json({ leads: list.map((r) => ({ id: r.id, name: r.fields[CL2.name] || '', stage: sel(r.fields[CL2.stage]), meeting: when(r.fields[CL2.meeting]) })) });
}
async function callLead(id) {
  const r = await at(`${T.leads}/${id}?returnFieldsByFieldId=true`); const f = r.fields;
  const values = {};
  Object.entries(CALL_F).forEach(([fid, kind]) => { const v = f[fid]; values[fid] = v == null ? '' : kind === 'select' ? sel(v) : kind === 'multi' ? (Array.isArray(v) ? v.map(sel) : []) : kind === 'date' ? String(v).slice(0, 10) : String(v); });
  return json({ id, name: f[CL2.name] || '', phone: f[CL2.phone] || '', email: f[CL2.email] || '', source: sel(f[CL2.source]), detail: f[CL2.sourceDetail] || '', stage: sel(f[CL2.stage]), meeting: when(f[CL2.meeting]), searchReview: when(f[CL2.searchReview]), values });
}
async function callAct(req, id) {
  const b = await req.json().catch(() => ({}));
  if (b.action === 'field') {
    const kind = CALL_F[b.f]; if (!kind) return json({ error: 'field not allowed' }, 400);
    let v = b.v; const t = typeof v === 'string' ? v.trim() : v;
    if (kind === 'multi') v = Array.isArray(v) ? v.map(String).slice(0, 30) : [];
    else if (kind === 'num') v = t === '' || t == null || !Number.isFinite(Number(t)) ? null : Number(t);
    else if (kind === 'date') v = /^\d{4}-\d{2}-\d{2}$/.test(String(t || '')) ? t : null;
    else v = t ? String(t).slice(0, 5000) : null;
    await at(`${T.leads}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [b.f]: v }, typecast: true }) });
    return json({ ok: true });
  }
  const cur = await at(`${T.leads}/${id}?returnFieldsByFieldId=true`); const f = cur.fields; const name = f[CL2.name] || '';
  const sendText = async (message, kind) => { const ten = String(f[CL2.phone] || '').replace(/\D/g, '').slice(-10); if (ten.length !== 10) return false; try { const r = await fetch(await setting('text_hook'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: '+1' + ten, message, name, kind }) }); return r.ok; } catch { return false; } };
  const log = String(f[CL2.log] || '');
  if (b.action === 'textLink') {
    const ok = await sendText(String(b.message || '').trim().slice(0, 1200), 'Call Mode search review link');
    if (!ok) return json({ error: "The text didn't go out. Copy it and text them yourself." }, 502);
    await at(`${T.leads}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [CL2.log]: `${stamp()} · Texted search review link (on the call)` + (log ? `\n${log}` : '') } }) });
    return json({ ok: true, said: 'Search review link sent from your phone' });
  }
  if (b.action === 'finish') {
    const stage = sel(f[CL2.stage]); const now = new Date().toISOString();
    const fields = { [CL2.lastCall]: now, [CL2.outcomeAt]: now }; let line = ''; let note = '';
    if (b.outcome === 'booked') {
      fields[CL2.outcome] = 'Qualified'; if (MOVE_TO_SEARCHING.includes(stage)) fields[CL2.stage] = 'Searching';
      if (!Number.isNaN(Date.parse(String(b.srIso || '')))) { fields[CL2.searchReview] = new Date(b.srIso).toISOString(); fields[CL2.nextFollow] = null; }
      line = `Intro call done · search review call booked${b.srIso ? ' for ' + when(b.srIso) : ' (calendar booking will fill the time)'}`;
    } else if (b.outcome === 'checkin') {
      fields[CL2.outcome] = 'Follow up'; if (MOVE_TO_SEARCHING.includes(stage)) fields[CL2.stage] = 'Searching';
      fields[CL2.nextFollow] = ctDate(3); line = 'Intro call done · they need to check in, follow up ' + ctDate(3).slice(5).replace('-', '/');
      if (String(b.srText || '').trim()) { const ok = await sendText(String(b.srText).trim().slice(0, 1200), 'Call Mode search review link'); if (ok) line += ' · texted search review link'; else note = " The text didn't go out, so text them the link yourself."; }
    } else if (b.outcome === 'nofit') { fields[CL2.outcome] = 'Not a fit'; line = 'Intro call done · not a fit (close them out in Leads)'; }
    else return json({ error: 'Pick how the call ended.' }, 400);
    const missing = (Array.isArray(b.missing) ? b.missing : []).map(String).slice(0, 12);
    if (missing.length) line += ` · didn't get: ${missing.join('; ')}`;
    fields[CL2.log] = `${stamp()} · ${line}` + (log ? `\n${log}` : '');
    const notes = String(b.notes || '').trim().slice(0, 10000);
    if (notes) { const cn = f[CL2.meetingNotes] || ''; fields[CL2.meetingNotes] = `**Intro call ${stamp()}**\n${notes}` + (cn ? `\n\n${cn}` : ''); }
    await at(`${T.leads}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) });
    return json({ ok: true, said: `${name}: call saved.${note}` });
  }
  return json({ error: 'bad action' }, 400);
}

// ---------- push alerts ----------
async function subscribe(req) {
  const b = await req.json().catch(() => ({}));
  const ep = String(b.endpoint || '');
  if (!okEndpoint(ep)) return json({ error: 'That push address isn’t supported.' }, 400);
  const list = await devices();
  if (!list.some((r) => r.fields[DEV.endpoint] === ep)) {
    if (list.length >= 10) return json({ error: 'Too many phones signed up. Delete one in App Devices.' }, 400);
    await at(DEV.table, { method: 'POST', body: JSON.stringify({ records: [{ fields: { [DEV.endpoint]: ep, [DEV.device]: String(b.device || '').slice(0, 80) } }] }) });
  }
  return json({ ok: true });
}
async function lastAlert() {
  const list = await devices();
  const newest = list.filter((r) => r.fields[DEV.alert]).sort((a, b) => String(b.fields[DEV.sent] || '').localeCompare(String(a.fields[DEV.sent] || '')))[0];
  try { return json(newest ? JSON.parse(newest.fields[DEV.alert]) : { title: 'NashApts', body: 'Something needs you', url: '/app/' }); } catch { return json({ title: 'NashApts', body: 'Something needs you', url: '/app/' }); }
}

// ---------- Marketplace replies (Dec 5): Pakalolo queues the drafted reply, Andres taps Send here, Pakabot sends it ----------
// /fbq/in and /fbq/result are called by the phones (header X-NAL-Key = App Settings fbq_key), not by the signed-in app.
const FR = { table: 'tblUDA5CNclxXOTJX', name: 'fldzrb5YaBmgH8Mfq', lead: 'fldUHlr6KP730jqwd', thread: 'fldjx7Fbheo0xCuCv', title: 'fldgykddyKizqrcER', listing: 'flddGhtNhPhxM4ur7', msg: 'fldzPj5Ru8Xs1qyZp', draft: 'fldzMMsVJrwD6sMlK', final: 'fldyT6TNcb6qkl9ZB', key: 'fldVklUaFCTcbrQ09', status: 'fldM0aZX10NVdcpfw', queued: 'fldPKa5bDcXffs6C3', approved: 'fld7vWIeH5u7BzRkM', done: 'fldVvauHOi3WYnGsT', job: 'fldjqmZISpi8x9Ljm', result: 'fldbwDANuQ6x0Znut', alerted: 'fld6QXttddii5YJrU' };
const LEAD_THREAD = 'fldqNJhtvtIrsBjwt';
const THREAD_RE = /^\d{5,25}$/;
const clip = (v, n) => String(v ?? '').slice(0, n);
async function phoneKeyOk(req) {
  const got = Buffer.from(String(req.headers.get('x-nal-key') || ''));
  const want = Buffer.from(String(await setting('fbq_key')));
  return got.length === want.length && timingSafeEqual(got, want);
}
async function leadByThread(t) {
  if (!THREAD_RE.test(t)) return '';
  const q = new URLSearchParams({ pageSize: '1', filterByFormula: `{FB Thread ID}='${t}'` });
  q.append('fields[]', L.name);
  return (await at(`${T.leads}?${q}`)).records[0]?.id || '';
}
async function fbqIn(req) {
  if (!(await phoneKeyOk(req))) return json({ error: 'forbidden' }, 403);
  const b = await req.json().catch(() => ({}));
  const thread = String(b.thread || ''); const reply = clip(b.reply, 2000).trim(); const sender = clip(b.sender, 80).trim();
  if (!THREAD_RE.test(thread) || !reply || !sender) return json({ error: 'thread, sender and reply are required' }, 400);
  const listing = clip(b.listing, 120).trim(); const fname = sender.split(' ')[0];
  const fields = {
    [FR.name]: sender + (listing ? ' · ' + listing : ''), [FR.thread]: thread, [FR.title]: clip(b.chatTitle, 200).trim() || (listing ? `${fname} · ${listing}` : fname),
    [FR.listing]: listing, [FR.msg]: clip(b.text, 2000), [FR.draft]: reply, [FR.final]: '', [FR.key]: clip(b.key, 40), [FR.status]: 'Pending',
    [FR.queued]: new Date().toISOString(), [FR.alerted]: false, [FR.result]: '',
  };
  const lead = await leadByThread(thread).catch(() => ''); if (lead) fields[FR.lead] = [lead];
  const open = await all(FR.table, [FR.status], `AND({Thread ID}='${thread}',OR({Status}='Pending',{Status}='Failed'))`);
  if (open.length) { await at(`${FR.table}/${open[0].id}`, { method: 'PATCH', body: JSON.stringify({ fields, typecast: true }) }); return json({ ok: true, id: open[0].id, updated: true }); }
  const r = await at(FR.table, { method: 'POST', body: JSON.stringify({ fields, typecast: true }) });
  return json({ ok: true, id: r.id });
}
async function fbqResult(req) {
  if (!(await phoneKeyOk(req))) return json({ error: 'forbidden' }, 403);
  const b = await req.json().catch(() => ({}));
  const id = String(b.rec || ''); if (!REC.test(id)) return json({ error: 'bad id' }, 400);
  const st = String(b.status || '');
  const status = st === 'done' ? 'Sent' : st === 'queued' ? 'Sending' : st === 'test' ? 'Pending' : 'Failed';
  const f = { [FR.status]: status, [FR.result]: `${stamp()} · ${clip(b.message || st, 900)}` };
  if (b.jobId) f[FR.job] = clip(b.jobId, 60);
  if (status === 'Sent' || status === 'Failed') f[FR.done] = new Date().toISOString();
  await at(`${FR.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: f, typecast: true }) });
  if (status === 'Sent') {
    const r = await at(`${FR.table}/${id}?returnFieldsByFieldId=true`);
    const leadId = ids(r.fields[FR.lead])[0];
    const said = clip(r.fields[FR.final] || r.fields[FR.draft], 160);
    if (leadId) await leadLog(leadId, `Marketplace reply sent (app → Pakabot): ${said}`, { [L.lastTouch]: new Date().toISOString() }).catch(() => {});
  }
  return json({ ok: true, status });
}
const STALE_MS = 15 * 60000;
async function fbReplies() {
  const rows = await all(FR.table, [FR.name, FR.lead, FR.thread, FR.listing, FR.msg, FR.draft, FR.final, FR.status, FR.queued, FR.approved, FR.result, FR.key],
    "OR({Status}='Pending',{Status}='Sending',AND({Status}='Failed',IS_AFTER({Queued At},DATEADD(NOW(),-3,'days'))))");
  for (const r of rows.filter((x) => !ids(x.fields[FR.lead]).length).slice(0, 5)) {
    const lid = await leadByThread(String(r.fields[FR.thread] || '')).catch(() => '');
    if (lid) { r.fields[FR.lead] = [lid]; await at(`${FR.table}/${r.id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [FR.lead]: [lid] } }) }).catch(() => {}); }
  }
  const out = rows.sort((a, b) => String(a.fields[FR.queued] || '').localeCompare(String(b.fields[FR.queued] || ''))).map((r) => {
    const f = r.fields; const st = sel(f[FR.status]);
    const stale = st === 'Sending' && Date.now() - Date.parse(f[FR.approved] || 0) > STALE_MS;
    return { id: r.id, name: f[FR.name] || '', lead: ids(f[FR.lead])[0] || '', theirs: f[FR.msg] || '', text: f[FR.final] || f[FR.draft] || '', gif: /^GIF:/i.test(f[FR.draft] || ''),
      status: stale ? 'Stuck' : st, queued: when(f[FR.queued]), result: String(f[FR.result] || '').split('\n')[0] };
  });
  return json({ replies: out });
}
async function fbReplyAct(req, id) {
  const b = await req.json().catch(() => ({}));
  const r = await at(`${FR.table}/${id}?returnFieldsByFieldId=true`); const f = r.fields; const st = sel(f[FR.status]);
  const stale = st === 'Sending' && Date.now() - Date.parse(f[FR.approved] || 0) > STALE_MS;
  const open = ['Pending', 'Failed'].includes(st) || stale;
  if (b.action === 'skip') {
    if (!open) return json({ error: `Already ${st.toLowerCase()}` }, 409);
    await at(`${FR.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [FR.status]: 'Skipped', [FR.done]: new Date().toISOString() }, typecast: true }) });
    return json({ ok: true, said: 'Skipped' });
  }
  if (b.action !== 'send') return json({ error: 'unknown action' }, 400);
  if (!open) return json({ error: `Already ${st.toLowerCase()}` }, 409);
  const text = clip(b.text, 2000).trim() || String(f[FR.final] || f[FR.draft] || '').trim();
  if (!text) return json({ error: 'The reply is empty' }, 400);
  const payload = { rec: id, name: String(f[FR.title] || ''), text, listing: String(f[FR.listing] || ''), thread: String(f[FR.thread] || ''), key: String(f[FR.key] || '') };
  if (!payload.name) return json({ error: 'No chat title on this reply' }, 400);
  await at(`${FR.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [FR.status]: 'Sending', [FR.final]: text, [FR.approved]: new Date().toISOString(), [FR.result]: `${stamp()} · Sent to Pakalolo` }, typecast: true }) });
  const q = new URLSearchParams({ key: await setting('autoremote_key'), message: 'nalfbreply=:=' + Buffer.from(JSON.stringify(payload)).toString('base64'), sender: 'nal-app', ttl: '600' });
  let ok = false; let detail = '';
  try { const resp = await fetch('https://autoremotejoaomgcd.appspot.com/sendmessage?' + q); detail = clip(await resp.text(), 120); ok = resp.ok && /^\s*OK/i.test(detail); } catch (e) { detail = String(e.message || e); }
  if (!ok) {
    await at(`${FR.table}/${id}`, { method: 'PATCH', body: JSON.stringify({ fields: { [FR.status]: 'Failed', [FR.result]: `${stamp()} · Couldn't reach Pakalolo (AutoRemote: ${detail})` }, typecast: true }) });
    return json({ error: 'Couldn’t reach your phone. Try again.' }, 502);
  }
  return json({ ok: true, said: 'Sending… Pakabot posts it in about a minute' });
}

export default async (req) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/app\/?/, '');
  try {
    if (path === 'login' && req.method === 'POST') return await login(req);
    if (path === 'logout') return new Response('{"ok":true}', { headers: { 'content-type': 'application/json', 'set-cookie': cookie('', 0) } });
    if (path === 'config') return json({ clientId: GOOGLE_CLIENT_ID.startsWith('__') ? '' : GOOGLE_CLIENT_ID, vapid: publicKey() });
    if (path === 'fbq/in' && req.method === 'POST') return await fbqIn(req);
    if (path === 'fbq/result' && req.method === 'POST') return await fbqResult(req);
    const email = who(req);
    if (!email) return json({ error: 'signed out' }, 401);
    if (path === 'me') return json({ email });
    if (path === 'day') return await day();
    if (path === 'leads') return await leadsList();
    if (path === 'searching') return await searching();
    if (path === 'tours') return await toursPage();
    if (path === 'leased') return await leasedPage();
    if (path === 'clients') return await clientsPage();
    if (path === 'clients/all') return await clientList();
    if (path === 'communities') return await communityList();
    if (path === 'posts') return await postQueue();
    if (path === 'shoots') return await shootsData();
    if (path === 'shoots/book' && req.method === 'POST') return await bookShoot(req);
    { const m = path.match(/^shots\/(rec[A-Za-z0-9]{14})\/(act|photo)$/); if (m && req.method === 'POST') return m[2] === 'act' ? await shotAct(req, m[1]) : await uploadPhoto(req, SH.table, m[1], SH.photo); }
    { const m = path.match(/^picks\/(rec[A-Za-z0-9]{14})\/act$/); if (m && req.method === 'POST') return await pickAct(req, m[1]); }
    if (path === 'deals/props') return await dealProps(new URL(req.url).searchParams.get('q'));
    if (path.startsWith('deals/prop/')) { const pid = path.split('/')[2]; if (!REC.test(pid)) return json({ error: 'bad id' }, 400); return await dealProp(pid); }
    if (path === 'deals' && req.method === 'POST') return await dealCreate(req);
    if (path.startsWith('posts/code/')) return await postByCode(decodeURIComponent(path.split('/')[2] || ''));
    if (path === 'posts/drawings') return await drawings();
    if (path === 'posts/winners') return await winners();
    if (path === 'posts/new/props') return await newPostProps(new URL(req.url).searchParams.get('q'));
    if (path.startsWith('posts/new/prop/')) { const pid = path.split('/')[3]; if (!REC.test(pid)) return json({ error: 'bad id' }, 400); return await newPostProp(pid); }
    if (path === 'posts/new' && req.method === 'POST') return await newPostCreate(req);
    { const m = path.match(/^plans\/(rec[A-Za-z0-9]{14})\/act$/); if (m && req.method === 'POST') return await planAct(req, m[1]); }
    if (path === 'todos') return await todos();
    if (path === 'fbreplies') return await fbReplies();
    { const m = path.match(/^fbreplies\/(rec[A-Za-z0-9]{14})\/act$/); if (m && req.method === 'POST') return await fbReplyAct(req, m[1]); }
    if (path === 'leads/extras') return await leadExtras();
    if (path === 'call/leads') return await callLeads(new URL(req.url).searchParams.get('q'));
    const ca = path.match(/^call\/(rec[A-Za-z0-9]{14})(\/act)?$/);
    if (ca && !ca[2] && req.method === 'GET') return await callLead(ca[1]);
    if (ca && ca[2] && req.method === 'POST') return await callAct(req, ca[1]);
    const bk = path.match(/^blocked\/(rec[A-Za-z0-9]{14})\/act$/);
    if (bk && req.method === 'POST') return await blockedAct(req, bk[1]);
    if (path === 'quickadd/lead' && req.method === 'POST') return await qaLead(req);
    if (path === 'quickadd/tour' && req.method === 'POST') return await qaTour(req);
    if (path === 'quickadd/leads') return await qaLeads(new URL(req.url).searchParams.get('q'));
    if (path === 'quickadd/units') return await qaUnits(new URL(req.url).searchParams.get('lead'));
    if (path === 'todos/act' && req.method === 'POST') return await todoAct(req);
    if (path === 'posts/bulk' && req.method === 'POST') return await postBulk(req);
    if (path === 'posts/leads') return await postLeads(new URL(req.url).searchParams.get('q'));
    const po = path.match(/^posts\/(rec[A-Za-z0-9]{14})\/act$/);
    if (po && req.method === 'POST') return await postAct(req, po[1]);
    const pr = path.match(/^communities\/(rec[A-Za-z0-9]{14})(\/act)?$/);
    if (pr && !pr[2] && req.method === 'GET') return await communityRecord(pr[1]);
    if (pr && pr[2] && req.method === 'POST') { const b = await req.json().catch(() => ({})); return await recordSet(PROPS.table, PF, pr[1], b); }
    const cr = path.match(/^clients\/(rec[A-Za-z0-9]{14})$/);
    if (cr && req.method === 'GET') return await clientRecord(cr[1]);
    if (path === 'props') return await propSearch(new URL(req.url).searchParams.get('q'));
    const me = path.match(/^media\/(rec[A-Za-z0-9]{14})\/act$/);
    if (me && req.method === 'POST') return await mediaAct(req, me[1]);
    const cm = path.match(/^clients\/(rec[A-Za-z0-9]{14})\/act$/);
    if (cm && req.method === 'POST') return await clientAct(req, cm[1]);
    const om = path.match(/^commission\/(rec[A-Za-z0-9]{14})\/act$/);
    if (om && req.method === 'POST') return await commAct(req, om[1]);
    const tm = path.match(/^tours\/(rec[A-Za-z0-9]{14})\/act$/);
    if (tm && req.method === 'POST') return await tourAct(req, tm[1]);
    const xm = path.match(/^texts\/(rec[A-Za-z0-9]{14})\/act$/);
    if (xm && req.method === 'POST') return await textAct(req, xm[1]);
    const mm = path.match(/^matches\/(rec[A-Za-z0-9]{14})\/act$/);
    if (mm && req.method === 'POST') return await matchAct(req, mm[1]);
    if (path === 'push/subscribe' && req.method === 'POST') return await subscribe(req);
    if (path === 'push/alert') return await lastAlert();
    if (path === 'push/test' && req.method === 'POST') return json(await send({ title: 'NashApts alerts are on', body: 'You’ll get a ping when a lead texts back and a tour list each morning.', url: '/app/' }));
    const m = path.match(/^leads\/(rec[A-Za-z0-9]{14})(\/act)?$/);
    if (m && !m[2] && req.method === 'GET') return await lead(m[1]);
    if (m && m[2] && req.method === 'POST') return await act(req, m[1]);
    return json({ error: 'not found' }, 404);
  } catch (e) {
    return json({ error: 'unavailable', detail: String((e && e.message) || '') }, 503);
  }
};

export const config = { path: '/api/app/*' };
