// NashApts app core: shared constants, router, API, helpers, shell. Pages import from here.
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
function setRouter(fn) { setPathGlobal = fn; }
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
function setSignedOut(fn) { onSignedOut = fn; }
async function api(path, body) {
  if (DEMO) return (await import('./demo.js')).demo(path, body);
  const r = await fetch('/api/app/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' } : { credentials: 'same-origin' });
  if (r.status === 401) { onSignedOut(); throw new Error('Signed out'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ? j.error + (j.detail ? ` (${j.detail})` : '') : `Error ${r.status}`);
  return j;
}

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

const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'them';

const shortDay = (iso) => { if (!iso) return ''; const [y, mo, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, mo - 1, d, 12)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }); };

const money = (v) => (v === '' || v == null ? '' : '$' + Number(v).toLocaleString('en-US'));
const prettyDay = (v) => (v ? shortDay(v) + ', ' + String(v).slice(0, 4) : '');

const Chips = (props) => html`<div class="chips" style="flex-wrap:wrap">${props.options.map((o) => html`<button class=${'chip' + ((props.multi ? props.value.includes(o) : props.value === o) ? ' on' : '')} onClick=${() => props.onChange(props.multi ? (props.value.includes(o) ? props.value.filter((x) => x !== o) : props.value.concat(o)) : o)}>${o}</button>`)}</div>`;

async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { try { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; } } }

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

// Lead search notes ("Budget: … Beds: … Areas: …") as labeled rows instead of one long paragraph.
const NOTE_LABELS = ['Budget', 'Beds', 'Bedrooms', 'Baths', 'Move-in', 'Move in', 'Timeline', 'Areas', 'Occupants', 'Pets', 'Must haves', 'Must-haves', 'Nice to haves', 'Nice-to-haves', 'Deal breakers', 'Dealbreakers', 'Parking', 'Work', 'Employer', 'Commute', 'Credit', 'Income', 'Lease', 'Notes'];
const NOTE_SHORT = ['Budget', 'Beds', 'Bedrooms', 'Move-in', 'Move in', 'Areas'];
function parseNotes(text) {
  const t = String(text || '').trim(); if (!t) return [];
  const re = new RegExp('(^|[\\s.;])(' + NOTE_LABELS.map((x) => x.replace(/[-]/g, '\\-')).join('|') + '):\\s*', 'gi');
  const hits = []; let m;
  while ((m = re.exec(t))) hits.push({ label: m[2], start: m.index + m[1].length, body: re.lastIndex });
  if (!hits.length) return [{ label: '', value: t }];
  const rows = []; if (hits[0].start > 0) rows.push({ label: '', value: t.slice(0, hits[0].start).trim() });
  hits.forEach((h, i) => { const v = t.slice(h.body, i + 1 < hits.length ? hits[i + 1].start : t.length).trim().replace(/[;,]\s*$/, ''); if (v) rows.push({ label: h.label.replace(/^./, (c) => c.toUpperCase()), value: v }); });
  return rows;
}
function noteValue(r) {
  if (/^budget$/i.test(r.label) && /^\$?\d[\d,]*$/.test(r.value)) return '$' + Number(r.value.replace(/[$,]/g, '')).toLocaleString('en-US');
  if (/haves|breakers/i.test(r.label)) { const parts = r.value.split(/(?<=[.)])\s+(?=[A-Z])/).map((x) => x.trim()).filter(Boolean); if (parts.length > 1) return html`<ul>${parts.map((x) => html`<li>${x}</li>`)}</ul>`; }
  return r.value;
}
function Notes(props) {
  const [more, setMore] = useState(false);
  const rows = parseNotes(props.text); if (!rows.length) return null;
  const shortRows = props.short ? rows.filter((r) => NOTE_SHORT.some((k) => k.toLowerCase() === r.label.toLowerCase())) : rows;
  const show = props.short && !more && shortRows.length ? shortRows : rows;
  return html`<div class="notes">${show.map((r) => (r.label ? html`<span class="nk">${r.label}</span><span class="nv">${noteValue(r)}</span>` : html`<span class="nv" style="grid-column:1/-1">${r.value}</span>`))}
    ${props.short && shortRows.length && rows.length > shortRows.length ? html`<button class="lnk" style="grid-column:1/-1;justify-self:start" onClick=${() => setMore(!more)}>${more ? '▴ Less' : `▸ ${rows.length - shortRows.length} more (must-haves, nice-to-haves…)`}</button>` : null}</div>`;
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

export { Notes, parseNotes, AT, Alerts, CLOSED, Chips, DEMO, FIT, FOLLOW, Header, LOST, Link, PAGES, SEARCH_REVIEW_LINK, STAGE_ORDER, Tabs, TextCard, Toast, api, b64u, copyText, ctDate, ctLocalToIso, first, firstName, fmtWhen, go, html, money, prettyDay, priority, pushOK, pushOn, render, setRouter, setSignedOut, shortDay, smsHref, ten, useEffect, useMemo, useRef, useState };
