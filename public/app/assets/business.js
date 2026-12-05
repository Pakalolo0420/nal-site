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
    <p class="meta">${Math.min(kept, 20)} photo${kept === 1 ? '' : 's'} will be copied on Accept${skip.length ? ` (${skip.length} left out)` : ''}. Tap a photo to leave it out.${r.plan.layoutStatus === 'Drafted' ? ' A floor plan drawing is waiting for your OK in Drawings.' : ''}</p>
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
      ${r.stage === 'retired' ? null : ask ? html`<button class="b x" disabled=${props.busy} onClick=${() => { setAsk(false); act({ action: 'retire' }); }}>Confirm retire</button><button class="b" onClick=${() => setAsk(false)}>Keep</button>` : html`<button class="b" onClick=${() => setAsk(true)}>Retire</button>`}
    </div>
    ${tag && html`<div style="margin-top:8px"><input type="text" placeholder="Search any lead by name" value=${q} onInput=${(e) => setQ(e.target.value)} />
      <p class="meta">${q ? 'Matches' : 'Recent Marketplace and Craigslist leads not tagged yet'}</p>
      <div class="btns">${leads.map((l) => html`<button class="b" disabled=${props.busy} onClick=${() => { setTag(false); act({ action: 'tagLead', leadId: l.id }); }}>${l.name}</button>`)}${!leads.length ? html`<span class="meta">No leads to show.</span>` : null}</div></div>`}
  </div>`;
}
// ---------- Post code search (WN146): exact lookup, read-only ----------
const isCode = (t) => /^[A-HJ-NP-Z]{2}\d{3}$/i.test(String(t || '').trim());
function CodeHit(props) {
  const code = String(props.code || '').trim().toUpperCase();
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { setD(null); setErr(''); api('posts/code/' + code).then(setD).catch((e) => setErr(e.message)); }, [code]);
  if (err) return html`<div class="err">${err}</div>`;
  if (!d) return html`<div class="empty">Looking up ${code}…</div>`;
  if (!d.post) return html`<div class="empty">No post with code ${code}</div>`;
  const p = d.post; const live = p.status === 'Posted' || p.status === 'Renew Due';
  return html`<div class="card" style="margin-bottom:10px">
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="pill g" style="margin:0">${code}</span>${PF_TAG(p.platform)}</div>
    <div style="margin-top:8px">${p.communityId ? html`<${Link} class="nm" href=${'/app/communities/' + p.communityId}>${p.community || 'Community'} ›</${Link}>` : html`<b>${p.community || '(no community)'}</b>`}</div>
    <div class="meta">${[p.unit ? 'Unit ' + p.unit : 'No unit #', p.rent ? '$' + Math.round(p.rent).toLocaleString() + '/mo' : '', p.beds === 'Studio' ? 'Studio' : p.beds ? p.beds + ' bed' : '', p.special].filter(Boolean).join(' · ')}</div>
    <div class="meta" style="margin-top:2px"><span style=${live ? 'color:#BFE0CB;font-weight:600' : ''}>${p.status || 'No status'}</span>${p.posted ? ' · posted ' + shortDay(p.posted) : ''}${p.hood ? ' · ' + p.hood : ''}</div>
    ${p.title && html`<div class="meta" style="margin-top:2px">${p.title}</div>`}
    <div class="btns" style="margin-top:8px">${p.listing ? html`<a class="b p" href=${p.listing} target="_blank" rel="noreferrer">Open listing ↗</a>` : html`<span class="meta">No listing URL yet</span>`}</div>
    <h3 class="meta" style="margin:12px 0 6px;text-transform:uppercase;letter-spacing:.14em;font-size:11px">Leads from this post (${p.leads.length})</h3>
    ${p.leads.length ? p.leads.map((l) => html`<${Link} class="row" href=${'/app/leads/' + l.id}><span style="flex:1;min-width:0"><b>${l.name || 'Unnamed'}</b><small class="meta" style="display:block">${[l.stage, l.lastReplyAt ? 'replied ' + shortDay(String(l.lastReplyAt).slice(0, 10)) : 'no reply yet'].filter(Boolean).join(' · ')}</small>${l.lastReply ? html`<small class="meta" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">"${l.lastReply}"</small>` : null}</span><span class="ar">›</span></${Link}>`) : html`<p class="meta">No leads tagged to this post yet.</p>`}
  </div>`;
}
// ---------- Post Queue: floor plan drawings, new post, winners ----------
const LS_CHIP = { Drafted: 'Drafted', 'Fix requested': 'Fix requested · fixing…', Approved: 'Approved', 'Needs drawing': 'Needs drawing · drawing tonight', "Can't draw": "Can't draw" };
function DrawingCard(props) {
  const p = props.p; const [mode, setMode] = useState(''); const [text, setText] = useState('');
  const act = (body) => props.run(() => api(`plans/${p.id}/act`, body));
  const failed = /\[Fast fix failed/.test(p.fix);
  const thumb = (a, label) => html`<div style="min-width:0"><div class="meta" style="margin-bottom:4px">${label}</div>${a ? html`<a href=${a.full} target="_blank" rel="noreferrer"><img src=${a.thumb} alt=${label} style="width:100%;height:130px;object-fit:contain;background:#fff;border-radius:8px" /></a>` : html`<div class="meta" style="height:130px;display:flex;align-items:center;justify-content:center;border:1px dashed var(--faint);border-radius:8px">None</div>`}</div>`;
  const live = p.status !== "Can't draw" && p.status !== 'Needs drawing';
  return html`<div class="card" style="margin-bottom:10px">
    <div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px;min-width:0">${p.community} · ${p.name}</b><span class=${'pill' + (p.status === "Can't draw" ? '' : ' br')} style="margin:0;white-space:nowrap">${LS_CHIP[p.status] || p.status}</span></div>
    <div class="meta">${[p.beds, p.baths ? p.baths + ' bath' : '', p.sqft ? Math.round(p.sqft).toLocaleString() + ' sq ft' : ''].filter(Boolean).join(' · ')}</div>
    ${p.status === "Can't draw" && p.fix ? html`<div class="meta" style="color:#F0B4B4;margin-top:4px">${p.fix}</div>` : null}
    ${p.status === 'Fix requested' && p.fix ? html`<div class="meta" style="margin-top:4px">Fix: ${p.fix.replace(/\s*\[Fast fix failed[^\]]*\]\s*/, ' ').trim()}${failed ? html`<br /><span style="color:#F0C98A">Fast fix failed · redrawn tonight</span>` : null}</div>` : null}
    <div class="two" style="margin-top:8px">${thumb(p.comm, "Community's image")}${thumb(p.draw, p.status === 'Approved' ? 'NAL drawing (approved)' : 'NAL drawing')}</div>
    <div class="btns" style="margin-top:8px">
      ${p.status === 'Drafted' && p.draw ? html`<button class="b p" disabled=${props.busy} onClick=${() => act({ action: 'approve' })}>Approve drawing</button>` : null}
      ${live ? html`<button class=${'b' + (mode === 'fix' ? ' on' : '')} onClick=${() => { setMode(mode === 'fix' ? '' : 'fix'); setText(''); }}>Fix…</button><button class=${'b' + (mode === 'deny' ? ' on' : '')} onClick=${() => { setMode(mode === 'deny' ? '' : 'deny'); setText(''); }}>Deny</button>` : null}
      ${p.status === 'Fix requested' ? html`<button class="b" onClick=${props.reload}>Refresh</button>` : null}
      ${p.status === "Can't draw" ? html`<button class="b" disabled=${props.busy} onClick=${() => act({ action: 'redraw' })}>Redraw</button>` : null}
    </div>
    ${mode === 'fix' && html`<div style="margin-top:8px"><input type="text" placeholder="What's wrong? e.g. that's the mech closet" value=${text} onInput=${(e) => setText(e.target.value)} /><div class="btns" style="margin-top:8px"><button class="b p" disabled=${props.busy || !text.trim()} onClick=${() => { setMode(''); act({ action: 'fix', text }); }}>Send fix</button></div></div>`}
    ${mode === 'deny' && html`<div style="margin-top:8px"><p class="meta">Don't use a floor plan drawing for this plan?</p><input type="text" placeholder="Reason (optional)" value=${text} onInput=${(e) => setText(e.target.value)} /><div class="btns" style="margin-top:8px"><button class="b x" disabled=${props.busy} onClick=${() => { setMode(''); act({ action: 'deny', why: text }); }}>Yes, no drawing</button><button class="b" onClick=${() => setMode('')}>Keep it</button></div></div>`}
  </div>`;
}
// Title rules (same as the server and the Airtable page) so the preview matches what gets saved.
const NUMW = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12' };
function specialShort(s0) {
  const t = String(s0 || '').trim(); if (!t) return '';
  let m = t.match(/\$\s?([\d,]+)\s*off/i); if (m) return `$${m[1]} Off`;
  m = t.match(/(up to\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(weeks?|months?)\s+(free|off)/i);
  if (m) { const n = NUMW[m[2].toLowerCase()] || m[2]; const u = m[3].toLowerCase().startsWith('week') ? (n === '1' ? 'Week' : 'Weeks') : n === '1' ? 'Month' : 'Months'; return `${n} ${u} Free`; }
  m = t.match(/(\d+)\s*%\s*off/i); if (m) return `${m[1]}% Off`;
  return '';
}
const fmtN = (n) => { const x = Math.round(Number(n)); return Number.isFinite(x) && x > 0 ? x.toLocaleString('en-US') : ''; };
const nbS = (nb) => { const p = String(nb || '').split(',')[0].split('/'); return p[p.length - 1].trim(); };
const inN = (nb) => (!nb ? '' : nb === 'Downtown' ? 'Downtown' : 'in ' + nb);
const fbmT = (t) => [[t.beds === 'Studio' ? 'Studio' : t.beds ? t.beds + 'BR' : '', inN(nbS(t.nb))].filter(Boolean).join(' '), specialShort(t.special), fmtN(t.rent) ? `$${fmtN(t.rent)}/mo` : ''].filter(Boolean).join(' • ');
const clT = (t) => { const bw = t.beds === 'Studio' ? 'Studio' : t.beds ? t.beds + ' Bed' : ''; return [[bw, Number(t.baths) ? `${Number(t.baths)} Bath` : '', inN(nbS(t.nb))].filter(Boolean).join(' '), specialShort(t.special), fmtN(t.rent) ? `$${fmtN(t.rent)}` : ''].filter(Boolean).join(', '); };
const NP = { laundry: ['In-unit', 'In-building', 'Available', 'None'], parking: ['Garage', 'Covered', 'Off-street', 'Street', 'Available', 'None'], ac: ['Central AC', 'AC available', 'None'], heat: ['Central', 'Electric', 'Gas', 'Available', 'None'], beds: ['Studio', '1', '2', '3', '4'] };
const BATHS = { Studio: 1, 1: 1, 2: 2, 3: 2, 4: 3 };
function NewPost(props) {
  const [q, setQ] = useState(''); const [hits, setHits] = useState([]); const [p, setP] = useState(null); const [loading, setLoading] = useState(false);
  const [v, setV] = useState({}); const set = (k, x) => setV((c) => ({ ...c, [k]: x }));
  useEffect(() => { if (p) return; const t = q.trim(); if (t.length < 2) { setHits([]); return; } const h = setTimeout(() => api('posts/new/props?q=' + encodeURIComponent(t)).then((x) => setHits(x.props)).catch(() => {}), 250); return () => clearTimeout(h); }, [q, p]);
  const pick = async (h) => {
    setLoading(true);
    try { const x = await api('posts/new/prop/' + h.id); setP(x); setQ(''); setV({ plan: '', beds: '', unit: '', rent: x.rent, special: '', ...x.defaults, pets: x.pets, saveDefaults: !x.hasDefaults, toFbm: true, toCl: true }); } catch (e) { props.err(e.message); }
    setLoading(false);
  };
  if (!p) return html`<div class="card">
    <label class="meta">Community<input type="text" placeholder="Start typing a community name" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>
    ${loading ? html`<p class="meta">Loading…</p>` : null}
    <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">${hits.map((h) => html`<button class="b" style="text-align:left;justify-content:flex-start" onClick=${() => pick(h)}><span><b>${h.name}</b> <span class="meta">· ${h.hood || 'no area'} · ${h.contract} · ${h.plans} plans</span></span></button>`)}</div>
    ${q.trim().length >= 2 && !hits.length ? html`<p class="meta">No matches yet.</p>` : null}
  </div>`;
  const plan = p.plans.find((x) => x.id === v.plan);
  const special = v.special || p.liveSpecial;
  const bits = { beds: v.beds, baths: plan && plan.baths ? plan.baths : BATHS[v.beds], nb: p.hood, special, rent: v.rent, sqft: plan ? plan.sqft : null };
  const pickPlan = (x) => { if (v.plan === x.id) return set('plan', ''); setV((c) => ({ ...c, plan: x.id, beds: x.beds || c.beds, rent: x.rent || c.rent })); };
  const folder = (plan && plan.folder) || p.folder;
  const ok = v.beds && (v.toFbm || v.toCl);
  return html`<div class="card">
    <div style="display:flex;justify-content:space-between;gap:8px"><div><b>${p.name}</b><div class="meta">${p.hood} · ${p.contract}</div></div><button class="b" onClick=${() => setP(null)}>Change</button></div>
    <h3 class="meta" style="margin:12px 0 4px">Floor plan</h3>
    ${p.plans.length ? html`<div style="display:flex;flex-direction:column;gap:6px">${p.plans.map((x) => html`<button class=${'b' + (v.plan === x.id ? ' on' : '')} style="text-align:left;justify-content:flex-start" onClick=${() => pickPlan(x)}><span><b>${x.name}</b> <span class="meta">· ${x.bedsLabel} · ${x.sqft ? Math.round(x.sqft) + ' sf' : '—'} · ${x.rent ? '$' + Number(x.rent).toLocaleString() : 'no rent'} · ${x.photos} photo${x.photos === 1 ? '' : 's'}</span></span></button>`)}</div>`
      : html`<p class="meta">No floor plans saved for this community. Pick beds below.</p>`}
    <h3 class="meta" style="margin:12px 0 4px">Beds</h3><${Chips} options=${NP.beds} value=${v.beds} onChange=${(x) => set('beds', x)} />
    <div class="two" style="margin-top:8px"><label class="meta">Rent<input type="text" inputmode="numeric" placeholder="1650" value=${v.rent} onInput=${(e) => set('rent', e.target.value.replace(/[^0-9]/g, ''))} /></label><label class="meta">Unit # (optional)<input type="text" value=${v.unit} onInput=${(e) => set('unit', e.target.value)} /></label></div>
    <label class="meta" style="display:block;margin-top:8px">Special${p.liveSpecial && !v.special ? ' (from the community)' : ''}<input type="text" placeholder="None" value=${special} onInput=${(e) => set('special', e.target.value)} /></label>
    <p class="meta" style="margin-top:8px">Photos: <b>${plan ? plan.photos : 0}</b> from the floor plan${folder ? html` · <a class="lnk" href=${folder} target="_blank" rel="noreferrer">open folder</a>` : ' · no Drive folder'}</p>
    ${['laundry', 'parking', 'ac', 'heat'].map((k) => html`<h3 class="meta" style="margin:10px 0 4px">${{ laundry: 'Laundry', parking: 'Parking', ac: 'Air conditioning', heat: 'Heating' }[k]}</h3><${Chips} options=${NP[k]} value=${v[k]} onChange=${(x) => set(k, v[k] === x ? '' : x)} />`)}
    <label class="meta" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" checked=${v.pets} onChange=${(e) => set('pets', e.target.checked)} /> Cats and dogs OK</label>
    <label class="meta" style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="checkbox" checked=${v.saveDefaults} onChange=${(e) => set('saveDefaults', e.target.checked)} /> Save blank details as this community's defaults</label>
    <h3 class="meta" style="margin:12px 0 4px">Post to</h3>
    <div class="btns"><button class=${'b' + (v.toFbm ? ' on' : '')} onClick=${() => set('toFbm', !v.toFbm)}>${v.toFbm ? '✓ ' : ''}Marketplace</button><button class=${'b' + (v.toCl ? ' on' : '')} onClick=${() => set('toCl', !v.toCl)}>${v.toCl ? '✓ ' : ''}Craigslist</button></div>
    ${v.beds ? html`<div style="margin-top:10px;font-size:13px">${v.toFbm ? html`<div><span class="meta">Marketplace title: </span><b>${fbmT(bits)}</b></div>` : null}${v.toCl ? html`<div><span class="meta">Craigslist title: </span><b>${clT(bits)}</b></div>` : null}</div>` : null}
    <div class="btns" style="margin-top:10px"><button class="b p" disabled=${props.busy || !ok} onClick=${() => props.run(async () => { const r = await api('posts/new', { prop: p.id, ...v, special }); setP(null); props.done(); return r; })}>Add to Ready</button>${!v.beds ? html`<span class="meta">Pick a floor plan or beds first.</span>` : null}</div>
  </div>`;
}
function Winners(props) {
  const [w, setW] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api('posts/winners').then((x) => setW(x.posts)).catch((e) => setErr(e.message)); }, [props.nonce]);
  if (err) return html`<div class="err">${err}</div>`;
  if (!w) return html`<div class="empty">Loading winners…</div>`;
  return html`<div><p class="meta" style="margin:0 2px 8px">Posts with the most tagged leads. Clone a winner to put it back in Ready.</p>
    ${w.length ? w.map((r) => html`<${QueueCard} key=${r.id} r=${r} busy=${props.busy} run=${props.run} toast=${props.toast} err=${props.err} />`) : html`<div class="empty">No leads tagged to posts yet. Use “+ Lead” on a live post when a Marketplace or Craigslist lead comes in.</div>`}</div>`;
}
function PostQueue(props) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [tab, setTab] = useState(''); const [bulk, setBulk] = useState(''); const [breason, setBreason] = useState('');
  const [dr, setDr] = useState(null); const [nonce, setNonce] = useState(0); const [q, setQ] = useState(new URLSearchParams(location.search).get('code') || '');
  const load = () => Promise.all([api('posts').then((x) => { setD(x); setErr(''); }), api('posts/drawings').then((x) => setDr(x.plans)).catch(() => setDr([]))]).catch((e) => setErr(e.message)).then(() => setNonce((n) => n + 1));
  useEffect(load, []);
  const run = async (fn) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  if (!d) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading posts…</div>`}</main>`;
  const g = (st) => d.posts.filter((p) => p.stage === st);
  const review = g('suggested'); const t = tab || (review.length ? 'review' : 'queue');
  const live = { fbm: 0, cl: 0 }; d.posts.filter((p) => p.stage === 'live' || p.stage === 'renew').forEach((p) => { if (p.platform === 'Craigslist') live.cl++; else if (p.platform === 'Facebook Marketplace') live.fbm++; });
  const grp = (title, list, hint) => !list.length ? html`<section class="sec" style="margin-top:10px"><h3 style="margin-bottom:0">${title} (0)</h3></section>` : html`<section class="sec"><h3>${title} (${list.length})</h3>${hint ? html`<p class="meta" style="margin:-4px 2px 8px">${hint}</p>` : null}${list.map((r) => html`<${QueueCard} key=${r.id} r=${r} busy=${busy} run=${run} toast=${props.toast} err=${setErr} />`)}</section>`;
  const qt = q.trim().toLowerCase(); const code = isCode(q);
  const found = qt && !code ? d.posts.filter((p) => [p.title, p.community, p.unit, p.hood].join(' ').toLowerCase().includes(qt)) : [];
  const search = html`<input type="text" inputmode="search" enterkeyhint="search" autocapitalize="characters" placeholder="Search posts or a code like WN146" value=${q} onInput=${(e) => setQ(e.target.value)} style="margin:4px 0 10px" />`;
  if (qt) return html`<main>${err && html`<div class="err">${err}</div>`}${search}
    ${code ? html`<${CodeHit} code=${q} />` : found.length ? found.map((r) => html`<${QueueCard} key=${r.id} r=${r} busy=${busy} run=${run} toast=${props.toast} err=${setErr} />`) : html`<div class="empty">No posts match “${q.trim()}”.</div>`}
    <button class="b" style="margin-top:6px" onClick=${() => setQ('')}>Clear search</button></main>`;
  return html`<main>
    ${err && html`<div class="err">${err}</div>`}
    ${search}
    <div class="ring" style="margin:0 0 10px"><div class="t" style="text-align:center">Live now: <b>${live.fbm}</b> Marketplace <small>(goal 8–10)</small></div><div class="t" style="text-align:center"><b>${live.cl}</b> Craigslist <small>(goal 3–4)</small></div></div>
    <div class="seg" style="flex-wrap:wrap">${[['review', 'Review', review.length], ['drawings', 'Drawings', dr ? dr.filter((p) => p.status !== 'Fix requested').length : ''], ['queue', 'Queue', g('renew').length + g('ready').length + g('drafted').length], ['create', 'New post', ''], ['winners', 'Winners', '']].map(([k, l, n]) => html`<button style="flex:1 1 30%;font-size:13px" class=${t === k ? 'on' : ''} onClick=${() => setTab(k)}>${l}${n !== '' ? ' ' + n : ''}</button>`)}</div>
    ${t === 'review' && html`<div>
      ${review.length > 1 && html`<div class="btns" style="margin-bottom:10px">${bulk === '' ? html`<button class="b" onClick=${() => setBulk('accept')}>Accept all</button><button class="b" onClick=${() => setBulk('deny')}>Deny all</button>`
        : html`<div style="width:100%"><p class="meta">${bulk === 'accept' ? `Accept all ${review.length}? Each gets its floor plan photos and moves to Ready.` : `Deny all ${review.length}? Each is retired.`}</p>
          ${bulk === 'deny' && html`<div class="chips">${['Wrong price', 'Unit gone', "Don't post this community", 'Other'].map((o) => html`<button class=${'chip' + (breason === o ? ' on' : '')} onClick=${() => setBreason(breason === o ? '' : o)}>${o}</button>`)}</div>`}
          <div class="btns"><button class=${'b ' + (bulk === 'accept' ? 'p' : 'x')} disabled=${busy} onClick=${() => { const m = bulk; setBulk(''); run(() => api('posts/bulk', { mode: m, reason: breason, ids: review.map((r) => r.id) })); }}>Yes, ${bulk} all</button><button class="b" onClick=${() => setBulk('')}>Cancel</button></div></div>`}</div>`}
      ${!review.length ? html`<div class="empty">Nothing to review.</div>` : review.map((r) => html`<${ReviewCard} key=${r.id} r=${r} busy=${busy} run=${run} toast=${props.toast} err=${setErr} />`)}
      ${d.hiddenNoMedia ? html`<p class="meta">${d.hiddenNoMedia} suggestion${d.hiddenNoMedia === 1 ? '' : 's'} hidden: no floor plan photos yet.</p>` : null}
    </div>`}
    ${t === 'queue' && html`<div>${grp('Needs renewal', g('renew'), 'Craigslist every 7 days')}${grp('Ready', g('ready'), 'Not drafted yet')}${grp('Drafted', g('drafted'), 'Drafted on Minilolo; publish, then Mark live')}${grp('Live', g('live').sort((a, b) => b.leads - a.leads), 'Most leads first')}</div>`}
    ${t === 'drawings' && html`<div><p class="meta" style="margin:0 2px 8px">NAL floor plan drawings waiting on you. Approve once per plan; approved drawings go in as the last photo of every new post for that plan.</p>
      ${!dr ? html`<div class="empty">Loading drawings…</div>` : dr.length ? dr.map((p) => html`<${DrawingCard} key=${p.id} p=${p} busy=${busy} run=${run} reload=${load} />`) : html`<div class="empty">No drawings waiting.</div>`}</div>`}
    ${t === 'create' && html`<${NewPost} busy=${busy} run=${run} err=${setErr} done=${() => setTab('queue')} />`}
    ${t === 'winners' && html`<${Winners} nonce=${nonce} busy=${busy} run=${run} toast=${props.toast} err=${setErr} />`}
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
  // A short list of what needs doing; tap a row to open just that list right under it (one open at a time), so nothing sits at the bottom of a long page.
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [shown, setShown] = useState(10); const [open, setOpen] = useState('');
  const load = () => api('todos').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message));
  useEffect(load, []);
  const run = async (body) => { setBusy(true); try { const r = await api('todos/act', body); props.toast(r.said || 'Saved'); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  if (!d) return html`<main>${err ? html`<div class="err">${err}</div>` : html`<div class="empty">Loading to-dos…</div>`}</main>`;
  const errands = () => html`<p class="meta" style="margin:0 2px 8px">Didn't happen puts it back to Open so the field scheduler books it again.</p>
    ${d.errands.map((f) => html`<div class="card" style="margin-bottom:8px"><b>${f.name}</b><div class="meta">${f.type} · ${f.when}</div><div class="btns" style="margin-top:8px"><button class="b p" disabled=${busy} onClick=${() => run({ kind: 'errand', id: f.id, done: true })}>✓ Done</button><button class="b" disabled=${busy} onClick=${() => run({ kind: 'errand', id: f.id, done: false })}>Didn't happen</button></div></div>`)}`;
  const flags = () => html`<p class="meta" style="margin:0 2px 8px">The live check couldn't decide these on its own. Pick what's true; the flag clears.</p>
    ${d.flags.map((p) => { const live = p.status === 'Posted' || p.status === 'Renew Due'; return html`<div class="card" style="margin-bottom:8px"><b>${p.title}</b><div class="meta">${[p.community, p.status].filter(Boolean).join(' · ')}</div><div class="reply">${p.flag}</div>
      <div class="btns">${live ? html`<button class="b x" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'retire' })}>Retire it</button><button class="b" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'still' })}>Still live</button>`
        : html`<button class="b p" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'live' })}>This is the one: mark live</button><button class="b" disabled=${busy} onClick=${() => run({ kind: 'flag', id: p.id, do: 'not' })}>Not this one</button>`}${p.url ? html`<a class="b" href=${p.url} target="_blank" rel="noreferrer">See listing</a>` : null}</div></div>`; })}`;
  const signups = () => html`<p class="meta" style="margin:0 2px 8px">Not paying yet. Locator-agreement emails sit in nashapartments Drafts.</p>
    ${d.signups.map((p) => { const tel = String(p.phone || '').replace(/[^0-9+]/g, ''); return html`<div class="card" style="margin-bottom:8px"><${Link} class="nm" href=${'/app/communities/' + p.id}>${p.name} ›</${Link}><div class="meta">${[p.area, p.manager, p.status || 'Not contacted', p.due && 'due ' + shortDay(p.due)].filter(Boolean).join(' · ')}</div>${p.last && html`<div class="meta">Last: ${p.last}</div>`}
      <div class="btns" style="margin-top:8px">${tel && html`<a class="b" href=${'tel:' + tel}>Call</a>`}${p.email && html`<a class="b" href=${'mailto:' + p.email}>Email</a>`}
        ${[['emailSent', 'Email sent', 'p'], ['called', 'Called'], ['talking', 'Talking'], ['agreement', 'Agreement sent'], ['week', '1 week'], ['signed', 'Signed', 'p'], ['no', 'Not interested', 'x']].map(([k, l, t]) => html`<button class=${'b' + (t ? ' ' + t : '')} disabled=${busy} onClick=${() => run({ kind: 'signup', id: p.id, do: k })}>${l}</button>`)}</div></div>`; })}`;
  const leasing = () => html`${d.leasing.slice(0, shown).map((x) => html`<${MailCard} key=${x.id} x=${x} busy=${busy} act=${(b) => run({ kind: 'leasing', id: x.id, ids: x.ids, ...b })} />`)}
    ${d.leasing.length > shown && html`<button class="b" onClick=${() => setShown(shown + 10)}>Show ${Math.min(10, d.leasing.length - shown)} more</button>`}`;
  const visits = () => html`<p class="meta" style="margin:0 2px 8px">When they reply with a time, the morning field check books it.</p>
    ${d.visits.map((x) => html`<${MailCard} key=${x.id} x=${x} busy=${busy} skip=${true} act=${(b) => run({ kind: 'visit', id: x.id, ...b })} />`)}`;
  const rows = [
    ['errands', 'Past errands: done?', 'Mark done or put back', d.errands.length, errands],
    ['flags', 'Marketplace posts to check', 'The live check needs your call', d.flags.length, flags],
    ['signups', 'Communities to sign up', 'Not paying yet', d.signups.length, signups],
    ['leasing', 'Leasing questions to send', 'Review and send from nashapartments', d.leasing.length, leasing],
    ['visits', 'Photo visit requests to send', 'Ask the office for a time', d.visits.length, visits],
  ].filter((r) => r[3] > 0);
  const none = !d.web && !rows.length;
  return html`<main>${err && html`<div class="err">${err}</div>`}
    ${none && html`<div class="empty" style="padding:24px 12px">Nothing else to do right now.</div>`}
    ${d.web > 0 && html`<${Link} class="count" href=${d.shoots}><span class="n">${d.web}</span><span class="l"><b>Website photos to approve</b><small>Opens Shoots</small></span><span class="ar">›</span></${Link}>`}
    ${rows.map(([k, l, sub, n, body]) => html`<button class="count" style="width:100%;text-align:left" onClick=${() => setOpen(open === k ? '' : k)}><span class="n">${n}</span><span class="l"><b>${l}</b><small>${sub}</small></span><span class="ar">${open === k ? '▾' : '›'}</span></button>
      ${open === k && html`<div style="margin:6px 0 14px">${body()}</div>`}`)}
    <section class="sec"><h3>Go to</h3>
      <${Link} class="count" href="/app/shoots"><span class="n">📷</span><span class="l"><b>Shoots</b><small>Shoot list, booking, website photos</small></span><span class="ar">›</span></${Link}>
      <${Link} class="count" href="/app/posts"><span class="n">✎</span><span class="l"><b>Post Queue</b><small>Review, drawings, queue, new post, winners</small></span><span class="ar">›</span></${Link}>
    </section>
  </main>`;
}

// ---------- Quick Add ----------
const QA_SOURCES = ['Facebook Marketplace', 'Craigslist', 'Website', 'Instagram', 'Recruiter Referral', 'Past Client Referral', 'Referral', 'Corporate / Relocation', 'Facebook Group', 'Google Maps', 'BNA', 'Networking', 'Reddit', 'Tik Tok'];
const QA_AREAS = ['Downtown', 'The Gulch', 'SoBro', 'Midtown', 'Music Row', 'West End', 'Germantown', 'North Nashville', 'East Nashville', '12 South', '8th Ave / Wedgewood-Houston', 'Berry Hill', 'Green Hills', 'The Nations', 'Sylvan Park / West Nashville', 'Bellevue', 'MetroCenter', 'Antioch / Cane Ridge', 'Hermitage / Donelson', 'Madison / Rivergate', 'Brentwood', 'Franklin / Cool Springs', 'Mt. Juliet', 'Murfreesboro / Smyrna', 'Hendersonville / Gallatin'];
const helloText = (name, kind) => { const f = (name || '').trim().split(/\s+/)[0] || 'there'; const base = `Hey ${f}, it's Andres with Nashville Apartment Locator. Great meeting you! This is my number, so save it and text me anytime.`; return kind === 'Hello + search review link' ? `${base} Once you've had a chance to check in on your end, grab a time here and we'll go over and rank your options together: ${SEARCH_REVIEW_LINK}` : base; };
const NEW_LEAD = { name: '', phone: '', email: '', source: 'Facebook Marketplace', brand: 'Nashville Apartment Locator', stage: 'New', detail: '', welcome: false, hello: 'No text', message: '', edited: false, budget: '', beds: '', areas: [], from: '', by: '', dogs: '', cats: '', employer: '', job: '', notes: '' };
// ---------- Quick Add: apartment deal ----------
const DEAL_BEDS = ['Studio', '1 bed', '2 beds', '3 beds'];
const DEAL_HIGH = ['Pool', 'Rooftop', 'Gym', 'In-unit W/D', 'Garage parking', 'Free parking', 'Pet friendly', 'Dog park', 'Coworking', 'Balcony', 'Skyline views', 'EV charging', 'Package lockers', 'Gated'];
function parseSpecial(s) {
  const t = String(s || '').toLowerCase(); const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, twelve: 12 };
  const wk = t.match(/(\d+(\.\d+)?|one|two|three|four|five|six|seven|eight|ten|twelve)\s*(weeks?|wks?)/); const mo = t.match(/(\d+(\.\d+)?|one|two|three|four|five|six)\s*(months?|mos?)\s*(of\s+)?(free|off)/); const off = t.match(/\$\s?([\d,]+)\s*(off|credit|gift|look)/);
  const num = (x) => (words[x] !== undefined ? words[x] : Number(x));
  return { months: mo ? String(num(mo[1])) : wk ? String(Math.round((num(wk[1]) / 4) * 100) / 100) : '', off: off ? off[1].replace(/,/g, '') : '' };
}
const NEW_DEAL = () => ({ plan: '', headline: '', hood: '', beds: '', baths: '', sqft: '', rent: '', term: '', special: '', months: '', off: '', fees: '', feesCover: '', app: '', admin: '', deposit: '', available: 'Now', description: '', highlights: [], unit: '', privateNotes: '', verified: ctDate(0), status: 'Live', featured: false, usePhotos: true });
function DealForm(props) {
  const [q, setQ] = useState(''); const [hits, setHits] = useState([]); const [p, setP] = useState(null); const [v, setV] = useState(NEW_DEAL()); const [more, setMore] = useState(false); const [busy, setBusy] = useState(false);
  const set = (k, x) => setV((c) => ({ ...c, [k]: x })); const inp = (k, extra) => (e) => set(k, extra === 'num' ? e.target.value.replace(/[^0-9.]/g, '') : e.target.value);
  useEffect(() => { if (p) return; const t = q.trim(); if (t.length < 2) { setHits([]); return; } const h = setTimeout(() => api('deals/props?q=' + encodeURIComponent(t)).then((x) => setHits(x.props)).catch(() => {}), 250); return () => clearTimeout(h); }, [q, p]);
  const pick = async (h) => { try { const x = await api('deals/prop/' + h.id); const ps = parseSpecial(x.special); setP(x); setQ(''); setV({ ...NEW_DEAL(), hood: x.areaId, special: x.special, months: ps.months, off: ps.off, highlights: x.pets ? ['Pet friendly'] : [] }); } catch (e) { props.err(e.message); } };
  if (!p) return html`<div class="card"><label class="meta">Which community?<input type="text" placeholder="Type a community name (private, never shown)" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>
    <div class="btns" style="margin-top:8px">${hits.map((h) => html`<button class="b" onClick=${() => pick(h)}>${h.name}</button>`)}</div></div>`;
  const plan = p.plans.find((x) => x.id === v.plan); const areaName = (p.hoods.find((h) => h.id === v.hood) || {}).name || '';
  const pickPlan = (x) => setV((c) => ({ ...c, plan: x.id, beds: x.beds, baths: x.baths ? String(x.baths) : '', sqft: x.sqft ? String(x.sqft) : '', rent: x.rent || '', usePhotos: x.photos > 0,
    headline: [areaName, x.beds === 'Studio' ? 'studio' : x.beds || 'apartment', p.special ? 'with a move-in special' : ''].filter(Boolean).join(' ').replace(/^./, (ch) => ch.toUpperCase()) }));
  const save = async () => { setBusy(true); props.err(''); try { const r = await api('deals', { prop: p.id, ...v }); props.toast(r.said); setP(null); setV(NEW_DEAL()); setMore(false); } catch (e) { props.err(e.message); } setBusy(false); };
  return html`<div class="card">
    <div style="display:flex;justify-content:space-between;gap:8px"><div style="min-width:0"><b>${p.name}</b><div class="meta">${[areaName, p.special ? '🎉 ' + p.special : ''].filter(Boolean).join(' · ')}</div></div><button class="b" onClick=${() => { setP(null); setV(NEW_DEAL()); }}>Change</button></div>
    ${p.plans.length ? html`<p class="meta" style="margin:12px 0 4px">Floor plan (fills beds, size, rent and photos)</p><div style="display:flex;flex-direction:column;gap:6px">${p.plans.map((x) => html`<button class=${'b' + (v.plan === x.id ? ' on' : '')} style="text-align:left;justify-content:flex-start;gap:8px" onClick=${() => pickPlan(x)}>${x.thumb ? html`<img src=${x.thumb} alt="" style="width:36px;height:36px;object-fit:cover;border-radius:6px" />` : null}<span><b>${x.name}</b> <span class="meta">· ${[x.bedsLabel, x.sqft ? Math.round(x.sqft) + ' sf' : '', x.rent ? '$' + Number(x.rent).toLocaleString() : ''].filter(Boolean).join(' · ')} · ${x.photos} 📷</span></span></button>`)}</div>` : null}
    <label class="meta" style="display:block;margin-top:10px">Headline (no property name)<input type="text" placeholder="e.g. Downtown studio with skyline views" value=${v.headline} onInput=${inp('headline')} /></label>
    <label class="meta" style="display:block;margin-top:8px">Area<select value=${v.hood} onChange=${inp('hood')}><option value="">Pick an area</option>${p.hoods.map((h) => html`<option value=${h.id}>${h.name}</option>`)}</select></label>
    <p class="meta" style="margin:10px 0 4px">Bedrooms</p><${Chips} options=${DEAL_BEDS} value=${v.beds} onChange=${(x) => set('beds', x)} />
    <div class="three" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px"><label class="meta">Base rent<input type="text" inputmode="numeric" value=${v.rent} onInput=${inp('rent', 'num')} /></label><label class="meta">Baths<input type="text" inputmode="decimal" value=${v.baths} onInput=${inp('baths', 'num')} /></label><label class="meta">Sq ft<input type="text" inputmode="numeric" value=${v.sqft} onInput=${inp('sqft', 'num')} /></label></div>
    <label class="meta" style="display:block;margin-top:8px">Special (short, shown on the badge)<input type="text" placeholder="e.g. 6 weeks free" value=${v.special} onInput=${(e) => { const ps = parseSpecial(e.target.value); setV((c) => ({ ...c, special: e.target.value, months: ps.months, off: ps.off })); }} /></label>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px"><label class="meta">Months free<input type="text" inputmode="decimal" value=${v.months} onInput=${inp('months', 'num')} /></label><label class="meta">Dollars off<input type="text" inputmode="numeric" value=${v.off} onInput=${inp('off', 'num')} /></label><label class="meta">Available<input type="text" value=${v.available} onInput=${inp('available')} /></label></div>
    <div class="two" style="margin-top:8px"><label class="meta">Unit # (private)<input type="text" value=${v.unit} onInput=${inp('unit')} /></label><label class="meta">Verified on<input type="date" value=${v.verified} onInput=${inp('verified')} /></label></div>
    ${plan && plan.photos > 0 ? html`<div style="margin-top:10px"><button class=${'b' + (v.usePhotos ? ' on' : '')} onClick=${() => set('usePhotos', !v.usePhotos)}>${v.usePhotos ? `✓ Use the plan's ${Math.min(10, plan.photos)} photos` : 'No photos (add later)'}</button><p class="meta">Your own photos only, first is the cover. No signs or logos.</p></div>` : null}
    <button class="lnk" style="margin-top:10px" onClick=${() => setMore(!more)}>${more ? '▾ Hide' : '▸ Add'} fees, description, highlights and private notes</button>
    ${more && html`<div>
      <div class="two" style="margin-top:8px"><label class="meta">Lease length (months, blank = 12)<input type="text" inputmode="numeric" value=${v.term} onInput=${inp('term', 'num')} /></label><label class="meta">Required monthly fees<input type="text" inputmode="numeric" value=${v.fees} onInput=${inp('fees', 'num')} /></label></div>
      <div class="two" style="margin-top:8px"><label class="meta">What the fees cover<input type="text" value=${v.feesCover} onInput=${inp('feesCover')} /></label><label class="meta">Deposit<input type="text" placeholder="$300 with approved credit" value=${v.deposit} onInput=${inp('deposit')} /></label></div>
      <div class="two" style="margin-top:8px"><label class="meta">Application fee<input type="text" inputmode="numeric" value=${v.app} onInput=${inp('app', 'num')} /></label><label class="meta">Admin fee<input type="text" inputmode="numeric" value=${v.admin} onInput=${inp('admin', 'num')} /></label></div>
      <label class="meta" style="display:block;margin-top:8px">Description (2–3 sentences, no property name)<textarea value=${v.description} onInput=${inp('description')}></textarea></label>
      <p class="meta" style="margin:10px 0 4px">Highlights</p><${Chips} multi options=${DEAL_HIGH} value=${v.highlights} onChange=${(x) => set('highlights', x)} />
      <label class="meta" style="display:block;margin-top:8px">Leasing contact / notes (private)<textarea value=${v.privateNotes} onInput=${inp('privateNotes')}></textarea></label>
    </div>`}
    <p class="meta" style="margin:10px 0 4px">Status</p><${Chips} options=${['Live', 'Draft']} value=${v.status} onChange=${(x) => set('status', x)} />
    <div class="btns" style="margin-top:8px"><button class=${'b' + (v.featured ? ' on' : '')} onClick=${() => set('featured', !v.featured)}>${v.featured ? '✓ ' : ''}Feature this deal</button></div>
    <div class="btns" style="margin-top:10px"><button class="b p" disabled=${busy} onClick=${save}>${v.status === 'Live' ? 'Add deal and post it' : 'Save as draft'}</button></div>
    <p class="meta">Live deals show on /nashville-apartment-deals for 14 days from Verified on. Property name, address, unit and notes stay private.</p>
  </div>`;
}
function QuickAdd(props) {
  const [tab, setTab] = useState(['tour', 'deal'].includes(new URLSearchParams(location.search).get('t')) ? new URLSearchParams(location.search).get('t') : 'lead');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [last, setLast] = useState(null);
  const [l, setL] = useState(NEW_LEAD); const [more, setMore] = useState(false);
  const set = (k) => (e) => setL({ ...l, [k]: e.target.value });
  const msg = l.edited ? l.message : helloText(l.name, l.hello);
  const addLead = async () => { if (isCode(l.name)) return; setBusy(true); setErr(''); try { const r = await api('quickadd/lead', { ...l, message: msg }); props.toast(r.said); setLast({ id: r.id, name: l.name }); setT({ ...NEW_T, leadId: r.id, leadName: l.name }); setL(NEW_LEAD); setMore(false); } catch (e) { setErr(e.message); } setBusy(false); };
  const NEW_T = { leadId: '', leadName: '', q: '', units: [], community: '', propId: '', propName: '', name: '', other: '', day: '', time: '', backup: '', type: 'With Andres', notes: '', email: '' };
  const [t, setT] = useState(NEW_T); const [leads, setLeads] = useState([]); const [groups, setGroups] = useState(null); const [pq, setPq] = useState(''); const [props2, setProps2] = useState([]); const [all, setAll] = useState(false);
  useEffect(() => { if (tab !== 'tour' || t.leadId) return; const h = setTimeout(() => api('quickadd/leads?q=' + encodeURIComponent(t.q)).then((x) => setLeads(x.leads)).catch(() => {}), 250); return () => clearTimeout(h); }, [tab, t.q, t.leadId]);
  useEffect(() => { setGroups(null); if (t.leadId) api('quickadd/units?lead=' + t.leadId).then((x) => setGroups(x.groups)).catch(() => setGroups([])); }, [t.leadId]);
  useEffect(() => { if (pq.trim().length < 2) { setProps2([]); return; } const h = setTimeout(() => api('props?q=' + encodeURIComponent(pq.trim())).then((x) => setProps2(x.props)).catch(() => {}), 250); return () => clearTimeout(h); }, [pq]);
  const toggleUnit = (u, g) => { if (t.community !== g.name) setT({ ...t, community: g.name, units: [u.id], propId: g.propId, propName: g.name }); else setT({ ...t, units: t.units.includes(u.id) ? t.units.filter((x) => x !== u.id) : t.units.concat(u.id) }); };
  const addTour = async () => { setBusy(true); setErr(''); try { const r = await api('quickadd/tour', { leadId: t.leadId, units: t.units, propId: t.propId, name: t.name, other: t.other, iso: t.day && t.time ? ctLocalToIso(t.day, t.time) : '', backup: t.backup, type: t.type, notes: t.notes, email: t.email }); props.toast(r.said); setT({ ...NEW_T, leadId: t.leadId, leadName: t.leadName }); } catch (e) { setErr(e.message); } setBusy(false); };
  const vis = (g) => all ? g.items : g.items.filter((u) => !['Skipped', 'Not for me'].includes(u.status));
  return html`<main>
    <div class="seg"><button class=${tab === 'lead' ? 'on' : ''} onClick=${() => setTab('lead')}>Lead</button><button class=${tab === 'tour' ? 'on' : ''} onClick=${() => setTab('tour')}>Tour</button><button class=${tab === 'deal' ? 'on' : ''} onClick=${() => setTab('deal')}>Deal</button></div>
    ${err && html`<div class="err">${err}</div>`}
    ${last && html`<div class="card" style="margin-bottom:10px"><span class="meta">Added </span><${Link} class="lnk" href=${'/app/leads/' + last.id}>${last.name} ›</${Link}> <button class="lnk" onClick=${() => setTab('tour')}>Add a tour for them</button></div>`}
    ${tab === 'deal' && html`<${DealForm} toast=${props.toast} err=${setErr} />`}
    ${tab === 'lead' && html`<div class="card">
      <input type="text" placeholder="Name (or a post code like WN146)" value=${l.name} onInput=${set('name')} />
      ${isCode(l.name) ? html`<div style="margin-top:10px"><${CodeHit} code=${l.name} /><button class="b" onClick=${() => setL({ ...l, name: '' })}>Clear</button></div>` : html`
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
      <div class="btns" style="margin-top:12px"><button class="b p" disabled=${busy || !l.name.trim() || (!l.phone.trim() && !l.email.trim())} onClick=${addLead}>${busy ? 'Adding…' : 'Add lead'}</button></div>`}
    </div>`}
    ${tab === 'tour' && html`<div class="card">
      ${!t.leadId ? html`<input type="text" placeholder="Search lead by name, phone or post code" value=${t.q} onInput=${(e) => setT({ ...t, q: e.target.value })} />
        ${isCode(t.q) ? html`<div style="margin-top:10px"><${CodeHit} code=${t.q} /><button class="b" onClick=${() => setT({ ...t, q: '' })}>Clear</button></div>` : html`<p class="meta">${t.q ? 'Matches' : 'Touring and searching leads'}</p>
        <div class="btns">${leads.map((x) => html`<button class="b" onClick=${() => setT({ ...t, leadId: x.id, leadName: x.name, q: '' })}>${x.name}<span class="meta" style="margin-left:6px">${x.stage}</span></button>`)}</div>`}`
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
