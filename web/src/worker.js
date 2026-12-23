// Digital Home website — Cloudflare Worker.
// Serves the static site (public/) and a small API that stores the site content, the photos and the
// admin account in a KV namespace bound as CONTENT.
//
// Admin account: set the secrets ADMIN_USER and ADMIN_PASSWORD on the Worker. After signing in, the
// admin can change them from the panel; the new ones are stored (hashed) in KV and take precedence.
//
// The home page and the products page pass through here so that search engines and link previews (WhatsApp,
// Facebook…) see the real title, description and photo, taken from the saved content.
import { merge } from '../public/js/store.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const SESSION_HOURS = 12, MAX_CONTENT = 2_000_000, MAX_IMAGE = 8_000_000, LEAD_DAYS = 365;   // customers' requests are deleted after a year

async function hmac(key, msg) { const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg))); }
async function pbkdf2(pass, salt) { const k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, k, 256)); }
// compare without leaking timing: HMAC both sides with a random key
async function same(a, b) { const k = hex(crypto.getRandomValues(new Uint8Array(16))); return (await hmac(k, String(a))) === (await hmac(k, String(b))); }

async function secret(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  let s = await env.CONTENT.get('auth:secret');
  if (!s) { s = hex(crypto.getRandomValues(new Uint8Array(32))); await env.CONTENT.put('auth:secret', s); }
  return s;
}
async function account(env) {
  const stored = env.CONTENT ? await env.CONTENT.get('auth:account', 'json') : null;
  if (stored && stored.user && stored.hash) return { kind: 'stored', ...stored };
  if (env.ADMIN_USER && env.ADMIN_PASSWORD) return { kind: 'env', user: env.ADMIN_USER };
  return null;
}
async function checkPassword(env, acc, pass) { return acc.kind === 'stored' ? same(await pbkdf2(pass, acc.salt), acc.hash) : same(pass, env.ADMIN_PASSWORD); }
async function sessionUser(req, env) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)dh_s=([^;]+)/); if (!m) return null;
  const [user64, exp, sig] = decodeURIComponent(m[1]).split('.'); if (!user64 || !exp || !sig || Date.now() > +exp) return null;
  const acc = await account(env); if (!acc) return null;
  const user = atob(user64.replace(/-/g, '+').replace(/_/g, '/'));
  // the account version is signed too, so changing the password signs everyone out
  const good = await hmac(await secret(env), `${user64}.${exp}.${acc.salt || 'env'}`);
  return (await same(good, sig)) && user === acc.user ? user : null;
}
async function cookieFor(env, user, acc) {
  const exp = Date.now() + SESSION_HOURS * 3600e3, user64 = b64u(enc.encode(user)), sig = await hmac(await secret(env), `${user64}.${exp}.${acc.salt || 'env'}`);
  return `dh_s=${encodeURIComponent(`${user64}.${exp}.${sig}`)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}`;
}
async function tooMany(env, ip) { const n = +(await env.CONTENT.get('rl:' + ip) || 0); return n >= 10; }
async function failed(env, ip) { const k = 'rl:' + ip, n = +(await env.CONTENT.get(k) || 0) + 1; await env.CONTENT.put(k, String(n), { expirationTtl: 900 }); }

async function api(req, env, path) {
  const method = req.method;
  if (path === 'status') return json({ app: 'digital-home', storage: !!env.CONTENT });
  if (!env.CONTENT) return json({ error: 'storage not connected: add a KV binding named CONTENT' }, 503);
  // every change must come from this site's own pages (blocks cross-site requests)
  if (method !== 'GET' && req.headers.get('x-dh') !== '1') return json({ error: 'forbidden' }, 403);

  if (path === 'content' && method === 'GET') return json({ content: await env.CONTENT.get('content', 'json') });
  if (path === 'me') { const acc = await account(env); return json({ configured: !!acc, user: await sessionUser(req, env) }); }
  if (path === 'login' && method === 'POST') {
    const ip = req.headers.get('cf-connecting-ip') || 'x';
    if (await tooMany(env, ip)) return json({ error: 'locked' }, 429);
    const acc = await account(env); if (!acc) return json({ error: 'not configured' }, 503);
    let body; try { body = await req.json(); } catch (e) { return json({ error: 'invalid' }, 400); }
    const ok = (await same(String(body.user || ''), acc.user)) & (await checkPassword(env, acc, String(body.pass || '')));
    if (!ok) { await failed(env, ip); return json({ error: 'invalid' }, 401); }
    return json({ user: acc.user }, 200, { 'set-cookie': await cookieFor(env, acc.user, acc) });
  }
  if (path === 'logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': 'dh_s=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
  if (path.startsWith('img/') && method === 'GET') {
    const { value, metadata } = await env.CONTENT.getWithMetadata('img:' + path.slice(4), 'arrayBuffer');
    if (!value) return new Response('not found', { status: 404 });
    return new Response(value, { headers: { 'content-type': metadata?.type || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' } });
  }

  // ---------- a customer's request from the website ----------
  if (path === 'lead' && method === 'POST') {
    const ip = req.headers.get('cf-connecting-ip') || 'x', k = 'll:' + ip, sent = +(await env.CONTENT.get(k) || 0);
    if (sent >= 6) return json({ error: 'busy' }, 429);
    const text = await req.text(); if (text.length > 20_000) return json({ error: 'too large' }, 413);
    let b; try { b = JSON.parse(text); } catch (e) { return json({ error: 'invalid' }, 400); }
    if (!b || typeof b !== 'object') return json({ error: 'invalid' }, 400);
    if (b.website) return json({ ok: true });   // the hidden field is only ever filled in by robots
    const str = (v, n) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, n);
    const lead = { name: str(b.name, 80), phone: str(b.phone, 20), kind: ['quote', 'design', 'visit', 'verify'].includes(b.kind) ? b.kind : 'quote', city: str(b.city, 40), place: str(b.place, 60), stage: str(b.stage, 60), serial: str(b.serial, 60), msg: str(b.msg, 1000), lang: b.lang === 'en' ? 'en' : 'ar',
      items: (Array.isArray(b.items) ? b.items : []).slice(0, 80).map(x => ({ id: str(x?.id, 40), n: str(x?.n, 120), q: Math.max(1, Math.min(999, Math.round(+x?.q) || 1)) })).filter(x => x.n) };
    if (!lead.name || lead.phone.replace(/\D/g, '').length < 8 || /[^\d+\s()-]/.test(lead.phone)) return json({ error: 'invalid' }, 400);
    const at = Date.now(), ref = hex(crypto.getRandomValues(new Uint8Array(3))).toUpperCase(), id = `${String(9e12 - at).padStart(13, '0')}-${ref}`;   // newest first in the list
    await env.CONTENT.put('lead:' + id, JSON.stringify({ ...lead, at, ref, done: false }), { expirationTtl: LEAD_DAYS * 86400 });
    await env.CONTENT.put(k, String(sent + 1), { expirationTtl: 3600 });
    return json({ ok: true, ref });
  }

  // ---------- everything below needs the admin ----------
  const user = await sessionUser(req, env); if (!user) return json({ error: 'unauthorized' }, 401);
  if (path === 'content' && method === 'PUT') {
    const text = await req.text(); if (text.length > MAX_CONTENT) return json({ error: 'content too large' }, 413);
    let data; try { data = JSON.parse(text); } catch (e) { return json({ error: 'invalid json' }, 400); }
    if (!data || data.v !== 1) return json({ error: 'invalid content' }, 400);
    await env.CONTENT.put('content', JSON.stringify(data)); return json({ ok: true });
  }
  if (path === 'leads' && method === 'GET') {
    const { keys } = await env.CONTENT.list({ prefix: 'lead:', limit: 200 });
    const leads = await Promise.all(keys.map(async k => { const v = await env.CONTENT.get(k.name, 'json'); return v && { id: k.name.slice(5), ...v }; }));
    return json({ leads: leads.filter(Boolean) });
  }
  if (path.startsWith('leads/') && (method === 'PUT' || method === 'DELETE')) {
    const key = 'lead:' + decodeURIComponent(path.slice(6)); if (!/^lead:\d{13}-[0-9A-F]{6}$/.test(key)) return json({ error: 'not found' }, 404);
    if (method === 'DELETE') { await env.CONTENT.delete(key); return json({ ok: true }); }
    const lead = await env.CONTENT.get(key, 'json'); if (!lead) return json({ error: 'not found' }, 404);
    let b; try { b = await req.json(); } catch (e) { return json({ error: 'invalid' }, 400); }
    await env.CONTENT.put(key, JSON.stringify({ ...lead, done: !!b.done }), { expirationTtl: Math.max(3600, LEAD_DAYS * 86400 - Math.floor((Date.now() - lead.at) / 1000)) });
    return json({ ok: true });
  }
  if (path === 'upload' && method === 'POST') {
    const type = (req.headers.get('content-type') || '').split(';')[0];
    if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return json({ error: 'only images' }, 415);
    const buf = await req.arrayBuffer(); if (buf.byteLength > MAX_IMAGE) return json({ error: 'image too large' }, 413);
    const id = hex(crypto.getRandomValues(new Uint8Array(12)));
    await env.CONTENT.put('img:' + id, buf, { metadata: { type } }); return json({ url: '/api/img/' + id });
  }
  if (path.startsWith('img/') && method === 'DELETE') { await env.CONTENT.delete('img:' + path.slice(4)); return json({ ok: true }); }
  if (path === 'password' && method === 'POST') {
    let body; try { body = await req.json(); } catch (e) { return json({ error: 'invalid' }, 400); }
    const acc = await account(env); if (!(await checkPassword(env, acc, String(body.oldPass || '')))) return json({ error: 'wrong' }, 401);
    const nu = String(body.user || '').trim(), np = String(body.pass || '');
    if (!nu || np.length < 8) return json({ error: 'username required and password of at least 8 characters' }, 400);
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const next = { user: nu, salt, hash: await pbkdf2(np, salt) };
    await env.CONTENT.put('auth:account', JSON.stringify(next));
    return json({ ok: true }, 200, { 'set-cookie': await cookieFor(env, nu, next) });
  }
  return json({ error: 'not found' }, 404);
}

// ---------- pages: titles, link previews and structured data ----------
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonIn = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');   // safe inside a <script> element
const list = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const intl = n => { const d = String(n).replace(/[^\d+]/g, ''); return d.startsWith('+') ? d : d.startsWith('00') ? '+' + d.slice(2) : d.startsWith('0') ? '+964' + d.slice(1) : d; };
const NAME = 'ديجيتال هوم';
function head(url, saved) {
  const C = merge(saved), abs = p => /^https?:/i.test(p || '') ? p : url.origin + '/' + String(p || '').replace(/^\//, ''), shop = url.pathname !== '/', on = C.products.filter(p => p.on !== false);
  const p = shop && on.find(x => x.id === url.searchParams.get('p')), c = shop && !p && C.groups[url.searchParams.get('c')] ? url.searchParams.get('c') : '';
  const group = p && (p.cat === 'other' ? p.group : { lighting: 'lighting', mixpad: 'panels', lock: 'doors', curtain: 'curtains', climate: 'hvac', remote: 'link' }[p.cat]);
  const biz = (C.branches || []).filter(b => b.on !== false).map(b => ({ '@type': 'ElectronicsStore', name: `${NAME} — ${b.city?.ar || ''}`, image: abs('img/og/home.jpg'), url: url.origin + '/', parentOrganization: { '@id': url.origin + '/#org' }, telephone: list(b.phones).map(intl), address: { '@type': 'PostalAddress', streetAddress: b.address?.ar, addressLocality: { baghdad: 'بغداد', mosul: 'الموصل', erbil: 'أربيل' }[b.id] || b.city?.ar, addressCountry: 'IQ' } }));
  const o = { title: `${NAME} | ${C.brand.tagline?.ar || ''}`, desc: C.hero.text?.ar, img: 'img/og/home.jpg', path: '/', ld: [
    { '@type': 'Organization', '@id': url.origin + '/#org', name: 'Digital Home for Smart Building Solutions', alternateName: [NAME, 'ديجيتال هوم للحلول الذكية للمباني', 'Digital Home Iraq', 'DHSS Iraq'], url: url.origin + '/', logo: abs('img/og/logo.png'), email: C.brand.email || undefined, telephone: list(C.branches?.[0]?.phones).map(intl)[0], areaServed: ['Baghdad', 'Erbil', 'Mosul', 'Duhok', 'Basra'], sameAs: [C.brand.instagram, C.brand.facebook].filter(Boolean) }, ...biz] };
  const faq = (C.faq || []).filter(f => f.q?.ar && f.a?.ar);
  if (!shop && faq.length && C.sections.some(s => s.id === 'faq' && s.on)) o.ld.push({ '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q.ar, acceptedAnswer: { '@type': 'Answer', text: f.a.ar } })) });
  if (shop) { o.path = '/products'; o.title = `منتجات أورفيبو في العراق | ${NAME}`; o.desc = 'كتالوج أورفيبو الكامل في العراق بالصور والمواصفات، أصلي وبضمان الوكيل الرسمي: ' + Object.values(C.groups).map(g => g.ar).join('، ') + '.'; }
  if (c) { o.path = `/products?c=${encodeURIComponent(c)}`; o.title = `${C.groups[c].ar} من أورفيبو في العراق | ${NAME}`; o.desc = C.catInfo?.[c]?.sub?.ar || o.desc; }
  if (p) {
    o.path = `/products?p=${encodeURIComponent(p.id)}`; o.title = `${p.name?.ar} | ${NAME}`; o.desc = p.desc?.ar || o.desc;
    // built-in products have a ready preview picture; photos uploaded by the admin are used as they are
    o.img = /^\/api\/img\/|^https?:/.test(p.img || '') ? p.img : `img/og/${p.id}.jpg`;
    o.ld = [{ '@type': 'Product', name: p.name?.ar, alternateName: p.name?.en, description: p.desc?.ar, image: abs(o.img), sku: p.id, brand: { '@type': 'Brand', name: 'ORVIBO' }, category: C.groups[group]?.ar, url: url.origin + o.path }];
  }
  // plain links to every product, for search engines and for browsers without JavaScript; the page script replaces them
  const links = shop ? `<main class="wrap"><h1>${h(p ? p.name?.ar : c ? C.groups[c].ar : 'منتجات أورفيبو في العراق')}</h1><p>${h(o.desc)}</p>${p ? `<ul>${list(p.specs?.ar).map(x => `<li>${h(x)}</li>`).join('')}</ul>` : ''}<ul>${on.map(x => `<li><a href="/products?p=${encodeURIComponent(x.id)}">${h(x.name?.ar)}</a></li>`).join('')}</ul></main>`
    : `<main class="wrap"><h1>${h(C.hero.title?.ar)}</h1><p>${h(C.hero.text?.ar)}</p><p><a href="/products">منتجات أورفيبو</a></p><ul>${biz.map(b => `<li>${h(b.name)}: ${h(b.address.streetAddress)} — ${b.telephone.map(h).join('، ')}</li>`).join('')}</ul></main>`;
  return { ...o, img: abs(o.img), url: url.origin + o.path, links };
}
async function page(req, env, url) {
  // the page depends on the saved content, so it is always built fresh
  const clean = new Headers(req.headers); clean.delete('if-none-match'); clean.delete('if-modified-since');
  const res = await env.ASSETS.fetch(new Request(req.url, { method: req.method, headers: clean, redirect: 'manual' }));
  if (res.status !== 200 || !(res.headers.get('content-type') || '').includes('text/html')) return res;
  let saved = null; try { saved = env.CONTENT ? await env.CONTENT.get('content', 'json') : null; } catch (e) { /* the page works without it */ }
  const m = head(url, saved), attr = v => ({ element: e => e.setAttribute('content', v || '') });
  const out = new HTMLRewriter()
    .on('title', { element: e => e.setInnerContent(m.title) }).on('meta[name="description"]', attr(m.desc)).on('meta[property="og:title"]', attr(m.title)).on('meta[property="og:description"]', attr(m.desc)).on('meta[property="og:image"]', attr(m.img))
    .on('head', { element: e => e.append(`<meta property="og:url" content="${h(m.url)}"><link rel="canonical" href="${h(m.url)}"><script type="application/ld+json">${jsonIn({ '@context': 'https://schema.org', '@graph': m.ld })}</script>`, { html: true }) })
    .on('#app', { element: e => e.setInnerContent(`<noscript>${m.links}</noscript><div class="loading">Digital Home…</div>`, { html: true }) })
    .on('body', { element: e => e.prepend(`<script type="application/json" id="dh-boot">${jsonIn({ app: 'digital-home', content: saved })}</script>`, { html: true }) })
    .transform(new Response(res.body, res));
  out.headers.delete('etag'); out.headers.delete('last-modified'); out.headers.set('cache-control', 'no-cache');
  return out;
}
async function sitemap(env, url) {
  const C = merge(env.CONTENT ? await env.CONTENT.get('content', 'json').catch(() => null) : null), u = ['/', '/products', ...Object.keys(C.groups).map(g => '/products?c=' + encodeURIComponent(g)), ...C.products.filter(p => p.on !== false).map(p => '/products?p=' + encodeURIComponent(p.id))];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${u.map(x => `<url><loc>${h(url.origin + x)}</loc></url>`).join('\n')}\n</urlset>`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}

const SECURITY = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try { const r = await api(req, env, url.pathname.slice(5)); for (const [k, v] of Object.entries(SECURITY)) r.headers.set(k, v); return r; }
      catch (e) { return json({ error: 'server error' }, 500); }
    }
    if (url.pathname === '/sitemap.xml') return sitemap(env, url);
    if (url.pathname === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nAllow: /api/img/\nSitemap: ${url.origin}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const res = ['/', '/products'].includes(url.pathname) ? await page(req, env, url) : await env.ASSETS.fetch(req), out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY)) out.headers.set(k, v);
    if (/^\/admin(\.html)?$/.test(url.pathname)) out.headers.set('cache-control', 'no-store');
    return out;
  },
};
