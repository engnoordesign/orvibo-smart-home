// The products page: the whole catalogue with search, categories and product details. The address keeps the
// category (?c=), the search (?q=) and the open product (?p=), so any view can be shared as a link.
import { sprite, icon } from './icons.js';
import { loadContent } from './store.js';
import { C, LANG, setContent, tx, L, esc, $, safeUrl, rich } from './base.js';
import { ACT, setPage, header, footer, bar, band, chrome, card, catKeys, catName, catOf, byCat, allProducts, findProduct, searchProducts, openProduct, DEMO_OF, sectionOn, homeUrl } from './shop.js';

const at = new URLSearchParams(location.search), V = { c: at.get('c') || '', q: at.get('q') || '', p: at.get('p') || '' };
const keepUrl = () => { const q = new URLSearchParams(); for (const k of ['c', 'q', 'p']) if (V[k]) q.set(k, V[k]); history.replaceState(null, '', location.pathname + (String(q) ? '?' + q : '')); title(); };
function title() { const p = V.p && findProduct(V.p); document.title = `${p ? tx(p.name) : V.c && C.groups[V.c] ? catName(V.c) : tx(C.blocks.catalog.title)} · ${C.brand.name}`; }

const group = (g, ps, h) => {
  const fams = [...new Set(ps.map(p => p.fam || ''))].sort((a, b) => { const o = Object.keys(C.families || {}); return (o.indexOf(a) + 1 || 99) - (o.indexOf(b) + 1 || 99); });
  return fams.map(f => `${tx(C.families?.[f]) ? `<${h} class="famh">${esc(tx(C.families[f]))}</${h}>` : ''}<div class="grid3">${ps.filter(p => (p.fam || '') === f).map(card).join('')}</div>`).join('');
};
function results() {
  const found = searchProducts(V.q), keys = catKeys();
  const chips = `<div class="chips catchips" role="group" aria-label="${L('أقسام المنتجات', 'Product categories')}">${['', ...keys].map(g => { const n = (g ? found.filter(p => catOf(p) === g) : found).length; return `<button class="chip ${g === V.c ? 'on' : ''}" data-a="cat" data-v="${esc(g)}" aria-pressed="${g === V.c}" ${n || g === V.c ? '' : 'disabled'}>${esc(g ? catName(g) : L('الكل', 'All'))} <span class="num">${n}</span></button>`; }).join('')}</div>`;
  const ps = V.c ? found.filter(p => catOf(p) === V.c) : found, i = C.catInfo?.[V.c], demo = DEMO_OF[V.c];
  let body;
  if (!ps.length) body = `<div class="nores"><p>${L('لم نجد منتجاً بهذا الاسم.', 'No product matches that search.')}</p><div class="pact">${V.c && found.length ? `<button class="btn" data-a="cat" data-v="">${L('ابحث في كل الأقسام', 'Search all categories')}</button>` : ''}<button class="btn" data-a="clearq">${L('امسح البحث', 'Clear the search')}</button><button class="btn pri" data-a="request">${L('اسألنا عنه', 'Ask us about it')}</button></div></div>`;
  else if (V.q) body = `<p class="count" role="status"><span class="num">${ps.length}</span> ${L(ps.length > 10 ? 'منتجاً' : 'منتجات', ps.length === 1 ? 'product' : 'products')}</p><div class="grid3">${ps.map(card).join('')}</div>`;
  else if (V.c) body = `<div class="cbanner ${i?.fit === 'cover' ? 'photo' : ''}">${i?.fit === 'cover' && safeUrl(i.img) ? `<img src="${esc(safeUrl(i.img))}" alt="">` : ''}<div><h2>${esc(catName(V.c))}</h2><p>${esc(tx(i?.sub))}</p>${demo && sectionOn(demo) ? `<a class="btn sm" href="${homeUrl()}#${demo}">${icon('spark')}${L('جرّبها في المشهد الحي', 'Try it in the live scene')}</a>` : ''}</div></div>${group(V.c, ps, 'h3')}`;
  else body = keys.map(g => `<section class="catsec" id="cat-${esc(g)}"><div class="cathead"><h2>${esc(catName(g))}</h2><button class="btn sm" data-a="cat" data-v="${esc(g)}">${L('هذا القسم فقط', 'Only this category')}</button></div>${group(g, ps.filter(p => catOf(p) === g), 'h3')}</section>`).join('');
  return `<div class="catbar"><div class="wrap">${chips}</div></div><div class="wrap plist2">${body}<p class="note">${esc(tx(C.catalogNote))}</p></div>`;
}
// keep the chosen category in view in the strip, without moving the page
const showChip = () => { const c = $('#res .chip.on'), r = c?.parentElement; if (r) { const a = c.getBoundingClientRect(), b = r.getBoundingClientRect(); r.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2; } };
const draw = () => { $('#res').innerHTML = results(); showChip(); };
function render() {
  chrome(); title();
  $('#app').innerHTML = `${header()}<main id="products"><div class="wrap phead"><h1>${L('كل منتجات أورفيبو', 'All ORVIBO products')}</h1><p>${L('أصلية وبضمان الوكيل الرسمي في العراق. ابحث بالاسم أو الموديل، وأضف ما يعجبك إلى طلبك.', 'Genuine, with the official agent’s warranty in Iraq. Search by name or model and add what you like to your list.')}</p>
    <form class="search" role="search" id="searchf">${icon('search')}<input id="q" type="search" value="${esc(V.q)}" placeholder="${L('مثلاً: قفل بصمة، سبوت، MixPad 12، T41W2Z', 'e.g. fingerprint lock, spotlight, MixPad 12, T41W2Z')}" aria-label="${L('ابحث في المنتجات', 'Search the products')}" autocomplete="off" enterkeyhint="search"></form></div>
    <div id="res">${results()}</div></main>${band()}${footer()}${bar()}`;
  showChip();
}
Object.assign(ACT, {
  cat: v => { V.c = v; keepUrl(); draw(); const top = $('#res').getBoundingClientRect().top + scrollY - 60; if (scrollY > top) scrollTo({ top }); $(`#res .chip[data-v="${CSS.escape(v)}"]`)?.focus({ preventScroll: true }); },
  clearq: () => { V.q = ''; V.c = ''; const i = $('#q'); i.value = ''; keepUrl(); draw(); i.focus(); },
});
let timer = 0;
document.addEventListener('input', e => { if (e.target.id !== 'q') return; clearTimeout(timer); timer = setTimeout(() => { V.q = e.target.value.trim(); if (V.q) V.c = ''; keepUrl(); draw(); }, 120); });
document.addEventListener('submit', e => { if (e.target.id === 'searchf') { e.preventDefault(); $('#q').blur(); } });

(async () => {
  sprite();
  setContent(await loadContent());
  if (V.c && !byCat(V.c).length) V.c = '';
  setPage('products', { render, onProduct: id => { V.p = id || ''; keepUrl(); } });
  render();
  if (V.p) { if (findProduct(V.p)) openProduct(V.p); else { V.p = ''; keepUrl(); } }
})();
