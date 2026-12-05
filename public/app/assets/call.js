// NashApts app · Call script (loaded on demand)
import { AT, Alerts, CLOSED, Chips, DEMO, FIT, FOLLOW, Header, LOST, Link, PAGES, SEARCH_REVIEW_LINK, STAGE_ORDER, Tabs, TextCard, Toast, api, b64u, copyText, ctDate, ctLocalToIso, first, firstName, fmtWhen, go, html, money, prettyDay, priority, pushOK, pushOn, render, setRouter, setSignedOut, shortDay, smsHref, ten, useEffect, useMemo, useRef, useState } from './core.js';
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

export { CallPage, CallPicker };
