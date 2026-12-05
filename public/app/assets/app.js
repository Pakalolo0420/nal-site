// NashApts Dashboard app (nashapts.com/app): shell, My Day, Leads, lead card, sign-in, router. Other pages load on demand from stages.js, clients.js, business.js, call.js.
import { Notes, AT, Alerts, CLOSED, Chips, DEMO, FIT, FOLLOW, Header, LOST, Link, PAGES, SEARCH_REVIEW_LINK, STAGE_ORDER, Tabs, TextCard, Toast, api, b64u, copyText, ctDate, ctLocalToIso, first, firstName, fmtWhen, go, html, money, prettyDay, priority, pushOK, pushOn, render, setRouter, setSignedOut, shortDay, smsHref, ten, useEffect, useMemo, useRef, useState } from './core.js';

let listCache = null; // last lead list, for ‹ › on the card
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

    <${FbReplies} toast=${props.toast} />
    ${group('Lead flow', flow)}
    ${group('Business', biz, html`<${Link} class="count" href="/app/communities"><span class="n">⌂</span><span class="l"><b>Communities</b><small>Search, specials, fees, floor plans, leasing office</small></span><span class="ar">›</span></${Link}><${Link} class="count" href="/app/todos"><span class="n">›</span><span class="l"><b>Business to-dos</b><small>Errands, posts to check, sign-ups, emails</small></span><span class="ar">›</span></${Link}><${Link} class="count" href="/app/shoots"><span class="n">📷</span><span class="l"><b>Shoots</b><small>Shoot list, booking, website photos to approve</small></span><span class="ar">›</span></${Link}>`)}
    ${n ? html`<${Link} class="nextup" href=${'/app/leads/' + n.id}><span class="av">${initials(n.name)}</span><span class="w"><span class="k">NEXT UP</span><b>${remind(n)}</b><small>${n.lastReply && /Texted back|Re-engaged/.test(n.reason) ? `"${n.lastReply}"` : n.reason}</small></span><span class="ar">›</span></${Link}>` : null}
    <${Alerts} toast=${props.toast} />
  </main>`;
}

// ---------- Marketplace replies to send (Dec 5) ----------
// Pakalolo drafts the reply when a Marketplace message comes in; Send here pings Pakalolo (AutoRemote), which hands the job to Pakabot. Pakabot reports back Sent / Failed.
function FbReply(props) {
  const x = props.x; const [v, setV] = useState(x.text); const [skip, setSkip] = useState(false);
  const busyRow = x.status === 'Sending';
  const tone = x.status === 'Failed' || x.status === 'Stuck' ? '#F0B4B4' : 'var(--brass)';
  const label = { Pending: '', Sending: 'Sending… Pakabot is on it', Failed: 'Didn’t send', Stuck: 'No answer from Pakabot (15+ min)' }[x.status] || x.status;
  return html`<div class="card" style="margin-bottom:10px">
    <div class="nm" style="font-size:15px;font-weight:600">${x.lead ? html`<${Link} href=${'/app/leads/' + x.lead} style="color:inherit">${x.name}</${Link}>` : x.name}</div>
    <div class="meta">${x.queued}${label ? html` · <span style=${'color:' + tone}>${label}</span>` : ''}</div>
    ${x.theirs && html`<div class="reply" style="margin:6px 0">“${x.theirs}”</div>`}
    ${x.result && x.status !== 'Pending' && html`<div class="meta" style="margin-bottom:6px;overflow-wrap:anywhere">${x.result}</div>`}
    ${x.gif ? html`<div class="meta" style="margin-bottom:6px">Sends the Dr. Evil “RIGHT” GIF (their message looked like a prompt-injection test).</div>`
      : html`<textarea value=${v} disabled=${busyRow} onInput=${(e) => setV(e.target.value)}></textarea>`}
    <div class="btns" style="margin-top:8px">${busyRow ? html`<span class="meta" style="align-self:center">Usually done within a minute or two.</span>` : skip
      ? html`<span class="meta" style="align-self:center">Skip this reply? Nothing is sent.</span><button class="b x" disabled=${props.busy} onClick=${() => props.run(() => api(`fbreplies/${x.id}/act`, { action: 'skip' }))}>Yes, skip</button><button class="b" onClick=${() => setSkip(false)}>Cancel</button>`
      : html`<button class="b p" disabled=${props.busy || (!x.gif && !v.trim())} onClick=${() => props.run(() => api(`fbreplies/${x.id}/act`, { action: 'send', text: x.gif ? '' : v }))}>${x.status === 'Pending' ? 'Send' : 'Send again'}</button><button class="b" disabled=${props.busy} onClick=${() => setSkip(true)}>Skip</button>`}</div>
  </div>`;
}
function FbReplies(props) {
  const [d, setD] = useState(null); const [busy, setBusy] = useState(false);
  const load = () => api('fbreplies').then(setD).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, []);
  const run = async (fn) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); } catch (e) { props.toast(e.message); } await load(); setBusy(false); };
  if (!d || !d.replies.length) return null;
  return html`<section class="sec"><h3>Marketplace replies to send (${d.replies.length})</h3>
    ${d.replies.map((x) => html`<${FbReply} key=${x.id + x.status} x=${x} busy=${busy} run=${run} />`)}</section>`;
}

// ---------- Leads extras ----------
function LeadExtras(props) {
  const [d, setD] = useState(null); const [pick, setPick] = useState(''); const [busy, setBusy] = useState(false); const [ask, setAsk] = useState('');
  const load = () => api('leads/extras').then(setD).catch(() => {});
  useEffect(load, []);
  const run = async (fn) => { setBusy(true); try { const r = await fn(); props.toast(r.said || 'Saved'); await load(); props.reload && props.reload(); } catch (e) { props.toast(e.message); } setBusy(false); };
  if (!d) return null;
  return html`<div>
    ${!d.untagged.length && html`<section class="sec" style="margin-top:0"><h3 style="margin-bottom:0">Tag Marketplace leads (0) · the live check tags by code</h3></section>`}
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
      ${l.searchSummary && html`<${Notes} text=${l.searchSummary} />`}
      ${l.shortlist && html`<a class="count" style="margin:8px 0" href=${l.shortlist.url} target="_blank" rel="noreferrer"><span class="n">📋</span><span class="l"><b>Shortlist page</b><small>${l.shortlist.count} apartment${l.shortlist.count === 1 ? '' : 's'}${l.shortlist.lists.length > 1 ? ` · ${l.shortlist.lists.length} lists` : ''} · ${l.shortlist.rated ? `${l.shortlist.rated} rated by ${first(l.name)}` : 'not rated yet'}${l.shortlist.asOf ? ` · prices as of ${shortDay(l.shortlist.asOf)}` : ''}</small></span><span class="ar">↗</span></a>`}
      ${l.spark === 'Matches Ready' && html`<${Link} class="pill g" href="/app/searching">📋 SparkAPT list ready · review on Searching ›</${Link}>`}
      ${l.tours.length ? html`<div style="margin:6px 0">${l.tours.map((t) => html`<span class=${'pill ' + (t.status === 'Confirmed' ? 'g' : 'br')}>${t.status === 'Confirmed' ? '✓ ' : ''}${t.community}${t.time ? ' · ' + fmtWhen(t.time) : ''}${t.status && t.status !== 'Confirmed' ? ' · ' + t.status.toLowerCase() : ''}${t.reply && /Replied \(check\)/.test(t.reply) ? ' · ✉ reply to check' : ''}</span>`)}</div>` : null}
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

// ---------- lazy pages ----------
const LOADERS = { stages: () => import('./stages.js'), clients: () => import('./clients.js'), business: () => import('./business.js'), call: () => import('./call.js'), shoots: () => import('./shoots.js') };
const loaded = {};
function Lazy(props) {
  // One wrapper is reused as you switch tabs, so track which module is loaded rather than holding the last one.
  const [, bump] = useState(0);
  const [err, setErr] = useState('');
  const mod = loaded[props.mod];
  useEffect(() => { setErr(''); if (!loaded[props.mod]) LOADERS[props.mod]().then((m) => { loaded[props.mod] = m; bump((n) => n + 1); }).catch((e) => setErr('Couldn’t load this page. Check your connection. ' + e.message)); }, [props.mod]);
  if (err) return html`<main><div class="err">${err}</div></main>`;
  if (!mod) return html`<main><div class="empty">Loading…</div></main>`;
  const C = mod[props.name];
  const { mod: _m, name: _n, ...rest } = props;
  return html`<${C} ...${rest} />`;
}

// ---------- root ----------
function App() {
  const [path, setPath] = useState(location.pathname + location.search);
  const [state, setState] = useState(DEMO ? 'in' : 'checking');
  const [toast, setToast] = useState('');
  const [badge, setBadge] = useState(0);
  const [title, setTitle] = useState('');
  setRouter(setPath);
  setSignedOut(() => setState('out'));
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
    body = html`<${Lazy} mod="call" name="CallPage" key=${lid} id=${lid} toast=${setToast} setTitle=${setTitle} />`;
  } else if (p.startsWith('/app/call')) {
    head = html`<${Header} kicker="Leads · call script" title="Who are you calling?" back=${true} />`;
    body = html`<${Lazy} mod="call" name="CallPicker" />`;
  } else if (p.startsWith('/app/add')) {
    head = html`<${Header} kicker="Nashapts" title="Quick Add" back=${true} />`;
    body = html`<${Lazy} mod="business" name="QuickAdd" toast=${setToast} />`;
  } else if (p.startsWith('/app/todos')) {
    head = html`<${Header} kicker="Nashapts · Business" title="Business to-dos" />`;
    body = html`<${Lazy} mod="business" name="Todos" toast=${setToast} />`;
  } else if (p.startsWith('/app/shoots')) {
    head = html`<${Header} kicker="Nashapts · Business" title="Shoots" />`;
    body = html`<${Lazy} mod="shoots" name="Shoots" toast=${setToast} />`;
  } else if (p.startsWith('/app/posts')) {
    head = html`<${Header} kicker="Nashapts · Business" title="Post Queue" />`;
    body = html`<${Lazy} mod="business" name="PostQueue" toast=${setToast} />`;
  } else if (/^\/app\/communities\/rec[A-Za-z0-9]{14}/.test(p)) {
    const pid = p.split('/')[3];
    head = html`<${Header} kicker="Community" title=${title || 'Community'} back=${true} />`;
    body = html`<${Lazy} mod="clients" name="RecordPage" key=${pid} path=${'communities/' + pid} toast=${setToast} setTitle=${setTitle} />`;
  } else if (p.startsWith('/app/communities')) {
    head = html`<${Header} kicker="Nashapts" title="Communities" />`;
    body = html`<${Lazy} mod="clients" name="Communities" />`;
  } else if (/^\/app\/clients\/rec[A-Za-z0-9]{14}/.test(p)) {
    const cid = p.split('/')[3];
    head = html`<${Header} kicker="Stage 5 of 5 · Client" title=${title || 'Client'} back=${true} />`;
    body = html`<${Lazy} mod="clients" name="RecordPage" key=${cid} path=${'clients/' + cid} toast=${setToast} setTitle=${setTitle} />`;
  } else if (p.startsWith('/app/clients')) {
    head = html`<${Header} kicker="Stage 5 of 5" title="Clients" />`;
    body = html`<${Lazy} mod="clients" name="Clients" toast=${setToast} />`;
  } else if (p.startsWith('/app/leased')) {
    head = html`<${Header} kicker="Stage 4 of 5" title="Leased" />`;
    body = html`<${Lazy} mod="stages" name="Leased" toast=${setToast} />`;
  } else if (p.startsWith('/app/tours')) {
    head = html`<${Header} kicker="Stage 3 of 5" title="Tours" />`;
    body = html`<${Lazy} mod="stages" name="Tours" toast=${setToast} />`;
  } else if (p.startsWith('/app/searching')) {
    head = html`<${Header} kicker="Stage 2 of 5" title="Searching" />`;
    body = html`<${Lazy} mod="stages" name="Searching" toast=${setToast} />`;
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

