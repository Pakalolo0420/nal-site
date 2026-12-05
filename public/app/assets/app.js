// NashApts Dashboard app (nashapts.com/app), v1 Dec 4, 2026: My Day + Leads + lead card.
// Data comes only from /api/app/* (Netlify functions → Airtable). Nothing is stored in the browser except the sign-in cookie.
import { html, render, useState, useEffect, useMemo, useRef } from '/vendor/preact/htm-preact-standalone-3.1.1.js';

const AT = 'https://airtable.com/apptje1j6eTAYuPos/';
const PAGES = { searching: 'pagUhlZoqgcrjPrZW', tours: 'pagGmoSIrvOOhQelV', leased: 'pagPA6wL0Q7sAjXGK', clients: 'pagqYiWfr4hqIZIzd', pq: 'pag998hHpSM4yE4jw', todos: 'pagZUBmjv9di79av7', call: 'pagO5rYBIArwgtiD0', quickAdd: 'pag8qADNItblnRUg7' };
const STAGE_ORDER = ['New', 'Re-engaged', 'Reaching Out', 'Call Scheduled', 'Searching', 'Touring', 'Applied', 'Nurture', 'No stage'];
const CLOSED = ['Leased', 'Lost'];
const LOST = [
  { r: 'Ghosted' }, { r: 'No Longer Searching' }, { r: 'Denied' }, { r: 'Leased Private Rental', leased: true }, { r: 'Leased Non-Paying Apt', leased: true },
  { r: 'Disqualified', fit: true }, { r: 'Resource List Only', fit: true }, { r: 'Spam' }, { r: 'Duplicate' }, { r: 'Other', note: true },
];
const FIT = ['Recent eviction', 'Felony', 'Sex offense', 'Bankruptcy', 'Budget too low', 'Too many pets', 'Section 8 / voucher', 'Veteran', 'Outside area'];
const FOLLOW = [['Tomorrow', 1], ['3 days', 3], ['1 week', 7], ['2 weeks', 14], ['1 month', 30]];
const SEARCH_REVIEW_LINK = 'https://calendar.app.google/j7LZTjnJfCbvgJEq7';
const DEMO = location.hostname === 'localhost' && new URLSearchParams(location.search).has('demo');

// ---------- tiny router ----------
let setPathGlobal = () => {};
function go(to) {
  history.pushState(null, '', to);
  setPathGlobal(location.pathname + location.search);
  window.scrollTo(0, 0);
}
function Link(props) {
  const ext = props.href.startsWith('http') || props.href.startsWith('tel:') || props.href.startsWith('sms:');
  return html`<a class=${props.class} href=${props.href} onClick=${(e) => { if (ext || e.metaKey || e.ctrlKey) return; e.preventDefault(); go(props.href); }}>${props.children}</a>`;
}

// ---------- data ----------
let onSignedOut = () => {};
async function api(path, body) {
  if (DEMO) return demo(path, body);
  const r = await fetch('/api/app/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' } : { credentials: 'same-origin' });
  if (r.status === 401) { onSignedOut(); throw new Error('Signed out'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ? j.error + (j.detail ? ` (${j.detail})` : '') : `Error ${r.status}`);
  return j;
}
let listCache = null; // last lead list, for ‹ › on the card

// ---------- helpers ----------
const ctDate = (o = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + o * 86400000));
const fmtWhen = (iso) => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
const ten = (n) => String(n || '').replace(/\D/g, '').slice(-10);
const first = (name) => (name || '').trim().split(/\s+/)[0] || 'there';
const priority = (r) => [/Lost check back/, /Tour today/, /Texted back|Re-engaged/, /Call today/, /Needs a tour time/, /Log tour reaction/, /New today/, /Follow-up/, /SparkAPT/].findIndex((re) => re.test(r)) >>> 0;
function smsHref(number, body) {
  const t = ten(number);
  return t.length === 10 ? `sms:+1${t}?body=${encodeURIComponent(body || '')}` : '';
}
function ctLocalToIso(day, hm) {
  // day YYYY-MM-DD and hm HH:MM in Central time → ISO
  const guess = new Date(`${day}T${hm}:00Z`);
  const local = new Date(guess.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  const utc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() + (utc - local)).toISOString();
}

// ---------- shell ----------
function Header(props) {
  return html`<header class="hd">
    ${props.back && html`<button class="back" aria-label="Back" onClick=${() => (history.length > 1 ? history.back() : go('/app/leads'))}>‹</button>`}
    <div class="k">${props.kicker}</div>
    <h1>${props.title}</h1>
    <${Link} class="add" aria-label="Quick Add" href="/app/add">+</${Link}>
  </header>`;
}
function Tabs(props) {
  const p = props.path;
  const tab = (href, ic, label, on, badge) => html`<${Link} class=${'tab' + (on ? ' on' : '')} href=${href}><span class="ic" aria-hidden="true">${ic}</span>${label}${badge ? html`<span class="bd">${badge}</span>` : null}</${Link}>`;
  return html`<nav class="tabs" aria-label="Main">
    ${tab('/app/', '☀', 'My Day', p === '/app/' || p === '/app', 0)}
    ${tab('/app/leads', '◉', 'Leads', p.startsWith('/app/leads'), props.badge)}
    ${tab('/app/searching', '⌕', 'Searching', p.startsWith('/app/searching'), 0)}
    ${tab('/app/tours', '⌖', 'Tours', p.startsWith('/app/tours'), 0)}
    ${tab('/app/leased', '⚿', 'Leased', p.startsWith('/app/leased'), 0)}
    ${tab('/app/clients', '☆', 'Clients', p.startsWith('/app/clients'), 0)}
  </nav>`;
}
function Toast(props) {
  useEffect(() => { if (!props.text) return; const t = setTimeout(props.clear, 3500); return () => clearTimeout(t); }, [props.text]);
  return props.text ? html`<div class="toast" role="status">${props.text}</div>` : null;
}

// ---------- alerts (web push) ----------
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
async function pushOn(test) {
  const reg = await navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' });
  await navigator.serviceWorker.ready;
  const { vapid } = await fetch('/api/app/config').then((r) => r.json());
  let sub = await reg.pushManager.getSubscription();
  const same = sub && sub.options && sub.options.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === vapid;
  if (sub && !same) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(vapid) });
  await api('push/subscribe', { endpoint: sub.endpoint, device: (navigator.userAgentData && navigator.userAgentData.platform) || 'Phone' });
  if (test) await api('push/test', {});
}
function Alerts(props) {
  const [state, setState] = useState(pushOK() ? Notification.permission : 'na');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (state === 'granted') pushOn(false).catch(() => {}); }, []);
  if (state === 'granted') return html`<p class="clear" style="text-align:center;margin-top:18px"><button class="lnk" disabled=${busy} onClick=${async () => { setBusy(true); try { await pushOn(false); await api('push/test', {}); props.toast('Test alert sent. Lock your phone to see it.'); } catch (e) { props.toast('Test failed: ' + e.message); } setBusy(false); }}>Send a test alert</button></p>`;
  if (state !== 'default') return null;
  const on = async () => {
    setBusy(true);
    try {
      const p = await Notification.requestPermission();
      setState(p);
      if (p === 'granted') { await pushOn(true); props.toast('Alerts on. A test alert is on its way.'); }
    } catch (e) { props.toast('Couldn’t turn alerts on: ' + e.message); }
    setBusy(false);
  };
  return html`<div class="card alerts"><div><b>Turn on alerts</b><small>A ping when a lead texts back, plus your tours at 9 each morning.</small></div><button class="b p" disabled=${busy} onClick=${on}>${busy ? '…' : 'Turn on'}</button></div>`;
}

// ---------- My Day ----------
const WX = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog', 51: 'Drizzle', 53: 'Drizzle', 55: 'Drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Storms', 96: 'Storms', 99: 'Storms' };
function useWeather() {
  const [w, setW] = useState('');
  useEffect(() => {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=36.16&longitude=-86.78&current=temperature_2m,weather_code&temperature_unit=fahrenheit&timezone=America%2FChicago')
      .then((r) => r.json()).then((j) => { const c = j.current; if (c) setW(`${Math.round(c.temperature_2m)}°, ${WX[c.weather_code] || 'Fair'}`); }).catch(() => {});
  }, []);
  return w;
}
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'them';
function remind(n) {
  const f = firstName(n.name); const r = n.reason || '';
  if (/Texted back|Re-engaged/.test(r)) return `Text ${f} back`;
  if (/Call today/.test(r)) return `Call ${f}`;
  if (/New today/.test(r)) return `Text ${f} (new lead)`;
  if (/Needs a tour time/.test(r)) return `Set ${f}'s tour time`;
  if (/Log tour reaction/.test(r)) return `Log ${f}'s tour`;
  if (/Tour today/.test(r)) return `Tour with ${f} today`;
  if (/Lost check back/.test(r)) return `Check back with ${f}`;
  if (/SparkAPT/.test(r)) return `Review ${f}'s list`;
  return `Follow up with ${f}`;
}
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
function MyDay(props) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const wx = useWeather();
  useEffect(() => { api('day').then((x) => { setD(x); props.setBadge(x.reply + x.follow); }).catch((e) => setErr(e.message)); }, []);
  const hr = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false })) % 24;
  const hello = hr < 12 ? 'Good morning, Andres' : hr < 17 ? 'Good afternoon, Andres' : 'Good evening, Andres';
  const date = new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric' });
  const head = html`<header class="hd home"><div class="k">${hello}</div><h1>My Day</h1><div class="ln">${date}${wx ? ` · ${wx}` : ''}</div>
    <${Link} class="add" aria-label="Quick Add" href="/app/add">+</${Link}></header>`;
  if (err) return html`${head}<main><div class="err">${err}</div></main>`;
  if (!d) return html`${head}<main><div class="empty">Loading today…</div></main>`;
  const tours = (d.tourList || []).map((t) => `${t.community}${t.time ? ' ' + t.time : ''}`).join(' · ');
  const flow = [
    { k: 'reply', l: 'Replies waiting', n: d.reply, w: 'New, texted back, re-engaged', href: '/app/leads?v=today' },
    { k: 'follow', l: 'Follow-ups and calls due', n: d.follow, w: 'Leads waiting on me', href: '/app/leads?v=today' },
    { k: 'tag', l: 'Marketplace leads to tag', n: d.tag, w: 'Tag each one to its post', href: '/app/leads?v=today' },
    { k: 'lists', l: 'Lists to approve', n: d.lists, w: 'Searching', href: '/app/searching' },
    { k: 'tours', l: d.tourSends ? `Tours today · ${d.tourSends} request${d.tourSends === 1 ? '' : 's'} to send` : 'Tours today', n: d.toursToday + d.tourSends, w: tours || 'Tours', href: '/app/tours' },
    { k: 'post', l: 'Post-tour texts', n: d.postTour, w: 'Tours', href: '/app/tours' },
    { k: 'applied', l: 'Applications out', n: d.applied, w: 'Mark Leased ✓ when approved', href: '/app/leased' },
    { k: 'texts', l: 'Client texts to send', n: d.clientTexts, w: 'Clients', href: '/app/clients' },
  ];
  const biz = [
    { k: 'review', l: 'Posts to review', n: d.review, w: 'Post Queue', href: '/app/posts' },
    { k: 'publish', l: 'Posts to publish', n: d.publish, w: 'Post Queue', href: '/app/posts' },
  ];
  const left = flow.concat(biz).reduce((s, x) => s + x.n, 0);
  // progress: compare against the first count seen today (kept on this phone only)
  let start = left;
  try { const k = 'nal-start-' + d.today; const v = localStorage.getItem(k); if (v === null || Number(v) < left) localStorage.setItem(k, String(left)); else start = Number(v); } catch (e) {}
  const doneN = Math.max(0, start - left);
  const pct = start ? Math.round((doneN / start) * 100) : 100;
  const days = new Set(d.runs.map((r) => r.date));
  const prev = (s) => { let t = new Date(s + 'T12:00:00Z').getTime(); do { t -= 86400000; } while ([0, 6].includes(new Date(t).getUTCDay())); return new Date(t).toISOString().slice(0, 10); };
  let streak = 0; let x = days.has(d.today) ? d.today : prev(d.today);
  while (days.has(x)) { streak++; x = prev(x); }
  const group = (title, items, extra) => {
    const live = items.filter((i) => i.n > 0);
    const clear = items.filter((i) => i.n === 0);
    return html`<section class="sec"><h3>${title}</h3>
      ${live.map((i) => html`<${Link} class="count" href=${i.href}><span class="n">${i.n}</span><span class="l"><b>${i.l}</b><small>${i.w}</small></span><span class="ar">›</span></${Link}>`)}
      ${extra}
      ${clear.length ? html`<p class="clear">All clear: ${clear.map((i) => i.l.toLowerCase()).join(', ')}</p>` : null}
    </section>`;
  };
  const n = d.next;
  return html`${head}<main>
    <div class="ring"><div class="rg" style=${`background:conic-gradient(var(--brass) ${pct * 3.6}deg, rgba(245,240,232,.1) 0)`}><i>${doneN}/${start}</i></div>
      <div class="t">${left ? `${left} thing${left === 1 ? '' : 's'} left` : 'All done ✓'}<small>${streak ? `${streak}-day streak` : 'Start a streak today'}</small></div></div>

    ${group('Lead flow', flow)}
    ${group('Business', biz, html`<${Link} class="count" href="/app/communities"><span class="n">⌂</span><span class="l"><b>Communities</b><small>Search, specials, fees, floor plans, leasing office</small></span><span class="ar">›</span></${Link}><${Link} class="count" href="/app/todos"><span class="n">›</span><span class="l"><b>Business to-dos</b><small>Errands, posts to check, sign-ups, emails</small></span><span class="ar">›</span></${Link}>`)}
    ${n ? html`<${Link} class="nextup" href=${'/app/leads/' + n.id}><span class="av">${initials(n.name)}</span><span class="w"><span class="k">NEXT UP</span><b>${remind(n)}</b><small>${n.lastReply && /Texted back|Re-engaged/.test(n.reason) ? `"${n.lastReply}"` : n.reason}</small></span><span class="ar">›</span></${Link}>` : null}
    <${Alerts} toast=${props.toast} />
  </main>`;
}

// ---------- Leads extras ----------
function LeadExtras(props) {
  const [d, setD] = useState(null); const [pick, setPick] = useState(''); const [busy, setBusy] = useState(false); const [ask, setAsk] = useState('');
  const load = () => api('leads/extras').then(setD).catch(() => {});
  useEffect(load, []);
  const run = async (fn) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); await load(); props.reload && props.reload(); } catch (e) { props.toast(e.message); } setBusy(false); };
  if (!d || (!d.untagged.length && !d.blocked.length)) return null;
  return html`<div>
    ${d.untagged.length > 0 && html`<section class="sec" style="margin-top:0"><h3>Tag Marketplace leads (${d.untagged.length})</h3>
      ${d.untagged.map((l) => html`<div class="card" style="margin-bottom:6px;padding:10px 14px"><button class="lnk" style="color:var(--cream);text-decoration:none;font-size:14px;width:100%;text-align:left" onClick=${() => setPick(pick === l.id ? '' : l.id)}><b>${l.name}</b> <span class="meta"> · ${shortDay(l.created)} · pick the post they came from ${pick === l.id ? '▾' : '▸'}</span></button>
        ${pick === l.id && html`<div class="btns" style="margin-top:6px">${!d.posts.length ? html`<span class="meta">No live or drafted Marketplace posts.</span>` : d.posts.map((p) => html`<button class="b" style="text-align:left;min-height:40px;font-size:13px" disabled=${busy} onClick=${() => { setPick(''); run(() => api(`leads/${l.id}/act`, { action: 'fromPost', postId: p.id })); }}>${p.title}</button>`)}</div>`}</div>`)}</section>`}
    ${d.blocked.length > 0 && html`<section class="sec"><h3>Blocked website messages (${d.blocked.length})</h3>
      ${d.blocked.map((b) => html`<div class="card" style="margin-bottom:6px"><b>${b.name || '(no name)'}</b><div class="meta" style="overflow-wrap:anywhere">${[b.email, b.phone, b.got].filter(Boolean).join(' · ')}</div>
        ${b.why && html`<div class="meta" style="color:#F0B4B4">Held because: ${b.why}</div>`}${b.msg && html`<div class="reply">${b.msg}</div>`}
        <div class="btns">${ask === b.id ? html`<button class="b p" disabled=${busy} onClick=${() => { setAsk(''); run(() => api(`blocked/${b.id}/act`, { do: 'real' })); }}>Yes, add to Leads</button><button class="b" onClick=${() => setAsk('')}>Cancel</button>`
          : html`<button class="b p" onClick=${() => setAsk(b.id)}>Real lead</button><button class="b" disabled=${busy} onClick=${() => run(() => api(`blocked/${b.id}/act`, { do: 'not' }))}>Not a lead</button>`}</div></div>`)}</section>`}
  </div>`;
}

// ---------- Leads list ----------
function Leads(props) {
  const params = new URLSearchParams(location.search);
  const [mode, setMode] = useState(params.get('v') === 'all' ? 'all' : 'today');
  const [stage, setStage] = useState('');
  const [leads, setLeads] = useState(listCache?.all || null);
  const [err, setErr] = useState('');
  useEffect(() => { api('leads').then((x) => { setLeads(x.leads); }).catch((e) => setErr(e.message)); }, []);
  const active = useMemo(() => (leads || []).filter((r) => !CLOSED.includes(r.stage)), [leads]);
  const counts = useMemo(() => { const c = {}; active.forEach((r) => { const s = r.stage || 'No stage'; c[s] = (c[s] || 0) + 1; }); return c; }, [active]);
  const list = useMemo(() => {
    if (!leads) return [];
    if (mode === 'all') {
      return active.filter((r) => (stage ? (r.stage || 'No stage') === stage : r.stage !== 'Nurture'))
        .sort((a, b) => STAGE_ORDER.indexOf(a.stage || 'No stage') - STAGE_ORDER.indexOf(b.stage || 'No stage') || b.days - a.days || a.name.localeCompare(b.name));
    }
    return leads.filter((r) => r.reason).sort((a, b) => priority(a.reason) - priority(b.reason) || a.name.localeCompare(b.name));
  }, [leads, mode, stage]);
  useEffect(() => { if (leads) { listCache = { all: leads, ids: list.map((r) => r.id) }; props.setBadge(leads.filter((r) => r.reason).length); } }, [list]);
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    <div class="seg">
      <button class=${mode === 'today' ? 'on' : ''} onClick=${() => { setMode('today'); history.replaceState(null, '', '/app/leads?v=today'); }}>Waiting on me ${leads ? leads.filter((r) => r.reason).length : ''}</button>
      <button class=${mode === 'all' ? 'on' : ''} onClick=${() => { setMode('all'); history.replaceState(null, '', '/app/leads?v=all'); }}>All active ${leads ? active.length : ''}</button>
    </div>
    ${mode === 'all' && html`<div class="chips">
      <button class=${'chip' + (!stage ? ' on' : '')} onClick=${() => setStage('')}>All</button>
      ${STAGE_ORDER.filter((s) => counts[s]).map((s) => html`<button class=${'chip' + (stage === s ? ' on' : '')} onClick=${() => setStage(stage === s ? '' : s)}>${s} ${counts[s]}</button>`)}
    </div>`}
    ${mode === 'today' && html`<${LeadExtras} toast=${props.toast} reload=${() => api('leads').then((x) => setLeads(x.leads)).catch(() => {})} />`}
    ${!leads && !err ? html`<div class="empty">Loading leads…</div>` : null}
    ${leads && !list.length ? html`<div class="empty">${mode === 'today' ? 'Nobody is waiting on you. Nice.' : 'No active leads here.'}</div>` : null}
    ${list.map((r) => html`<${Link} class="row" href=${'/app/leads/' + r.id}>
      <div style="min-width:0"><div class="nm">${r.name}</div><div class="rs">${mode === 'today' ? r.reason : r.stage || 'No stage'}${r.followUp ? ` · follow up ${r.followUp.slice(5).replace('-', '/')}` : ''}</div></div>
      <span class=${'d' + (mode === 'all' && r.days >= 3 ? ' stale' : '')}>${r.days}d ›</span>
    </${Link}>`)}
    <${Link} class="next" href="/app/searching"><span>Next: Searching</span><span>›</span></${Link}>
  </main>`;
}

// ---------- Searching (stage 2) ----------
const shortDay = (iso) => { if (!iso) return ''; const [y, mo, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, mo - 1, d, 12)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }); };
function Searching(props) {
  const [leads, setLeads] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState({ id: '', what: '' });
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [notes, setNotes] = useState([]);
  const load = () => api('searching').then((x) => { setLeads(x.leads); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const toggle = (id, what) => { setConfirm(''); setOpen(open.id === id && open.what === what ? { id: '', what: '' } : { id, what }); };
  const run = async (fn, after) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); if (after) after(); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  const flip = (l, u) => {
    setLeads(leads.map((x) => (x.id !== l.id ? x : { ...x, units: x.units.map((y) => (y.id === u.id ? { ...y, include: !u.include } : y)) })));
    api(`matches/${u.id}/act`, { action: 'include', on: !u.include }).catch((e) => { setErr(e.message); load(); });
  };
  const card = (l) => {
    const f = first(l.name);
    const on = l.units.filter((u) => u.include).sort((a, b) => a.rent - b.rent);
    const off = l.units.filter((u) => !u.include).sort((a, b) => a.rent - b.rent);
    const is = (w) => open.id === l.id && open.what === w;
    const tel = String(l.number || '').replace(/[^0-9+]/g, '');
    const review = `Hey ${f}, it's Andres. Here's the link to grab a time once you've had a chance to check in on your end. We'll go over and rank your apartment options together: ${SEARCH_REVIEW_LINK}`;
    const sms = smsHref(l.number, review);
    const unit = (u) => html`<div class=${'unit' + (u.include ? ' on' : '')} key=${u.id}>
      <div class="u1"><div class="w"><b>${u.community}</b> ${u.unit ? html`<span class="meta">#${u.unit}</span>` : null}
        <div class="meta">${[u.rent ? `$${u.rent.toLocaleString()}/mo` : '', u.sqft ? `${u.sqft} sq ft` : '', u.plan, u.avail ? `Avail ${shortDay(u.avail)}` : ''].filter(Boolean).join(' · ')}</div>
        <div class="meta">${u.area}${u.skipped ? html` <span class="pill br">Search skipped it</span>` : null}${u.commission ? html` <span class="pill">💲 ${u.commission}</span>` : null}</div></div>
        <button class=${'b' + (u.include ? ' on' : '')} aria-pressed=${u.include} onClick=${() => flip(l, u)}>${u.include ? '♥ On list' : '+ Add'}</button></div>
      ${(u.notes || u.link) && html`<div class="u2">${u.notes ? html`<button class="lnk" onClick=${() => setNotes(notes.includes(u.id) ? notes.filter((x) => x !== u.id) : notes.concat(u.id))}>${notes.includes(u.id) ? '▾ Notes' : '▸ Notes'}</button>` : null}${u.link ? html`<a class="lnk" href=${u.link} target="_blank" rel="noreferrer">SparkAPT ↗</a>` : null}</div>`}
      ${notes.includes(u.id) && html`<div class="meta" style="white-space:pre-wrap;margin-top:4px">${u.notes}</div>`}
    </div>`;
    return html`<div class="card" style="margin-bottom:10px" key=${l.id}>
      <${Link} class="nm" href=${'/app/leads/' + l.id}>${l.name} ›</${Link}>
      ${l.summary && html`<div class="meta">${l.summary}</div>`}
      <div style="margin-top:8px">${l.ready ? html`<span class="pill g">List ready · ${on.length} on it</span>` : html`<span class="pill">${l.spark || 'No SparkAPT search yet'}</span>`}${l.tours.length ? html`<span class="pill br">${l.tours.length} tour${l.tours.length === 1 ? '' : 's'} started</span>` : null}${l.followUp ? html`<span class="pill">Follow up ${String(l.followUp).slice(5, 10).replace('-', '/')}</span>` : null}</div>
      <div class="btns" style="margin-top:8px">
        ${l.ready && html`<button class=${'b' + (is('list') ? ' on' : ' p')} onClick=${() => toggle(l.id, 'list')}>Review list</button>`}
        ${l.tourable.length > 0 && html`<button class=${'b' + (is('tour') ? ' on' : '')} onClick=${() => toggle(l.id, 'tour')}>Book tour</button>`}
        <button class=${'b' + (is('review') ? ' on' : '')} onClick=${() => toggle(l.id, 'review')}>Review link</button>
        ${tel && html`<a class="b" href=${'tel:' + tel}>Call</a>`}
      </div>
      ${is('list') && html`<div class="sec"><h3>List to send · ${on.length} of ${l.units.length}</h3>
        <p class="meta" style="margin:0 2px 8px">Units on the list go to ${f}. Tap ♥ to take one off or + to add it back.</p>
        ${on.map(unit)}
        ${off.length ? html`<h3 style="margin-top:12px">Not on the list (${off.length})</h3>${off.map(unit)}` : null}
        <div class="btns" style="margin-top:10px">${confirm !== l.id
          ? html`<button class="b p" disabled=${busy || !on.length} onClick=${() => setConfirm(l.id)}>Send ${on.length} unit${on.length === 1 ? '' : 's'} to ${f}</button>`
          : html`<button class="b p" disabled=${busy} onClick=${() => run(() => api(`leads/${l.id}/act`, { action: 'sendList', n: on.length }), () => { setConfirm(''); setOpen({ id: '', what: '' }); })}>Yes, send ${on.length}</button><button class="b" onClick=${() => setConfirm('')}>Cancel</button>`}</div>
        ${confirm === l.id && html`<p class="meta">Sends in SparkAPT right away (about 2–4 min, from Minilolo). If Minilolo is off, the 2-hourly job sends it.</p>`}
      </div>`}
      ${is('tour') && html`<div class="sec"><p class="meta" style="margin:0 2px 8px">Communities ${f} loved or liked. One tap starts the tour; set the time on Tours.</p>
        <div class="btns">${l.tourable.map((t) => html`<button class="b" disabled=${busy} onClick=${() => run(() => api(`matches/${t.id}/act`, { action: 'tour' }))}>+ ${t.community}</button>`)}</div></div>`}
      ${is('review') && html`<div class="sec"><div class="reply">${review}</div>
        <div class="btns">${sms ? html`<a class="b p" href=${sms} onClick=${() => setTimeout(() => run(() => api(`leads/${l.id}/act`, { action: 'reviewSent' }), () => setOpen({ id: '', what: '' })), 600)}>Open in Messages</a>` : html`<span class="meta">No 10-digit number on file.</span>`}<button class="b" onClick=${() => toggle(l.id, 'review')}>Cancel</button></div></div>`}
      ${l.tours.length > 0 && html`<a class="meta" style="display:block;margin-top:8px;text-decoration:underline" href="/app/tours" onClick=${(e) => { e.preventDefault(); go('/app/tours'); }}>Tours: ${l.tours.join(', ')} · set times on Tours ›</a>`}
    </div>`;
  };
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    ${!leads && !err ? html`<div class="empty">Loading searches…</div>` : null}
    ${leads && html`<section class="sec"><h3>Leads searching (${leads.length})</h3>
      ${!leads.length ? html`<div class="empty">No one is searching right now. Leads land here when you tap Searching on a lead.</div>` : leads.map(card)}</section>`}
    <${Link} class="next" href="/app/tours"><span>Next: Tours</span><span>›</span></${Link}>
  </main>`;
}

// ---------- Tours (stage 3) ----------
const TIMES = []; for (let h = 8; h <= 19; h++) { TIMES.push(`${String(h).padStart(2, '0')}:00`); TIMES.push(`${String(h).padStart(2, '0')}:30`); }
const tLabel = (hm) => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'a' : 'p'}`; };
function WhenPicker(props) {
  const days = useMemo(() => Array.from({ length: 8 }, (_, i) => ({ key: ctDate(i), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(Date.now() + i * 86400000).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'numeric', day: 'numeric' }) })), []);
  const [day, setDay] = useState(''); const [tm, setTm] = useState('');
  return html`<div style="margin-top:8px">
    <div class="chips">${days.map((d) => html`<button class=${'chip' + (day === d.key ? ' on' : '')} onClick=${() => setDay(d.key)}>${d.label}</button>`)}</div>
    <div class="chips">${TIMES.map((t) => html`<button class=${'chip' + (tm === t ? ' on' : '')} onClick=${() => setTm(t)}>${tLabel(t)}</button>`)}</div>
    <button class="b p" disabled=${!day || !tm || props.busy} onClick=${() => props.onPick(ctLocalToIso(day, tm))}>${day && tm ? `${props.label}: ${days.find((d) => d.key === day).label} ${tLabel(tm)}` : 'Pick a day and time'}</button>
  </div>`;
}
function TourRow(props) {
  const t = props.t;
  const [why, setWhy] = useState(t.why);
  useEffect(() => { if (why === t.why) return; const h = setTimeout(() => props.act(t.id, { action: 'why', text: why }, true), 900); return () => clearTimeout(h); }, [why]);
  return html`<div class="unit on" style="opacity:1">
    <div class="u1"><div class="w"><b>${t.community}</b>${t.units ? html` <span class="meta">${t.units} unit${t.units === 1 ? '' : 's'}</span>` : null}</div><span class="meta">${t.status}</span></div>
    ${!t.time ? html`<${WhenPicker} label="Set tour and draft email" busy=${props.busy} onPick=${(iso) => props.act(t.id, { action: 'time', iso })} />` : html`<div class="meta" style="margin-top:4px">${t.when}</div>`}
    ${t.time && t.past && html`<div style="margin-top:8px"><div class="btns">${['Loved it', 'Maybe', 'Not for me'].map((r) => html`<button class=${'b' + (t.reaction === r ? ' on' : '')} disabled=${props.busy} onClick=${() => props.act(t.id, { action: 'react', r })}>${r}</button>`)}</div>
      <input type="text" style="margin-top:8px" placeholder="Why, in a few words" value=${why} onInput=${(e) => setWhy(e.target.value)} /></div>`}
  </div>`;
}
function TextCard(props) {
  const x = props.x;
  const [v, setV] = useState(x.message); const [skip, setSkip] = useState(false);
  const noPhone = String(x.phone).replace(/\D/g, '').length < 10;
  return html`<div class="card" style="margin-bottom:10px">
    <div class="nm" style="font-size:15px;font-weight:600">${x.title}</div>
    <div class="meta" style="margin-bottom:8px">${x.kind} · drafted ${x.drafted}${noPhone ? ' · no phone on file' : ''}</div>
    <textarea value=${v} onInput=${(e) => setV(e.target.value)}></textarea>
    <div class="btns" style="margin-top:8px">${skip
      ? html`<span class="meta" style="align-self:center">Skip this text? It won't be drafted again.</span><button class="b x" disabled=${props.busy} onClick=${() => props.run(() => api(`texts/${x.id}/act`, { action: 'skip' }))}>Yes, skip</button><button class="b" onClick=${() => setSkip(false)}>Cancel</button>`
      : html`<button class="b p" disabled=${props.busy || noPhone || !v.trim()} onClick=${() => props.run(() => api(`texts/${x.id}/act`, { action: 'send', message: v }))}>Send</button><button class="b" disabled=${props.busy} onClick=${() => setSkip(true)}>Skip</button>${props.extra || null}`}</div>
    ${props.below || null}
  </div>`;
}
function Tours(props) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [late, setLate] = useState(null); const [confirm, setConfirm] = useState(''); const [prevw, setPrevw] = useState('');
  const [apply, setApply] = useState({ id: '', link: '', pick: '' });
  const load = () => api('tours').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const run = async (fn, quiet) => { if (!quiet) setBusy(true); try { const r = await fn(); if (!quiet) props.toast(r.said || 'Saved'); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  const act = (id, body, quiet) => run(() => api(`tours/${id}/act`, body), quiet);
  useEffect(() => {
    if (!late) return;
    if (late.left <= 0) { const l = late; setLate(null); act(l.id, { action: 'late', mins: l.mins }); return; }
    const h = setTimeout(() => setLate((c) => (c && c.id === late.id ? { ...c, left: c.left - 1 } : c)), 1000);
    return () => clearTimeout(h);
  }, [late]);
  if (!d) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading tours…</div>`}</main>`;
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    ${d.today.length > 0 && html`<section class="sec"><h3>Today's tours (${d.today.length})</h3>
      <p class="meta" style="margin:0 2px 8px">Running late? One tap emails the community from nashapartments, in the tour-request thread. 5 seconds to undo.</p>
      ${d.today.map((t) => html`<div class="card" style="margin-bottom:8px"><b>${t.time} · ${t.community}</b><div class="meta">${t.who}${t.hasEmail ? '' : ' · no community email on file'}</div>
        <div class="btns" style="margin-top:8px">${late && late.id === t.id
          ? html`<span class="meta" style="align-self:center">Emailing "${late.mins} min late" in ${late.left}s…</span><button class="b p" onClick=${() => setLate(null)}>Undo</button>`
          : [5, 10, 15, 20].map((m) => html`<button class="b" disabled=${busy || !t.hasEmail || !!late} onClick=${() => setLate({ id: t.id, mins: m, left: 5 })}>+${m} min</button>`)}</div></div>`)}</section>`}
    ${d.sends.length > 0 && html`<section class="sec"><h3>Tour requests to send (${d.sends.length})</h3>
      <p class="meta" style="margin:0 2px 8px">Each one is in nashapartments Drafts with the guest card and your signature.</p>
      ${d.sends.map((t) => html`<div class="card" style="margin-bottom:8px"><b>${t.community}</b><div class="meta">${t.who} · ${t.when}${t.email ? ` · to ${t.email}` : ''}</div>
        ${prevw === t.id && html`<div class="reply">${t.preview || 'No copy saved for this draft. It is in nashapartments Drafts.'}</div>`}
        <div class="btns" style="margin-top:8px">${confirm === t.id
          ? html`<button class="b p" disabled=${busy} onClick=${() => { setConfirm(''); act(t.id, { action: 'send' }); }}>Yes, send to ${t.community}</button><button class="b" onClick=${() => setConfirm('')}>Not yet</button>`
          : html`<button class="b p" disabled=${busy} onClick=${() => setConfirm(t.id)}>Send</button><button class="b" onClick=${() => setPrevw(prevw === t.id ? '' : t.id)}>${prevw === t.id ? 'Hide email' : 'Preview'}</button><button class="b" disabled=${busy} onClick=${() => act(t.id, { action: 'alreadySent' })}>Already sent</button>`}</div></div>`)}</section>`}
    <section class="sec"><h3>Touring (${d.touring.length})</h3>
      ${!d.touring.length ? html`<div class="empty">No one is touring. Start a tour from Searching (Book tour).</div>` : null}
      ${d.touring.map((l) => {
        const tel = String(l.number || '').replace(/[^0-9+]/g, '');
        const open = apply.id === l.id;
        const pick = l.choices.find((c) => c.id === apply.pick);
        return html`<div class="card" style="margin-bottom:10px" key=${l.id}>
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><${Link} class="nm" href=${'/app/leads/' + l.id}>${l.name} ›</${Link}><span class="pill br">${l.stage || 'No stage'}</span></div>
          ${l.summary && html`<div class="meta">${l.summary}</div>`}
          <div style="margin-top:8px">${l.tours.map((t) => html`<${TourRow} key=${t.id} t=${t} busy=${busy} act=${act} />`)}</div>
          <div class="btns" style="margin-top:8px"><button class=${'b' + (open ? ' on' : ' p')} onClick=${() => setApply(open ? { id: '', link: '', pick: '' } : { id: l.id, link: '', pick: '' })}>Applied →</button>${tel && html`<a class="b" href=${'tel:' + tel}>Call</a>`}</div>
          ${open && html`<div style="margin-top:10px"><input type="text" placeholder="Application link (optional)" value=${apply.link} onInput=${(e) => setApply({ ...apply, link: e.target.value })} />
            <p class="meta">Which unit did ${first(l.name)} apply for?</p>
            <div class="btns">${!l.choices.length ? html`<span class="meta">No toured or loved units on file. Set Applying Unit from Quick Add or the record.</span>` : l.choices.map((c) => html`<button class=${'b' + (apply.pick === c.id ? ' on' : '')} onClick=${() => setApply({ ...apply, pick: c.id })}>${c.label}</button>`)}</div>
            ${pick && html`<div class="btns" style="margin-top:8px"><button class="b p" disabled=${busy} onClick=${() => { const a = apply; setApply({ id: '', link: '', pick: '' }); run(() => api(`leads/${l.id}/act`, { action: 'applied', matchId: a.pick, link: a.link })); }}>Yes, applied at ${pick.label.split(' #')[0]}</button><button class="b" onClick=${() => setApply({ ...apply, pick: '' })}>Cancel</button></div>`}
          </div>`}
        </div>`;
      })}
    </section>
    ${d.post.length > 0 && html`<section class="sec"><h3>Post-tour texts (${d.post.length})</h3>${d.post.map((x) => html`<${TextCard} key=${x.id} x=${x} busy=${busy} run=${run} />`)}</section>`}
    <${Link} class="next" href="/app/leased"><span>Next: Leased</span><span>›</span></${Link}>
  </main>`;
}

// ---------- Leased (stage 4) ----------
const TERMS = [6, 9, 12, 13, 15];
function LeaseForm(props) {
  const c = props.c;
  const [v, setV] = useState({ signed: c.signed, moveIn: c.moveIn, unit: c.unit, rate: String(c.rate ?? ''), term: String(c.term ?? '') });
  const changed = {};
  if (v.signed && v.signed !== c.signed) changed.signed = v.signed;
  if (v.moveIn && v.moveIn !== c.moveIn) changed.moveIn = v.moveIn;
  if (v.unit.trim() && v.unit.trim() !== c.unitSaved) changed.unit = v.unit.trim();
  if (Number(v.rate) && Number(v.rate) !== Number(c.rateSaved)) changed.rate = Number(v.rate);
  if (Number(v.term) && Number(v.term) !== Number(c.term)) changed.term = Number(v.term);
  const n = Object.keys(changed).length;
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  return html`<div class="card" style="margin-bottom:10px">
    <div class="nm" style="font-size:15px;font-weight:600">${c.name}</div>
    <div class="meta">${c.community || 'No community yet'}${c.gaps.length ? ` · missing ${c.gaps.join(', ')}` : ' · details complete'}</div>
    <div class="two" style="margin-top:8px"><label class="meta">Lease signed<input type="date" value=${v.signed} onInput=${set('signed')} /></label><label class="meta">Move-in<input type="date" value=${v.moveIn} onInput=${set('moveIn')} /></label></div>
    <div class="two" style="margin-top:8px"><label class="meta">Unit #<input type="text" value=${v.unit} onInput=${set('unit')} /></label><label class="meta">Rent $/mo<input type="text" inputmode="numeric" value=${v.rate} onInput=${(e) => setV({ ...v, rate: e.target.value.replace(/[^0-9.]/g, '') })} /></label></div>
    <div class="meta" style="margin-top:8px">Term (months)</div>
    <div class="chips">${TERMS.map((t) => html`<button class=${'chip' + (v.term === String(t) ? ' on' : '')} onClick=${() => setV({ ...v, term: String(t) })}>${t}</button>`)}<input type="text" inputmode="numeric" placeholder="other" style="width:80px;min-height:36px" value=${TERMS.includes(Number(v.term)) ? '' : v.term} onInput=${(e) => setV({ ...v, term: e.target.value.replace(/[^0-9]/g, '') })} /></div>
    <div class="btns" style="margin-top:8px"><button class="b p" disabled=${props.busy || !n} onClick=${() => props.run(() => api(`clients/${c.id}/act`, { action: 'lease', ...changed }))}>${n ? `Save ${n} change${n > 1 ? 's' : ''}` : 'Save'}</button>
      ${!c.gaps.length && !c.ambivo && html`<button class="b" disabled=${props.busy} onClick=${() => props.run(() => api(`clients/${c.id}/act`, { action: 'ambivo' }))}>✓ Entered in Ambivo</button>`}</div>
  </div>`;
}
function Leased(props) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(''); const [q, setQ] = useState({});
  const load = () => api('leased').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const run = async (fn) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  if (!d) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading…</div>`}</main>`;
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    <section class="sec"><h3>Applied (${d.applied.length})</h3>
      ${!d.applied.length ? html`<div class="empty">No applications out. Mark one with Applied → on Tours.</div>` : null}
      ${d.applied.map((r) => {
        const tel = String(r.number || '').replace(/[^0-9+]/g, '');
        const u = r.units[0];
        return html`<div class="card" style="margin-bottom:10px" key=${r.id}>
          <${Link} class="nm" href=${'/app/leads/' + r.id}>${r.name} ›</${Link}>
          <div style="margin-top:6px"><span class="pill br">${r.units.length ? r.units.map((x) => x.name).join(', ') : 'Unit not set'}</span>${r.link && html`<a class="lnk" href=${r.link} target="_blank" rel="noreferrer">Application ↗</a>`}</div>
          <div class="btns" style="margin-top:8px">${ask === r.id
            ? html`<span class="meta" style="align-self:center">Approved and leased${u ? ` at ${u.name}` : ''}?</span><button class="b p" disabled=${busy} onClick=${() => { setAsk(''); run(() => api(`leads/${r.id}/act`, { action: 'leased' })); }}>Yes, leased</button><button class="b" onClick=${() => setAsk('')}>Cancel</button>`
            : html`<button class="b p" disabled=${busy} onClick=${() => setAsk(r.id)}>Leased ✓</button><button class="b" disabled=${busy} onClick=${() => run(() => api(`leads/${r.id}/act`, { action: 'notApproved' }))}>Not approved → Searching</button>${tel && html`<a class="b" href=${'tel:' + tel}>Call</a>`}`}</div>
        </div>`;
      })}
    </section>
    ${d.fill.length > 0 && html`<section class="sec"><h3>Lease details to fill (${d.fill.length})</h3>
      <p class="meta" style="margin:0 2px 8px">New clients from the last 120 days. Unit and rent come prefilled from the leased unit. Then tick Entered in Ambivo.</p>
      ${d.fill.map((c) => html`<${LeaseForm} key=${c.id} c=${c} busy=${busy} run=${run} />`)}</section>`}
    ${d.comms.length > 0 && html`<section class="sec"><h3>Invoices and payouts to match (${d.comms.length})</h3>
      ${d.comms.map((x) => {
        const t = (q[x.id] || '').toLowerCase().trim();
        const hits = t.length >= 2 ? d.clients.filter((c) => c.name.toLowerCase().includes(t)).slice(0, 6) : [];
        return html`<div class="card" style="margin-bottom:8px" key=${x.id}><b>${x.title}</b><div class="meta">${x.sub}</div>
          <input type="text" style="margin-top:8px" placeholder="Type the client's name" value=${q[x.id] || ''} onInput=${(e) => setQ({ ...q, [x.id]: e.target.value })} />
          ${hits.length > 0 && html`<div class="btns" style="margin-top:8px">${hits.map((c) => html`<button class="b" disabled=${busy} onClick=${() => run(() => api(`commission/${x.id}/act`, { clientId: c.id }))}>${c.name}</button>`)}</div>`}</div>`;
      })}</section>`}
    <${Link} class="next" href="/app/clients"><span>Next: Clients</span><span>›</span></${Link}>
  </main>`;
}

// ---------- Clients (stage 5) ----------
const ClientInfo = (c) => html`<div class="reply" style="margin-top:8px">${[c.community && `Community: ${c.community}`, c.unit && `Unit: ${c.unit}`, c.moveIn && `Move-in: ${c.moveIn}`, c.end && `Lease ends: ${c.end}`].filter(Boolean).join('\n') || 'No lease details yet.'}</div>`;
function Clients(props) {
  const [mode, setMode] = useState(new URLSearchParams(location.search).get('v') === 'all' ? 'all' : 'today');
  const seg = html`<div class="seg"><button class=${mode === 'today' ? 'on' : ''} onClick=${() => { setMode('today'); history.replaceState(null, '', '/app/clients'); }}>Today</button><button class=${mode === 'all' ? 'on' : ''} onClick=${() => { setMode('all'); history.replaceState(null, '', '/app/clients?v=all'); }}>All clients</button></div>`;
  if (mode === 'all') return html`<main>${seg}<${ClientList} /></main>`;
  return html`<${ClientsToday} toast=${props.toast} seg=${seg} />`;
}
function ClientsToday(props) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(''); const [q, setQ] = useState({}); const [hits, setHits] = useState({});
  const load = () => api('clients').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const run = async (fn) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  const search = (id, v) => { setQ({ ...q, [id]: v }); if (v.trim().length >= 2) api('props?q=' + encodeURIComponent(v.trim())).then((r) => setHits((h) => ({ ...h, [id]: r.props }))).catch(() => {}); else setHits((h) => ({ ...h, [id]: [] })); };
  if (!d) return html`<main>${props.seg}${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading clients…</div>`}</main>`;
  const nothing = !d.texts.length && !d.renew.length && !d.waiting.length && !d.media.length;
  return html`<main>${props.seg}
    ${err && html`<div class="err">${err}</div>`}
    ${nothing && html`<div class="empty">No clients need you today.</div>`}
    ${d.texts.length > 0 && html`<section class="sec"><h3>Texts to send (${d.texts.length})</h3>${d.texts.map((x) => html`<${TextCard} key=${x.id} x=${x} busy=${busy} run=${run}
      extra=${x.client ? html`<button class=${'b' + (open === x.id ? ' on' : '')} onClick=${() => setOpen(open === x.id ? '' : x.id)}>Client details</button>` : null}
      below=${x.client && open === x.id ? ClientInfo(x.client) : null} />`)}</section>`}
    ${d.renew.length > 0 && html`<section class="sec"><h3>Lease ending: what are they doing? (${d.renew.length})</h3>${d.renew.map((c) => html`<div class="card" style="margin-bottom:8px" key=${c.id}><${Link} class="nm" href=${'/app/clients/' + c.id}>${c.name} ›</${Link}>
      <div class="meta">${[c.community, c.end && `lease ends ${c.end}`, c.notice && `notice by ${c.notice}`].filter(Boolean).join(' · ')}</div>
      <div class="btns" style="margin-top:8px">${['Renewing', 'Search Again', 'Leaving Nashville', 'Realtor'].map((o) => html`<button class="b" disabled=${busy} onClick=${() => run(() => api(`clients/${c.id}/act`, { action: 'renew', value: o }))}>${o}</button>`)}</div></div>`)}</section>`}
    ${d.waiting.length > 0 && html`<section class="sec"><h3>Waiting on me (${d.waiting.length})</h3>${d.waiting.map((c) => html`<div class="card" style="margin-bottom:8px" key=${c.id}><${Link} class="nm" href=${'/app/clients/' + c.id}>${c.name} ›</${Link}><div class="meta">${c.waiting}</div>
      <div class="btns" style="margin-top:8px"><button class=${'b' + (open === c.id ? ' on' : '')} onClick=${() => setOpen(open === c.id ? '' : c.id)}>Details</button><button class="b p" disabled=${busy} onClick=${() => run(() => api(`clients/${c.id}/act`, { action: 'done' }))}>Done today</button></div>
      ${open === c.id && ClientInfo(c)}</div>`)}</section>`}
    ${d.media.length > 0 && html`<section class="sec"><h3>Photos to file (${d.mediaTotal})</h3>${d.media.map((m) => html`<div class="card" style="margin-bottom:8px" key=${m.id}>
      ${m.link ? html`<a class="lnk" style="font-size:14px" href=${m.link} target="_blank" rel="noreferrer">${m.file} ↗</a>` : html`<b>${m.file}</b>`}<div class="meta">${m.sub}</div>
      <input type="text" style="margin-top:8px" placeholder="Type the community" value=${q[m.id] || ''} onInput=${(e) => search(m.id, e.target.value)} />
      ${(hits[m.id] || []).length > 0 && html`<div class="btns" style="margin-top:8px">${hits[m.id].map((p) => html`<button class="b" disabled=${busy} onClick=${() => run(() => api(`media/${m.id}/act`, { propId: p.id }))}>${p.name}</button>`)}</div>`}</div>`)}</section>`}
  </main>`;
}

// ---------- All clients + client record ----------
const money = (v) => (v === '' || v == null ? '' : '$' + Number(v).toLocaleString('en-US'));
const prettyDay = (v) => (v ? shortDay(v) + ', ' + String(v).slice(0, 4) : '');
function ClientList() {
  const [list, setList] = useState(null); const [err, setErr] = useState(''); const [q, setQ] = useState('');
  useEffect(() => { api('clients/all').then((x) => setList(x.clients)).catch((e) => setErr(e.message)); }, []);
  const t = q.trim().toLowerCase();
  const rows = (list || []).filter((c) => !t || `${c.name} ${c.community}`.toLowerCase().includes(t));
  return html`<div>
    ${err && html`<div class="err">${err}</div>`}
    <input type="text" placeholder="Search name or community" value=${q} onInput=${(e) => setQ(e.target.value)} />
    ${!list && !err ? html`<div class="empty">Loading clients…</div>` : null}
    <div style="margin-top:10px">${rows.slice(0, 150).map((c) => html`<${Link} class="row" href=${'/app/clients/' + c.id}><div style="min-width:0"><div class="nm">${c.name}</div><div class="rs">${[c.community, c.moveIn && (c.moveIn > ctDate(0) ? 'moves in ' : 'moved in ') + prettyDay(c.moveIn)].filter(Boolean).join(' · ') || '—'}</div></div><span class="d">${String(c.stage || '').replace(/^\d+\s*[-·.]?\s*/, '')} ›</span></${Link}>`)}</div>
    ${list && rows.length > 150 ? html`<p class="meta">Showing 150 of ${rows.length}. Search to narrow.</p>` : null}
  </div>`;
}
function FieldRow(props) {
  const f = props.f;
  const [edit, setEdit] = useState(false); const [v, setV] = useState(f.value ?? '');
  useEffect(() => setV(f.value ?? ''), [f.value]);
  const save = (val) => { setEdit(false); if (String(val ?? '') !== String(f.value ?? '')) props.save(f.id, val); };
  const shown = f.type === 'percent' && f.value !== '' ? f.value + '%' : f.type === 'currency' ? money(f.value) : f.type === 'date' ? prettyDay(f.value) : f.type === 'number' && f.value === '' ? '' : String(f.value ?? '');
  if (f.type === 'checkbox') return html`<div class="frow"><span class="fl">${f.label}</span><button class=${'b' + (f.value ? ' on' : '')} style="min-height:36px" onClick=${() => props.save(f.id, !f.value)}>${f.value ? '✓ Done' : 'Not yet'}</button></div>`;
  if (f.type === 'select') return html`<div class="frow"><span class="fl">${f.label}</span><select value=${f.value || ''} onChange=${(e) => props.save(f.id, e.target.value)}><option value="">—</option>${f.choices.map((c) => html`<option value=${c}>${c}</option>`)}</select></div>`;
  if (f.type === 'romoney') return html`<div class="frow"><span class="fl">${f.label}</span><span class="fv">${money(f.value) || '—'}</span></div>`;
  if (f.type === 'multi') return html`<div class="frow"><span class="fl">${f.label}</span><span class="fv" style="font-size:13px">${f.value || '—'}</span></div>`;
  if (f.type === 'ro' || f.type === 'prop') return html`<div class="frow"><span class="fl">${f.label}</span><span class="fv">${f.type === 'ro' && /^\d{4}-\d{2}-\d{2}/.test(shown) ? prettyDay(shown) : shown || '—'}</span></div>`;
  if (f.type === 'long') return html`<div><textarea value=${v} onInput=${(e) => setV(e.target.value)} onBlur=${() => save(v)} placeholder="Notes"></textarea></div>`;
  const tel = f.type === 'phone' ? String(f.value || '').replace(/[^0-9+]/g, '') : '';
  return html`<div class="frow"><span class="fl">${f.label}</span>
    ${edit ? html`<input autofocus type=${f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : 'text'} inputmode=${['number', 'currency', 'percent'].includes(f.type) ? 'decimal' : f.type === 'phone' ? 'tel' : null} value=${v} onInput=${(e) => setV(e.target.value)} onBlur=${() => save(v)} onKeyDown=${(e) => { if (e.key === 'Enter') save(v); }} style="max-width:60%" />`
      : html`<span class="fv"><button class="lnk" style="color:var(--cream);text-decoration:none" onClick=${() => setEdit(true)}>${shown || html`<span class="meta">add</span>`}</button>${tel && html` <a class="lnk" href=${'tel:' + tel}>Call</a> <a class="lnk" href=${'sms:' + tel}>Text</a>`}${f.type === 'email' && f.value ? html` <a class="lnk" href=${'mailto:' + f.value}>Email</a>` : null}${f.type === 'url' && f.value ? html` <a class="lnk" href=${f.value} target="_blank" rel="noreferrer">Open ↗</a>` : null}${f.type === 'address' && f.value ? html` <a class="lnk" href=${'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(f.value)} target="_blank" rel="noreferrer">Map</a>` : null}</span>`}
  </div>`;
}
function ClientRecord(props) {
  const [c, setC] = useState(null); const [err, setErr] = useState('');
  const load = () => api('clients/' + props.id).then((x) => { setC(x); props.setTitle(x.name); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, [props.id]);
  const save = async (field, value) => { try { const r = await api(`clients/${props.id}/act`, { action: 'set', field, value }); props.toast(r.said); load(); } catch (e) { setErr(e.message); } };
  if (!c) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading…</div>`}</main>`;
  return html`<main>${err && html`<div class="err">${err}</div>`}
    ${c.sections.map((s) => html`<section class="sec"><h3>${s.title}</h3><div class="card">${s.fields.map((f) => html`<${FieldRow} key=${f.id} f=${f} save=${save} />`)}</div></section>`)}
  </main>`;
}

// ---------- Communities ----------
function Communities() {
  const [list, setList] = useState(null); const [err, setErr] = useState(''); const [q, setQ] = useState(''); const [fl, setFl] = useState('');
  useEffect(() => { api('communities').then((x) => setList(x.communities)).catch((e) => setErr(e.message)); }, []);
  const t = q.trim().toLowerCase();
  const paying = (c) => /^(Contracted|Pays)/.test(c.status);
  const rows = (list || []).filter((c) => (!t || `${c.name} ${c.hood}`.toLowerCase().includes(t)) && (fl !== 'pay' || paying(c)) && (fl !== 'pet' || c.pet) && (fl !== 'second' || c.second) && (fl !== 'special' || c.special));
  const chip = (k, l) => html`<button class=${'chip' + (fl === k ? ' on' : '')} onClick=${() => setFl(fl === k ? '' : k)}>${l}</button>`;
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    <input type="text" placeholder="Search community or neighborhood" value=${q} onInput=${(e) => setQ(e.target.value)} />
    <div class="chips" style="margin-top:8px">${chip('pay', 'Paying')}${chip('special', 'Has specials')}${chip('pet', 'Pet friendly')}${chip('second', 'Second chance')}</div>
    ${!list && !err ? html`<div class="empty">Loading communities…</div>` : null}
    ${list && html`<p class="meta" style="margin:4px 2px 8px">${rows.length} ${rows.length === 1 ? 'community' : 'communities'}</p>`}
    ${rows.slice(0, 120).map((c) => html`<${Link} class="row" href=${'/app/communities/' + c.id}><div style="min-width:0"><div class="nm">${c.name}</div><div class="rs">${[c.hood, c.rent].filter(Boolean).join(' · ') || '—'}</div>${c.special && html`<div class="rs" style="color:var(--brass2)">${c.special}</div>`}</div><span class="d">${paying(c) ? html`<span class="pill g" style="margin:0">Pays</span>` : c.status === 'Does Not Pay' ? html`<span class="pill" style="margin:0">No pay</span>` : ''} ›</span></${Link}>`)}
    ${rows.length > 120 ? html`<p class="meta">Showing 120 of ${rows.length}. Search to narrow.</p>` : null}
  </main>`;
}
function RecordPage(props) {
  const [c, setC] = useState(null); const [err, setErr] = useState('');
  const load = () => api(props.path).then((x) => { setC(x); props.setTitle(x.name); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, [props.path]);
  const save = async (field, value) => { try { const r = await api(`${props.path}/act`, { action: 'set', field, value }); props.toast(r.said); load(); } catch (e) { setErr(e.message); } };
  if (!c) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading…</div>`}</main>`;
  const sec = (s) => html`<section class="sec"><h3>${s.title}</h3><div class="card">${s.fields.map((f) => html`<${FieldRow} key=${f.id} f=${f} save=${save} />`)}</div></section>`;
  return html`<main>${err && html`<div class="err">${err}</div>`}
    ${c.links && (c.links.drive || c.links.map) ? html`<div class="btns" style="margin-top:6px">${c.links.map ? html`<a class="b" href=${c.links.map} target="_blank" rel="noreferrer">Map</a>` : null}${c.links.drive ? html`<a class="b" href=${c.links.drive} target="_blank" rel="noreferrer">Photo folder</a>` : null}</div>` : null}
    ${c.sections.slice(0, 3).map(sec)}
    ${c.plans && html`<section class="sec"><h3>Floor plans (${c.plans.length})</h3>${!c.plans.length ? html`<p class="meta">No floor plans on file.</p>` : c.plans.map((p) => html`<div class="unit on" style=${p.active ? '' : 'opacity:.55'}>
      <div class="u1"><div class="w"><b>${p.name}</b> <span class="meta">${[p.beds, p.baths !== '' ? p.baths + ' ba' : '', p.sqft ? p.sqft + (p.sqftMax ? '–' + p.sqftMax : '') + ' sq ft' : ''].filter(Boolean).join(' · ')}</span>
        <div class="meta">${p.rent ? `from ${money(p.rent)}` : 'No rent on file'}${p.checked ? ` · checked ${shortDay(p.checked)}` : ''}${p.active ? '' : ' · inactive'}</div></div>
        ${p.img ? html`<a href=${p.img} target="_blank" rel="noreferrer"><img src=${p.img} alt="" style="width:64px;height:64px;object-fit:contain;background:#fff;border-radius:8px" /></a>` : null}</div>
      ${p.folder ? html`<div class="u2"><a class="lnk" href=${p.folder} target="_blank" rel="noreferrer">Photos ↗</a></div>` : null}</div>`)}</section>`}
    ${c.sections.slice(3).map(sec)}
    ${c.photos && c.photos.length ? html`<section class="sec"><h3>Amenity photos</h3><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${c.photos.map((ph) => html`<a href=${ph.url} target="_blank" rel="noreferrer"><img src=${ph.thumb} alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px" /></a>`)}</div></section>` : null}
  </main>`;
}

// ---------- Post Queue ----------
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { try { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; } } }
const PF_TAG = (pf) => html`<span class="pill ${pf === 'Craigslist' ? '' : 'br'}" style="margin:0">${pf === 'Craigslist' ? 'CL' : pf === 'Facebook Marketplace' ? 'FBM' : '—'}</span>`;
function ReviewCard(props) {
  const r = props.r;
  const [v, setV] = useState({ title: r.title, rent: r.rent ? String(Math.round(r.rent)) : '', unit: r.unit, special: r.special });
  const [touched, setTouched] = useState(false); const [skip, setSkip] = useState([]); const [deny, setDeny] = useState(false); const [reason, setReason] = useState(''); const [note, setNote] = useState(''); const [desc, setDesc] = useState(false);
  const orig = { title: r.title, rent: r.rent ? String(Math.round(r.rent)) : '', unit: r.unit, special: r.special };
  const save = async (k) => { if (v[k] === orig[k]) return; if (k === 'title') setTouched(true); try { const x = await api(`posts/${r.id}/act`, { action: 'edit', k, v: v[k], keepTitle: touched || k === 'title' }); if (x.title) setV((c) => ({ ...c, title: x.title })); props.toast('Saved'); } catch (e) { props.err(e.message); } };
  const media = r.plan.media; const kept = media.filter((a) => !skip.includes(a.key)).length;
  const inp = (k, ph, extra) => html`<input type="text" placeholder=${ph} value=${v[k]} onInput=${(e) => setV({ ...v, [k]: k === 'rent' ? e.target.value.replace(/[^0-9]/g, '') : e.target.value })} onBlur=${() => save(k)} ...${extra || {}} />`;
  return html`<div class="card" style="margin-bottom:10px">
    <div style="display:flex;justify-content:space-between;gap:8px"><span class="meta">${[r.community, r.hood, r.plan.name].filter(Boolean).join(' · ')}</span>${PF_TAG(r.platform)}</div>
    <label class="meta" style="display:block;margin-top:8px">Title${inp('title', 'Title')}</label>
    <div class="two" style="margin-top:8px"><label class="meta">Rent${inp('rent', '', { inputmode: 'numeric' })}</label><label class="meta">Unit #${inp('unit', 'optional')}</label></div>
    <div class="meta" style="margin-top:4px">${[r.beds === 'Studio' ? 'Studio' : r.beds ? r.beds + ' bed' : '', r.baths ? r.baths + ' bath' : '', r.sqft ? Math.round(r.sqft).toLocaleString() + ' sq ft' : '', r.pricedOn && 'priced ' + r.pricedOn].filter(Boolean).join(' · ')}</div>
    <label class="meta" style="display:block;margin-top:8px">Special${inp('special', 'None')}</label>
    <div class="strip">${media.map((a) => html`<button class=${'ph' + (skip.includes(a.key) ? ' off' : '')} onClick=${() => setSkip(skip.includes(a.key) ? skip.filter((x) => x !== a.key) : skip.concat(a.key))}><img src=${a.thumb} alt="" loading="lazy" />${a.video ? html`<i>video</i>` : null}${skip.includes(a.key) ? html`<em>not used</em>` : null}</button>`)}</div>
    <p class="meta">${Math.min(kept, 20)} photo${kept === 1 ? '' : 's'} will be copied on Accept${skip.length ? ` (${skip.length} left out)` : ''}. Tap a photo to leave it out.${r.plan.layoutStatus === 'Drafted' ? ' A floor plan drawing is waiting for your OK in Airtable.' : ''}</p>
    <button class="lnk" onClick=${() => setDesc(!desc)}>${desc ? '▾' : '▸'} Description as it will post</button>
    ${desc && html`<div class="reply" style="font-size:12px;max-height:320px;overflow:auto">${r.description || 'No description yet.'}</div>`}
    <div class="btns" style="margin-top:8px"><button class="b p" disabled=${props.busy} onClick=${() => props.run(() => api(`posts/${r.id}/act`, { action: 'accept', skip }))}>Accept</button><button class=${'b' + (deny ? ' on' : '')} onClick=${() => setDeny(!deny)}>Deny</button></div>
    ${deny && html`<div style="margin-top:8px"><div class="chips">${['Wrong price', 'Unit gone', "Don't post this community", 'Other'].map((o) => html`<button class=${'chip' + (reason === o ? ' on' : '')} onClick=${() => setReason(reason === o ? '' : o)}>${o}</button>`)}</div>
      <input type="text" placeholder="Note (optional)" value=${note} onInput=${(e) => setNote(e.target.value)} />
      ${reason === "Don't post this community" && html`<p class="meta">Also hides ${r.community || 'this community'} from new posts.</p>`}
      <div class="btns" style="margin-top:8px"><button class="b x" disabled=${props.busy} onClick=${() => props.run(() => api(`posts/${r.id}/act`, { action: 'deny', reason, note }))}>Confirm deny</button></div></div>`}
  </div>`;
}
function QueueCard(props) {
  const r = props.r; const [tag, setTag] = useState(false); const [q, setQ] = useState(''); const [leads, setLeads] = useState([]); const [ask, setAsk] = useState(false);
  const act = (body) => props.run(() => api(`posts/${r.id}/act`, body));
  useEffect(() => { if (!tag) return; const h = setTimeout(() => api('posts/leads?q=' + encodeURIComponent(q)).then((x) => setLeads(x.leads)).catch(() => {}), 250); return () => clearTimeout(h); }, [tag, q]);
  const copy = async (t, what) => { if (!t) return props.err(`No ${what} on this post yet.`); props.toast((await copyText(t)) ? `${what} copied` : `Couldn't copy the ${what}.`); };
  const cl = r.platform === 'Craigslist';
  return html`<div class="card" style="margin-bottom:8px">
    <div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px;min-width:0">${r.title || '(no title)'}</b>${PF_TAG(r.platform)}</div>
    <div class="meta">${[r.community, r.rent ? '$' + Math.round(r.rent).toLocaleString() : '', r.special].filter(Boolean).join(' · ')}</div>
    <div class="meta" style="margin-top:2px">${r.meta ? html`<span style=${/overdue|today/.test(r.meta) ? 'color:#F0B4B4;font-weight:600' : ''}>${r.meta}</span> · ` : null}<span style=${r.leads ? 'color:#BFE0CB;font-weight:600' : ''}>${r.leads} lead${r.leads === 1 ? '' : 's'}</span> · ${r.photos.length} photo${r.photos.length === 1 ? '' : 's'}</div>
    ${r.photos.length > 0 && html`<div class="strip">${r.photos.map((a) => html`<a class="ph" href=${a.full} target="_blank" rel="noreferrer"><img src=${a.thumb} alt="" loading="lazy" /></a>`)}</div>`}
    <div class="btns" style="margin-top:8px">
      <button class="b" onClick=${() => copy(r.title, 'Title')}>Copy title</button><button class="b" onClick=${() => copy(r.description, 'Description')}>Copy description</button>
      ${r.folder ? html`<a class="b" href=${r.folder} target="_blank" rel="noreferrer">Photo folder</a>` : null}
      ${(r.stage === 'ready' || r.stage === 'drafted') && html`<button class="b p" disabled=${props.busy} onClick=${() => act({ action: 'live' })}>Mark live</button>`}
      ${cl && (r.stage === 'live' || r.stage === 'renew') && html`<button class=${'b' + (r.stage === 'renew' ? ' p' : '')} disabled=${props.busy} onClick=${() => act({ action: 'renewed' })}>Mark renewed</button>`}
      ${r.stage === 'renew' && !cl && html`<button class="b p" disabled=${props.busy} onClick=${() => act({ action: 'live', still: true })}>Still live</button>`}
      <button class=${'b' + (tag ? ' on' : '')} onClick=${() => setTag(!tag)}>+ Lead</button>
      <button class="b" disabled=${props.busy} onClick=${() => act({ action: 'clone' })}>Clone</button>
      ${ask ? html`<button class="b x" disabled=${props.busy} onClick=${() => { setAsk(false); act({ action: 'retire' }); }}>Confirm retire</button><button class="b" onClick=${() => setAsk(false)}>Keep</button>` : html`<button class="b" onClick=${() => setAsk(true)}>Retire</button>`}
    </div>
    ${tag && html`<div style="margin-top:8px"><input type="text" placeholder="Search any lead by name" value=${q} onInput=${(e) => setQ(e.target.value)} />
      <p class="meta">${q ? 'Matches' : 'Recent Marketplace and Craigslist leads not tagged yet'}</p>
      <div class="btns">${leads.map((l) => html`<button class="b" disabled=${props.busy} onClick=${() => { setTag(false); act({ action: 'tagLead', leadId: l.id }); }}>${l.name}</button>`)}${!leads.length ? html`<span class="meta">No leads to show.</span>` : null}</div></div>`}
  </div>`;
}
function PostQueue(props) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [tab, setTab] = useState(''); const [bulk, setBulk] = useState(''); const [breason, setBreason] = useState('');
  const load = () => api('posts').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const run = async (fn) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  if (!d) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading posts…</div>`}</main>`;
  const g = (st) => d.posts.filter((p) => p.stage === st);
  const review = g('suggested'); const t = tab || (review.length ? 'review' : 'queue');
  const live = { fbm: 0, cl: 0 }; d.posts.filter((p) => p.stage === 'live' || p.stage === 'renew').forEach((p) => { if (p.platform === 'Craigslist') live.cl++; else if (p.platform === 'Facebook Marketplace') live.fbm++; });
  const grp = (title, list, hint) => html`<section class="sec"><h3>${title} (${list.length})</h3>${hint ? html`<p class="meta" style="margin:-4px 2px 8px">${hint}</p>` : null}${list.length ? list.map((r) => html`<${QueueCard} key=${r.id} r=${r} busy=${busy} run=${run} toast=${props.toast} err=${setErr} />`) : html`<p class="meta">None.</p>`}</section>`;
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    <div class="ring" style="margin:4px 0 10px"><div class="t" style="text-align:center">Live now: <b>${live.fbm}</b> Marketplace <small>(goal 8–10)</small></div><div class="t" style="text-align:center"><b>${live.cl}</b> Craigslist <small>(goal 3–4)</small></div></div>
    <div class="seg"><button class=${t === 'review' ? 'on' : ''} onClick=${() => setTab('review')}>Review ${review.length}</button><button class=${t === 'queue' ? 'on' : ''} onClick=${() => setTab('queue')}>Queue ${g('renew').length + g('ready').length + g('drafted').length}</button></div>
    ${t === 'review' && html`<div>
      ${review.length > 1 && html`<div class="btns" style="margin-bottom:10px">${bulk === '' ? html`<button class="b" onClick=${() => setBulk('accept')}>Accept all</button><button class="b" onClick=${() => setBulk('deny')}>Deny all</button>`
        : html`<div style="width:100%"><p class="meta">${bulk === 'accept' ? `Accept all ${review.length}? Each gets its floor plan photos and moves to Ready.` : `Deny all ${review.length}? Each is retired.`}</p>
          ${bulk === 'deny' && html`<div class="chips">${['Wrong price', 'Unit gone', "Don't post this community", 'Other'].map((o) => html`<button class=${'chip' + (breason === o ? ' on' : '')} onClick=${() => setBreason(breason === o ? '' : o)}>${o}</button>`)}</div>`}
          <div class="btns"><button class=${'b ' + (bulk === 'accept' ? 'p' : 'x')} disabled=${busy} onClick=${() => { const m = bulk; setBulk(''); run(() => api('posts/bulk', { mode: m, reason: breason, ids: review.map((r) => r.id) })); }}>Yes, ${bulk} all</button><button class="b" onClick=${() => setBulk('')}>Cancel</button></div></div>`}</div>`}
      ${!review.length ? html`<div class="empty">Nothing to review.</div>` : review.map((r) => html`<${ReviewCard} key=${r.id} r=${r} busy=${busy} run=${run} toast=${props.toast} err=${setErr} />`)}
      ${d.hiddenNoMedia ? html`<p class="meta">${d.hiddenNoMedia} suggestion${d.hiddenNoMedia === 1 ? '' : 's'} hidden: no floor plan photos yet.</p>` : null}
    </div>`}
    ${t === 'queue' && html`<div>${grp('Needs renewal', g('renew'), 'Craigslist every 7 days')}${grp('Ready', g('ready'), 'Not drafted yet')}${grp('Drafted', g('drafted'), 'Drafted on Minilolo; publish, then Mark live')}${grp('Live', g('live').sort((a, b) => b.leads - a.leads), 'Most leads first')}</div>`}
    <a class="next" href=${d.airtable} target="_blank" rel="noreferrer"><span>Floor plan drawings, new post, winners (Airtable)</span><span>›</span></a>
  </main>`;
}

// ---------- Business to-dos ----------
function MailCard(props) {
  const x = props.x; const [open, setOpen] = useState(false); const [ok, setOk] = useState(false);
  const [v, setV] = useState({ to: x.to, subject: x.subject, body: x.body });
  return html`<div class="card" style="margin-bottom:8px">
    <b>${x.community || x.name}</b><div class="meta">${x.to ? `To ${x.to}` : 'No office email yet: add it before sending'}${x.plans ? ` · ${x.plans}` : ''}</div>
    ${!open && x.qs && x.qs.length ? html`<div class="meta" style="margin-top:4px">${x.qs.slice(0, 3).map((q) => html`<div>· ${q}</div>`)}</div>` : null}
    ${!open ? html`<div class="btns" style="margin-top:8px"><button class="b p" onClick=${() => setOpen(true)}>Review & send</button><button class="b" disabled=${props.busy} onClick=${() => props.act({ do: 'marked' })}>Already sent</button>${props.skip ? html`<button class="b" disabled=${props.busy} onClick=${() => props.act({ do: 'skip' })}>Not now</button>` : null}</div>`
      : html`<div style="margin-top:8px"><input type="email" placeholder="leasing@community.com" value=${v.to} onInput=${(e) => setV({ ...v, to: e.target.value })} />
        <input type="text" style="margin-top:6px" value=${v.subject} onInput=${(e) => setV({ ...v, subject: e.target.value })} />
        <textarea style="margin-top:6px;min-height:180px" value=${v.body} onInput=${(e) => setV({ ...v, body: e.target.value })}></textarea>
        <div class="btns" style="margin-top:8px">${ok ? html`<button class="b p" disabled=${props.busy || !v.to.includes('@')} onClick=${() => props.act({ do: 'send', ...v })}>Yes, send to ${v.to}</button><button class="b" onClick=${() => setOk(false)}>Not yet</button>`
          : html`<button class="b p" disabled=${props.busy || !v.to.includes('@')} onClick=${() => setOk(true)}>Send</button><button class="b" onClick=${() => setOpen(false)}>Close</button>`}</div>
        <p class="meta">Sends from nashapartments with your signature.</p></div>`}
  </div>`;
}
function Todos(props) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [shown, setShown] = useState(10);
  const load = () => api('todos').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const run = async (body) => { setBusy(true); try { const r = await api('todos/act', body); props.toast(r.said || 'Saved'); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  if (!d) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading to-dos…</div>`}</main>`;
  const none = !d.web && !d.errands.length && !d.flags.length && !d.signups.length && !d.leasing.length && !d.visits.length;
  return html`<main>${err && html`<div class="err">${err}</div>`}
    ${none && html`<div class="empty">Nothing else to do right now.</div>`}
    ${d.web > 0 && html`<a class="count" href=${d.shoots} target="_blank" rel="noreferrer"><span class="n">${d.web}</span><span class="l"><b>Website photos to approve</b><small>Opens Shoots in Airtable</small></span><span class="ar">›</span></a>`}
    ${d.errands.length > 0 && html`<section class="sec"><h3>Past errands: done? (${d.errands.length})</h3><p class="meta" style="margin:-4px 2px 8px">Didn't happen puts it back to Open so the field scheduler books it again.</p>
      ${d.errands.map((f) => html`<div class="card" style="margin-bottom:8px"><b>${f.name}</b><div class="meta">${f.type} · ${f.when}</div><div class="btns" style="margin-top:8px"><button class="b p" disabled=${busy} onClick=${() => run({ kind: 'errand', id: f.id, done: true })}>✓ Done</button><button class="b" disabled=${busy} onClick=${() => run({ kind: 'errand', id: f.id, done: false })}>Didn't happen</button></div></div>`)}</section>`}
    ${d.flags.length > 0 && html`<section class="sec"><h3>Marketplace posts to check (${d.flags.length})</h3><p class="meta" style="margin:-4px 2px 8px">The live check couldn't decide these on its own. Pick what's true; the flag clears.</p>
      ${d.flags.map((p) => { const live = p.status === 'Posted' || p.status === 'Renew Due'; return html`<div class="card" style="margin-bottom:8px"><b>${p.title}</b><div class="meta">${[p.community, p.status].filter(Boolean).join(' · ')}</div><div class="reply">${p.flag}</div>
        <div class="btns">${live ? html`<button class="b x" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'retire' })}>Retire it</button><button class="b" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'still' })}>Still live</button>`
          : html`<button class="b p" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'live' })}>This is the one: mark live</button><button class="b" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'not' })}>Not this one</button>`}${p.url ? html`<a class="b" href=${p.url} target="_blank" rel="noreferrer">See listing</a>` : null}</div></div>`; })}</section>`}
    ${d.signups.length > 0 && html`<section class="sec"><h3>Communities to sign up (${d.signups.length})</h3><p class="meta" style="margin:-4px 2px 8px">Not paying yet. Locator-agreement emails sit in nashapartments Drafts.</p>
      ${d.signups.map((p) => { const tel = String(p.phone || '').replace(/[^0-9+]/g, ''); return html`<div class="card" style="margin-bottom:8px"><${Link} class="nm" href=${'/app/communities/' + p.id}>${p.name} ›</${Link}><div class="meta">${[p.area, p.manager, p.status || 'Not contacted', p.due && 'due ' + shortDay(p.due)].filter(Boolean).join(' · ')}</div>${p.last && html`<div class="meta">Last: ${p.last}</div>`}
        <div class="btns" style="margin-top:8px">${tel && html`<a class="b" href=${'tel:' + tel}>Call</a>`}${p.email && html`<a class="b" href=${'mailto:' + p.email}>Email</a>`}
          ${[['emailSent', 'Email sent', 'p'], ['called', 'Called'], ['talking', 'Talking'], ['agreement', 'Agreement sent'], ['week', '1 week'], ['signed', 'Signed', 'p'], ['no', 'Not interested', 'x']].map(([k, l, t]) => html`<button class=${'b' + (t ? ' ' + t : '')} disabled=${busy} onClick=${() => run({ kind: 'signup', id: p.id, do: k })}>${l}</button>`)}</div></div>`; })}</section>`}
    ${d.leasing.length > 0 && html`<section class="sec"><h3>Leasing questions to send (${d.leasing.length})</h3>
      ${d.leasing.slice(0, shown).map((x) => html`<${MailCard} key=${x.id} x=${x} busy=${busy} act=${(b) => run({ kind: 'leasing', id: x.id, ids: x.ids, ...b })} />`)}
      ${d.leasing.length > shown && html`<button class="b" onClick=${() => setShown(shown + 10)}>Show ${Math.min(10, d.leasing.length - shown)} more</button>`}</section>`}
    ${d.visits.length > 0 && html`<section class="sec"><h3>Photo visit requests to send (${d.visits.length})</h3><p class="meta" style="margin:-4px 2px 8px">When they reply with a time, the morning field check books it.</p>
      ${d.visits.map((x) => html`<${MailCard} key=${x.id} x=${x} busy=${busy} skip=${true} act=${(b) => run({ kind: 'visit', id: x.id, ...b })} />`)}</section>`}
  </main>`;
}

// ---------- Quick Add ----------
const QA_SOURCES = ['Facebook Marketplace', 'Craigslist', 'Website', 'Instagram', 'Recruiter Referral', 'Past Client Referral', 'Referral', 'Corporate / Relocation', 'Facebook Group', 'Google Maps', 'BNA', 'Networking', 'Reddit', 'Tik Tok'];
const QA_AREAS = ['Downtown', 'The Gulch', 'SoBro', 'Midtown', 'Music Row', 'West End', 'Germantown', 'North Nashville', 'East Nashville', '12 South', '8th Ave / Wedgewood-Houston', 'Berry Hill', 'Green Hills', 'The Nations', 'Sylvan Park / West Nashville', 'Bellevue', 'MetroCenter', 'Antioch / Cane Ridge', 'Hermitage / Donelson', 'Madison / Rivergate', 'Brentwood', 'Franklin / Cool Springs', 'Mt. Juliet', 'Murfreesboro / Smyrna', 'Hendersonville / Gallatin'];
const helloText = (name, kind) => { const f = (name || '').trim().split(/\s+/)[0] || 'there'; const base = `Hey ${f}, it's Andres with Nashville Apartment Locator. Great meeting you! This is my number, so save it and text me anytime.`; return kind === 'Hello + search review link' ? `${base} Once you've had a chance to check in on your end, grab a time here and we'll go over and rank your options together: ${SEARCH_REVIEW_LINK}` : base; };
const Chips = (props) => html`<div class="chips" style="flex-wrap:wrap">${props.options.map((o) => html`<button class=${'chip' + ((props.multi ? props.value.includes(o) : props.value === o) ? ' on' : '')} onClick=${() => props.onChange(props.multi ? (props.value.includes(o) ? props.value.filter((x) => x !== o) : props.value.concat(o)) : o)}>${o}</button>`)}</div>`;
const NEW_LEAD = { name: '', phone: '', email: '', source: 'Facebook Marketplace', brand: 'Nashville Apartment Locator', stage: 'New', detail: '', welcome: false, hello: 'No text', message: '', edited: false, budget: '', beds: '', areas: [], from: '', by: '', dogs: '', cats: '', employer: '', job: '', notes: '' };
function QuickAdd(props) {
  const [tab, setTab] = useState(new URLSearchParams(location.search).get('t') === 'tour' ? 'tour' : 'lead');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [last, setLast] = useState(null);
  const [l, setL] = useState(NEW_LEAD); const [more, setMore] = useState(false);
  const set = (k) => (e) => setL({ ...l, [k]: e.target.value });
  const msg = l.edited ? l.message : helloText(l.name, l.hello);
  const addLead = async () => { setBusy(true); setErr(''); try { const r = await api('quickadd/lead', { ...l, message: msg }); props.toast(r.said); setLast({ id: r.id, name: l.name }); setT({ ...NEW_T, leadId: r.id, leadName: l.name }); setL(NEW_LEAD); setMore(false); } catch (e) { setErr(e.message); } setBusy(false); };
  const NEW_T = { leadId: '', leadName: '', q: '', units: [], community: '', propId: '', propName: '', name: '', other: '', day: '', time: '', backup: '', type: 'With Andres', notes: '', email: '' };
  const [t, setT] = useState(NEW_T); const [leads, setLeads] = useState([]); const [groups, setGroups] = useState(null); const [pq, setPq] = useState(''); const [props2, setProps2] = useState([]); const [all, setAll] = useState(false);
  useEffect(() => { if (tab !== 'tour' || t.leadId) return; const h = setTimeout(() => api('quickadd/leads?q=' + encodeURIComponent(t.q)).then((x) => setLeads(x.leads)).catch(() => {}), 250); return () => clearTimeout(h); }, [tab, t.q, t.leadId]);
  useEffect(() => { setGroups(null); if (t.leadId) api('quickadd/units?lead=' + t.leadId).then((x) => setGroups(x.groups)).catch(() => setGroups([])); }, [t.leadId]);
  useEffect(() => { if (pq.trim().length < 2) { setProps2([]); return; } const h = setTimeout(() => api('props?q=' + encodeURIComponent(pq.trim())).then((x) => setProps2(x.props)).catch(() => {}), 250); return () => clearTimeout(h); }, [pq]);
  const toggleUnit = (u, g) => { if (t.community !== g.name) setT({ ...t, community: g.name, units: [u.id], propId: g.propId, propName: g.name }); else setT({ ...t, units: t.units.includes(u.id) ? t.units.filter((x) => x !== u.id) : t.units.concat(u.id) }); };
  const addTour = async () => { setBusy(true); setErr(''); try { const r = await api('quickadd/tour', { leadId: t.leadId, units: t.units, propId: t.propId, name: t.name, other: t.other, iso: t.day && t.time ? ctLocalToIso(t.day, t.time) : '', backup: t.backup, type: t.type, notes: t.notes, email: t.email }); props.toast(r.said); setT({ ...NEW_T, leadId: t.leadId, leadName: t.leadName }); } catch (e) { setErr(e.message); } setBusy(false); };
  const vis = (g) => all ? g.items : g.items.filter((u) => !['Skipped', 'Not for me'].includes(u.status));
  return html`<main>
    <div class="seg"><button class=${tab === 'lead' ? 'on' : ''} onClick=${() => setTab('lead')}>Lead</button><button class=${tab === 'tour' ? 'on' : ''} onClick=${() => setTab('tour')}>Tour</button><a class="b" style="flex:1" href=${AT + PAGES.quickAdd} target="_blank" rel="noreferrer">Deal ↗</a></div>
    ${err && html`<div class="err">${err}</div>`}
    ${last && html`<div class="card" style="margin-bottom:10px"><span class="meta">Added </span><${Link} class="lnk" href=${'/app/leads/' + last.id}>${last.name} ›</${Link}> <button class="lnk" onClick=${() => setTab('tour')}>Add a tour for them</button></div>`}
    ${tab === 'lead' && html`<div class="card">
      <input type="text" placeholder="Name" value=${l.name} onInput=${set('name')} />
      <div class="two" style="margin-top:8px"><input type="text" inputmode="tel" placeholder="Phone" value=${l.phone} onInput=${set('phone')} /><input type="email" placeholder="Email" value=${l.email} onInput=${set('email')} /></div>
      <p class="meta" style="margin:10px 0 4px">Source</p><${Chips} options=${QA_SOURCES} value=${l.source} onChange=${(v) => setL({ ...l, source: v })} />
      <input type="text" placeholder="Source detail (optional)" value=${l.detail} onInput=${set('detail')} />
      <p class="meta" style="margin:10px 0 4px">Brand</p><${Chips} options=${['Nashville Apartment Locator', 'Best Nashville Apartments']} value=${l.brand} onChange=${(v) => setL({ ...l, brand: v })} />
      <p class="meta" style="margin:10px 0 4px">Stage</p><${Chips} options=${['New', 'Reaching Out', 'Call Scheduled', 'Searching', 'Touring', 'Applied', 'Nurture']} value=${l.stage} onChange=${(v) => setL({ ...l, stage: v })} />
      <p class="meta" style="margin:10px 0 4px">Text them now</p><${Chips} options=${['No text', 'Hello text', 'Hello + search review link']} value=${l.hello} onChange=${(v) => setL({ ...l, hello: v, edited: false })} />
      ${l.hello !== 'No text' ? html`<textarea value=${msg} onInput=${(e) => setL({ ...l, message: e.target.value, edited: true })}></textarea><p class="meta">Sends from your phone through Make.</p>`
        : html`<button class=${'b' + (l.welcome ? ' on' : '')} style="margin-top:6px" onClick=${() => setL({ ...l, welcome: !l.welcome })}>${l.welcome ? '✓ Automatic welcome text + follow-ups' : 'Automatic welcome text: off'}</button>`}
      <button class="lnk" style="display:block;margin-top:10px" onClick=${() => setMore(!more)}>${more ? '▾' : '▸'} Search details</button>
      ${more && html`<div>
        <div class="two" style="margin-top:6px"><label class="meta">Budget $/mo<input type="text" inputmode="numeric" value=${l.budget} onInput=${(e) => setL({ ...l, budget: e.target.value.replace(/[^0-9]/g, '') })} /></label><label class="meta">Dogs / cats<div class="two"><input type="text" inputmode="numeric" value=${l.dogs} onInput=${set('dogs')} /><input type="text" inputmode="numeric" value=${l.cats} onInput=${set('cats')} /></div></label></div>
        <p class="meta" style="margin:8px 0 4px">Bedrooms</p><${Chips} options=${['Studio', '1 Bedroom', '2 Bedrooms', '3 Bedrooms']} value=${l.beds} onChange=${(v) => setL({ ...l, beds: l.beds === v ? '' : v })} />
        <div class="two"><label class="meta">Move from<input type="date" value=${l.from} onInput=${set('from')} /></label><label class="meta">Move by<input type="date" value=${l.by} onInput=${set('by')} /></label></div>
        <p class="meta" style="margin:8px 0 4px">Areas</p><${Chips} multi=${true} options=${QA_AREAS} value=${l.areas} onChange=${(v) => setL({ ...l, areas: v })} />
        <div class="two"><input type="text" placeholder="Employer" value=${l.employer} onInput=${set('employer')} /><input type="text" placeholder="Job" value=${l.job} onInput=${set('job')} /></div>
        <textarea style="margin-top:8px" placeholder="Notes" value=${l.notes} onInput=${set('notes')}></textarea></div>`}
      <div class="btns" style="margin-top:12px"><button class="b p" disabled=${busy || !l.name.trim() || (!l.phone.trim() && !l.email.trim())} onClick=${addLead}>${busy ? 'Adding…' : 'Add lead'}</button></div>
    </div>`}
    ${tab === 'tour' && html`<div class="card">
      ${!t.leadId ? html`<input type="text" placeholder="Search lead by name or phone" value=${t.q} onInput=${(e) => setT({ ...t, q: e.target.value })} />
        <p class="meta">${t.q ? 'Matches' : 'Touring and searching leads'}</p>
        <div class="btns">${leads.map((x) => html`<button class="b" onClick=${() => setT({ ...t, leadId: x.id, leadName: x.name, q: '' })}>${x.name}<span class="meta" style="margin-left:6px">${x.stage}</span></button>`)}</div>`
      : html`<div style="display:flex;justify-content:space-between;align-items:center"><b>${t.leadName}</b><button class="lnk" onClick=${() => setT(NEW_T)}>Change</button></div>
        <p class="meta" style="margin:10px 0 4px">Their units</p>
        ${groups === null ? html`<p class="meta">Loading…</p>` : !groups.length ? html`<p class="meta">No units on file. Pick a community below.</p>` : groups.filter((g) => vis(g).length).map((g) => html`<div style="margin-bottom:8px"><div class="meta"><b style="color:var(--cream)">${g.name}</b></div><div class="btns">${vis(g).map((u) => html`<button class=${'b' + (t.units.includes(u.id) ? ' on' : '')} style="min-height:38px;font-size:13px" onClick=${() => toggleUnit(u, g)}>#${u.unit || '—'} ${u.plan} ${u.rent ? '$' + Math.round(u.rent) : ''}${u.status ? ' · ' + u.status : ''}</button>`)}</div></div>`)}
        ${groups && groups.length ? html`<button class="lnk" onClick=${() => setAll(!all)}>${all ? 'Hide skipped' : 'Show skipped and not-for-me'}</button>` : null}
        ${!t.units.length && html`<div style="margin-top:8px">${t.propId ? html`<p class="meta">Community: <b style="color:var(--cream)">${t.propName}</b> <button class="lnk" onClick=${() => setT({ ...t, propId: '', propName: '' })}>change</button></p>`
          : html`<input type="text" placeholder="Or search a community" value=${pq} onInput=${(e) => setPq(e.target.value)} /><div class="btns" style="margin-top:6px">${props2.map((x) => html`<button class="b" onClick=${() => { setT({ ...t, propId: x.id, propName: x.name }); setPq(''); }}>${x.name}</button>`)}</div>
            <input type="text" style="margin-top:6px" placeholder="Or type the community name" value=${t.name} onInput=${(e) => setT({ ...t, name: e.target.value })} />`}</div>`}
        <p class="meta" style="margin:10px 0 4px">Ideal time</p>
        <div class="two"><input type="date" value=${t.day} onInput=${(e) => setT({ ...t, day: e.target.value })} /><input type="time" value=${t.time} onInput=${(e) => setT({ ...t, time: e.target.value })} /></div>
        <input type="text" style="margin-top:6px" placeholder="Backup times (optional)" value=${t.backup} onInput=${(e) => setT({ ...t, backup: e.target.value })} />
        <p class="meta" style="margin:10px 0 4px">Tour type</p><${Chips} options=${['With Andres', 'Client tours alone', 'Andres tours for client', 'Virtual']} value=${t.type} onChange=${(v) => setT({ ...t, type: v })} />
        <input type="text" placeholder="Other units (optional)" value=${t.other} onInput=${(e) => setT({ ...t, other: e.target.value })} />
        <input type="email" style="margin-top:6px" placeholder="Community email (if not on file)" value=${t.email} onInput=${(e) => setT({ ...t, email: e.target.value })} />
        <textarea style="margin-top:6px" placeholder="Notes" value=${t.notes} onInput=${(e) => setT({ ...t, notes: e.target.value })}></textarea>
        <div class="btns" style="margin-top:12px"><button class="b p" disabled=${busy || !t.day || !t.time || (!t.units.length && !t.propId && !t.name.trim())} onClick=${addTour}>${busy ? 'Adding…' : 'Add tour'}</button></div>
        <p class="meta">The tour request to the community gets drafted in Gmail.</p>`}
    </div>`}
  </main>`;
}

// ---------- Call script ----------
const C_BEDS = ['Studio', '1 Bedroom', '2 Bedrooms', '3 Bedrooms'];
const C_BATHS = ['1', '1.5', '2', '2.5+', 'Flexible'];
const C_AREAS = ['Downtown', 'The Gulch', 'SoBro', 'Midtown', 'Music Row', 'West End', 'Germantown', 'North Nashville', 'East Nashville', '12 South', '8th Ave / Wedgewood-Houston', 'Berry Hill', 'Green Hills', 'The Nations', 'Sylvan Park / West Nashville', 'Bellevue', 'MetroCenter', 'Antioch / Cane Ridge', 'Hermitage / Donelson', 'Madison / Rivergate', 'Brentwood', 'Franklin / Cool Springs', 'Mt. Juliet', 'Murfreesboro / Smyrna', 'Hendersonville / Gallatin'];
const C_CREDIT = ['700+', '650–699', '600–649', 'Under 600', 'Not sure'];
const C_TOUR_PREF = ['In Nashville, tours in person', 'Remote, visiting to tour', 'Remote, tour for me', 'Virtual tours'];
const C_PRIORITY = ['Price', 'Location', 'The apartment'];
const CALL_SCRIPT = [
{
id: 'open',
title: 'Open',
say: ['Hello, [name]?  (wait for the yes)', "I'm Andres with Nashville Apartment Locators. I'm reaching out about your inquiry for help finding an apartment in Nashville. Still a good time to chat? It'll take about 10 minutes."],
ask: [{id: 'time', text: 'Good time to talk (about 10 min)'}],
},
{
id: 'locator',
title: 'Used a locator before?',
say: ['Have you used a locator service before?'],
branch: {
label: 'Their answer',
field: 'fldhivvd4rSTXA72t',
options: [
{name: 'Yes', say: ["Perfect. In case you were charged a fee by a previous locator: our service is 100% free to you. The apartments pay us for referring you as a resident, at no cost to you."]},
{name: 'No', say: ['Quick rundown: I find the places that fit, send you the options, set up tours, and help you through applying. The apartments pay me, so it costs you nothing.', 'Sound good if I help you find your next place?']},
],
},
ask: [
{id: 'confirm', text: 'They want my help', key: true},
{id: 'mention', text: '"If you contact or visit a community, mention you\'re working with me"', key: true, hint: 'First contact decides who gets credit.'},
{id: 'toured', text: 'Toured or filled out a guest card anywhere yet? (note which)', key: true, fields: [{f: 'fldQ05dVcBSOlJJk3', label: 'Already toured / guest cards', kind: 'text'}]},
],
},
{
id: 'basics',
title: 'Confirm the basics',
say: ["It looks like you're looking for [beds], around [budget], moving in around [date]. Is that right?"],
ask: [
{id: 'beds', text: 'Bedrooms (and baths if it matters)', fields: [{f: 'fldpScpv9R8EnJUBb', label: 'Bedrooms', kind: 'select', options: C_BEDS}, {f: 'fldZjSk4qwVajeUyB', label: 'Baths', kind: 'select', options: C_BATHS}]},
{id: 'budget', text: 'Budget, max', fields: [{f: 'fldpI0P4GxnR52Kqx', label: 'Max budget', kind: 'money'}]},
{id: 'move', text: 'Move-in date / window', fields: [{f: 'fldMiQI05pPW2v6xG', label: 'Move in from', kind: 'date'}, {f: 'fldqBLNGxd65QMwjY', label: 'Move in by', kind: 'date'}]},
{id: 'areas', text: 'Areas they want', fields: [{f: 'fldFwY81PiYQdkzrt', label: 'Areas', kind: 'multi', options: C_AREAS}]},
{id: 'extra', text: 'Anything else from their inquiry'},
],
},
{
id: 'gaps',
title: 'The ones I miss',
tip: 'Ask these every time. They decide which places will actually approve them.',
ask: [
{id: 'lease', text: 'Current lease end + notice deadline', key: true, fields: [{f: 'fldwKulbEvA0BouBo', label: 'Lease ends', kind: 'date'}, {f: 'fldA7LIWVbnVQ4iCs', label: 'Notice needed', kind: 'text', placeholder: 'e.g. 60 days'}]},
{id: 'who', text: "Who's on the lease (roommates, partner, co-signer)", key: true, fields: [{f: 'fldJW6PKqAORLEcJ9', label: 'On the lease', kind: 'text', placeholder: 'Just them / partner Sam / co-signer'}]},
{
id: 'pets',
text: 'Pets: type, breed, weight',
key: true,
fields: [
{f: 'fldXLO2mHle5ZlOe4', label: 'Dogs', kind: 'num'},
{f: 'fldSDDZcGzDGm3oNK', label: 'Dog breed / weight', kind: 'text'},
{f: 'fldn9xF4h0zT59m5t', label: 'Cats', kind: 'num'},
{f: 'fldDk71brxVRAkJdE', label: 'Cat breed', kind: 'text'},
],
},
{id: 'work', text: 'Where they work / commute', key: true, fields: [{f: 'fldLdn9Onhs4Tl9gO', label: 'Employer / where', kind: 'text'}, {f: 'fldVryM1YPGw1iNQa', label: 'Occupation', kind: 'text'}]},
{
id: 'credit',
text: 'Credit or rental history I should know about?',
key: true,
hint: '"…so I only send places that will approve you."',
fields: [{f: 'fldWL4cfIq48hLH0y', label: 'Credit', kind: 'select', options: C_CREDIT}, {f: 'fldtBfdJOg62uk6fw', label: 'Anything to know (evictions, income, etc.)', kind: 'long'}],
},
],
},
{
id: 'search',
title: 'Where they are in the search',
ask: [
{id: 'far', text: 'How far along is the search?', fields: [{f: 'fldlYa0jbv4Tyiidi', label: 'Search so far', kind: 'text', placeholder: 'Just started / touring this weekend / ready to apply'}]},
{id: 'stood', text: 'Communities that stood out, good or bad', fields: [{f: 'fldHmCr91Ds6kaWBL', label: 'Stood out', kind: 'text'}]},
{id: 'remote', text: 'In Nashville or remote? Visiting to tour, or tour for them?', fields: [{f: 'fldN5JnoNmR7klOcZ', label: 'Touring', kind: 'select', options: C_TOUR_PREF}]},
{id: 'tourtimes', text: 'Best days/times to tour', key: true, fields: [{f: 'fldi1C8acDm8Cab26', label: 'Tour times', kind: 'text', placeholder: 'Weekdays after 5, Sat mornings'}]},
],
},
{
id: 'wants',
title: 'Deal breakers, must-haves, nice-to-haves',
say: ["Anything you'd call a deal breaker, a must-have, or a nice-to-have?", 'For example: deal breaker, first floor. Must-have, a balcony. Nice-to-have, a reserved parking space.'],
ask: [
{id: 'breakers', text: 'Deal breakers', fields: [{f: 'fld0GFcEyZN4XeSmo', label: 'Deal breakers', kind: 'long'}]},
{id: 'musts', text: 'Must-haves', fields: [{f: 'flduPyih9IgU7dYb2', label: 'Must-haves', kind: 'long'}]},
{id: 'nice', text: 'Nice-to-haves', fields: [{f: 'fldvf6bVWeecyj5yY', label: 'Nice-to-haves', kind: 'long'}]},
{id: 'priority', text: '"If you had to pick one: price, location, or the apartment itself?"', key: true, fields: [{f: 'fldIzkgVofTapgyla', label: 'Top priority', kind: 'select', options: C_PRIORITY}]},
],
},
{
id: 'recap',
title: 'Recap',
say: ["So you're looking for [beds] around [budget], moving in [date], in [areas], with [must-haves], and no [deal breakers]. Did I get that right?"],
ask: [{id: 'recapok', text: 'They confirmed the recap'}],
},
{
id: 'next',
title: 'Next steps + book the follow-up',
say: ["Next, I'll run the search and send you the options that fit by [day]. Then we'll go over them on a quick call like this one.", 'Does [day] at [time] or [day] at [time] work better?'],
ask: [
{id: 'booked', text: 'Search review call booked on the call', key: true},
{id: 'partner', text: 'Partner/decision-maker joining that call?'},
],
tip: 'If they need to check with a partner or their schedule: "No problem. I\'m texting you a link right now so you can grab a time." Send the search review link before you hang up and set a follow-up for 3 days.',
},
{
id: 'close',
title: 'Close',
say: ['Any questions, thoughts or concerns before I let you go? Enjoy the rest of your [day / evening].'],
ask: [{id: 'questions', text: 'Asked for questions / concerns'}],
},
];

const CALL_ITEMS = CALL_SCRIPT.reduce((a, st) => a.concat(st.ask || []), []);
const callStore = (id) => `nal.callscript.v1.${id}`;
const callLoad = (id) => { try { return JSON.parse(localStorage.getItem(callStore(id)) || '') || { checked: {}, branch: {}, notes: '' }; } catch (e) { return { checked: {}, branch: {}, notes: '' }; } };
const callSave = (id, v) => { try { localStorage.setItem(callStore(id), JSON.stringify(v)); } catch (e) {} };
function CallPicker() {
  const [q, setQ] = useState(''); const [list, setList] = useState(null);
  useEffect(() => { const h = setTimeout(() => api('call/leads?q=' + encodeURIComponent(q)).then((x) => setList(x.leads)).catch(() => setList([])), 250); return () => clearTimeout(h); }, [q]);
  return html`<main><input type="text" placeholder="Search lead by name or phone" value=${q} onInput=${(e) => setQ(e.target.value)} />
    <p class="meta">${q ? 'Matches' : 'Calls scheduled (today first)'}</p>
    ${list === null ? html`<div class="empty">Loading…</div>` : !list.length ? html`<div class="empty">No one to call.</div>` : list.map((l) => html`<${Link} class="row" href=${'/app/call/' + l.id}><div><div class="nm">${l.name}</div><div class="rs">${[l.stage, l.meeting && 'call ' + l.meeting].filter(Boolean).join(' · ')}</div></div><span class="d">›</span></${Link}>`)}</main>`;
}
function CallPage(props) {
  const id = props.id;
  const [l, setL] = useState(null); const [err, setErr] = useState(''); const [st, setSt] = useState(callLoad(id)); const [vals, setVals] = useState({}); const [only, setOnly] = useState(false); const [open, setOpen] = useState({});
  const [outcome, setOutcome] = useState(''); const [srDay, setSrDay] = useState(''); const [srTime, setSrTime] = useState(''); const [srMsg, setSrMsg] = useState(null); const [busy, setBusy] = useState(false);
  useEffect(() => { api('call/' + id).then((x) => { setL(x); setVals(x.values); props.setTitle(x.name); }).catch((e) => setErr(e.message)); }, [id]);
  const upd = (n) => { setSt(n); callSave(id, n); };
  if (!l) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading…</div>`}</main>`;
  const write = async (f, v) => { setVals({ ...vals, [f]: v }); try { await api(`call/${id}/act`, { action: 'field', f, v }); } catch (e) { setErr('Could not save: ' + e.message); } };
  const filled = (i) => (i.fields || []).some((sp) => { const v = vals[sp.f]; return Array.isArray(v) ? v.length : v !== '' && v != null; });
  const covered = (i) => !!st.checked[i.id] || filled(i);
  const keyMissing = CALL_ITEMS.filter((i) => i.key && !covered(i));
  const done = CALL_ITEMS.filter(covered).length;
  const fn = firstName(l.name);
  const money0 = (v) => (Number(v) > 0 ? '$' + Number(v).toLocaleString() : '');
  const sd = (v) => (v ? shortDay(v) : '');
  const fill = (line) => {
    const beds = vals.fldpScpv9R8EnJUBb; const from = sd(vals.fldMiQI05pPW2v6xG); const by = sd(vals.fldqBLNGxd65QMwjY);
    const date = from && by && from !== by ? `between ${from} and ${by}` : from ? `around ${from}` : by ? `by ${by}` : '';
    const areas = vals.fldFwY81PiYQdkzrt || [];
    const rep = { '[name]': fn, '[beds]': beds ? (beds === 'Studio' ? 'a studio' : `a ${beds.toLowerCase()}`) : '', '[budget]': money0(vals.fldpI0P4GxnR52Kqx), '[date]': date, '[areas]': areas.length ? (areas.length > 3 ? `${areas.slice(0, 3).join(', ')} and nearby` : areas.join(', ')) : '', '[must-haves]': String(vals.flduPyih9IgU7dYb2 || '').replace(/\s*\n\s*/g, ', '), '[deal breakers]': String(vals.fld0GFcEyZN4XeSmo || '').replace(/\s*\n\s*/g, ', ') };
    return line.split(/(\[[^\]]+\])/g).map((p) => (/^\[[^\]]+\]$/.test(p) ? (rep[p] ? html`<b style="color:var(--brass2)">${rep[p]}</b>` : html`<span style="color:var(--mute)">${p}</span>`) : p));
  };
  const field = (sp) => {
    const v = vals[sp.f] ?? '';
    if (sp.kind === 'select') return html`<div style="margin-top:6px"><span class="meta">${sp.label}</span><${Chips} options=${sp.options} value=${v} onChange=${(o) => write(sp.f, v === o ? '' : o)} /></div>`;
    if (sp.kind === 'multi') return html`<div style="margin-top:6px"><span class="meta">${sp.label}</span><${Chips} multi=${true} options=${sp.options} value=${Array.isArray(v) ? v : []} onChange=${(a) => write(sp.f, a)} /></div>`;
    const common = { value: v, placeholder: sp.placeholder || '', onInput: (e) => setVals({ ...vals, [sp.f]: e.target.value }), onBlur: (e) => write(sp.f, e.target.value) };
    return html`<label class="meta" style="display:block;margin-top:6px">${sp.label}${sp.kind === 'long' ? html`<textarea style="min-height:64px" ...${common}></textarea>` : html`<input type=${sp.kind === 'date' ? 'date' : 'text'} inputmode=${sp.kind === 'num' || sp.kind === 'money' ? 'decimal' : null} ...${common} />`}</label>`;
  };
  const srDefault = `Hey ${fn}, it's Andres. Great talking with you! Here's the link to grab a time once you've had a chance to check in on your end. We'll go over and rank your apartment options together: ${SEARCH_REVIEW_LINK}`;
  const srText = srMsg ?? srDefault;
  const srIso = srDay && srTime ? ctLocalToIso(srDay, srTime) : '';
  const invite = (() => { if (!srIso) return ''; const a = new Date(srIso); const b = new Date(a.getTime() + 15 * 60000); const g = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); const p = new URLSearchParams({ action: 'TEMPLATE', text: `Apartment Search Review & Ranking (${l.name})`, dates: `${g(a)}/${g(b)}`, details: 'Going over your apartment options and ranking them together.\n\nAndres Herrera\nNashville Apartment Locator', location: String(l.phone).replace(/\D/g, '').slice(-10), ctz: 'America/Chicago' }); if (l.email) p.set('add', l.email); return 'https://calendar.google.com/calendar/render?' + p.toString(); })();
  const finish = async () => { setBusy(true); setErr(''); try { const r = await api(`call/${id}/act`, { action: 'finish', outcome, srIso, srText: outcome === 'checkin' ? srText : '', notes: st.notes || '', missing: keyMissing.map((i) => i.text.replace(/["“”]/g, '').split('(')[0].trim()) }); try { localStorage.removeItem(callStore(id)); } catch (e) {} props.toast(r.said); go('/app/leads/' + id); } catch (e) { setErr(e.message); } setBusy(false); };
  const tel = String(l.phone).replace(/[^0-9+]/g, '');
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    <div class="card"><div class="meta">${[l.phone, l.source, l.detail].filter(Boolean).join(' · ')}</div>
      <div style="margin-top:6px"><span class="pill">${l.stage || 'New'}</span>${l.meeting && html`<span class="pill">call ${l.meeting}</span>`}${l.searchReview && html`<span class="pill g">search review ${l.searchReview}</span>`}</div>
      <div class="btns" style="margin-top:6px">${tel && html`<a class="b p" href=${'tel:' + tel}>Call ${fn}</a>`}<button class=${'b' + (only ? ' on' : '')} onClick=${() => setOnly(!only)}>${only ? '✓ ' : ''}Only what's left</button><button class="b" onClick=${() => upd({ checked: {}, branch: {}, notes: st.notes })}>Clear checks</button></div>
      <p class="meta" style="margin-bottom:0">${done}/${CALL_ITEMS.length} covered · ${keyMissing.length ? `${keyMissing.length} must-asks left` : 'all must-asks covered ✓'}</p></div>
    ${CALL_SCRIPT.map((step) => {
      const items = (step.ask || []).filter((i) => !only || !covered(i));
      if (only && !items.length && !step.branch) return null;
      const allDone = (step.ask || []).length && (step.ask || []).every(covered);
      return html`<section class="sec"><h3>${allDone ? '✓ ' : ''}${step.title}</h3><div class="card">
        ${(step.say || []).map((line) => html`<p style="margin:0 0 8px;font-size:15px;line-height:1.45">${fill(line)}</p>`)}
        ${step.branch && html`<div class="chips">${step.branch.options.map((o) => html`<button class=${'chip' + (st.branch[step.id] === o.name ? ' on' : '')} onClick=${() => { const n = st.branch[step.id] === o.name ? '' : o.name; upd({ ...st, branch: { ...st.branch, [step.id]: n } }); if (step.branch.field) write(step.branch.field, n); }}>${o.name}</button>`)}</div>
          ${step.branch.options.filter((o) => o.name === st.branch[step.id]).map((o) => o.say.map((line) => html`<p style="margin:6px 0;font-size:15px">${fill(line)}</p>`))}`}
        ${step.tip && html`<p class="meta" style="color:var(--brass2)">${step.tip}</p>`}
        ${items.map((i) => html`<div style="border-top:1px solid var(--faint);padding:8px 0">
          <button class="lnk" style="color:var(--cream);text-decoration:none;font-size:14px;text-align:left" onClick=${() => upd({ ...st, checked: { ...st.checked, [i.id]: !st.checked[i.id] } })}>${covered(i) ? '☑' : '☐'} ${i.text}${i.key ? html` <span class="pill br" style="margin-left:4px">must</span>` : null}</button>
          ${i.hint && html`<div class="meta">${i.hint}</div>`}
          ${(i.fields || []).length > 0 && html`<div>${(open[i.id] || !filled(i) ? i.fields.map(field) : html`<button class="lnk" onClick=${() => setOpen({ ...open, [i.id]: true })}>Edit answers</button>`)}</div>`}
        </div>`)}
      </div></section>`;
    })}
    <section class="sec"><h3>Notes</h3><textarea value=${st.notes || ''} placeholder="Anything else from the call" onInput=${(e) => upd({ ...st, notes: e.target.value })}></textarea></section>
    <section class="sec"><h3>Finish the call</h3><div class="card">
      ${keyMissing.length > 0 && html`<p class="meta" style="color:#F0B4B4">Didn't get: ${keyMissing.map((i) => i.text.replace(/["“”]/g, '').split('(')[0].trim()).join('; ')}</p>`}
      <div class="btns"><button class=${'b' + (outcome === 'booked' ? ' on' : '')} onClick=${() => setOutcome('booked')}>Booked the search review call</button><button class=${'b' + (outcome === 'checkin' ? ' on' : '')} onClick=${() => setOutcome('checkin')}>They'll check in first</button><button class=${'b' + (outcome === 'nofit' ? ' on' : '')} onClick=${() => setOutcome('nofit')}>Not a fit</button></div>
      ${outcome === 'booked' && html`<div style="margin-top:8px"><div class="two"><input type="date" value=${srDay} onInput=${(e) => setSrDay(e.target.value)} /><input type="time" value=${srTime} onInput=${(e) => setSrTime(e.target.value)} /></div>
        ${invite ? html`<a class="b" style="margin-top:8px" href=${invite} target="_blank" rel="noreferrer">Send calendar invite ↗</a><p class="meta">Opens Google Calendar filled in (15 min${l.email ? `, ${l.email} as the guest` : ', no email on file so add them'}). Make sure it's your nashapts.com calendar, then Save and Send.</p>` : html`<p class="meta">Pick the day and time, or leave it blank if they'll book from the link.</p>`}</div>`}
      ${outcome === 'checkin' && html`<div style="margin-top:8px"><textarea value=${srText} onInput=${(e) => setSrMsg(e.target.value)}></textarea><p class="meta">Sends from your phone when you finish, with a follow-up in 3 days.</p></div>`}
      ${outcome !== 'checkin' && html`<button class="lnk" style="margin-top:8px" disabled=${busy} onClick=${async () => { setBusy(true); try { const r = await api(`call/${id}/act`, { action: 'textLink', message: srText }); props.toast(r.said); } catch (e) { setErr(e.message); } setBusy(false); }}>Text them the search review link now</button>`}
      <div class="btns" style="margin-top:10px"><button class="b p" disabled=${busy || !outcome} onClick=${finish}>${busy ? 'Saving…' : 'Finish call'}</button></div>
    </div></section>
  </main>`;
}

// ---------- Lead card ----------
function LeadCard(props) {
  const id = props.id;
  const [l, setL] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState('');
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState('');
  const [day, setDay] = useState(ctDate(1));
  const [time, setTime] = useState('10:00');
  const [lost, setLost] = useState({ r: '', note: '', back: '', where: '', fit: [] });
  const [showLog, setShowLog] = useState(false);
  const load = () => api('leads/' + id).then((x) => { setL(x); setErr(''); props.setTitle(x.name); }).catch((e) => setErr(e.message));
  useEffect(() => { setL(null); setPanel(''); setNote(''); load(); }, [id]);
  async function act(body, after) {
    setBusy(true); setErr('');
    try { const r = await api('leads/' + id + '/act', body); props.toast(r.said ? `${l.name.split(' ')[0]}: ${r.said}` : 'Saved'); setPanel(''); if (after) after(); await load(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  const ids = listCache?.ids || [];
  const at = ids.indexOf(id);
  if (err && !l) return html`<main><div class="err">${err}</div></main>`;
  if (!l) return html`<main><div class="empty">Loading…</div></main>`;
  const phone = ten(l.number);
  const textHref = smsHref(l.number, msg);
  const review = `Hey ${first(l.name)}, it's Andres. Here's the link to grab a time once you've had a chance to check in on your end. We'll go over and rank your apartment options together: ${SEARCH_REVIEW_LINK}`;
  const toggle = (p, init) => { setPanel(panel === p ? '' : p); if (init !== undefined) setMsg(init); };
  const L = LOST.find((x) => x.r === lost.r);
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    <div class="card">
      <div class="meta">${l.stage || 'No stage'} · ${l.days}d in stage${l.followUp ? ` · follow up ${l.followUp}` : ''}</div>
      ${l.reason && html`<div class="reason">${l.reason}</div>`}
      ${l.lastReply && html`<div class="reply">“${l.lastReply}”<div class="meta">${fmtWhen(l.lastReplyAt)}</div></div>`}
      ${l.searchSummary && html`<div class="summary">${l.searchSummary}</div>`}
      ${l.spark === 'Matches Ready' && html`<${Link} class="pill g" href="/app/searching">📋 SparkAPT list ready · review on Searching ›</${Link}>`}
      ${l.tours.length ? html`<div style="margin:6px 0">${l.tours.map((t) => html`<span class="pill br">${t.community}${t.time ? ' · ' + fmtWhen(t.time) : ''}</span>`)}</div>` : null}
      <div class="btns" style="margin-top:10px">
        <button class=${'b' + (panel === 'text' ? ' on' : ' p')} disabled=${!phone} onClick=${() => toggle('text', l.textMessage || `Hey ${first(l.name)}, it's Andres.`)}>Text</button>
        ${phone && html`<a class="b" href=${'tel:+1' + phone}>Call</a>`}
        <${Link} class="b" href=${'/app/call/' + id}>📞 Script</${Link}>
        <button class=${'b' + (panel === 'review' ? ' on' : '')} disabled=${!phone} onClick=${() => toggle('review', review)}>${l.searchReview ? 'Resend review link' : 'Search review link'}</button>
      </div>
      ${(panel === 'text' || panel === 'review') && html`<div style="margin-top:10px">
        <textarea value=${msg} onInput=${(e) => setMsg(e.target.value)} aria-label="Message"></textarea>
        <div class="btns" style="margin-top:8px">
          <a class="b p" href=${textHref} onClick=${() => setTimeout(() => act(panel === 'review' ? { action: 'reviewSent' } : { action: 'texted', preview: msg }), 600)}>Open in Messages</a>
          <button class="b" onClick=${() => setPanel('')}>Cancel</button>
        </div>
        <div class="meta" style="margin-top:6px">Opens your Messages app with the text ready; the app logs it ${panel === 'review' ? 'and sets a follow-up in 3 days' : ''}.</div>
      </div>`}
      ${l.searchReview && html`<div class="meta" style="margin-top:6px">Search review call: ${fmtWhen(l.searchReview)}</div>`}
    </div>

    <section class="sec"><h3>Log</h3><div class="btns">
      ${['Texted', 'Called', 'No answer'].map((w) => html`<button class="b" disabled=${busy} onClick=${() => act({ action: 'log', what: w })}>${w}</button>`)}
      <button class=${'b' + (panel === 'call' ? ' on' : '')} onClick=${() => toggle('call')}>Call booked</button>
    </div>
    ${panel === 'call' && html`<div style="margin-top:8px"><div class="two"><input type="date" value=${day} onInput=${(e) => setDay(e.target.value)} aria-label="Day" /><input type="time" value=${time} step="900" onInput=${(e) => setTime(e.target.value)} aria-label="Time" /></div>
      <div class="btns" style="margin-top:8px"><button class="b p" disabled=${busy || !day || !time} onClick=${() => act({ action: 'callBooked', iso: ctLocalToIso(day, time) })}>Book call</button></div></div>`}
    </section>

    <section class="sec"><h3>Move it forward</h3><div class="btns">
      <button class="b" disabled=${busy || l.stage === 'Searching'} onClick=${() => act({ action: 'stage', stage: 'Searching' })}>Searching →</button>
      <button class="b" disabled=${busy || l.stage === 'Nurture'} onClick=${() => act({ action: 'stage', stage: 'Nurture' })}>Nurture</button>
      <button class=${'b' + (panel === 'lost' ? ' on' : ' x')} onClick=${() => toggle('lost')}>Lost</button>
    </div>
    ${panel === 'lost' && html`<div class="card" style="margin-top:8px">
      <div class="chips" style="flex-wrap:wrap">${LOST.map((x) => html`<button class=${'chip' + (lost.r === x.r ? ' on' : '')} onClick=${() => setLost({ ...lost, r: x.r })}>${x.r}</button>`)}</div>
      ${L && L.leased && html`<input type="text" placeholder="Where they leased" value=${lost.where} onInput=${(e) => setLost({ ...lost, where: e.target.value })} />`}
      ${L && L.fit && html`<div class="chips" style="flex-wrap:wrap;margin-top:6px">${FIT.map((f) => html`<button class=${'chip' + (lost.fit.includes(f) ? ' on' : '')} onClick=${() => setLost({ ...lost, fit: lost.fit.includes(f) ? lost.fit.filter((y) => y !== f) : lost.fit.concat(f) })}>${f}</button>`)}</div>`}
      <textarea style="margin-top:6px;min-height:64px" placeholder=${L && L.note ? 'Note (needed for Other)' : 'Note (optional)'} value=${lost.note} onInput=${(e) => setLost({ ...lost, note: e.target.value })}></textarea>
      <div class="chips" style="margin-top:6px"><span class="meta" style="align-self:center">Check back:</span>${[['No', ''], ['1 month', ctDate(30)], ['3 months', ctDate(91)], ['6 months', ctDate(182)]].map(([t, v]) => html`<button class=${'chip' + (lost.back === v ? ' on' : '')} onClick=${() => setLost({ ...lost, back: v })}>${t}</button>`)}</div>
      <div class="btns" style="margin-top:6px"><button class="b x" disabled=${busy || !lost.r || (L && L.note && !lost.note.trim())} onClick=${() => act({ action: 'lost', reason: lost.r, note: lost.note, checkBack: lost.back, where: lost.where, fit: lost.fit }, () => setLost({ r: '', note: '', back: '', where: '', fit: [] }))}>${lost.r ? `Yes, Lost: ${lost.r}` : 'Pick a reason'}</button></div>
    </div>`}
    </section>

    <section class="sec"><h3>Follow up</h3><div class="btns">
      ${FOLLOW.map(([t, n]) => html`<button class="b" disabled=${busy} onClick=${() => act({ action: 'followUp', days: n, label: t.toLowerCase() })}>${t}</button>`)}
    </div></section>

    <section class="sec"><h3>Note</h3>
      <textarea placeholder="Adds a line to the Log" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea>
      <div class="btns" style="margin-top:8px"><button class="b" disabled=${busy || !note.trim()} onClick=${() => act({ action: 'note', text: note }, () => setNote(''))}>Save note</button>
      <button class="b" onClick=${() => setShowLog(!showLog)}>${showLog ? '▾' : '▸'} Recent log</button></div>
      ${showLog && html`<div class="log">${l.log || 'Nothing logged yet.'}</div>`}
    </section>

    <div class="nav2">
      <button class="b" style="flex:1" disabled=${at <= 0} onClick=${() => go('/app/leads/' + ids[at - 1])}>‹ Prev</button>
      <button class="b p" style="flex:2" disabled=${busy || l.doneToday} onClick=${() => act({ action: 'done' }, () => { if (at >= 0 && ids[at + 1]) go('/app/leads/' + ids[at + 1]); })}>${l.doneToday ? 'Done today ✓' : 'Done today'}</button>
      <button class="b" style="flex:1" disabled=${at < 0 || at >= ids.length - 1} onClick=${() => go('/app/leads/' + ids[at + 1])}>Next ›</button>
    </div>
  </main>`;
}

// ---------- sign-in ----------
function SignIn(props) {
  const ref = useRef(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let tries = 0;
    fetch('/api/app/config').then((r) => r.json()).then(({ clientId }) => {
      if (!clientId) { setErr('Sign-in isn’t set up yet.'); return; }
      const start = () => {
        if (!window.google?.accounts?.id) { if (tries++ < 50) return setTimeout(start, 200); setErr('Google sign-in didn’t load. Check your connection.'); return; }
        window.google.accounts.id.initialize({
          client_id: clientId, auto_select: true, use_fedcm_for_prompt: true,
          callback: async (res) => {
            const r = await fetch('/api/app/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential: res.credential }), credentials: 'same-origin' });
            const j = await r.json().catch(() => ({}));
            if (r.ok) props.done(); else setErr(j.error || 'Sign-in failed.');
          },
        });
        window.google.accounts.id.renderButton(ref.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with' });
        window.google.accounts.id.prompt();
      };
      start();
    }).catch(() => setErr('Can’t reach the sign-in service.'));
  }, []);
  return html`<div class="signin"><div class="boot-mark">N</div><h1>NashApts</h1><p>Sign in with your NashApts Google account</p><div ref=${ref}></div>${err && html`<p>${err}</p>`}</div>`;
}

// ---------- root ----------
function App() {
  const [path, setPath] = useState(location.pathname + location.search);
  const [state, setState] = useState(DEMO ? 'in' : 'checking');
  const [toast, setToast] = useState('');
  const [badge, setBadge] = useState(0);
  const [title, setTitle] = useState('');
  setPathGlobal = setPath;
  onSignedOut = () => setState('out');
  useEffect(() => {
    const pop = () => setPath(location.pathname + location.search);
    window.addEventListener('popstate', pop);
    if (!DEMO) fetch('/api/app/me', { credentials: 'same-origin' }).then((r) => setState(r.ok ? 'in' : 'out')).catch(() => setState('out'));
    return () => window.removeEventListener('popstate', pop);
  }, []);
  if (state === 'checking') return html`<div class="boot"><div class="boot-mark">N</div><div class="boot-text">Loading…</div><div class="boot-bar"><i></i></div></div>`;
  if (state === 'out') return html`<${SignIn} done=${() => setState('in')} />`;
  const p = path.split('?')[0];
  const m = p.match(/^\/app\/leads\/(rec[A-Za-z0-9]{14})\/?$/);
  let body;
  let head;
  if (m) {
    const name = (listCache?.all || []).find((r) => r.id === m[1])?.name;
    head = html`<${Header} kicker="Stage 1 of 5 · Leads" title=${name || title || 'Lead'} back=${true} />`;
    body = html`<${LeadCard} key=${m[1]} id=${m[1]} toast=${setToast} setTitle=${setTitle} />`;
  } else if (/^\/app\/call\/rec[A-Za-z0-9]{14}/.test(p)) {
    const lid = p.split('/')[3];
    head = html`<${Header} kicker="Leads · call script" title=${title || 'Call'} back=${true} />`;
    body = html`<${CallPage} key=${lid} id=${lid} toast=${setToast} setTitle=${setTitle} />`;
  } else if (p.startsWith('/app/call')) {
    head = html`<${Header} kicker="Leads · call script" title="Who are you calling?" back=${true} />`;
    body = html`<${CallPicker} />`;
  } else if (p.startsWith('/app/add')) {
    head = html`<${Header} kicker="Nashapts" title="Quick Add" back=${true} />`;
    body = html`<${QuickAdd} toast=${setToast} />`;
  } else if (p.startsWith('/app/todos')) {
    head = html`<${Header} kicker="Nashapts · Business" title="Business to-dos" />`;
    body = html`<${Todos} toast=${setToast} />`;
  } else if (p.startsWith('/app/posts')) {
    head = html`<${Header} kicker="Nashapts · Business" title="Post Queue" />`;
    body = html`<${PostQueue} toast=${setToast} />`;
  } else if (/^\/app\/communities\/rec[A-Za-z0-9]{14}/.test(p)) {
    const pid = p.split('/')[3];
    head = html`<${Header} kicker="Community" title=${title || 'Community'} back=${true} />`;
    body = html`<${RecordPage} key=${pid} path=${'communities/' + pid} toast=${setToast} setTitle=${setTitle} />`;
  } else if (p.startsWith('/app/communities')) {
    head = html`<${Header} kicker="Nashapts" title="Communities" />`;
    body = html`<${Communities} />`;
  } else if (/^\/app\/clients\/rec[A-Za-z0-9]{14}/.test(p)) {
    const cid = p.split('/')[3];
    head = html`<${Header} kicker="Stage 5 of 5 · Client" title=${title || 'Client'} back=${true} />`;
    body = html`<${RecordPage} key=${cid} path=${'clients/' + cid} toast=${setToast} setTitle=${setTitle} />`;
  } else if (p.startsWith('/app/clients')) {
    head = html`<${Header} kicker="Stage 5 of 5" title="Clients" />`;
    body = html`<${Clients} toast=${setToast} />`;
  } else if (p.startsWith('/app/leased')) {
    head = html`<${Header} kicker="Stage 4 of 5" title="Leased" />`;
    body = html`<${Leased} toast=${setToast} />`;
  } else if (p.startsWith('/app/tours')) {
    head = html`<${Header} kicker="Stage 3 of 5" title="Tours" />`;
    body = html`<${Tours} toast=${setToast} />`;
  } else if (p.startsWith('/app/searching')) {
    head = html`<${Header} kicker="Stage 2 of 5" title="Searching" />`;
    body = html`<${Searching} toast=${setToast} />`;
  } else if (p.startsWith('/app/leads')) {
    head = html`<${Header} kicker="Stage 1 of 5" title="Leads" />`;
    body = html`<${Leads} setBadge=${setBadge} toast=${setToast} />`;
  } else {
    head = null;
    body = html`<${MyDay} setBadge=${setBadge} toast=${setToast} />`;
  }
  return html`<div class="app">${head}${body}<${Toast} text=${toast} clear=${() => setToast('')} /><${Tabs} path=${p} badge=${badge} /></div>`;
}

render(html`<${App} />`, document.getElementById('root'));

// ---------- demo data (localhost only, for layout checks) ----------
function demo(path) {
  const leads = [
    { id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', stage: 'Searching', reason: 'Texted back', days: 2, followUp: '', spark: 'Matches Ready' },
    { id: 'recAAAAAAAAAAAAA2', name: 'Sample Lead', stage: 'Reaching Out', reason: 'Follow-up due', days: 5, followUp: '2026-12-04', spark: '' },
    { id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', stage: 'New', reason: 'New today', days: 0, followUp: '', spark: '' },
    { id: 'recAAAAAAAAAAAAA4', name: 'Example Client', stage: 'Touring', reason: '', days: 4, followUp: '', spark: '' },
  ];
  if (path === 'day') return Promise.resolve({ today: ctDate(0), reply: 2, follow: 1, tag: 0, lists: 1, toursToday: 1, tourSends: 1, postTour: 0, clientTexts: 0, applied: 0, review: 2, publish: 19, runs: [{ date: ctDate(-1) }], next: { id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', reason: 'Texted back', lastReply: 'Saturday works! Can we see Eleven North first?' }, tourList: [{ community: 'Eleven North', time: '11:00 AM' }] });
  if (path === 'leads') return Promise.resolve({ leads });
  if (path === 'clients') return Promise.resolve({
    texts: [{ id: 'recX0000000000002', title: 'Example Client · Week Before', kind: 'Week Before', drafted: '2026-12-03', phone: '6155550102', message: 'Hey! One week until move-in at Demo Flats. Anything I can help with?', client: { id: 'recC0000000000001', name: 'Example Client', community: 'Demo Flats', unit: '208', moveIn: 'Jan 2, 2027', end: '' } }],
    renew: [{ id: 'recC0000000000002', name: 'Sample Client', community: 'Example Yards', unit: '1103', moveIn: '', end: 'Feb 28, 2027', notice: 'Dec 30, 2026' }],
    waiting: [{ id: 'recC0000000000003', name: 'Demo Client', community: '', unit: '', moveIn: '', end: '', waiting: 'Invoice not paid after 45 days' }],
    media: [{ id: 'recP0000000000001', file: 'IMG_2041.jpg', link: 'https://drive.google.com', sub: 'Dec 3, 2:14 PM' }], mediaTotal: 1,
  });
  if (path === 'clients/all') return Promise.resolve({ clients: [{ id: 'recC0000000000001', name: 'Example Client', community: 'Demo Flats', moveIn: '2027-01-02', stage: '1 Pre-Move-In' }, { id: 'recC0000000000002', name: 'Sample Client', community: 'Example Yards', moveIn: '2026-02-28', stage: '5 Lease Ending' }] });
  if (/^clients\/rec/.test(path)) return Promise.resolve({ id: 'recC0000000000001', name: 'Example Client', sections: [
    { title: 'Contact', fields: [{ id: 'f1', label: 'Phone', type: 'phone', value: '(615) 555-0102' }, { id: 'f2', label: 'Email', type: 'email', value: 'client@example.com' }, { id: 'f3', label: 'Birthday', type: 'date', value: '' }, { id: 'f4', label: 'Source', type: 'select', choices: ['Website', 'Referral'], value: 'Website' }] },
    { title: 'Lease', fields: [{ id: 'f5', label: 'Community', type: 'prop', value: 'Demo Flats' }, { id: 'f6', label: 'Unit #', type: 'text', value: '208' }, { id: 'f7', label: 'Lease rate', type: 'currency', value: 1720 }, { id: 'f8', label: 'Move-in', type: 'date', value: '2027-01-02' }, { id: 'f9', label: 'Lease end', type: 'ro', value: '2028-01-01' }, { id: 'f10', label: 'Entered in Ambivo', type: 'checkbox', value: false }] },
    { title: 'Notes', fields: [{ id: 'f11', label: 'Notes', type: 'long', value: 'Has a dog named Biscuit.' }] } ] });
  if (path === 'communities') return Promise.resolve({ communities: [{ id: 'recQ0000000000001', name: 'Demo Flats', hood: 'Germantown', rent: '$1,450–$2,600', status: 'Contracted', special: '6 weeks free on 13 months', pet: true, second: false, leases: 3 }, { id: 'recQ0000000000002', name: 'Example Yards', hood: 'The Gulch', rent: '$1,800–$3,900', status: 'Does Not Pay', special: '', pet: true, second: true, leases: 0 }] });
  if (/^communities\/rec/.test(path)) return Promise.resolve({ id: 'recQ0000000000001', name: 'Demo Flats', links: { map: 'https://maps.google.com', drive: 'https://drive.google.com' }, photos: [],
    plans: [{ id: 'p1', name: 'A1', beds: '1 Bed', baths: 1, sqft: 702, sqftMax: '', rent: 1450, checked: '2026-11-30', active: true, img: '', folder: 'https://drive.google.com' }, { id: 'p2', name: 'B2', beds: '2 Bed', baths: 2, sqft: 1040, sqftMax: 1100, rent: 1795, checked: '2026-11-30', active: true, img: '', folder: '' }],
    sections: [{ title: 'Overview', fields: [{ id: 'a', label: 'Neighborhood', type: 'select', choices: ['Germantown'], value: 'Germantown' }, { id: 'b', label: 'Address', type: 'address', value: '100 Example St, Nashville, TN' }, { id: 'c', label: 'Website', type: 'url', value: 'https://example.com' }, { id: 'd', label: 'Unit types', type: 'multi', value: 'Studio, 1 Bed, 2 Bed' }] },
      { title: 'Leasing office', fields: [{ id: 'e', label: 'Phone', type: 'phone', value: '(615) 555-0199' }, { id: 'f', label: 'Email', type: 'email', value: 'leasing@example.com' }] },
      { title: 'Specials', fields: [{ id: 'g', label: 'Current specials', type: 'long', value: '6 weeks free on 13 months' }] },
      { title: 'Deal', fields: [{ id: 'h', label: 'Contract status', type: 'select', choices: ['Contracted', 'Does Not Pay'], value: 'Contracted' }, { id: 'i', label: 'Fee %', type: 'percent', value: 50 }, { id: 'j', label: 'Total commission', type: 'romoney', value: 2400 }] } ] });
  if (path === 'posts') return Promise.resolve({ hiddenNoMedia: 1, airtable: 'https://airtable.com', posts: [
    { id: 'recR0000000000001', stage: 'suggested', title: '2BR in Germantown • 6 Weeks Free • $1,795/mo', platform: 'Facebook Marketplace', community: 'Demo Flats', hood: 'Germantown', rent: 1795, special: '6 weeks free', unit: '', beds: '2', baths: 2, sqft: 1040, pricedOn: '2026-12-01', description: 'Spacious 2 bed…', leads: 0, meta: '', folder: '', photos: [], plan: { name: 'B2', layoutStatus: 'Approved', media: [{ key: 'a1', thumb: '/app/assets/icon-512.png', full: '', video: false }, { key: 'a2', thumb: '/app/assets/icon-192.png', full: '', video: false }] } },
    { id: 'recR0000000000002', stage: 'renew', title: '1 Bed 1 Bath in The Gulch, $1,650', platform: 'Craigslist', community: 'Example Yards', hood: 'The Gulch', rent: 1650, special: '', unit: '', beds: '1', baths: 1, sqft: 700, pricedOn: '', description: 'x', leads: 2, meta: 'Renew today', folder: 'https://drive.google.com', photos: [{ key: 'b', thumb: '/app/assets/icon-192.png', full: '/app/assets/icon-512.png' }], plan: null },
    { id: 'recR0000000000003', stage: 'live', title: 'Studio in Midtown • $1,300/mo', platform: 'Facebook Marketplace', community: 'Demo Flats', hood: 'Midtown', rent: 1300, special: '', unit: '', beds: 'Studio', baths: 1, sqft: 500, pricedOn: '', description: 'x', leads: 5, meta: 'Live 6 days', folder: '', photos: [], plan: null } ] });
  if (path.startsWith('posts/leads')) return Promise.resolve({ leads: [{ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover' }] });
  if (path === 'todos') return Promise.resolve({ web: 3, shoots: 'https://airtable.com', errands: [{ id: 'recF0000000000001', name: 'Photos at Demo Flats', type: 'Photo visit', when: 'Thu 12/4 2:00 PM' }], flags: [{ id: 'recR0000000000003', title: 'Studio in Midtown • $1,300/mo', community: 'Demo Flats', status: 'Posted', flag: 'Listing not found on Marketplace search.', url: '' }],
    signups: [{ id: 'recQ0000000000002', name: 'Example Yards', status: 'Email sent', due: '2026-12-04', last: '12/1 9:00 AM · Locator email sent', phone: '6155550199', email: 'leasing@example.com', area: 'The Gulch', manager: 'Sample Mgmt' }],
    leasing: [{ id: 'recW0000000000001', ids: ['recW0000000000001'], community: 'Demo Flats', to: 'leasing@example.com', subject: 'Quick question', body: 'Hi team,\n\nIs the pet fee still $300?', qs: ['Pet fee: website says $300'] }],
    visits: [{ id: 'recQ0000000000001', name: 'Demo Flats', to: '', subject: 'Photo visit', body: 'Hi! Could I stop by…', plans: 'A1, B2', asked: '' }] });
  if (path.startsWith('quickadd/leads')) return Promise.resolve({ leads: [{ id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', stage: 'Touring' }, { id: 'recAAAAAAAAAAAAA2', name: 'Sample Lead', stage: 'Searching' }] });
  if (path.startsWith('quickadd/units')) return Promise.resolve({ groups: [{ name: 'Eleven North', propId: 'recQ0000000000001', items: [{ id: 'recM0000000000001', unit: '412', plan: 'B2', rent: 1795, status: 'Loved' }, { id: 'recM0000000000004', unit: '508', plan: 'B2', rent: 1830, status: 'Found' }] }] });
  if (path === 'leads/extras') return Promise.resolve({ untagged: [{ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', created: '2026-12-04' }], posts: [{ id: 'recR0000000000003', title: 'Studio in Midtown • $1,300/mo', status: 'Posted' }], blocked: [{ id: 'recB0000000000001', name: 'Sample Sender', email: 'sender@example.com', phone: '', msg: 'Looking for a 1 bed in January.', why: 'Looks like spam', got: 'Thu 12/4 3:10 PM' }] });
  if (path.startsWith('call/leads')) return Promise.resolve({ leads: [{ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', stage: 'Call Scheduled', meeting: 'Fri 12/5 10:00 AM' }] });
  if (/^call\/rec\w+$/.test(path)) return Promise.resolve({ id: 'recAAAAAAAAAAAAA3', name: 'Demo Mover', phone: '(615) 555-0103', email: 'mover@example.com', source: 'Facebook Marketplace', detail: '', stage: 'Call Scheduled', meeting: 'Fri 12/5 10:00 AM', searchReview: '', values: { fldpScpv9R8EnJUBb: '2 Bedrooms', fldpI0P4GxnR52Kqx: '1900', fldMiQI05pPW2v6xG: '2027-01-15', fldFwY81PiYQdkzrt: ['Germantown', 'The Nations'] } });
  if (path.startsWith('props')) return Promise.resolve({ props: [{ id: 'recQ0000000000001', name: 'Demo Flats' }] });
  if (path === 'leased') return Promise.resolve({
    applied: [{ id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', number: '6155550100', link: 'https://example.com/apply', units: [{ id: 'recM0000000000001', name: 'Eleven North #412' }] }],
    fill: [{ id: 'recC0000000000001', name: 'Example Client', community: 'Demo Flats', gaps: ['Lease Signed', 'Term'], ambivo: false, signed: '', moveIn: '2027-01-02', unit: '208', unitSaved: '208', rate: 1720, rateSaved: 1720, term: '' }],
    comms: [{ id: 'recO0000000000001', title: 'Invoice $850', sub: 'Email says: Example C. · Demo Flats' }],
    clients: [{ id: 'recC0000000000001', name: 'Example Client' }, { id: 'recC0000000000002', name: 'Sample Client' }],
  });
  if (path === 'tours') return Promise.resolve({
    today: [{ id: 'recT0000000000001', community: 'Eleven North', time: '11:00 AM', who: 'Test Renter', hasEmail: true }],
    sends: [{ id: 'recT0000000000002', community: 'Demo Flats', who: 'Sample Lead', when: 'Sat 12/6 2:00 PM', email: 'leasing@example.com', preview: 'Hi Demo Flats team, I would like to schedule a tour…' }],
    touring: [{ id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', stage: 'Touring', number: '6155550100', summary: '2 bd · $1,800 · Germantown', choices: [{ id: 'recM0000000000001', label: 'Eleven North #412' }],
      tours: [{ id: 'recT0000000000001', community: 'Eleven North', status: 'Confirmed', time: '2026-12-04T17:00:00Z', when: 'Thu 12/4 11:00 AM', past: true, reaction: '', why: '', units: 1 }, { id: 'recT0000000000003', community: 'The Sample Lofts', status: 'Requested', time: '', when: '', past: false, reaction: '', why: '', units: 0 }] }],
    post: [{ id: 'recX0000000000001', title: 'Test Renter · Post-tour', kind: 'Post-tour', drafted: '2026-12-04', phone: '6155550100', message: 'Hey Test, great touring with you today! What stood out?' }],
  });
  if (path === 'searching') return Promise.resolve({ leads: [
    { id: 'recAAAAAAAAAAAAA1', name: 'Test Renter', number: '6155550100', summary: '2 bd · $1,800 · Germantown · move 1/15', spark: 'Matches Ready', ready: true, followUp: '2026-12-07', tours: ['Eleven North'], tourable: [{ id: 'recM0000000000009', community: 'The Sample Lofts', status: 'Loved' }], units: [
      { id: 'recM0000000000001', community: 'Eleven North', unit: '412', rent: 1795, sqft: 1040, plan: 'B2', avail: '2027-01-10', area: 'Germantown', skipped: false, include: true, link: 'https://app.sparkapt.com', commission: '50%', notes: '6 weeks free on 13 months' },
      { id: 'recM0000000000002', community: 'Demo Flats', unit: '208', rent: 1720, sqft: 980, plan: 'B1', avail: '2027-01-02', area: 'Salemtown', skipped: false, include: true, link: '', notes: '' },
      { id: 'recM0000000000003', community: 'Example Yards', unit: '1103', rent: 1910, sqft: 1102, plan: 'B4', avail: '2027-01-20', area: 'North Gulch', skipped: true, include: false, link: '', notes: '' } ] },
    { id: 'recAAAAAAAAAAAAA2', name: 'Sample Lead', number: '6155550101', summary: '1 bd · $1,500 · The Nations', spark: 'Queued', ready: false, followUp: '', tours: [], tourable: [], units: [] } ] });
  const m = path.match(/^leads\/(rec\w+)$/);
  if (m) { const r = leads.find((x) => x.id === m[1]) || leads[0]; return Promise.resolve({ ...r, number: '6155550100', searchSummary: '2 bd · $1,800 · Germantown · move 1/15', lastReply: 'Saturday works! Can we see Eleven North first?', lastReplyAt: new Date().toISOString(), textMessage: 'Perfect, I’ll set Eleven North for Saturday at 11 and send you the time.', meeting: '', searchReview: '', log: '12/4 9:02 AM · Texted\n12/2 4:10 PM · Called', fit: [], doneToday: false, tours: [{ community: 'Eleven North', time: '', status: 'Draft' }] }); }
  return Promise.resolve({ ok: true, said: 'Saved (demo)' });
}
