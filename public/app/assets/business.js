// NashApts app · Post Queue, Business to-dos, Quick Add (loaded on demand)
import { AT, Alerts, CLOSED, Chips, DEMO, FIT, FOLLOW, Header, LOST, Link, PAGES, SEARCH_REVIEW_LINK, STAGE_ORDER, Tabs, TextCard, Toast, api, b64u, copyText, ctDate, ctLocalToIso, first, firstName, fmtWhen, go, html, money, prettyDay, priority, pushOK, pushOn, render, setRouter, setSignedOut, shortDay, smsHref, ten, useEffect, useMemo, useRef, useState } from './core.js';
// ---------- Post Queue ----------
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

export { PostQueue, Todos, QuickAdd };
