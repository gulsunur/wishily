// Wishily bildirim zamanlayıcısı — Cloudflare Worker
// Her telefon kendi hatırlatma saatlerini seçer (varsayılan 22.00 ve 00.00); saat gelince o telefona "uyandırma" bildirimi yollar.
// Bildirimin yazısını telefondaki uygulama kendisi seçer (hangi ilaçların içilmediğini sadece telefon bilir).
// Gerekli: SUBS adında bir KV bağlantısı ve tek zamanlayıcı (cron): "*/15 * * * *" (her 15 dakikada bir bakar).
// Saatler ve saat dilimi KV'de aboneliğin yanında (metadata) durur, böylece her bakışta tek bir liste okunur.
// Bu dosyada kişisel bilgi yok; abonelikler sadece telefonun "bildirim adresi"dir.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/vapid') {
        const k = await vapidKeys(env);
        return json({ publicKey: k.publicKey });
      }
      if (url.pathname === '/subscribe' && req.method === 'POST') {
        const sub = await req.json();
        if (!sub || typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://')) return json({ ok: false }, 400);
        const md = { t: cleanTimes(sub.times), z: cleanZone(sub.tz) };
        if (sub.endpoint.length < 700) md.e = sub.endpoint;
        await env.SUBS.put('sub:' + await hash(sub.endpoint), JSON.stringify({ endpoint: sub.endpoint }), { metadata: md });
        return json({ ok: true, times: md.t });
      }
      if (url.pathname === '/unsubscribe' && req.method === 'POST') {
        const sub = await req.json();
        if (sub && sub.endpoint) await env.SUBS.delete('sub:' + await hash(sub.endpoint));
        return json({ ok: true });
      }
      return new Response('Wishily bildirim sunucusu çalışıyor 🌸', { headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });
    } catch (e) {
      return json({ ok: false, error: String(e) }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendDue(env, event.scheduledTime || Date.now()));
  }
};

const DEFAULT_TIMES = [22 * 60, 0], DEFAULT_ZONE = 'Europe/Istanbul';
function cleanTimes(t) {
  if (!Array.isArray(t)) return DEFAULT_TIMES;
  const out = [...new Set(t.map(Number).filter(m => Number.isInteger(m) && m >= 0 && m < 1440 && m % 15 === 0))].slice(0, 6);
  return out.length ? out : DEFAULT_TIMES;
}
function cleanZone(z) {
  if (typeof z !== 'string' || z.length > 64) return DEFAULT_ZONE;
  try { new Intl.DateTimeFormat('en', { timeZone: z }); return z; } catch (e) { return DEFAULT_ZONE; }
}
// o saat diliminde şu an günün kaçıncı dakikası (en yakın 15 dakikaya yuvarlanır; zamanlayıcı birkaç saniye geç kalabilir)
function slotNow(ms, zone) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const h = +p.find(x => x.type === 'hour').value, m = +p.find(x => x.type === 'minute').value;
  return (Math.round((h * 60 + m) / 15) * 15) % 1440;
}

async function sendDue(env, now) {
  let cursor;
  do {
    const list = await env.SUBS.list({ prefix: 'sub:', cursor });
    for (const k of list.keys) {
      const md = k.metadata || {};
      const times = md.t || DEFAULT_TIMES, zone = md.z || DEFAULT_ZONE;
      if (!times.includes(slotNow(now, zone))) continue;
      let endpoint = md.e;
      if (!endpoint) { const v = await env.SUBS.get(k.name); if (!v) continue; endpoint = JSON.parse(v).endpoint; }
      const r = await sendPush(env, endpoint);
      if (r.status === 404 || r.status === 410) await env.SUBS.delete(k.name); // uygulama silinmiş
    }
    cursor = list.list_complete ? undefined : list.cursor;
  } while (cursor);
}

// İçeriksiz web push (şifreleme gerekmez); sadece VAPID imzası
async function sendPush(env, endpoint) {
  const k = await vapidKeys(env);
  const aud = new URL(endpoint).origin;
  const jwt = await signJWT({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:wishily@users.noreply.github.com' }, k.privateJwk);
  return fetch(endpoint, {
    method: 'POST',
    headers: { TTL: '3600', Urgency: 'high', Authorization: `vapid t=${jwt}, k=${k.publicKey}` }
  });
}

// VAPID anahtarları ilk kullanımda oluşturulur ve KV'de saklanır
async function vapidKeys(env) {
  const saved = await env.SUBS.get('vapid');
  if (saved) return JSON.parse(saved);
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const k = { privateJwk, publicKey: b64u(raw) };
  await env.SUBS.put('vapid', JSON.stringify(k));
  return k;
}

async function signJWT(claims, jwk) {
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const data = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc(claims);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(data)));
  return data + '.' + b64u(sig);
}

function b64u(bytes) {
  let s = ''; bytes.forEach(b => s += String.fromCharCode(b));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function hash(t) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  return b64u(d).slice(0, 32);
}
function json(o, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
