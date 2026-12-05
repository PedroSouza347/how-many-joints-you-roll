// Função "lembrete" (Supabase Edge Function).
// Chamada de hora em hora pelo pg_cron: manda o lembrete diário pra quem escolheu aquele horário.
// Web Push feito só com WebCrypto (RFC 8291 + VAPID RFC 8292), sem bibliotecas.
// Publicar com "Verify JWT" desligado: ela não recebe dados de ninguém e só envia o que já está agendado.

const SUB = 'https://pedrosouza347.github.io/how-many-joints-you-roll/';
const MSGS = {
  pt: [
    ['Quantos Becks 🌿', 'Já registrou o de hoje? Um toque e pronto.'],
    ['Bora manter a sequência? 🔥', 'Abre o app rapidinho e confere seus números.'],
    ['Tá de pausa? 🧘', 'Passa lá e veja quanto já economizou.'],
  ],
  en: [
    ['How Many Joints 🌿', "Logged today's yet? One tap and done."],
    ['Keep the streak going 🔥', 'Open the app real quick and check your numbers.'],
    ['On a break? 🧘', "Drop by and see how much you've saved."],
  ],
  es: [
    ['Cuántos Porros 🌿', '¿Ya registraste el de hoy? Un toque y listo.'],
    ['¡Mantén la racha! 🔥', 'Abre la app un momento y mira tus números.'],
    ['¿Estás de pausa? 🧘', 'Pasa y mira cuánto ya ahorraste.'],
  ],
};

// ---------- utilidades ----------
const enc = new TextEncoder();
export const b64u = (buf) => {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const unb64u = (s) => {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const concat = (...arrs) => {
  const out = new Uint8Array(arrs.reduce((n, a) => n + a.length, 0)); let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
};
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

// ---------- criptografia do conteúdo (aes128gcm, RFC 8291) ----------
export async function encryptPayload(payload, p256dhB64, authB64, opts = {}) {
  const uaPublic = unb64u(p256dhB64), authSecret = unb64u(authB64);
  const asKeys = opts.asKeys || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asKeys.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeys.privateKey, 256));
  const prkKey = await hmac(authSecret, ecdh);
  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = (await hmac(prkKey, concat(keyInfo, new Uint8Array([1])))).slice(0, 32);
  const salt = opts.salt || crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const plain = concat(typeof payload === 'string' ? enc.encode(payload) : payload, new Uint8Array([2]));
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain));
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length; header.set(asPublic, 21);
  return concat(header, cipher);
}

// ---------- VAPID ----------
export async function newVapidKeys() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { public_key: b64u(pub), private_jwk: jwk };
}
export async function vapidHeader(endpoint, keys) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUB })));
  const key = await crypto.subtle.importKey('jwk', keys.private_jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.public_key}`;
}

export async function sendPush(sub, payload, keys) {
  const body = await encryptPayload(payload, sub.p256dh, sub.auth);
  return fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(sub.endpoint, keys),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '43200',
      Urgency: 'normal',
    },
    body,
  });
}

// ---------- banco (PostgREST com a chave de serviço) ----------
function db() {
  const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  return {
    async rpc(fn, args = {}) {
      const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: h, body: JSON.stringify(args) });
      if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
      const t = await r.text(); return t ? JSON.parse(t) : null;
    },
    async keys() {
      const get = async () => (await (await fetch(`${url}/rest/v1/push_keys?id=eq.1&select=public_key,private_jwk`, { headers: h })).json())[0];
      let k = await get();
      if (!k) {
        await fetch(`${url}/rest/v1/push_keys`, { method: 'POST', headers: { ...h, Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ id: 1, ...(await newVapidKeys()) }) });
        k = await get();
      }
      return k;
    },
  };
}

async function handler(req) {
  const d = db();
  const keys = await d.keys();
  const url = new URL(req.url);
  if (url.searchParams.has('key')) return Response.json({ public_key: keys.public_key });   // só a chave pública
  const due = await d.rpc('push_due');
  const sent = [], gone = [];
  const day = new Date().getUTCDate();
  await Promise.all(due.map(async (s, i) => {
    const list = MSGS[s.lang] || MSGS.pt, [title, body] = list[(day + i) % list.length];
    try {
      const r = await sendPush(s, JSON.stringify({ title, body, url: SUB }), keys);
      if (r.status === 404 || r.status === 410) gone.push(s.endpoint);
      else if (r.ok) sent.push(s.endpoint);
    } catch { /* tenta de novo na próxima hora */ }
  }));
  if (sent.length) await d.rpc('push_mark', { eps: sent });
  if (gone.length) await d.rpc('push_drop', { eps: gone });
  return Response.json({ due: due.length, sent: sent.length, gone: gone.length });
}

if (globalThis.Deno) Deno.serve(handler);
