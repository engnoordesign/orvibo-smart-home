// Shared by the home page and the products page: the content, the language and theme, and small HTML helpers.
import { icon } from './icons.js';
import { deviceArt, artKey } from './devices.js';

export let C = null, LANG = 'ar', THEME = null;
try { LANG = localStorage.getItem('dh-lang') || 'ar'; THEME = localStorage.getItem('dh-theme'); } catch (e) { /* storage blocked */ }
export const setContent = c => { C = c; };
export const setLang = l => { LANG = l; try { localStorage.setItem('dh-lang', l); } catch (e) { /* ignore */ } };
export function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
export const setTheme = t => { THEME = t; try { localStorage.setItem('dh-theme', t); } catch (e) { /* ignore */ } applyTheme(t); };
applyTheme(THEME);

export const tx = o => (o && typeof o === 'object') ? (o[LANG] || o[LANG === 'ar' ? 'en' : 'ar'] || '') : (o || '');
export const L = (ar, en) => (LANG === 'ar' ? ar : en);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const $ = s => document.querySelector(s);
export const safeUrl = u => /^(https?:|data:image\/|\/api\/img\/|blob:|img\/)/i.test(u || '') && !/["'<>\\]/.test(u) ? u : '';
export const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
export const isDark = () => THEME ? THEME === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
export const head = b => `<div class="shead"><h2>${esc(tx(b.title))}</h2>${tx(b.sub) ? `<p>${esc(tx(b.sub))}</p>` : ''}</div>`;
export const prods = cat => C.products.filter(p => p.cat === cat && p.on !== false);
export const shape = "this.classList.add(this.naturalWidth/this.naturalHeight>1.7?'wide':this.naturalWidth/this.naturalHeight<.7?'tall':'std')";
export const thumb = (p, ic) => safeUrl(p.img) ? `<img class="pimg ${p.fit === 'cover' ? 'cover' : ''}" src="${esc(safeUrl(p.img))}" alt="${esc(tx(p.name))}" loading="lazy" onload="${shape}">` : artKey(p) ? deviceArt(artKey(p)) : icon(ic || p.icon || 'bulb');
export const specs = p => lines(tx(p.specs)).length ? `<ul class="specs">${lines(tx(p.specs)).map(s => `<li><span>${rich(s)}</span></li>`).join('')}</ul>` : '';
export const sw = (on, a, v = '', lbl = '') => `<button class="sw ${on ? 'on' : ''}" data-a="${a}" data-v="${v}" aria-pressed="${!!on}" aria-label="${esc(lbl || L('تشغيل أو إيقاف', 'On or off'))}"></button>`;
export const chips = (items, cur, a) => `<div class="chips">${items.map(([v, l]) => `<button class="chip ${String(v) === String(cur) ? 'on' : ''}" data-a="${a}" data-v="${v}">${esc(l)}</button>`).join('')}</div>`;
// model numbers, sizes such as 86×86×38 and names like Wi-Fi 2.4 GHz keep their left-to-right order inside Arabic text
export const rich = s => { let out = '', last = 0; s = String(s ?? '').replace(/Wi-Fi/g, 'Wi\u2011Fi'); for (const m of s.matchAll(/[−+]?[A-Za-z0-9][A-Za-z0-9.,×/+°%–\u2011-]*(?:\s(?:[≥≤/+]\s)?[A-Za-z0-9][A-Za-z0-9.×/+°–\u2011-]*)*/g)) { const r = m[0].replace(/[.,]+$/, ''); out += esc(s.slice(last, m.index)) + (/[A-Za-z×]|^[−+]/.test(r) ? `<bdi dir="ltr">${esc(r)}</bdi>` : esc(r)); last = m.index + r.length; } return out + esc(s.slice(last)); };
export const stats = list => list && list.length ? `<div class="stats">${list.map(s => `<div><b class="num" dir="ltr">${esc(s.n)}</b><span>${esc(tx(s.label))}</span></div>`).join('')}</div>` : '';
export const tagRow = (title, text) => lines(text).length ? `<div class="tagrow"><h3>${esc(tx(title))}</h3><div class="tags">${lines(text).map(x => `<span dir="ltr">${esc(x)}</span>`).join('')}</div></div>` : '';
// 0774 758 8588 → +964 774 758 8588, so the call link also works from abroad
export const telHref = n => { const d = String(n).replace(/[^\d+]/g, ''); return 'tel:' + (d.startsWith('+') ? d : d.startsWith('00') ? '+' + d.slice(2) : d.startsWith('0') ? '+964' + d.slice(1) : d); };
