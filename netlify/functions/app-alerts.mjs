// NashApts app alerts: runs every 5 minutes on Netlify (scheduled function).
// 1) Each morning (9:00 CT, once a day) when tours are on the books: "Tours today: Eleven North 11:00 AM …".
// 2) A lead texted back, re-engaged, or came in new → one ping (several at once are bundled into one).
//    Quiet hours 10 PM–9 AM CT (Andres, Dec 4): nothing is sent, and whatever waited goes out bundled at 9.
// 3) (Dec 5) A Marketplace reply is waiting for Send in the app (FB Replies, Status Pending): one ping, bundled; marked Alerted.
// Each lead's "App Alert Key" (reason + reply time) is written after a ping, so the same reply never alerts twice.
import { at } from '../lib/airtable.mjs';
import { DEV, devices, send } from '../lib/push.mjs';

const LEADS = 'tbl9TFoNevljjFNSA';
const TOURS = 'tblCNr19fp1fayXLY';
const L = { name: 'fld8u0JKJLcMhderA', reason: 'fldkEi08GZ4Hx8Uqt', lastReply: 'fld66KLH4ypgbANnx', lastReplyAt: 'fldHUld77bTYtQAWY', created: 'fldvIJQneIopCybh4', key: 'fldGEn3qcuTirfOm5' };
const TO = { community: 'fld2CAQt7g9XWrdpH', time: 'fldqa2mfYZ2vrEn1d', isToday: 'fld5nM274GJo2Z8k3' };
const HOT = /Texted back|Re-engaged|New today/;
const FBR = { table: 'tblUDA5CNclxXOTJX', name: 'fldzrb5YaBmgH8Mfq', msg: 'fldzPj5Ru8Xs1qyZp', alerted: 'fld6QXttddii5YJrU' };

const ct = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: 'numeric', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { h: Number(p.hour) % 24, m: Number(p.minute), date: `${p.year}-${p.month}-${p.day}` };
};
const first = (n) => String(n || '').trim().split(/\s+/)[0] || 'A lead';
const txt = (v) => (Array.isArray(v) ? v.join(', ') : String(v || ''));
async function list(table, fields, formula) {
  const q = new URLSearchParams({ returnFieldsByFieldId: 'true', pageSize: '100', filterByFormula: formula });
  fields.forEach((f) => q.append('fields[]', f));
  return (await at(`${table}?${q}`)).records;
}

export default async () => {
  const now = ct();
  if (now.h < 9 || now.h >= 22) return new Response('quiet hours');
  const devs = await devices();
  if (!devs.length) return new Response('no devices');

  // Morning tour list, once a day.
  if (now.h >= 9 && now.h < 12 && !devs.some((d) => d.fields[DEV.tourDate] === now.date)) {
    const tours = (await list(TOURS, [TO.community, TO.time, TO.isToday], "AND({Status}!='Cancelled',{Status}!='Toured')"))
      .filter((t) => Number(t.fields[TO.isToday]) === 1)
      .sort((a, b) => txt(a.fields[TO.time]).localeCompare(txt(b.fields[TO.time])));
    if (tours.length) {
      const line = tours.slice(0, 4).map((t) => `${txt(t.fields[TO.community])}${t.fields[TO.time] ? ' ' + txt(t.fields[TO.time]) : ''}`).join(' · ');
      const r = await send({ title: `${tours.length} tour${tours.length === 1 ? '' : 's'} today`, body: line, url: '/app/', tag: 'nal-tours' }, { [DEV.tourDate]: now.date });
      return new Response('tours ' + JSON.stringify(r));
    }
    // No tours: still mark the day so this check stops for today.
    await at(DEV.table, { method: 'PATCH', body: JSON.stringify({ records: devs.slice(0, 10).map((d) => ({ id: d.id, fields: { [DEV.tourDate]: now.date } })) }) });
  }

  // Marketplace replies waiting for Send (Dec 5). Doesn't stop the lead check below.
  let fbm = 'no replies';
  try {
    const pend = await list(FBR.table, [FBR.name, FBR.msg], "AND({Status}='Pending',NOT({Alerted}))");
    if (pend.length) {
      const one = pend[0];
      const a = pend.length === 1
        ? { title: `Marketplace: reply to ${first(one.fields[FBR.name])}`, body: one.fields[FBR.msg] ? `“${txt(one.fields[FBR.msg]).slice(0, 140)}” · tap to review and send` : 'Tap to review and send', url: '/app/', tag: 'nal-fbm' }
        : { title: `${pend.length} Marketplace replies to send`, body: pend.slice(0, 5).map((x) => first(x.fields[FBR.name])).join(', '), url: '/app/', tag: 'nal-fbm' };
      fbm = JSON.stringify(await send(a));
      for (let i = 0; i < pend.length && i < 50; i += 10) {
        await at(FBR.table, { method: 'PATCH', body: JSON.stringify({ records: pend.slice(i, i + 10).map((x) => ({ id: x.id, fields: { [FBR.alerted]: true } })) }) });
      }
    }
  } catch (e) { fbm = 'fbm error ' + (e && e.message); }

  // Replies and new leads.
  const leads = await list(LEADS, [L.name, L.reason, L.lastReply, L.lastReplyAt, L.created, L.key], "OR(FIND('Texted back',{My Day Reason}),FIND('Re-engaged',{My Day Reason}),FIND('New today',{My Day Reason}))");
  const fresh = leads
    .map((r) => ({ r, reason: txt(r.fields[L.reason]), k: `${txt(r.fields[L.reason])}|${r.fields[L.lastReplyAt] || r.fields[L.created] || ''}` }))
    .filter((x) => HOT.test(x.reason) && x.k !== (x.r.fields[L.key] || ''))
    .sort((a, b) => String(b.r.fields[L.lastReplyAt] || '').localeCompare(String(a.r.fields[L.lastReplyAt] || '')));
  if (!fresh.length) return new Response('nothing new · ' + fbm);
  // Very first run: everything already on My Day is old news. Mark it without pinging.
  const seed = !leads.some((r) => r.fields[L.key]);

  let alert;
  if (fresh.length === 1) {
    const { r, reason } = fresh[0];
    const f = first(r.fields[L.name]);
    const reply = txt(r.fields[L.lastReply]).slice(0, 140);
    alert = /New today/.test(reason)
      ? { title: `New lead: ${txt(r.fields[L.name]) || f}`, body: `Text ${f} while they're warm.`, url: `/app/leads/${r.id}`, tag: 'nal-leads' }
      : { title: `Text ${f} back`, body: reply ? `“${reply}”` : `${f} ${/Re-engaged/.test(reason) ? 're-engaged' : 'texted back'}.`, url: `/app/leads/${r.id}`, tag: 'nal-leads' };
  } else {
    const names = fresh.slice(0, 5).map((x) => first(x.r.fields[L.name]));
    alert = { title: `${fresh.length} leads need you`, body: names.join(', ') + (fresh.length > 5 ? ` +${fresh.length - 5} more` : ''), url: '/app/leads?v=today', tag: 'nal-leads' };
  }
  const res = seed ? { seeded: fresh.length } : await send(alert);
  for (let i = 0; i < fresh.length && i < 50; i += 10) {
    await at(LEADS, { method: 'PATCH', body: JSON.stringify({ records: fresh.slice(i, i + 10).map((x) => ({ id: x.r.id, fields: { [L.key]: x.k } })) }) });
  }
  return new Response('leads ' + JSON.stringify(res) + ' · ' + fbm);
};

export const config = { schedule: '*/5 * * * *' };
