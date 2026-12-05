// NashApts app · Clients, client records, Communities (loaded on demand)
import { AT, Alerts, CLOSED, Chips, DEMO, FIT, FOLLOW, Header, LOST, Link, PAGES, SEARCH_REVIEW_LINK, STAGE_ORDER, Tabs, TextCard, Toast, api, b64u, copyText, ctDate, ctLocalToIso, first, firstName, fmtWhen, go, html, money, prettyDay, priority, pushOK, pushOn, render, setRouter, setSignedOut, shortDay, smsHref, ten, useEffect, useMemo, useRef, useState } from './core.js';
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

export { Clients, RecordPage, Communities };
