// NashApts app · Shoots: the Shoot List (S01–S61) and website photo approvals (loaded on demand).
// Status moves forward one tap at a time (To shoot → Shot → Edited → Live); becoming Shot stamps Shot On = today.
// "Book this shoot" creates one Open Field Request; NAL · Field Scheduler / Daily Field Check book it (max 2 NAL errands a day, WYLD never moved).
import { api, ctDate, html, useEffect, useState } from './core.js';

const SHOOTS = [
  { name: '1 · Portrait session (someone shoots me)', minutes: 60, book: 'content' },
  { name: '2 · At-work day (someone shoots me)', minutes: 120, book: 'content' },
  { name: '3 · Downtown core · golden + blue hour', minutes: 120, book: 'content' },
  { name: '4 · Close-in loop · morning', minutes: 120, book: 'content' },
  { name: '5 · Suburbs drive · weekend', minutes: 180, book: 'content' },
  { name: '6 · Apartments · on photo runs', minutes: 45, book: 'photos', note: 'Filter by Area to book one stop at a time; each community also gets a photo-visit email.' },
  { name: '7 · Drone · after Part 107', minutes: 60, book: '', note: 'Book once you hold the Part 107 certificate (and LAANC for BNA airspace).' },
  { name: '8 · Design (Claude), not a shoot', minutes: 0, book: '', note: 'Claude designs these; nothing to book.' },
];
const FLOW = { 'To shoot': ['Shot', 'Mark shot'], Shot: ['Edited', 'Mark edited'], Edited: ['Live', 'Mark live'] };
const STATUSES = ['To shoot', 'Shot', 'Edited', 'Live', 'Skipped'];
const DEFAULT_STATUS = ['To shoot', 'Shot', 'Edited'];
const PRIORITIES = ['Top 5', 'High', 'Normal', 'Later'];
const GROUPS = ['Me', 'Nashville', 'Apartments', 'Brand asset'];
const SPOTS = ['Guide interior', 'Guide area photo', 'Guide banner', 'Deals listing'];
const isOpen = (s) => ['To shoot', 'Shot', 'Edited'].includes(s.status);
const byOrder = (a, b) => (a.rank || 99) - (b.rank || 99) || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.num - b.num;
const dayLabel = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }); };
const fmtStart = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const short = (s) => s.shot.split(' · ')[0];
function nextRun() {
  for (let i = 0; i < 8; i++) {
    const iso = ctDate(i); const [y, m, d] = iso.split('-').map(Number); const wd = new Date(y, m - 1, d).getDay();
    if (wd !== 2 && wd !== 6) continue;
    if (i === 0) { const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); if (hm >= '13:37') continue; return 'today 1:37 PM'; }
    return dayLabel(iso) + ' 1:37 PM';
  }
  return 'Tue/Sat';
}
const bookedLine = (r) => (r.status === 'Scheduled' && r.start ? `Booked · ${fmtStart(r.start)}` : `Requested · ${r.earliest ? dayLabel(r.earliest) : '?'} – ${r.latest ? dayLabel(r.latest) : '?'}, waiting for a slot`);
const Dots = (props) => {
  const st = props.s.status; if (st === 'Skipped') return html`<span class="pill" style="margin:0;color:#F0B4B4">Skipped</span>`;
  const step = { Shot: 1, Edited: 2, Live: 3 }[st] || 0;
  return html`<span style="display:inline-flex;gap:4px;flex:none" aria-label=${'Status ' + st}>${[1, 2, 3].map((i) => html`<span style=${`width:10px;height:10px;border-radius:50%;${i <= step ? `background:${step === 3 ? '#7FC29B' : 'var(--brass)'}` : 'border:1px solid var(--mute)'}`}></span>`)}</span>`;
};

// Shrink a phone photo so it uploads fast and stays under Airtable's 5 MB limit.
async function shrink(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) { if (file.size > 4.8e6) throw new Error('That photo is too big (5 MB max).'); return { type: file.type || 'image/jpeg', b64: await toB64(file), filename: file.name }; }
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  return { type: 'image/jpeg', b64: await toB64(blob), filename: (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg' };
}
const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

function ShotCard(props) {
  const s = props.s; const [rules, setRules] = useState(false); const [skip, setSkip] = useState(false); const [up, setUp] = useState(false);
  const step = FLOW[s.status];
  const restore = { status: s.status, shotOn: s.shotOn || '' };
  const go = (to, label) => props.run(label, () => api(`shots/${s.id}/act`, { status: to }), () => api(`shots/${s.id}/act`, restore));
  const add = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    setUp(true); try { const x = await shrink(file); await props.run('Photo added', () => api(`shots/${s.id}/photo`, x)); } catch (er) { props.err(er.message); } setUp(false);
  };
  return html`<div class="card" style=${'margin-bottom:8px' + (s.status === 'Skipped' ? ';opacity:.6' : '')}>
    <div style="display:flex;gap:8px;align-items:flex-start"><div style="flex:1;min-width:0"><b style="font-size:14px">${s.shot}</b>
      <div style="margin-top:4px">${s.priority ? html`<span class="pill br">${s.priority === 'Top 5' && s.rank ? `Top 5 · #${s.rank}` : s.priority}</span>` : null}<span class="pill">${s.status}</span>${s.shotOn ? html`<span class="meta">shot ${dayLabel(s.shotOn)}</span>` : null}</div></div><${Dots} s=${s} /></div>
    ${s.what ? html`<div style="font-size:14px;margin-top:6px;white-space:pre-wrap">${s.what}</div>` : null}
    <div style="margin-top:6px">${s.size ? html`<span class="pill">📐 ${s.size}</span>` : null}${s.best ? html`<span class="pill">⏱ ${s.best}</span>` : null}${s.who ? html`<span class="pill">📷 ${s.who}</span>` : null}${s.areas.map((a) => html`<span class="pill br">📍 ${a}</span>`)}${s.props.map((p) => html`<span class="pill">🏢 ${p.name}</span>`)}</div>
    ${s.replaces ? html`<div class="meta" style="font-style:italic">replacing: ${s.replaces}</div>` : null}
    ${s.rules ? html`<button class="lnk" onClick=${() => setRules(!rules)}>OKs + rules ${rules ? '▴' : '▾'}</button>${rules ? html`<div class="reply" style="font-size:12px;white-space:pre-wrap">${s.rules}</div>` : null}` : null}
    ${s.photos.length ? html`<div class="strip">${s.photos.map((a) => html`<a class="ph" href=${a.full} target="_blank" rel="noreferrer"><img src=${a.thumb} alt="" loading="lazy" /></a>`)}</div>` : null}
    <div class="btns" style="margin-top:8px">
      ${step ? html`<button class="b p" disabled=${props.busy} onClick=${() => go(step[0], `${short(s)} → ${step[0]}`)}>${step[1]} →</button>` : null}
      <label class="b" style=${up ? 'opacity:.5' : ''}>${up ? 'Uploading…' : '📷 Add photo'}<input type="file" accept="image/*" style="display:none" disabled=${up} onChange=${add} /></label>
      ${s.status === 'Skipped' ? html`<button class="b" disabled=${props.busy} onClick=${() => go('To shoot', `${short(s)} back to To shoot`)}>Restore</button>`
        : s.status === 'Live' ? null : skip ? html`<button class="b x" disabled=${props.busy} onClick=${() => { setSkip(false); go('Skipped', `${short(s)} skipped`); }}>Yes, skip it</button><button class="b" onClick=${() => setSkip(false)}>Keep</button>`
        : html`<button class="lnk" style="margin-left:auto" onClick=${() => setSkip(true)}>Skip</button>`}
    </div>
  </div>`;
}

function BookPanel(props) {
  const { shoot, shots } = props;
  const days = Array.from({ length: 35 }, (_, i) => ctDate(i + 1));
  const nProps = new Set(shots.flatMap((s) => s.props.map((p) => p.id))).size;
  const [early, setEarly] = useState(''); const [late, setLate] = useState(''); const [ok, setOk] = useState(false);
  const [mins, setMins] = useState(shoot.book === 'photos' ? shoot.minutes * Math.max(1, nProps) : shoot.minutes);
  const chip = (on) => 'chip' + (on ? ' on' : '');
  const lbl = (m) => (m < 60 ? `${m} min` : `${m / 60} hr${m > 60 ? 's' : ''}`);
  return html`<div class="card" style="margin:10px 0;border-color:var(--brass)">
    <b>Book this shoot</b>
    <p class="meta">One Field Request for these ${shots.length} open shots. The Field Scheduler (Sun) or the morning field check fits it into your week: at most 2 NAL errands a day, WYLD never moves.</p>
    ${shoot.note ? html`<p class="meta">${shoot.note}</p>` : null}
    ${shoot.book === 'photos' && nProps > 1 ? html`<p class="meta" style="color:#F0C98A">Covers ${nProps} communities. Pick an Area filter first to book one stop.</p>` : null}
    <p class="meta" style="margin:8px 0 4px">Earliest day</p><div class="chips">${days.map((d) => html`<button class=${chip(early === d)} onClick=${() => { setEarly(d); if (!late || late < d) setLate(days[Math.min(days.indexOf(d) + 6, days.length - 1)]); setOk(false); }}>${dayLabel(d)}</button>`)}</div>
    <p class="meta" style="margin:8px 0 4px">Latest day</p><div class="chips">${days.filter((d) => !early || d >= early).map((d) => html`<button class=${chip(late === d)} onClick=${() => { setLate(d); setOk(false); }}>${dayLabel(d)}</button>`)}</div>
    <p class="meta" style="margin:8px 0 4px">Time needed</p><div class="chips">${[30, 45, 60, 90, 120, 180, 240].map((m) => html`<button class=${chip(mins === m)} onClick=${() => setMins(m)}>${lbl(m)}</button>`)}</div>
    <div class="btns" style="margin-top:10px">${ok ? html`<button class="b p" disabled=${props.busy} onClick=${() => props.run('', async () => { const r = await api('shoots/book', { shots: shots.map((s) => s.id), early, late, mins }); props.onClose(); return r; })}>Yes, request ${dayLabel(early)} – ${dayLabel(late)}</button><button class="b" onClick=${() => setOk(false)}>Not yet</button>`
      : html`<button class="b p" disabled=${!early || !late} onClick=${() => setOk(true)}>${early && late ? 'Create request' : 'Pick the earliest and latest day'}</button>`}<button class="b" onClick=${props.onClose}>Cancel</button></div>
  </div>`;
}

function PickCard(props) {
  const p = props.p; const [alt, setAlt] = useState(p.alt); const [rej, setRej] = useState(false);
  const live = p.group === 'live'; const dirty = alt.trim() !== p.alt.trim();
  const prev = { action: 'restore', spot: p.spot, ok: p.ok, status: p.status };
  const act = (body, label, undo = true) => props.run(label, () => api(`picks/${p.id}/act`, body), undo ? () => api(`picks/${p.id}/act`, prev) : null);
  if (p.group === 'other') return html`<div class="card" style="margin-bottom:8px;display:flex;gap:10px">
    ${p.photo ? html`<a href=${p.photo.full} target="_blank" rel="noreferrer" style="flex:none"><img src=${p.photo.thumb} alt=${p.alt || 'Photo'} style="width:96px;height:96px;object-fit:cover;border-radius:10px" /></a>` : null}
    <div style="min-width:0;flex:1"><b style="font-size:14px">${[p.area || 'No area', p.room].filter(Boolean).join(' · ')}</b><div class="meta">${p.uses}</div>${p.why ? html`<div class="meta">${p.why}</div>` : null}
      <div class="btns" style="margin-top:6px">${rej ? html`<button class="b x" disabled=${props.busy} onClick=${() => act({ action: 'reject' }, 'Photo rejected')}>Yes, reject</button><button class="b" onClick=${() => setRej(false)}>Keep it</button>` : html`<button class="b" onClick=${() => setRej(true)}>Reject photo</button>`}</div></div>
  </div>`;
  return html`<div class="card" style="margin-bottom:10px;padding:0;overflow:hidden">
    ${p.photo ? html`<a href=${p.photo.full} target="_blank" rel="noreferrer"><img src=${p.photo.thumb} alt=${p.alt || 'Photo'} style="width:100%;max-height:340px;object-fit:cover;display:block" /></a>` : html`<div class="meta" style="padding:30px;text-align:center">No photo attached</div>`}
    <div style="padding:12px">
      <b>${[p.area || 'No area', p.room].filter(Boolean).join(' · ')}</b>${p.prop ? html`<div class="meta">${p.prop} (never shown on the site)</div>` : null}
      ${live ? html`<div style="margin-top:6px"><span class="pill g">${p.spot || 'On website'}${p.placedOn ? ` · placed ${dayLabel(p.placedOn)}` : ''}</span></div>`
        : html`<p class="meta" style="margin:10px 0 4px">Spot on the website</p><div class="chips" style="flex-wrap:wrap">${SPOTS.map((x) => html`<button class=${'chip' + (p.spot === x ? ' on' : '')} disabled=${props.busy} onClick=${() => x !== p.spot && act({ action: 'spot', spot: x }, `Spot: ${x}`)}>${x}</button>`)}</div>`}
      <p class="meta" style="margin:10px 0 4px">Alt text</p>
      ${live ? html`<div style="font-size:14px">${p.alt || '—'}</div>` : html`<textarea placeholder="Describe the place, never who should live there. No community names." value=${alt} onInput=${(e) => setAlt(e.target.value)}></textarea>
        ${dirty ? html`<div class="btns" style="margin-top:6px"><button class="b p" disabled=${props.busy} onClick=${() => act({ action: 'alt', alt }, 'Alt text saved', false)}>Save alt text</button><button class="b" onClick=${() => setAlt(p.alt)}>Cancel</button></div>` : null}`}
      ${p.proposal ? html`<details open=${!live} style="margin-top:8px"><summary class="meta">Proposal</summary><div style="font-size:14px;white-space:pre-wrap">${p.proposal}</div></details>` : null}
      ${p.shots ? html`<div class="meta" style="margin-top:4px">📸 Fills shot: <b>${p.shots}</b></div>` : null}
      <div class="btns" style="margin-top:10px">
        ${p.group === 'approve' ? html`<button class="b p" disabled=${props.busy || !p.spot || dirty} onClick=${() => act({ action: 'ok', on: true }, `On the website at the next run · ${props.when}`)}>✓ Put on website</button>` : null}
        ${p.group === 'waiting' ? html`<span class="meta" style="color:#BFE0CB;align-self:center">Approved · goes live ${props.when}</span><button class="b" disabled=${props.busy} onClick=${() => act({ action: 'ok', on: false }, 'Approval taken back')}>Not yet</button>` : null}
        ${!live ? html`<button class="b" disabled=${props.busy} onClick=${() => act({ action: 'notForWeb' }, 'Not for the website')}>Not for the website</button>` : null}
        ${!live ? (rej ? html`<button class="b x" disabled=${props.busy} onClick=${() => act({ action: 'reject' }, 'Photo rejected')}>Yes, reject photo</button><button class="b" onClick=${() => setRej(false)}>Keep it</button>` : html`<button class="b" onClick=${() => setRej(true)}>Reject photo</button>`) : null}
        ${live && p.page ? html`<a class="b" href=${p.page} target="_blank" rel="noreferrer">View page ↗</a>` : null}
      </div>
      ${p.group === 'approve' && dirty ? html`<p class="meta">Save the alt text first.</p>` : null}
    </div>
  </div>`;
}

function WebPhotos(props) {
  const [showLive, setShowLive] = useState(false); const [showOther, setShowOther] = useState(false);
  const g = (k) => props.picks.filter((p) => p.group === k);
  const live = g('live').sort((a, b) => String(b.placedOn).localeCompare(String(a.placedOn))); const other = g('other'); const when = nextRun();
  const card = (p) => html`<${PickCard} key=${p.id + p.spot + p.ok + p.alt} p=${p} when=${when} busy=${props.busy} run=${props.run} />`;
  const head = (t, n, hint) => html`<section class="sec"><h3>${t} (${n})</h3><p class="meta" style="margin:-4px 2px 8px">${hint}</p></section>`;
  return html`<div>
    ${head('To approve', g('approve').length, 'Check the spot and alt text, then Put on website. Nothing changes on the site until the next run.')}
    ${g('approve').length ? g('approve').map(card) : html`<p class="meta">Nothing to approve. New suggestions come after Friday's photo picks; the Tue/Sat run proposes a spot.</p>`}
    ${g('waiting').length ? html`${head('Approved, waiting to go live', g('waiting').length, `The next run (${when}) places these.`)}${g('waiting').map(card)}` : null}
    ${head('Live', live.length, 'On the website now.')}
    ${(showLive ? live : live.slice(0, 4)).map(card)}${live.length > 4 ? html`<button class="lnk" onClick=${() => setShowLive(!showLive)}>${showLive ? 'Show fewer' : `Show all ${live.length}`}</button>` : null}
    ${other.length ? html`${head('Social & Google picks', other.length, 'Suggested for posts. Reject any you never want used; the rest get picked up by the posting runs.')}${(showOther ? other : other.slice(0, 6)).map(card)}${other.length > 6 ? html`<button class="lnk" onClick=${() => setShowOther(!showOther)}>${showOther ? 'Show fewer' : `Show all ${other.length}`}</button>` : null}` : null}
  </div>`;
}

function Shoots(props) {
  const qs = new URLSearchParams(location.search);
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [undo, setUndo] = useState(null);
  const [pane, setPane] = useState(qs.get('p') || ''); const [view, setView] = useState(''); const [booking, setBooking] = useState(false);
  const [filters, setFilters] = useState(false); const [pri, setPri] = useState(''); const [grp, setGrp] = useState(''); const [stat, setStat] = useState(DEFAULT_STATUS); const [area, setArea] = useState(''); const [top, setTop] = useState('');
  const load = () => api('shoots').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const run = async (label, fn, undoFn) => {
    setBusy(true); setErr('');
    try { const r = await fn(); props.toast((r && r.said) || label || 'Saved'); setUndo(undoFn ? { label: (r && r.said) || label, fn: undoFn } : null); await load(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  if (!d) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading shoots…</div>`}</main>`;
  const toApprove = d.picks.filter((p) => p.group === 'approve').length;
  const p = pane || (toApprove ? 'web' : 'shoots');
  const shots = d.shots.slice().sort(byOrder);
  const liveReq = Object.fromEntries(d.reqs.map((r) => [r.id, r]));
  const match = (s, withStatus = true) => (!pri || s.priority === pri) && (!grp || s.group === grp) && (!area || s.areas.includes(area)) && (!withStatus || stat.includes(s.status));
  const nFilters = [pri, grp, area].filter(Boolean).length + (stat.join() !== DEFAULT_STATUS.join() ? 1 : 0);
  const areas = [...new Set(shots.flatMap((s) => s.areas))].sort();
  const shoot = SHOOTS.find((x) => x.name === view);
  const card = (s) => html`<${ShotCard} key=${s.id + s.status + s.photos.length} s=${s} busy=${busy} run=${run} err=${setErr} />`;
  const undoBar = undo && html`<div class="card" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="meta">${undo.label}</span><button class="b" disabled=${busy} onClick=${() => { const u = undo; setUndo(null); run('Undone', u.fn); }}>Undo</button></div>`;
  const filterBox = filters && p === 'shoots' && html`<div class="card" style="margin-bottom:10px">
    <p class="meta" style="margin:0 0 4px">Priority</p><div class="chips">${PRIORITIES.map((o) => html`<button class=${'chip' + (pri === o ? ' on' : '')} onClick=${() => setPri(pri === o ? '' : o)}>${o}</button>`)}</div>
    <p class="meta" style="margin:8px 0 4px">Group</p><div class="chips">${GROUPS.map((o) => html`<button class=${'chip' + (grp === o ? ' on' : '')} onClick=${() => setGrp(grp === o ? '' : o)}>${o}</button>`)}</div>
    <p class="meta" style="margin:8px 0 4px">Status</p><div class="chips">${STATUSES.map((o) => html`<button class=${'chip' + (stat.includes(o) ? ' on' : '')} onClick=${() => setStat(stat.includes(o) ? stat.filter((x) => x !== o) : stat.concat(o))}>${o}</button>`)}</div>
    <p class="meta" style="margin:8px 0 4px">Area</p><select value=${area} onChange=${(e) => setArea(e.target.value)}><option value="">All areas</option>${areas.map((a) => html`<option value=${a}>${a}</option>`)}</select>
    ${nFilters ? html`<button class="lnk" style="margin-top:8px" onClick=${() => { setPri(''); setGrp(''); setArea(''); setStat(DEFAULT_STATUS); }}>Clear filters</button>` : null}
  </div>`;
  let body;
  if (p === 'web') body = html`<${WebPhotos} picks=${d.picks} busy=${busy} run=${run} />`;
  else if (shoot) {
    const inShoot = shots.filter((s) => s.shoot === shoot.name); const shown = inShoot.filter((s) => match(s));
    const open = inShoot.filter((s) => match(s, false) && s.status === 'To shoot');
    const unbooked = open.filter((s) => !s.reqs.some((id) => liveReq[id]));
    const frs = [...new Set(open.flatMap((s) => s.reqs.filter((id) => liveReq[id])))].map((id) => liveReq[id]);
    body = html`<div>
      <button class="lnk" onClick=${() => { setView(''); setBooking(false); }}>‹ All shoots</button>
      <h2 style="font-family:var(--serif);font-size:20px;margin:6px 0 2px">${shoot.name}</h2>
      <p class="meta">${inShoot.filter(isOpen).length} left · ${inShoot.filter((s) => s.status === 'Live').length} live · showing ${shown.length}</p>
      ${frs.map((r) => html`<div class="card" style="margin:8px 0;border-color:rgba(120,170,140,.5)"><b style="color:#BFE0CB">${bookedLine(r)}</b><div class="meta">${r.name}</div></div>`)}
      ${shoot.book && !booking && unbooked.length ? html`<div class="btns" style="margin:8px 0"><button class="b p" onClick=${() => setBooking(true)}>📅 Book this shoot · ${unbooked.length} shot${unbooked.length === 1 ? '' : 's'}</button></div>` : null}
      ${shoot.book && !frs.length && !unbooked.length ? html`<p class="meta">Nothing left to shoot here.</p>` : null}
      ${!shoot.book ? html`<p class="meta">${shoot.note}</p>` : null}
      ${booking && unbooked.length ? html`<${BookPanel} shoot=${shoot} shots=${unbooked} busy=${busy} run=${run} onClose=${() => setBooking(false)} />` : null}
      ${shown.length ? shown.map(card) : html`<p class="meta">No shots match these filters.</p>`}
    </div>`;
  } else {
    const top5 = shots.filter((s) => s.priority === 'Top 5').sort((a, b) => (a.rank || 99) - (b.rank || 99));
    body = html`<div>
      <section class="sec"><h3>Top 5 <small class="meta">${top5.filter((s) => s.status === 'Live').length} of ${top5.length} live</small></h3>
        ${top5.map((s) => (top === s.id ? html`<div><button class="lnk" onClick=${() => setTop('')}>▴ Close #${s.rank}</button>${card(s)}</div>`
          : html`<button class="row" style="width:100%;text-align:left" onClick=${() => setTop(s.id)}><span class="pill br" style="margin:0">#${s.rank || '?'}</span><span style="flex:1;min-width:0"><b style="display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.shot}</b><span class="meta">${s.status}${s.best ? ' · ' + s.best : ''}</span></span><${Dots} s=${s} /></button>`))}
      </section>
      <section class="sec"><h3>Shoots</h3>
        ${SHOOTS.map((sh) => {
          const list = shots.filter((s) => s.shoot === sh.name && match(s, false)); const left = list.filter(isOpen).length; const toShoot = list.filter((s) => s.status === 'To shoot').length;
          const live = list.filter((s) => s.status === 'Live').length; const counted = list.filter((s) => s.status !== 'Skipped').length;
          const b = shots.filter((s) => s.shoot === sh.name && s.status === 'To shoot').flatMap((s) => s.reqs).map((id) => liveReq[id]).find(Boolean);
          const [n, ...rest] = sh.name.split(' · ');
          return html`<button class="card" style=${'display:block;width:100%;text-align:left;margin-bottom:8px' + (list.length ? '' : ';opacity:.5')} disabled=${!list.length} onClick=${() => { setView(sh.name); setBooking(false); window.scrollTo(0, 0); }}>
            <div style="display:flex;gap:10px;align-items:flex-start"><span class="pill" style="margin:0">${n}</span><span style="flex:1;min-width:0"><b style="font-size:14px">${rest.join(' · ')}</b><div class="meta">${left} left${toShoot !== left ? ` · ${toShoot} to shoot` : ''} · ${live} live</div></span><b style="font-size:18px">${left}</b></div>
            <div style="margin-top:8px;height:6px;border-radius:999px;background:var(--faint);overflow:hidden"><div style=${`height:100%;background:#7FC29B;width:${counted ? (live / counted) * 100 : 0}%`}></div></div>
            ${b ? html`<div style="margin-top:6px"><span class="pill g">${bookedLine(b)}</span></div>` : null}
          </button>`;
        })}
      </section>
    </div>`;
  }
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    <div class="seg"><button class=${p === 'shoots' ? 'on' : ''} onClick=${() => setPane('shoots')}>Shoots</button><button class=${p === 'web' ? 'on' : ''} onClick=${() => setPane('web')}>Website photos${toApprove ? ' ' + toApprove : ''}</button>${p === 'shoots' ? html`<button style="flex:0 0 auto;padding:0 12px" class=${filters || nFilters ? 'on' : ''} onClick=${() => setFilters(!filters)}>Filters${nFilters ? ' · ' + nFilters : ''}</button>` : null}</div>
    ${undoBar}${filterBox}${body}
  </main>`;
}

export { Shoots };
