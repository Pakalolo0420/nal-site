// NashApts app · Searching, Tours, Leased (loaded on demand)
import { Notes, AT, Alerts, CLOSED, Chips, DEMO, FIT, FOLLOW, Header, LOST, Link, PAGES, SEARCH_REVIEW_LINK, STAGE_ORDER, Tabs, TextCard, Toast, api, b64u, copyText, ctDate, ctLocalToIso, first, firstName, fmtWhen, go, html, money, prettyDay, priority, pushOK, pushOn, render, setRouter, setSignedOut, shortDay, smsHref, ten, useEffect, useMemo, useRef, useState } from './core.js';
// ---------- Searching (stage 2) ----------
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
      ${l.summary && html`<${Notes} text=${l.summary} short=${true} />`}${l.shortlist ? html`<a class="pill br" style="text-decoration:none" href=${l.shortlist} target="_blank" rel="noreferrer">📋 Shortlist page ↗</a>` : null}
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
    <div class="u1"><div class="w"><b>${t.community}</b>${t.units ? html` <span class="meta">${t.units} unit${t.units === 1 ? '' : 's'}</span>` : null}</div><span class=${'pill ' + (t.status === 'Confirmed' ? 'g' : '')} style="margin:0;white-space:nowrap">${t.status === 'Confirmed' ? '✓ ' : ''}${t.status}</span></div>
    ${t.reply ? html`<div class="meta" style=${'margin-top:4px;' + (/Replied \(check\)/.test(t.reply) ? 'color:#F0C98A' : '')}>✉ ${t.reply.replace(/^\S+ \S+ \S+ · /, '')}</div>` : null}
    ${t.time && !t.past && t.status === 'Request Sent' ? html`<div class="btns" style="margin-top:6px"><button class="b" disabled=${props.busy} onClick=${() => props.act(t.id, { action: 'confirmed' })}>✓ They confirmed</button></div>` : null}
    ${!t.time ? html`<${WhenPicker} label="Set tour and draft email" busy=${props.busy} onPick=${(iso) => props.act(t.id, { action: 'time', iso })} />` : html`<div class="meta" style="margin-top:4px">${t.when}</div>`}
    ${t.time && t.past && html`<div style="margin-top:8px"><div class="btns">${['Loved it', 'Maybe', 'Not for me'].map((r) => html`<button class=${'b' + (t.reaction === r ? ' on' : '')} disabled=${props.busy} onClick=${() => props.act(t.id, { action: 'react', r })}>${r}</button>`)}</div>
      <input type="text" style="margin-top:8px" placeholder="Why, in a few words" value=${why} onInput=${(e) => setWhy(e.target.value)} /></div>`}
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
          ${l.summary && html`<${Notes} text=${l.summary} short=${true} />`}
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

export { Searching, Tours, Leased };
