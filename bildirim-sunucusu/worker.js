// Wishily bildirim zamanlayıcısı — Cloudflare Worker
// Her gün 22.00 ve 00.00'da (Türkiye saati) abone telefonlara "uyandırma" bildirimi yollar.
// Bildirimin yazısını telefondaki uygulama kendisi seçer (hangi ilaçların içilmediğini sadece telefon bilir).
// Gerekli: SUBS adında bir KV bağlantısı ve iki zamanlayıcı (cron): "0 19 * * *" ve "0 21 * * *" (UTC).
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
        await env.SUBS.put('sub:' + await hash(sub.endpoint), JSON.stringify({ endpoint: sub.endpoint }));
        return json({ ok: true });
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
    ctx.waitUntil(sendAll(env));
  }
};

async function sendAll(env) {
  let cursor;
  do {
    const list = await env.SUBS.list({ prefix: 'sub:', cursor });
    for (const k of list.keys) {
      const v = await env.SUBS.get(k.name);
      if (!v) continue;
      const { endpoint } = JSON.parse(v);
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
