// Web push for the NashApts app (nashapts.com/app), with no extra secret and no npm package.
// The VAPID key pair is derived from AIRTABLE_TOKEN (already in Netlify's environment), like the session key,
// so rotating the Airtable token rotates it too; the app quietly re-subscribes the phone the next time it opens.
// Pushes carry no payload: the phone wakes, asks /api/app/push/alert (with its sign-in cookie) what to show.
import { createHmac, createECDH, createPrivateKey, sign } from 'node:crypto';
import { at } from './airtable.mjs';

export const DEV = { table: 'tblYmheL0Vw4I2Ua4', endpoint: 'flddn6qTPHuA4c3Fh', device: 'fldkpoqRllvDLzeAA', alert: 'fld5UC7Q7WrGwq7ht', sent: 'fldhMsobkY9RzfoUs', tourDate: 'fldMMAfPlTYYdEmyE' };
// Only real browser push services; anything else is refused (the server must never be pointed at other hosts).
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /^web\.push\.apple\.com$/];
export function okEndpoint(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(x.hostname)) && u.length < 1000; } catch { return false; }
}

let cached;
function keys() {
  if (cached) return cached;
  const t = process.env.AIRTABLE_TOKEN || '';
  if (!t) throw new Error('missing token');
  const d = createHmac('sha256', t).update('nal-app-vapid-v1').digest();
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(d);
  const pub = ecdh.getPublicKey(); // 65 bytes, uncompressed
  const jwk = { kty: 'EC', crv: 'P-256', d: d.toString('base64url'), x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') };
  cached = { pub: pub.toString('base64url'), key: createPrivateKey({ key: jwk, format: 'jwk' }) };
  return cached;
}
export const publicKey = () => keys().pub;

function vapid(endpoint) {
  const k = keys();
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:andres@nashapts.com' });
  const sig = sign('sha256', Buffer.from(body), { key: k.key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `vapid t=${body}.${sig}, k=${k.pub}`;
}

export async function devices() {
  const r = await at(`${DEV.table}?returnFieldsByFieldId=true&pageSize=50`);
  return r.records;
}

// Saves the alert text on every device row, then wakes each phone. Rows whose push address is gone (404/410) are removed.
export async function send(alert, extra = {}) {
  const list = await devices();
  if (!list.length) return { sent: 0 };
  const now = new Date().toISOString();
  for (let i = 0; i < list.length; i += 10) {
    await at(DEV.table, { method: 'PATCH', body: JSON.stringify({ records: list.slice(i, i + 10).map((r) => ({ id: r.id, fields: { [DEV.alert]: JSON.stringify(alert), [DEV.sent]: now, ...extra } })) }) });
  }
  let sent = 0;
  const gone = [];
  for (const r of list) {
    const ep = r.fields[DEV.endpoint];
    if (!okEndpoint(ep)) { gone.push(r.id); continue; }
    const res = await fetch(ep, { method: 'POST', headers: { authorization: vapid(ep), ttl: '43200', urgency: 'high', 'content-length': '0' } }).catch(() => null);
    if (res && res.status < 300) sent++;
    else if (res && (res.status === 404 || res.status === 410)) gone.push(r.id);
  }
  if (gone.length) await at(`${DEV.table}?${gone.slice(0, 10).map((id) => 'records[]=' + id).join('&')}`, { method: 'DELETE' }).catch(() => {});
  return { sent, gone: gone.length };
}
